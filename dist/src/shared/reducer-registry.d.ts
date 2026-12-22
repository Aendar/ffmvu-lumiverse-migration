import type { FFMVUState } from './state-schema.js';
export interface ReducerImplementation {
    readonly version: string;
    normalize(input: unknown): FFMVUState;
    validate(state: unknown): string[];
}
/** The state was written by a newer build than this one (the extension was rolled back). */
export declare function isUnknownReducerVersion(error: unknown): boolean;
export declare class ReducerRegistry {
    private readonly implementations;
    register(implementation: ReducerImplementation): void;
    get(version: string): ReducerImplementation;
}
export declare const legacyReducerV158: ReducerImplementation;
/** Frozen 1.6 implementation for existing journal nodes. */
export declare const reducerV160: ReducerImplementation;
/** Frozen 1.7 implementation for existing journal nodes. */
export declare const reducerV170: ReducerImplementation;
/** Frozen 1.8 implementation for existing journal nodes. */
export declare const reducerV180: ReducerImplementation;
export declare const currentReducerV190: ReducerImplementation;
export declare function createReducerRegistry(): ReducerRegistry;
