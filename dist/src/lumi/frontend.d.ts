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
/** Short human summary of a portable snapshot, for the confirmation step. */
export declare function describeSnapshot(value: PortableSnapshot): string;
/** Parse pasted/dropped text into a portable snapshot, or explain why not. */
export declare function parseSnapshotText(text: string): {
    ok: true;
    snapshot: PortableSnapshot;
} | {
    ok: false;
    reason: string;
};
/** e.g. Андар_Айнзем_ход-7_30_мая.ffmvu.json */
export declare function snapshotFileName(value: PortableSnapshot): string;
export declare function setup(ctx: SpindleFrontendContextLite): () => void;
export {};
