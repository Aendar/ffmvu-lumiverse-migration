import type { JsonPatchOperation } from './json-patch.js';
import type { FFMVUState, MutableRecord, PromptView } from './state-schema.js';
import { CURRENT_REDUCER_VERSION, LEGACY_REDUCER_VERSION, V160_REDUCER_VERSION } from './state-schema.js';
import { asRecord } from './domain/value-utils.js';

/** v1.6+ has no audit subsystem: only clear the one-turn scene-change cache. */
export function computeProjectionConsumptionPatch(state: FFMVUState, _nextProjection: PromptView): JsonPatchOperation[] {
  if (state.Narrative.Scene.Changed === false) return [];
  return [{ op: 'replace', path: '/Narrative/Scene/Changed', value: false }];
}

/** Frozen 1.5.8 behavior for historic commits. */
export function computeProjectionConsumptionPatchV158(state: FFMVUState, nextProjection: PromptView): JsonPatchOperation[] {
  const operations: JsonPatchOperation[] = [];
  const meta = asRecord(nextProjection.ProjectionMeta);
  const narrative = state.Narrative as unknown as MutableRecord;
  const chekhov = asRecord(narrative.Chekhov);
  if (meta.ChekhovAuditDue === true && Number(chekhov.LastAuditTurn) !== state.Narrative.Turn) {
    operations.push({ op: 'replace', path: '/Narrative/Chekhov/LastAuditTurn', value: state.Narrative.Turn });
  }
  if (state.Narrative.Scene.Changed !== false) operations.push({ op: 'replace', path: '/Narrative/Scene/Changed', value: false });
  return operations;
}

export function computeProjectionConsumptionPatchForReducer(
  reducerVersion: string,
  state: FFMVUState,
  nextProjection: PromptView,
): JsonPatchOperation[] {
  if (reducerVersion === LEGACY_REDUCER_VERSION) return computeProjectionConsumptionPatchV158(state, nextProjection);
  if (reducerVersion === V160_REDUCER_VERSION) return computeProjectionConsumptionPatch(state, nextProjection);
  // 1.9 has no scene-change cache to consume.
  if (reducerVersion === CURRENT_REDUCER_VERSION) return [];
  return computeProjectionConsumptionPatch(state, nextProjection);
}
