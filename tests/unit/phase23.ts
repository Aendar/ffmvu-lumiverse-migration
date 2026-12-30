import { StateService } from '../../src/service/state-service.js';
import { MemoryJsonStorage } from '../../src/persistence/storage-port.js';
import { createProjectionRegistry } from '../../src/shared/projection-registry.js';
import { createReducerRegistry } from '../../src/shared/reducer-registry.js';
import { createDefaultState } from '../../src/shared/state-defaults.js';
import { buildModelPatchAuthorizationView } from '../../src/shared/patch-policy.js';
import type { JsonPatchOperation } from '../../src/shared/json-patch.js';

// One bad operation no longer sinks a turn, and so no longer stops the chat from updating.

let passed = 0;
function assert(value: unknown, message: string): asserts value {
  if (!value) throw new Error('ASSERT: ' + message);
  passed += 1;
}
const any = (value: unknown): any => value;

const service = new StateService(new MemoryJsonStorage(), createReducerRegistry(), createProjectionRegistry());
const scope = { userId: 'u', chatId: 'salvage' };
const start = createDefaultState() as any;
start.Mainchar.Inventory = { rope: { Name: 'Верёвка', Qty: 1 } };
let head = await service.createGenesis(scope, { state: start });
let turns = 0;

async function turn(patch: JsonPatchOperation[]) {
  const projection = await service.getProjectionForNode(scope, head.nodeId);
  turns += 1;
  const result = await service.finalizeModelAttempt(scope, {
    expectedParentNodeId: head.nodeId, expectedParentStateHash: head.stateHash, patch,
    authorization: buildModelPatchAuthorizationView(projection.view),
    projectionVersion: projection.projectionVersion, promptProtocolVersion: projection.promptProtocolVersion,
    anchor: { variantId: 'v' + turns, attemptId: 'a' + turns, lineageAnchorId: 'v' + turns }, requestId: 'r' + turns,
  });
  head = result;
  return result;
}
const lost = (result: { skippedOperations: Array<{ kind: string; path: string }> }) => result.skippedOperations.filter(item => item.kind === 'error').map(item => item.path);

// A turn where one operation is wrong: the rest lands.
let result = await turn([
  { op: 'replace', path: '/World/Weather/0', value: 'Ливень' },
  { op: 'add', path: '/Mainchar/Inventory/lamp', value: { Name: 'Фонарь', Qty: 1 } },
  { op: 'replace', path: '/Mainchar/Inventory/ghost/Qty', value: 3 },
  { op: 'replace', path: '/Mainchar/Inventory/rope/Qty', value: 2 },
]);
assert(result.status === 'committed', 'a patch with one bad operation is committed');
assert(any(result.state).World.Weather[0] === 'Ливень' && any(result.state).Mainchar.Inventory.lamp && any(result.state).Mainchar.Inventory.rope.Qty === 2, 'every good operation is in the state');
assert(lost(result).join() === '/Mainchar/Inventory/ghost/Qty', 'only the bad one is skipped and named');

// The next turn builds on the last one: this is what used to fail forever.
result = await turn([
  { op: 'replace', path: '/Mainchar/Inventory/lamp/Qty', value: 2 },
  { op: 'remove', path: '/Mainchar/Inventory/ghost' },
  { op: 'replace', path: '/World/Weather/0', value: 'Ясно' },
]);
assert(any(result.state).Mainchar.Inventory.lamp.Qty === 2 && any(result.state).World.Weather[0] === 'Ясно', 'the next turn applies on top of the salvaged one');
assert(!lost(result).length && result.skippedOperations.some(item => item.kind === 'noop'), 'removing what is not there is no error');

// replace of a missing field under an existing record is an add.
result = await turn([{ op: 'replace', path: '/Mainchar/Inventory/knife', value: { Name: 'Нож', Qty: 1 } }]);
assert(any(result.state).Mainchar.Inventory.knife?.Name === 'Нож' && !result.skippedOperations.length, 'replace of a missing key under an existing parent is taken as add');

// What the model may not do is skipped, not the turn.
const turn0 = Number(any(head.state).Narrative.Turn);
result = await turn([
  { op: 'replace', path: '/Narrative/Turn', value: turn0 + 5 },
  { op: 'move', path: '/Mainchar/Inventory/k2', from: '/Mainchar/Inventory/knife' } as JsonPatchOperation,
  { op: 'add', path: '/ProjectionMeta/x', value: 1 },
  { op: 'replace', path: '/World/Weather/0', value: 'Снег' },
]);
assert(any(result.state).World.Weather[0] === 'Снег' && lost(result).join() === '/Mainchar/Inventory/k2,/ProjectionMeta/x', 'forbidden writes are skipped one by one');
assert(Number(any(result.state).Narrative.Turn) === turn0 + 1, 'a wrong Turn does not stop the system advancing it');
assert(any(result.state).Mainchar.Inventory.knife && !any(result.state).Mainchar.Inventory.k2, 'a forbidden move changes nothing');

// An operation that leaves the state invalid is left out; the rest stays.
result = await turn([
  { op: 'add', path: '/Narrative/Relationships/bad', value: { A: '', B: 'player' } },
  { op: 'replace', path: '/World/Weather/0', value: 'Туман' },
]);
assert(any(result.state).World.Weather[0] === 'Туман' && !any(result.state).Narrative.Relationships?.bad, 'an operation that breaks validation is skipped');
assert(lost(result).join() === '/Narrative/Relationships/bad', 'and named');

// A whole new NPC with a wrong id is refused together with its follow-ups.
const next = Number(any(head.state).Narrative.NextNpcId);
const wrong = 'npc_' + String(next + 5).padStart(4, '0');
const right = 'npc_' + String(next).padStart(4, '0');
result = await turn([
  { op: 'add', path: '/Narrative/NPCs/' + wrong, value: { ID: wrong, DisplayName: 'Чужак' } },
  { op: 'add', path: '/Narrative/NPCs/' + wrong + '/Location', value: 'двор' },
  { op: 'add', path: '/Narrative/NPCs/' + right, value: { ID: right, DisplayName: 'Мира' } },
]);
assert(!any(result.state).Narrative.NPCs[wrong] && any(result.state).Narrative.NPCs[right]?.DisplayName === 'Мира', 'a misnumbered NPC is left out, a right one is added');

// A clean patch is untouched.
result = await turn([{ op: 'replace', path: '/World/Weather/0', value: 'Ветер' }]);
assert(result.status === 'committed' && !result.skippedOperations.length, 'a clean patch reports nothing');

// The committed patch replays to the same state.
const replayed = await service.materializer.materialize(scope, head.nodeId);
assert(replayed.stateHash === head.stateHash, 'the journal replays salvaged commits exactly');

console.log('phase23 patch salvage checks passed: ' + passed);
