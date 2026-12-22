import type { FFMVUState, MutableRecord, PromptView } from './state-schema.js';
import { normalizeState, normalizeStateV158, normalizeStateV160, normalizeStateV170, normalizeStateV180 } from './state-normalize.js';
import { dayNumber, normalizeCalendar, parseClock, parseDate } from './domain/calendar.js';
import { asArray, asRecord, clone, isRecord, lower, text, tupleValue } from './domain/value-utils.js';

function recordTurn(record: unknown): number {
  if (!isRecord(record)) return 0;
  return Number(record.ResolvedTurn ?? record.LastTouchedTurn ?? record.LastShiftTurn ?? record.Turn ?? 0) || 0;
}

function priority(record: MutableRecord): number {
  const raw = record.Priority;
  if (typeof raw === 'number') return raw;
  const value = lower(raw);
  if (value === 'critical') return 5;
  if (value === 'high' || value === 'hot') return 4;
  if (value === 'medium' || value === 'warm') return 2;
  if (value === 'low' || value === 'cold') return 1;
  return 0;
}

function intersects(left: unknown, right: unknown): boolean {
  const target = new Set(asArray(right).map(text));
  return asArray(left).some(value => target.has(text(value)));
}

interface CandidateContext { actorIds: string[]; location: string; turn: number }

function candidateScore(record: unknown, context: CandidateContext): number {
  if (!isRecord(record)) return -1;
  let score = priority(record);
  const actors = asArray(record.Actors ?? record.NPCs ?? record.Participants);
  const locations = asArray(record.Locations ?? record.LocationKeys ?? (record.Location ? [record.Location] : []));
  if (intersects(actors, context.actorIds)) score += 4;
  if (locations.some(value => lower(value) === context.location)) score += 4;
  const earliest = Number(record.EarliestTurn ?? record.DeadlineTurn ?? 0) || 0;
  if (earliest && earliest <= context.turn) score += 3;
  if (['ready', 'active', 'triggered', 'urgent', 'hot'].includes(lower(record.Status))) score += 2;
  const nextPressure = text(record.next_pressure ?? record.NextPressure ?? record.NextAction ?? record.NextBeat).trim();
  if (nextPressure) score += 2;
  const touched = recordTurn(record);
  if (touched > 0 && context.turn >= touched && context.turn - touched <= 4) score += 1;
  return score;
}

function pickCandidates(record: unknown, context: CandidateContext, limit: number, minimum: number): MutableRecord {
  return Object.fromEntries(
    Object.entries(asRecord(record))
      .map(([id, value]) => [id, value, candidateScore(value, context)] as const)
      .filter(item => item[2] >= minimum)
      .sort((a, b) => b[2] - a[2] || recordTurn(b[1]) - recordTurn(a[1]))
      .slice(0, limit)
      .map(([id, value]) => [id, clone(value)]),
  );
}

function compactNpcIndex(record: unknown, limit: number): MutableRecord[] {
  return Object.values(asRecord(record)).slice(0, limit).map(npcRaw => {
    const npc = asRecord(npcRaw);
    return { ID: npc.ID || '', DisplayName: npc.DisplayName || npc.Name || '', Location: npc.Location || '', Status: npc.Status || '' };
  });
}

function pickWorldCalc(state: FFMVUState, relevantKeys: unknown): MutableRecord {
  const source = asRecord(state.World_Calc);
  const result: MutableRecord = { Factions: {}, Locations: {}, Ruins: {}, Events: {} };
  const keys = new Set(asArray(relevantKeys).map(lower));
  const currentLocation = lower(tupleValue(state.World.Location));
  for (const section of Object.keys(result)) {
    const entries = Object.entries(asRecord(source[section]));
    const selected = entries.filter(([key, valueRaw]) => {
      const value = asRecord(valueRaw);
      if (keys.has(lower(key))) return true;
      if (section === 'Locations' && currentLocation && (lower(key) === currentLocation || currentLocation.includes(lower(key)))) return true;
      return ['active', 'urgent', 'hot'].includes(lower(value.Status));
    });
    const fallback = entries.length <= 6 ? entries : [];
    result[section] = Object.fromEntries((selected.length ? selected : fallback).slice(0, 8).map(([key, value]) => [key, clone(value)]));
  }
  return result;
}

function selectActors(state: FFMVUState): {
  narrative: FFMVUState['Narrative']; scene: FFMVUState['Narrative']['Scene']; turn: number;
  familiarHot: MutableRecord; familiarCold: MutableRecord[]; hot: MutableRecord; warm: MutableRecord;
  context: CandidateContext; relationships: MutableRecord;
} {
  const narrative = state.Narrative;
  const scene = narrative.Scene;
  const turn = narrative.Turn;
  const location = lower(scene.LocationKey || tupleValue(state.World.Location));
  const explicitHot = new Set(asArray(scene.PresentNPCs).map(text));

  for (const [id, npcRaw] of Object.entries(asRecord(narrative.NPCs))) {
    const npc = asRecord(npcRaw);
    if (npc.IsPresent === true || lower(npc.Temperature) === 'hot') explicitHot.add(id);
  }

  const familiarHot: MutableRecord = {};
  const familiarCold: MutableRecord[] = [];
  for (const [id, memberRaw] of Object.entries(asRecord(state.Familiar))) {
    const member = asRecord(memberRaw);
    if (tupleValue(member.Is_present) === true || tupleValue(member.Is_in_battle_team) === true || explicitHot.has(id)) familiarHot[id] = clone(member);
    else familiarCold.push({ ID: id, Name: tupleValue(member.Name) || id, Location: tupleValue(member.Location) || '' });
  }

  const hot: MutableRecord = {};
  const warmPool: MutableRecord = {};
  for (const [id, npc] of Object.entries(asRecord(narrative.NPCs))) {
    if (explicitHot.has(id)) hot[id] = clone(npc);
    else warmPool[id] = npc;
  }

  const context: CandidateContext = { actorIds: [...explicitHot, 'player'], location, turn };
  const warm = pickCandidates(warmPool, context, 6, 2);
  const relevantIds = new Set([...Object.keys(hot), ...Object.keys(warm), ...Object.keys(familiarHot), 'player']);
  const relationships = Object.fromEntries(Object.entries(asRecord(narrative.Relationships)).filter(([, valueRaw]) => {
    const value = asRecord(valueRaw);
    return relevantIds.has(text(value.A)) || relevantIds.has(text(value.B));
  }).map(([key, value]) => [key, clone(value)]));
  return { narrative, scene, turn, familiarHot, familiarCold, hot, warm, context, relationships };
}

function makeBaseView(state: FFMVUState, selected: ReturnType<typeof selectActors>, gmNotes: MutableRecord, threads: MutableRecord, pressures: MutableRecord): PromptView {
  const { narrative, scene, turn, familiarHot, familiarCold, hot, warm, relationships } = selected;
  return {
    Version: state.MVUStatMenu_DB_Ver,
    World: clone(state.World),
    World_Calc: pickWorldCalc(state, scene.RelevantWorldKeys),
    Mainchar: clone(state.Mainchar),
    Familiar: familiarHot,
    Narrative: {
      Turn: turn,
      NextNpcId: narrative.NextNpcId,
      Scene: clone(scene),
      NPCs: { ...hot, ...warm },
      Relationships: relationships,
      GM_Notes: { Active: gmNotes },
      WorldSim: { Threads: threads, Pressures: pressures, LastShift: narrative.WorldSim.LastShift || '' },
    },
    ProjectionMeta: {
      ReadOnly: true,
      WorldCounts: Object.fromEntries(['Factions', 'Locations', 'Ruins', 'Events'].map(key => [key, Object.keys(asRecord(state.World_Calc[key])).length])),
      FamiliarCount: Object.keys(asRecord(state.Familiar)).length,
      FamiliarColdCount: familiarCold.length,
      NPCColdCount: Math.max(0, Object.keys(narrative.NPCs).length - Object.keys(hot).length - Object.keys(warm).length),
      GMNotesActiveCount: Object.keys(narrative.GM_Notes.Active).length,
      RelationshipCount: Object.keys(narrative.Relationships).length,
      RelationshipProjectedCount: Object.keys(relationships).length,
      WorldSimThreadProjectedCount: Object.keys(threads).length,
      WorldSimPressureProjectedCount: Object.keys(pressures).length,
      WorldSimColdCount: Math.max(0, Object.keys(narrative.WorldSim.Threads).length + Object.keys(narrative.WorldSim.Pressures).length - Object.keys(threads).length - Object.keys(pressures).length),
    },
  };
}

function addIndexes(view: PromptView, state: FFMVUState, selected: ReturnType<typeof selectActors>, includeChekhov: boolean, chekhovActive?: unknown): void {
  const { narrative, familiarCold } = selected;
  const meta = asRecord(view.ProjectionMeta);
  meta.NPCIndex = compactNpcIndex(narrative.NPCs, 24);
  meta.FamiliarIndex = familiarCold.slice(0, 16);
  meta.GMNotesIndex = Object.entries(asRecord(narrative.GM_Notes.Active)).slice(0, 20).map(([id, valueRaw]) => {
    const value = asRecord(valueRaw);
    return { ID: id, Subject: value.Subject || value.Title || '', Status: value.Status || '', Priority: value.Priority || '' };
  });
  if (includeChekhov) {
    meta.ChekhovIndex = Object.entries(asRecord(chekhovActive)).slice(0, 30).map(([id, valueRaw]) => {
      const value = asRecord(valueRaw);
      return { ID: id, Hint: value.IndexHint || value.Setup || '', Status: value.Status || '', Priority: value.Priority || '' };
    });
  }
}

export interface BuildPromptViewOptions { consumeAudit?: boolean }
export interface PreparedProjection { state: FFMVUState; view: PromptView }

/** Shared v1.6+ projection behavior: no Chekhov or generic NPC thought store. */
function buildModernPromptView(state: FFMVUState, options: BuildPromptViewOptions): PreparedProjection {
  const selected = selectActors(state);
  const { narrative, scene, context } = selected;
  const noteCandidates = pickCandidates(narrative.GM_Notes.Active, context, 6, 1);
  const threadCandidates = pickCandidates(narrative.WorldSim.Threads, context, 6, 1);
  const pressureCandidates = pickCandidates(narrative.WorldSim.Pressures, context, 6, 1);
  const view = makeBaseView(state, selected, noteCandidates, threadCandidates, pressureCandidates);
  if (scene.Changed) addIndexes(view, state, selected, false);
  if (options.consumeAudit) narrative.Scene.Changed = false;
  return { state, view };
}

/** Frozen 1.6 projection for existing journal nodes. */
export function buildPromptViewV160(input: unknown, options: BuildPromptViewOptions = {}): PreparedProjection {
  return buildModernPromptView(normalizeStateV160(input), options);
}

/** Frozen 1.7 projection for existing journal nodes. */
export function buildPromptViewV170(input: unknown, options: BuildPromptViewOptions = {}): PreparedProjection {
  return buildUnfilteredPromptView(normalizeStateV170(input), options);
}

/** Frozen 1.8 projection: the 1.7 view over the flat outfits. */
export function buildPromptViewV180(input: unknown, options: BuildPromptViewOptions = {}): PreparedProjection {
  return buildUnfilteredPromptView(normalizeStateV180(input), options);
}

/** An actor's labeled tuples [value, "Label"] as their values: the labels are for the panel. */
function plainValues(actor: MutableRecord): MutableRecord {
  return Object.fromEntries(Object.entries(actor).map(([key, value]) => [key, Array.isArray(value) && value.length === 2 && typeof value[1] === 'string' && !isRecord(value[0]) && !Array.isArray(value[0]) && key !== 'Aliases' && key !== 'Knowledge' ? value[0] : value]));
}

function hasContent(value: unknown): boolean {
  if (Array.isArray(value)) return value.some(hasContent);
  if (isRecord(value)) return Object.values(value).some(hasContent);
  return value !== undefined && value !== null && value !== '';
}

/** Marks records whose DueAt has come, so the model does not have to compare dates. */
function markDue(collection: unknown, state: FFMVUState): void {
  const calendar = normalizeCalendar(asRecord(state.World).Calendar);
  const time = parseClock(tupleValue(state.World.Time));
  if (!calendar.Today || time === null) return;
  const now = dayNumber(calendar, calendar.Today) * 1440 + time;
  for (const raw of Object.values(asRecord(collection))) {
    if (!isRecord(raw)) continue;
    const due = raw.DueAt;
    const dueDate = isRecord(due) ? text(due.Date) : text(due);
    const dueTime = isRecord(due) ? parseClock(due.Time) ?? 0 : parseClock(due) ?? 0;
    const date = dueDate ? parseDate(calendar, dueDate, calendar.Today) : null;
    if (date && dayNumber(calendar, date) * 1440 + dueTime <= now) raw.Due = true;
  }
}

function actorView(raw: unknown): MutableRecord {
  const actor = clone(asRecord(raw));
  delete actor.Image;
  delete actor.Is_present;
  const physiology = asRecord(actor.Physiology);
  delete physiology.LastPhysAt;
  for (const need of ['Hunger', 'Thirst', 'Bladder']) {
    if (typeof physiology[need] === 'number') physiology[need] = Math.round(Number(physiology[need]) * 10) / 10;
  }
  if (isRecord(physiology.Reproductive) && typeof physiology.Reproductive.SemenMl === 'number') {
    physiology.Reproductive.SemenMl = Math.round(Number(physiology.Reproductive.SemenMl));
  }
  if (!['pending'].includes(lower(tupleValue(actor.Starting_weapon_status)))) {
    delete actor.Starting_weapon_request;
    delete actor.Starting_weapon_status;
  }
  if (!hasContent(actor.Real_estate)) delete actor.Real_estate;
  for (const key of ['Buffs', 'Quests', 'Skills', 'Inventory', 'Equipment']) if (isRecord(actor[key]) && !Object.keys(actor[key] as MutableRecord).length) delete actor[key];
  return plainValues(actor);
}

/**
 * Current 1.9 projection: what the model needs to write the next turn, and
 * nothing the system keeps for itself. Filtering stays disabled: every
 * persistent record is delivered, without archives, versions or counters.
 */
export function buildPromptView(input: unknown, _options: BuildPromptViewOptions = {}): PreparedProjection {
  const state = normalizeState(input);
  const world = state.World as unknown as MutableRecord;
  const narrative = state.Narrative;
  const scene: MutableRecord = { Focus: clone(narrative.Scene.Focus) };
  if (narrative.Scene.HPH !== undefined) scene.HPH = clone(narrative.Scene.HPH);
  const mainchar = actorView(state.Mainchar);
  markDue(mainchar.Quests, state);
  const notes = clone(asRecord(narrative.GM_Notes.Active));
  markDue(notes, state);
  const view: PromptView = {
    World: { Date: tupleValue(world.Date), Time: tupleValue(world.Time), Location: tupleValue(world.Location), Weather: tupleValue(world.Weather) },
    World_Calc: { Factions: clone(state.World_Calc.Factions), Locations: clone(state.World_Calc.Locations), Events: clone(state.World_Calc.Events) },
    Mainchar: mainchar,
    Familiar: Object.fromEntries(Object.entries(asRecord(state.Familiar)).map(([id, member]) => [id, actorView(member)])),
    Narrative: {
      NextNpcId: narrative.NextNpcId,
      Scene: scene,
      NPCs: clone(narrative.NPCs),
      Relationships: clone(narrative.Relationships),
      GM_Notes: { Active: notes },
    },
  };
  return { state, view };
}

/** Filtering is temporarily disabled so MODEL_STATE receives every persistent record. */
function buildUnfilteredPromptView(normalized: FFMVUState, options: BuildPromptViewOptions): PreparedProjection {
  const prepared = buildModernPromptView(normalized, options);
  const { state, view } = prepared;
  const narrative = state.Narrative;
  const viewNarrative = asRecord(view.Narrative);
  const meta = asRecord(view.ProjectionMeta);

  view.World_Calc = clone(state.World_Calc);
  view.Familiar = clone(state.Familiar);
  viewNarrative.NPCs = clone(narrative.NPCs);
  viewNarrative.Relationships = clone(narrative.Relationships);
  viewNarrative.GM_Notes = clone(narrative.GM_Notes);
  viewNarrative.WorldSim = clone(narrative.WorldSim);

  meta.FilteringDisabled = true;
  meta.FamiliarColdCount = 0;
  meta.NPCColdCount = 0;
  meta.RelationshipProjectedCount = Object.keys(asRecord(narrative.Relationships)).length;
  meta.WorldSimThreadProjectedCount = Object.keys(asRecord(narrative.WorldSim.Threads)).length;
  meta.WorldSimPressureProjectedCount = Object.keys(asRecord(narrative.WorldSim.Pressures)).length;
  meta.WorldSimColdCount = 0;
  delete meta.NPCIndex;
  delete meta.FamiliarIndex;
  delete meta.GMNotesIndex;

  return prepared;
}

/** Frozen v1.5.8 projection, retained so historic commits replay byte-for-byte. */
export function buildPromptViewV158(input: unknown, options: BuildPromptViewOptions = {}): PreparedProjection {
  const state = normalizeStateV158(input) as unknown as FFMVUState;
  const selected = selectActors(state);
  const { narrative, scene, turn, context } = selected;
  const legacyNarrative = narrative as unknown as MutableRecord;
  const chekhov = asRecord(legacyNarrative.Chekhov);
  const auditEvery = Number(chekhov.AuditEvery) || 8;
  const auditDue = turn - (Number(chekhov.LastAuditTurn) || 0) >= auditEvery;
  const chekhovCandidates = pickCandidates(chekhov.Active, context, 8, 2);
  const noteCandidates = pickCandidates(narrative.GM_Notes.Active, context, 6, 1);
  const threadCandidates = pickCandidates(narrative.WorldSim.Threads, context, 6, 1);
  const pressureCandidates = pickCandidates(narrative.WorldSim.Pressures, context, 6, 1);
  const view = makeBaseView(state, selected, noteCandidates, threadCandidates, pressureCandidates);
  const viewNarrative = asRecord(view.Narrative);
  viewNarrative.Chekhov = { Active: chekhovCandidates, AuditEvery: auditEvery, LastAuditTurn: Number(chekhov.LastAuditTurn) || 0 };
  const meta = asRecord(view.ProjectionMeta);
  meta.ChekhovAuditDue = auditDue;
  meta.ChekhovActiveCount = Object.keys(asRecord(chekhov.Active)).length;
  meta.ChekhovArchiveCount = Object.keys(asRecord(chekhov.Archive)).length;
  if (auditDue || scene.Changed) addIndexes(view, state, selected, true, chekhov.Active);
  if (options.consumeAudit) {
    if (auditDue) chekhov.LastAuditTurn = turn;
    narrative.Scene.Changed = false;
  }
  return { state, view };
}
