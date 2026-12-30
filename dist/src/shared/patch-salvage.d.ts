/**
 * Applying a model patch without letting one bad operation sink the turn.
 *
 * A model patch used to be all or nothing: one `replace` of a field that is
 * not there, one write the model may not make, and every other change of the
 * reply was thrown away. The state then lagged behind the story, the model's
 * next patch leaned on what it believed had happened, failed as well, and
 * the chat stopped updating for good.
 *
 * Now each operation stands on its own. What cannot be applied, is not
 * allowed, or leaves the state invalid is skipped and reported; everything
 * else is committed. Two harmless slips are corrected instead of skipped:
 * `replace` of a missing field becomes `add` when its parent exists, and
 * `remove` of a missing field is a no-op.
 */
import { type JsonPatchOperation } from './json-patch.js';
import { type ModelPatchAuthorizationView } from './patch-policy.js';
import type { FFMVUState } from './state-schema.js';
export interface SkippedOperation {
    index: number;
    op: string;
    path: string;
    /** `noop`: nothing to do (removing what is already gone); `error`: the change was lost. */
    kind: 'noop' | 'error';
    reason: string;
}
export interface SalvagedPatch {
    /** Operations as committed, in canonical form. */
    canonicalPatch: JsonPatchOperation[];
    /** State after the committed operations, normalized and valid. */
    state: FFMVUState;
    skipped: SkippedOperation[];
}
interface Reducer {
    normalize(state: unknown): FFMVUState;
    validate(state: FFMVUState): string[];
}
export declare function salvageModelPatch(base: FFMVUState, patch: readonly JsonPatchOperation[], authorization: ModelPatchAuthorizationView, reducer: Reducer): SalvagedPatch;
export {};
