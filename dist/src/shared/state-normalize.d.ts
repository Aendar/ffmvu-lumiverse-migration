import type { FFMVUState, LegacyFFMVUState } from './state-schema.js';
export declare function normalizeStateV158(input: unknown): LegacyFFMVUState;
/** Frozen 1.6 normalization, retained exactly for historic replay. */
export declare function normalizeStateV160(input: unknown): FFMVUState;
/** Frozen 1.7 normalization: general physiology is persistent; HPH is geometry only. */
export declare function normalizeStateV170(input: unknown): FFMVUState;
/** Frozen 1.8 normalization: clothes are one flat record per actor, see domain/outfit.ts. */
export declare function normalizeStateV180(input: unknown): FFMVUState;
/** Current 1.9 normalization: the 1.8 state with retired fields folded into their owners, see domain/schema19.ts. */
export declare function normalizeState(input: unknown): FFMVUState;
