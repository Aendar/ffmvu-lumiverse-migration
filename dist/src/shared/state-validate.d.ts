import type { FFMVUState, LegacyFFMVUState } from './state-schema.js';
/** Exact legacy structural validation used when replaying 1.5.8 commits. */
export declare function validateStateV158(state: unknown): string[];
/** Frozen 1.6 validation, retained exactly for historic replay. */
export declare function validateStateV160(state: unknown): string[];
/** Frozen 1.7 validation, retained exactly for historic replay. */
export declare function validateStateV170(state: unknown): string[];
/** Frozen 1.8 validation, retained exactly for historic replay. */
export declare function validateStateV180(state: unknown): string[];
/** Current 1.9 validation. Normalization folds retired state before validation. */
export declare function validateState(state: unknown): string[];
export declare function assertValidState(state: unknown): asserts state is FFMVUState;
export declare function assertValidStateV158(state: unknown): asserts state is LegacyFFMVUState;
