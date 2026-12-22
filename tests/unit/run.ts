import { createDefaultState } from '../../src/shared/state-defaults.js';
import { normalizeState } from '../../src/shared/state-normalize.js';
import { validateState } from '../../src/shared/state-validate.js';
import { applyJsonPatch, assertModelOperationPolicy, canonicalizeIncomingModelOperation, canonicalizeTupleOperation } from '../../src/shared/json-patch.js';
import { pointerParts } from '../../src/shared/json-pointer.js';
import { buildPromptView, buildPromptViewV180 } from '../../src/shared/projection.js';
import { createProjectionRegistry } from '../../src/shared/projection-registry.js';
import { createReducerRegistry } from '../../src/shared/reducer-registry.js';
import { canonicalStringify, sha256Hex } from '../../src/shared/hashing.js';
import { applyGameStartPayload, normalizeClock } from '../../src/shared/domain/gamestart.js';
import { DiagnosticTraceStore } from '../../src/lumi/diagnostic-trace.js';

let passed = 0;
function assert(condition: unknown, message: string): asserts condition {
  if (!condition) throw new Error('ASSERT: ' + message);
  passed += 1;
}
function equal(actual: unknown, expected: unknown, message: string): void {
  assert(JSON.stringify(actual) === JSON.stringify(expected), `${message}; actual=${JSON.stringify(actual)} expected=${JSON.stringify(expected)}`);
}
function throws(fn: () => unknown, fragment: string, message: string): void {
  let hit = false;
  try { fn(); } catch (error) { hit = String(error).includes(fragment); }
  assert(hit, message);
}

const base = createDefaultState();
equal(validateState(base), [], 'default state validates');

const normalized = normalizeState({
  ...base,
  Mainchar: {
    ...base.Mainchar,
    Outfit: {
      Initialized: true,
      Worn: { Cloak: {} },
      Wardrobe: { Cloak_2: { Name: 'Cloak', Type: 'Clothing', Slot: 'Torso', Layer: 'Outerwear', Color: 'black' } },
    },
  },
  Narrative: {
    ...base.Narrative,
    NPCs: { npc_0004: { Name: 'Evelyn', Aliases: ['Ev'] } },
    NextNpcId: 1,
    Relationships: { user_npc_0004: { Bond: 150, Sparks: -2, Grudge: 250 } },
    Scene: { ...base.Narrative.Scene, PresentNPCs: ['Evelyn'] },
  },
});
equal(normalized.Mainchar.Outfit, { Cloak_2: { Name: 'Cloak (black)', Slot: 'Outerwear', Look: '', Worn: false } }, 'old outfit buckets become one flat record without tombstones');
equal(normalized.Narrative.NextNpcId, 5, 'NextNpcId advanced after highest stable NPC id');
equal(normalized.Narrative.Scene.Focus, { npc_0004: '' }, 'scene alias canonicalized into a Focus line (1.9)');
const rel = normalized.Narrative.Relationships.user_npc_0004 as Record<string, unknown>;
equal([rel.A, rel.B, rel.Bond, rel.Sparks, rel.Grudge], ['player', 'npc_0004', 100, 0, 100], 'relationship inferred/canonicalized/clamped');

const tupleOp = canonicalizeTupleOperation(base, { op: 'replace', path: '/Mainchar/Strength', value: 12 });
equal(tupleOp, { op: 'replace', path: '/Mainchar/Strength/0', value: 12 }, 'scalar tuple replace canonicalized to /0');
const patched = applyJsonPatch(base, [{ op: 'replace', path: '/Mainchar/Strength', value: 12 }]);
equal(patched.Mainchar.Strength, [12, 'Strength'], 'tuple label preserved by patch boundary repair');

const arrayState = createDefaultState();
arrayState.Narrative.Scene.PresentNPCs = ['npc_0001', 'npc_0002'];
const incomingArrayReplace = canonicalizeIncomingModelOperation(arrayState, {
  op: 'replace',
  path: '/Narrative/Scene/PresentNPCs',
  value: ['npc_0002'],
});
equal(incomingArrayReplace, [
  { op: 'remove', path: '/Narrative/Scene/PresentNPCs' },
  { op: 'add', path: '/Narrative/Scene/PresentNPCs', value: ['npc_0002'] },
], 'ordinary two-string array replacement is encoded replay-safe instead of tuple /0 repair');

const incomingTupleReplace = canonicalizeIncomingModelOperation(base, {
  op: 'replace',
  path: '/Mainchar/Strength',
  value: 12,
});
equal(incomingTupleReplace, [{ op: 'replace', path: '/Mainchar/Strength/0', value: 12 }], 'known labeled tuple still canonicalizes scalar replace to /0');

(arrayState.Mainchar.Inventory as any).demo = { Tags: ['alpha', 'beta'] };
throws(
  () => canonicalizeIncomingModelOperation(arrayState, { op: 'replace', path: '/Mainchar/Inventory/demo/Tags', value: ['alpha'] }),
  'AMBIGUOUS_TUPLE_SHAPE',
  'unknown tuple-shaped model path fails closed instead of guessing tuple versus ordinary array',
);
throws(() => pointerParts('/Mainchar/__proto__/x'), 'Unsafe JSON Pointer segment', 'prototype pollution pointer rejected');
throws(() => assertModelOperationPolicy([{ op: 'move', from: '/a', path: '/b' }]), 'Model operation not allowed', 'model move operation rejected');

const auditState = createDefaultState();
auditState.Narrative.Turn = 8;
auditState.Narrative.Scene.Changed = true;
// The scene-change cache is frozen 1.8 behavior; 1.9 has no such cache.
const prepared = buildPromptViewV180(auditState, { consumeAudit: true });
const viewNarrative = prepared.view.Narrative as Record<string, unknown>;
const viewScene = (viewNarrative.Scene as Record<string, unknown>);
equal(viewScene.Changed, true, 'projection sees pre-consumption Scene.Changed');
assert(viewNarrative.Chekhov === undefined, 'v1.6 projection does not expose retired Chekhov state');
equal(prepared.state.Narrative.Scene.Changed, false, 'returned state consumes Scene.Changed');

const projectionRegistry = createProjectionRegistry();
assert(Boolean(projectionRegistry.get('FFMVU-1.5.8')), 'legacy projection registered by explicit version');
assert(Boolean(projectionRegistry.get('FFMVU-1.6.0')), 'frozen v1.6 projection registered by explicit version');
assert(Boolean(projectionRegistry.get('FFMVU-1.7.0')), 'frozen v1.7 projection registered by explicit version');
assert(Boolean(projectionRegistry.get('FFMVU-1.8.0')), 'frozen v1.8 projection registered by explicit version');
assert(Boolean(projectionRegistry.get('FFMVU-1.9.0')), 'current projection registered by explicit version');
equal((buildPromptView(auditState).view.Narrative as Record<string, Record<string, unknown>>).Scene.Changed, undefined, '1.9 projection carries no scene-change cache');
const reducerRegistry = createReducerRegistry();
assert(Boolean(reducerRegistry.get('FFMVU-1.5.8')), 'legacy reducer registered by explicit version');
assert(Boolean(reducerRegistry.get('FFMVU-1.6.0')), 'frozen v1.6 reducer registered by explicit version');
assert(Boolean(reducerRegistry.get('FFMVU-1.7.0')), 'frozen v1.7 reducer registered by explicit version');
assert(Boolean(reducerRegistry.get('FFMVU-1.8.0')), 'frozen v1.8 reducer registered by explicit version');
assert(Boolean(reducerRegistry.get('FFMVU-1.9.0')), 'current reducer registered by explicit version');

assert(normalizeClock('6:07') === '06:07', 'clock normalizes H:MM');
const started = applyGameStartPayload(createDefaultState(), {
  date: 'Day 2', time: '6:07', weather: 'Rain', location: 'Gate', name: 'Player', age: '20', gender: 'M', race: 'Human',
  occupation: 'Adventurer', mental: 'Calm', charisma: 85, level: 1, exp: 0, core: 0, weaponRequest: 'spear',
  stats: { str: 15, agi: 15, con: 15, int: 10, wis: 10 },
});
equal(started.World.Time[0], '06:07', 'GameStart writes normalized clock');
equal(started.Mainchar.Hp_max[0], 71, 'GameStart HP formula parity');
equal(started.Mainchar.Sta_max[0], 126, 'GameStart stamina formula parity');
equal(started.Mainchar.Mp_max[0], 38, 'GameStart MP formula parity');
equal(started.Mainchar.Starting_weapon_status[0], 'pending', 'starting weapon one-shot status parity');
equal(started.Mainchar.Physiology.LastPhysAt, { Date: 'Day 2', Time: '06:07' }, 'GameStart anchors physiology to the canonical world clock');
const eventArousal = normalizeState({ ...base, Mainchar: { ...base.Mainchar, Physiology: { ...base.Mainchar.Physiology, Arousal: 10 } } });
assert(eventArousal.Mainchar.Physiology.Arousal === 9 && validateState(eventArousal).length === 0, 'Arousal=10 is normalized away from persistent state after its event boundary');

const trace = new DiagnosticTraceStore(2);
trace.append('u', { at: '1', kind: 'internal', event: 'a' });
trace.append('u', { at: '2', kind: 'status', phase: 'b' });
trace.append('u', { at: '3', kind: 'internal', event: 'c' });
equal(trace.list('u').map(item => item.at), ['2', '3'], 'diagnostic trace is bounded and keeps newest entries');
const copiedTrace = trace.list('u');
copiedTrace[0].at = 'mutated';
equal(trace.list('u').map(item => item.at), ['2', '3'], 'diagnostic trace reads are defensive copies');
trace.clear('u');
equal(trace.list('u'), [], 'diagnostic trace clear affects diagnostics only');

const canonical = canonicalStringify({ b: 2, a: 1 });
equal(canonical, '{"a":1,"b":2}', 'canonical key ordering stable');
const hash = await sha256Hex(canonical);
equal(hash, '43258cff783fe7036d8a43033f830adfc60ec037382473548ac742b888292777', 'SHA-256 known vector');

console.log(`FFMVU Phase 1A unit checks passed: ${passed}`);
