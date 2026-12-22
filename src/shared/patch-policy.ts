import type { JsonPatchOperation } from './json-patch.js';
import { pointerParts } from './json-pointer.js';
import type { FFMVUState, PromptView } from './state-schema.js';
import { asRecord, isRecord } from './domain/value-utils.js';

export const MODEL_PATCH_AUTHORIZATION_VERSION = 'ffmvu-model-auth-v1';

export interface ModelPatchAuthorizationView {
  version: typeof MODEL_PATCH_AUTHORIZATION_VERSION;
  worldCalc: Record<'Factions' | 'Locations' | 'Ruins' | 'Events', string[]>;
  familiarIds: string[];
  npcIds: string[];
  relationshipIds: string[];
  gmNoteIds: string[];
  /** True only for frozen v1.5.8 projections. */
  allowChekhov: boolean;
  chekhovIds: string[];
  worldSimThreadIds: string[];
  worldSimPressureIds: string[];
  nextNpcId: number;
}

export function buildModelPatchAuthorizationView(view: PromptView): ModelPatchAuthorizationView {
  const worldCalc = asRecord(view.World_Calc);
  const narrative = asRecord(view.Narrative);
  const gm = asRecord(narrative.GM_Notes);
  const chekhov = asRecord(narrative.Chekhov);
  const worldSim = asRecord(narrative.WorldSim);
  return {
    version: MODEL_PATCH_AUTHORIZATION_VERSION,
    worldCalc: {
      Factions: Object.keys(asRecord(worldCalc.Factions)),
      Locations: Object.keys(asRecord(worldCalc.Locations)),
      Ruins: Object.keys(asRecord(worldCalc.Ruins)),
      Events: Object.keys(asRecord(worldCalc.Events)),
    },
    familiarIds: Object.keys(asRecord(view.Familiar)),
    npcIds: Object.keys(asRecord(narrative.NPCs)),
    relationshipIds: Object.keys(asRecord(narrative.Relationships)),
    gmNoteIds: Object.keys(asRecord(gm.Active)),
    allowChekhov: narrative.Chekhov !== undefined,
    chekhovIds: Object.keys(asRecord(chekhov.Active)),
    worldSimThreadIds: Object.keys(asRecord(worldSim.Threads)),
    worldSimPressureIds: Object.keys(asRecord(worldSim.Pressures)),
    nextNpcId: Math.max(1, Math.trunc(Number(narrative.NextNpcId) || 1)),
  };
}

function hasOwn(record: unknown, key: string): boolean {
  return isRecord(record) && Object.prototype.hasOwnProperty.call(record, key);
}
function deny(message: string): never { throw new Error('MODEL_PATCH_UNAUTHORIZED: ' + message); }

/**
 * Entities created by an earlier root `add` in the same patch. A model often
 * creates a record and then fills or corrects one of its fields a few ops
 * later; those follow-ups target an entity that is new to the frozen parent
 * but already exists in the working state, so they are authorized.
 */
type CreatedInPatch = Set<string>;
function createdKey(label: string, id: string): string { return label + '\u0000' + id; }

function authorizeProjectedCollection(
  operation: JsonPatchOperation,
  parts: string[],
  baseCollection: unknown,
  visibleIds: readonly string[],
  label: string,
  idIndex: number,
  created: CreatedInPatch,
): void {
  const id = parts[idIndex];
  if (!id) deny(label + ' id missing');
  const exists = hasOwn(baseCollection, id);
  if (exists) {
    if (!visibleIds.includes(id)) deny(label + ' entity omitted from frozen projection: ' + id);
    return;
  }
  if (created.has(createdKey(label, id))) return;
  if (operation.op !== 'add' || parts.length !== idIndex + 1) deny('new ' + label + ' must be one exact add at entity root: ' + id);
  created.add(createdKey(label, id));
}
function numericNpcId(id: string): number | null {
  const match = /^npc_(\d{4,})$/.exec(id);
  return match ? Number(match[1]) : null;
}

function authorizeFamiliarInterior(
  operation: JsonPatchOperation,
  parts: string[],
  baseState: FFMVUState,
): void {
  const familiarId = parts[1];
  const domain = parts[2];
  if (!familiarId || !domain) return;
  const member = asRecord(baseState.Familiar[familiarId]);
  if (domain === 'Agenda') {
    if (parts.length === 3) {
      if (!['add', 'replace', 'remove'].includes(operation.op)) deny('Familiar agenda requires a direct add, replace, or remove');
      return;
    }
    if (parts.length !== 4) deny('Familiar agenda cannot store nested history');
    return;
  }
  const limits: Record<string, number> = { Conditions: 8, MentalStates: 2, InnerThreads: 2 };
  const limit = limits[domain];
  if (!limit) return;
  const entryId = parts[3];
  if (!entryId) deny('Familiar.' + domain + ' collection replacement is not allowed');
  const entries = asRecord(member[domain]);
  const exists = hasOwn(entries, entryId);
  if (!exists) {
    if (operation.op !== 'add' || parts.length !== 4) deny('new Familiar.' + domain + ' entry must be one exact add');
    if (Object.keys(entries).length >= limit) deny('Familiar.' + domain + ' active-entry limit reached');
  }
}

export function assertModelPatchAuthorization(
  baseState: FFMVUState,
  operations: readonly JsonPatchOperation[],
  authorization: ModelPatchAuthorizationView,
): void {
  if (authorization.version !== MODEL_PATCH_AUTHORIZATION_VERSION) deny('unsupported authorization version');
  const routingSegments = new Set(['Hot', 'Warm', 'Candidates', 'ColdCount', 'ActiveCount', 'ArchiveCount', 'AuditDue']);
  const newNpcIds: string[] = [];
  const nextNpcOps: JsonPatchOperation[] = [];
  const currentTurn = Math.max(0, Math.trunc(Number(baseState.Narrative.Turn) || 0));
  let turnWriteCount = 0;
  const created: CreatedInPatch = new Set();

  for (const operation of operations) {
    const parts = pointerParts(operation.path);
    if (!parts.length) deny('state root is not writable');
    if (parts.some(part => routingSegments.has(part))) deny('projection routing label is not writable: ' + operation.path);
    if (parts[0] === 'ProjectionMeta') deny('ProjectionMeta is read-only');

    if (parts[0] === 'World') {
      if (parts.length < 2) deny('World root replacement is not allowed');
      continue;
    }
    if (parts[0] === 'Mainchar') {
      if (parts.length < 2) deny('Mainchar root replacement is not allowed');
      continue;
    }
    if (parts[0] === 'World_Calc') {
      const section = parts[1] as keyof ModelPatchAuthorizationView['worldCalc'];
      if (!['Factions', 'Locations', 'Ruins', 'Events'].includes(section)) deny('unknown World_Calc section: ' + String(parts[1]));
      const collection = asRecord(baseState.World_Calc)[section];
      authorizeProjectedCollection(operation, parts, collection, authorization.worldCalc[section], 'World_Calc/' + section, 2, created);
      continue;
    }
    if (parts[0] === 'Familiar') {
      const familiarId = parts[1];
      const exists = hasOwn(baseState.Familiar, familiarId);
      const followUp = !exists && created.has(createdKey('Familiar', familiarId));
      authorizeProjectedCollection(operation, parts, baseState.Familiar, authorization.familiarIds, 'Familiar', 1, created);
      if (!exists && !followUp) {
        if (!hasOwn(baseState.Narrative.NPCs, familiarId)) deny('new Familiar must promote an existing Narrative.NPCs actor: ' + familiarId);
        if (!authorization.npcIds.includes(familiarId)) deny('Familiar source NPC omitted from frozen projection: ' + familiarId);
        if (!('value' in operation) || !isRecord(operation.value) || operation.value.ID !== familiarId) {
          deny('new Familiar must preserve the source NPC stable ID as both record key and Familiar.ID: ' + familiarId);
        }
      }
      authorizeFamiliarInterior(operation, parts, baseState);
      continue;
    }
    if (parts[0] !== 'Narrative') deny('persistent root is not model-writable: ' + parts[0]);

    if (parts[1] === 'Turn') {
      if (parts.length !== 2) deny('Narrative.Turn must be written as one scalar');
      turnWriteCount += 1;
      if (turnWriteCount > 1) deny('Narrative.Turn may be written at most once per model patch');
      if (!['add', 'replace'].includes(operation.op) || !('value' in operation) || typeof operation.value !== 'number' || !Number.isInteger(operation.value)) {
        deny('Narrative.Turn must be an integer add/replace value');
      }
      if (operation.value < currentTurn || operation.value > currentTurn + 1) {
        deny('Narrative.Turn must stay unchanged or advance by exactly one; current=' + currentTurn + ', got=' + operation.value);
      }
      continue;
    }
    if (parts[1] === 'NextNpcId') {
      if (parts.length !== 2) deny('Narrative.NextNpcId must be written as one scalar');
      nextNpcOps.push(operation);
      continue;
    }
    if (parts[1] === 'Scene') {
      if (parts.length < 3) deny('Narrative.Scene root replacement is not allowed');
      continue;
    }
    if (parts[1] === 'NPCs') {
      const id = parts[2];
      const exists = hasOwn(baseState.Narrative.NPCs, id);
      authorizeProjectedCollection(operation, parts, baseState.Narrative.NPCs, authorization.npcIds, 'Narrative.NPCs', 2, created);
      if (!exists) newNpcIds.push(id);
      continue;
    }
    if (parts[1] === 'Relationships') {
      authorizeProjectedCollection(operation, parts, baseState.Narrative.Relationships, authorization.relationshipIds, 'Narrative.Relationships', 2, created);
      continue;
    }
    if (parts[1] === 'GM_Notes') {
      if (parts[2] !== 'Active') deny('only GM_Notes.Active is model-writable');
      authorizeProjectedCollection(operation, parts, baseState.Narrative.GM_Notes.Active, authorization.gmNoteIds, 'Narrative.GM_Notes.Active', 3, created);
      continue;
    }
    if (parts[1] === 'Chekhov') {
      if (!authorization.allowChekhov) deny('Chekhov is retired in this state schema');
      if (parts[2] !== 'Active') deny('Chekhov audit/archive fields are backend-owned');
      const legacyNarrative = baseState.Narrative as unknown as Record<string, unknown>;
      authorizeProjectedCollection(operation, parts, asRecord(legacyNarrative.Chekhov).Active, authorization.chekhovIds, 'Narrative.Chekhov.Active', 3, created);
      continue;
    }
    if (parts[1] === 'WorldSim') {
      if (parts[2] === 'LastShift' && parts.length === 3) continue;
      if (parts[2] === 'Threads') {
        authorizeProjectedCollection(operation, parts, baseState.Narrative.WorldSim.Threads, authorization.worldSimThreadIds, 'Narrative.WorldSim.Threads', 3, created);
        continue;
      }
      if (parts[2] === 'Pressures') {
        authorizeProjectedCollection(operation, parts, baseState.Narrative.WorldSim.Pressures, authorization.worldSimPressureIds, 'Narrative.WorldSim.Pressures', 3, created);
        continue;
      }
      deny('WorldSim archive/unknown field is not model-writable');
    }
    deny('Narrative field is not model-writable: ' + String(parts[1]));
  }

  const uniqueNpcIds = [...new Set(newNpcIds)];
  if (uniqueNpcIds.length) {
    const numeric = uniqueNpcIds.map(id => ({ id, n: numericNpcId(id) })).sort((a, b) => (a.n ?? Infinity) - (b.n ?? Infinity));
    for (let i = 0; i < numeric.length; i++) {
      const expected = authorization.nextNpcId + i;
      if (numeric[i].n !== expected) deny('new NPC id must allocate contiguously from NextNpcId; expected npc_' + String(expected).padStart(4, '0') + ', got ' + numeric[i].id);
    }
    // Since 1.9 the system advances NextNpcId itself; a model that still writes it must write it right.
    if (nextNpcOps.length > 1 || (nextNpcOps.length === 1 && (!('value' in nextNpcOps[0]) || Number(nextNpcOps[0].value) !== authorization.nextNpcId + numeric.length))) {
      deny('new NPC creation must advance Narrative.NextNpcId atomically');
    }
  } else if (nextNpcOps.length) {
    deny('Narrative.NextNpcId cannot change without new NPC creation');
  }
}
