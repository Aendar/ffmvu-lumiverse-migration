import { StateService } from '../../src/service/state-service.js';
import { MemoryJsonStorage } from '../../src/persistence/storage-port.js';
import { createProjectionRegistry } from '../../src/shared/projection-registry.js';
import { createReducerRegistry } from '../../src/shared/reducer-registry.js';
import { createDefaultState } from '../../src/shared/state-defaults.js';
import { V180_PROJECTION_VERSION, V180_REDUCER_VERSION } from '../../src/shared/state-schema.js';
import { canonicalHash } from '../../src/shared/hashing.js';
import { engineRejects, fixSnapshot, fixSnapshotText, parseSnapshotJson } from '../../src/tools/snapshot-fix.js';

// The snapshot fix tool: a file an agent edited comes back in a form the engine takes.

let passed = 0;
function assert(value: unknown, message: string): asserts value {
  if (!value) throw new Error('ASSERT: ' + message);
  passed += 1;
}
const any = (value: unknown): any => value;
const clone = <T>(value: T): T => structuredClone(value);

function sampleState(): any {
  const state = createDefaultState() as any;
  state.Mainchar.Name = ['Ян', 'Name'];
  state.Narrative.NPCs = { npc_0001: { ID: 'npc_0001', DisplayName: 'Мира', Status: 'active' } };
  state.Narrative.NextNpcId = 2;
  state.Narrative.Relationships = { r1: { A: 'npc_0001', B: 'player', Bond: 5 } };
  return state;
}

async function exported(reducerVersion?: string, projectionVersion?: string): Promise<any> {
  const service = new StateService(new MemoryJsonStorage(), createReducerRegistry(), createProjectionRegistry());
  const scope = { userId: 'u', chatId: 'c' };
  const genesis = await service.createGenesis(scope, { state: sampleState(), ...(reducerVersion ? { reducerVersion, projectionVersion } : {}) });
  return service.exportPortableSnapshot(scope, genesis.nodeId);
}

const original = await exported();
assert(!(await engineRejects(original)).length, 'an export is accepted as it is');

let report = await fixSnapshot(clone(original));
assert(report.ok && !report.changed, 'an untouched snapshot needs nothing');

const edited = clone(original);
edited.state.Mainchar.Name = ['Ян Ольхов', 'Name'];
assert((await engineRejects(edited)).some(line => /HASH_MISMATCH/.test(line)), 'the engine refuses an edited file');
report = await fixSnapshot(clone(edited));
assert(report.ok && report.changed && report.snapshot, 'an edited state is fixed');
assert(!(await engineRejects(report.snapshot)).length, 'and the engine takes the fixed file');
assert(any(report.snapshot).state.Mainchar.Name[0] === 'Ян Ольхов', 'the edit itself is kept');
assert(report.snapshot.projectionSeed.promptViewHash !== original.projectionSeed.promptViewHash, 'the model sees the edited state');
assert(JSON.stringify(report.snapshot.projectionSeed.projection).includes('Ян Ольхов'), 'the rebuilt view holds the edit');
assert(report.snapshot.source.chatId === original.source.chatId && report.snapshot.createdAt === original.createdAt, 'where the file came from is kept');

const hashOnly = clone(original);
hashOnly.snapshotHash = '0'.repeat(64);
report = await fixSnapshot(hashOnly);
assert(report.ok && report.snapshot?.snapshotHash === original.snapshotHash, 'a broken hash alone is recomputed to the same value');

const messy = 'Вот исправленный стейт:\n```json\n' + JSON.stringify(edited, null, 2)
  .replace('"Ян Ольхов"', '"Ян\nОльхов"')
  .replace('"format":', '// снапшот\n  "format":')
  .replace(/\n}$/, ',\n}') + '\n```\nГотово!';
const parsed = parseSnapshotJson(messy);
assert(parsed.fixes.length >= 3, 'fences, a comment, a trailing comma and a raw line break are read');
report = await fixSnapshotText(messy);
assert(report.ok && !(await engineRejects(report.snapshot)).length, 'a messy agent answer still becomes a valid file');

report = await fixSnapshot(clone(edited.state));
assert(report.ok && report.snapshot?.format === 'FFMVU-Portable-Snapshot-v1', 'a bare state gets a snapshot around it');

const npc = clone(edited);
npc.state.Narrative.NPCs.npc_0001.ID = 'npc_7';
npc.state.Mainchar.Mood = 'весёлый';
report = await fixSnapshot(npc);
assert(report.ok && any(report.snapshot).state.Narrative.NPCs.npc_0001.ID === 'npc_0001', 'an NPC id that does not match its key is repaired');

const relation = clone(edited);
relation.state.Narrative.Relationships.r2 = { A: '', B: 'player' };
report = await fixSnapshot(relation);
assert(!report.ok && !report.snapshot && report.problems.some(line => line.includes('Narrative.Relationships.r2')), 'what needs a human is named and nothing is written');

const newer = clone(edited);
newer.reducerVersion = 'FFMVU-9.9.0';
report = await fixSnapshot(newer);
assert(!report.ok && report.problems.some(line => line.includes('FFMVU-9.9.0')), 'a snapshot of a newer schema is not guessed at');

report = await fixSnapshot({ stat_data: edited.state });
assert(!report.ok && report.problems.some(line => line.includes('Import Legacy Save')), 'an old SillyTavern save is sent to its own import');

report = await fixSnapshotText('{ "format": "FFMVU-Portable-Snapshot-v1", "state": { "World": }');
assert(!report.ok && /строка 1/.test(report.problems[0] ?? ''), 'broken JSON says where');

const old = await exported(V180_REDUCER_VERSION, V180_PROJECTION_VERSION);
const oldEdited = clone(old);
oldEdited.state.Mainchar.Name = ['Ян Старый', 'Name'];
report = await fixSnapshot(oldEdited);
assert(report.ok && report.snapshot?.reducerVersion === V180_REDUCER_VERSION, 'an older schema stays the schema of the file');
assert(!(await engineRejects(report.snapshot)).length, 'and the engine takes it, upgrading on replace');
assert(report.snapshot.stateHash === await canonicalHash(createReducerRegistry().get(V180_REDUCER_VERSION).normalize(report.snapshot.state)), 'the state hash is what the engine computes');

console.log('phase22 snapshot fix checks passed: ' + passed);
