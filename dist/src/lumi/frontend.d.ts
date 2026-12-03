import type { PortableSnapshot } from '../persistence/types.js';
import type { SpindleFrontendContextLite } from './spindle-lite.js';
type NoticeKind = 'info' | 'busy' | 'ok' | 'error';
/** Turn backend reason codes into something a player can act on. */
export declare function humanReason(raw: unknown): string;
/** Player-facing line for backend lifecycle events worth interrupting for. */
export declare function statusMessage(status: Record<string, unknown>): {
    text: string;
    kind: NoticeKind;
} | null;
/** e.g. Андар_Айнзем_ход-7_30_мая.ffmvu.json */
export declare function snapshotFileName(value: PortableSnapshot): string;
export declare function setup(ctx: SpindleFrontendContextLite): () => void;
export {};
