import type { FFMVUState, PromptView } from './state-schema.js';
export interface ProjectionImplementation {
    readonly version: string;
    build(state: FFMVUState): PromptView;
}
export declare class ProjectionRegistry {
    private readonly implementations;
    register(implementation: ProjectionImplementation): void;
    get(version: string): ProjectionImplementation;
}
export declare const legacyProjectionV158: ProjectionImplementation;
/** Frozen 1.6 projection for existing journal nodes. */
export declare const projectionV160: ProjectionImplementation;
/** Frozen 1.7 projection for existing journal nodes. */
export declare const projectionV170: ProjectionImplementation;
/** Frozen 1.8 projection for existing journal nodes. */
export declare const projectionV180: ProjectionImplementation;
export declare const currentProjectionV190: ProjectionImplementation;
export declare function createProjectionRegistry(): ProjectionRegistry;
