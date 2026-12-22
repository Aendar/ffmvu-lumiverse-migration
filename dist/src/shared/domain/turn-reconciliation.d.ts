import type { JsonPatchOperation } from '../json-patch.js';
import type { FFMVUState } from '../state-schema.js';
export declare const TURN_RECONCILIATION_VERSION = "turn-reconciliation-v1";
export declare function reconcileTurn(before: FFMVUState, afterModel: FFMVUState, patch: readonly JsonPatchOperation[]): FFMVUState;
