import type { FFMVUState, PromptView } from './state-schema.js';
export interface BuildPromptViewOptions {
    consumeAudit?: boolean;
}
export interface PreparedProjection {
    state: FFMVUState;
    view: PromptView;
}
/** Frozen 1.6 projection for existing journal nodes. */
export declare function buildPromptViewV160(input: unknown, options?: BuildPromptViewOptions): PreparedProjection;
/** Frozen 1.7 projection for existing journal nodes. */
export declare function buildPromptViewV170(input: unknown, options?: BuildPromptViewOptions): PreparedProjection;
/** Frozen 1.8 projection: the 1.7 view over the flat outfits. */
export declare function buildPromptViewV180(input: unknown, options?: BuildPromptViewOptions): PreparedProjection;
/**
 * Current 1.9 projection: what the model needs to write the next turn, and
 * nothing the system keeps for itself. Filtering stays disabled: every
 * persistent record is delivered, without archives, versions or counters.
 */
export declare function buildPromptView(input: unknown, _options?: BuildPromptViewOptions): PreparedProjection;
/** Frozen v1.5.8 projection, retained so historic commits replay byte-for-byte. */
export declare function buildPromptViewV158(input: unknown, options?: BuildPromptViewOptions): PreparedProjection;
