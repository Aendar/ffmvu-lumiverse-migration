import { StateService } from '../../src/service/state-service.js';
import { MemoryJsonStorage } from '../../src/persistence/storage-port.js';
import { createProjectionRegistry } from '../../src/shared/projection-registry.js';
import { createReducerRegistry } from '../../src/shared/reducer-registry.js';
import { createDefaultState } from '../../src/shared/state-defaults.js';
import { buildPromptView } from '../../src/shared/projection.js';
import { assertModelPatchAuthorization, buildModelPatchAuthorizationView } from '../../src/shared/patch-policy.js';
import type { JsonPatchOperation } from '../../src/shared/json-patch.js';

let passed = 0;
function assert(value: unknown, message: string): asserts value {
  if (!value) throw new Error('ASSERT: ' + message);
  passed += 1;
}

type State = ReturnType<typeof createDefaultState>;
const authorizationFor = (state: State) => buildModelPatchAuthorizationView(buildPromptView(state).view);

function allowed(state: State, patch: JsonPatchOperation[], message: string): void {
  assertModelPatchAuthorization(state, patch, authorizationFor(state));
  assert(true, message);
}

function denied(state: State, patch: JsonPatchOperation[], expected: string, message: string): void {
  let error: unknown = null;
  try { assertModelPatchAuthorization(state, patch, authorizationFor(state)); } catch (caught) { error = caught; }
  assert(String(error).includes(expected), message + ': ' + String(error));
}

async function main(): Promise<void> {
  const base = createDefaultState();
  base.Narrative.NPCs.npc_0001 = { ID: 'npc_0001', DisplayName: 'Эйлис' };
  base.Narrative.NextNpcId = 2;

  // Same-patch follow-ups on entities created earlier in that patch.
  allowed(base, [
    { op: 'add', path: '/Narrative/NPCs/npc_0002', value: { ID: 'npc_0002', DisplayName: 'Страж' } },
    { op: 'add', path: '/Narrative/NPCs/npc_0002/Location', value: 'двор' },
    { op: 'replace', path: '/Narrative/NPCs/npc_0002/DisplayName', value: 'Старый страж' },
    { op: 'replace', path: '/Narrative/NextNpcId', value: 3 },
  ], 'new NPC may be filled in by later ops of the same patch');

  allowed(base, [
    { op: 'add', path: '/Narrative/GM_Notes/Active/note_rain', value: { Subject: 'Дождь' } },
    { op: 'add', path: '/Narrative/GM_Notes/Active/note_rain/Status', value: 'active' },
  ], 'new GM note may be edited later in the same patch');

  allowed(base, [
    { op: 'add', path: '/Familiar/npc_0001', value: { ID: 'npc_0001', DisplayName: 'Эйлис' } },
    { op: 'add', path: '/Familiar/npc_0001/Affection', value: 40 },
  ], 'freshly promoted Familiar may be filled in by later ops');

  // Guards that must still hold.
  denied(base, [
    { op: 'add', path: '/Narrative/NPCs/npc_0002/Location', value: 'двор' },
    { op: 'add', path: '/Narrative/NPCs/npc_0002', value: { ID: 'npc_0002' } },
    { op: 'replace', path: '/Narrative/NextNpcId', value: 3 },
  ], 'must be one exact add at entity root', 'a field write before the entity exists is still rejected');

  // 1.9: the system advances NextNpcId itself, so a new NPC no longer needs the write...
  allowed(base, [
    { op: 'add', path: '/Narrative/NPCs/npc_0002', value: { ID: 'npc_0002' } },
    { op: 'add', path: '/Narrative/NPCs/npc_0002/Location', value: 'двор' },
  ], 'new NPC without a NextNpcId write is allowed; the system advances it');
  // ...but a wrong one is still refused, and the id must still come from NextNpcId.
  denied(base, [
    { op: 'add', path: '/Narrative/NPCs/npc_0002', value: { ID: 'npc_0002' } },
    { op: 'replace', path: '/Narrative/NextNpcId', value: 5 },
  ], 'must advance Narrative.NextNpcId atomically', 'a wrong NextNpcId write is still rejected');
  denied(base, [
    { op: 'add', path: '/Narrative/NPCs/npc_0007', value: { ID: 'npc_0007' } },
  ], 'must allocate contiguously from NextNpcId', 'new NPC id must still come from NextNpcId');

  denied(base, [
    { op: 'add', path: '/Narrative/NPCs/npc_0003', value: { ID: 'npc_0003' } },
    { op: 'replace', path: '/Narrative/NextNpcId', value: 3 },
  ], 'allocate contiguously', 'new NPC ids still allocate contiguously');

  // End to end: the model commit applies and lands the follow-up value.
  const storage = new MemoryJsonStorage();
  const service = new StateService(storage, createReducerRegistry(), createProjectionRegistry());
  const scope = { userId: 'u', chatId: 'followup' };
  const genesis = await service.createGenesis(scope, { state: base });
  const frozen = await service.getProjectionForNode(scope, genesis.nodeId);
  const finalize = (patch: JsonPatchOperation[], id: string) => service.finalizeModelAttempt(scope, {
    expectedParentNodeId: genesis.nodeId,
    expectedParentStateHash: genesis.stateHash,
    patch,
    authorization: buildModelPatchAuthorizationView(frozen.view),
    projectionVersion: frozen.projectionVersion,
    promptProtocolVersion: frozen.promptProtocolVersion,
    anchor: { messageId: id + '-m', variantId: id + '-v', generationId: id + '-g', attemptId: id + '-a', messageRole: 'assistant', lineageAnchorId: id + '-v' },
    requestId: id,
  });

  const result = await finalize([
    { op: 'add', path: '/Narrative/NPCs/npc_0002', value: { ID: 'npc_0002', DisplayName: 'Страж' } },
    { op: 'add', path: '/Narrative/NPCs/npc_0002/Location', value: 'двор' },
    { op: 'replace', path: '/Narrative/NextNpcId', value: 3 },
  ], 'e2e');
  assert(result.status === 'committed', 'follow-up patch commits');
  assert((result.state.Narrative.NPCs.npc_0002 as Record<string, unknown>)?.Location === 'двор', 'follow-up value is in the committed state');

  // Since 30.12.2026 the bad write is skipped, the rest of the patch still lands.
  const orphan = await finalize([{ op: 'add', path: '/Narrative/NPCs/npc_0002/Location', value: 'двор' }, { op: 'replace', path: '/World/Weather/0', value: 'Туман' }], 'e2e-bad');
  assert(orphan.skippedOperations.some(item => item.kind === 'error' && item.path === '/Narrative/NPCs/npc_0002/Location') && !orphan.state.Narrative.NPCs.npc_0002, 'orphan field write is still refused at commit time');
  assert(orphan.state.World.Weather[0] === 'Туман', 'and the rest of that patch is committed');

  console.log(`phase13 same-patch follow-up checks passed: ${passed}`);
}

main().catch(error => { console.error(error); throw error; });
