import { type PortableSnapshot } from '../persistence/types.js';
export interface SnapshotFixReport {
    /** The engine accepts the result (or the file as it was). */
    ok: boolean;
    /** The result differs from the file: there is something to write. */
    changed: boolean;
    snapshot?: PortableSnapshot;
    reducerVersion?: string;
    /** What was done, one line each. */
    fixes: string[];
    /** Paths of the edited state that the engine does not keep. */
    dropped: string[];
    /** What needs a human; when present, nothing should be written. */
    problems: string[];
}
export declare class SnapshotParseError extends Error {
}
export declare function parseSnapshotJson(raw: string): {
    value: unknown;
    fixes: string[];
};
/** What is left for a human, in words the owner reads. */
export declare function explainProblem(error: string): string;
/**
 * Load the snapshot the way the panel does: into a new chat, and over the
 * state of an existing one (which also upgrades an older schema). Returns
 * what failed; empty means the engine takes it.
 */
export declare function engineRejects(snapshot: unknown): Promise<string[]>;
export declare function fixSnapshot(input: unknown, jsonFixes?: string[]): Promise<SnapshotFixReport>;
/** Whole path from file text to report. */
export declare function fixSnapshotText(raw: string): Promise<SnapshotFixReport>;
