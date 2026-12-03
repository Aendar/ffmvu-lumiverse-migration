import type { PortableSnapshot } from '../persistence/types.js';
import type { SpindleFrontendContextLite } from './spindle-lite.js';
/** Turn backend reason codes into something a player can act on. */
export declare function humanReason(raw: unknown): string;
/** e.g. Андар_Айнзем_ход-7_30_мая.ffmvu.json */
export declare function snapshotFileName(value: PortableSnapshot): string;
export declare function setup(ctx: SpindleFrontendContextLite): () => void;
