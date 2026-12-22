import type { FFMVUState, PromptView } from './state-schema.js';
import { CURRENT_PROJECTION_VERSION, LEGACY_PROJECTION_VERSION, V160_PROJECTION_VERSION, V170_PROJECTION_VERSION, V180_PROJECTION_VERSION } from './state-schema.js';
import { buildPromptView, buildPromptViewV158, buildPromptViewV160, buildPromptViewV170, buildPromptViewV180 } from './projection.js';

export interface ProjectionImplementation {
  readonly version: string;
  build(state: FFMVUState): PromptView;
}

export class ProjectionRegistry {
  private readonly implementations = new Map<string, ProjectionImplementation>();

  register(implementation: ProjectionImplementation): void {
    if (this.implementations.has(implementation.version)) throw new Error('Projection version already registered: ' + implementation.version);
    this.implementations.set(implementation.version, implementation);
  }

  get(version: string): ProjectionImplementation {
    const implementation = this.implementations.get(version);
    if (!implementation) throw new Error('Unknown projection version: ' + version);
    return implementation;
  }
}

export const legacyProjectionV158: ProjectionImplementation = {
  version: LEGACY_PROJECTION_VERSION,
  build: state => buildPromptViewV158(state, { consumeAudit: false }).view,
};

/** Frozen 1.6 projection for existing journal nodes. */
export const projectionV160: ProjectionImplementation = {
  version: V160_PROJECTION_VERSION,
  build: state => buildPromptViewV160(state, { consumeAudit: false }).view,
};

/** Frozen 1.7 projection for existing journal nodes. */
export const projectionV170: ProjectionImplementation = {
  version: V170_PROJECTION_VERSION,
  build: state => buildPromptViewV170(state, { consumeAudit: false }).view,
};

/** Frozen 1.8 projection for existing journal nodes. */
export const projectionV180: ProjectionImplementation = {
  version: V180_PROJECTION_VERSION,
  build: state => buildPromptViewV180(state, { consumeAudit: false }).view,
};

export const currentProjectionV190: ProjectionImplementation = {
  version: CURRENT_PROJECTION_VERSION,
  build: state => buildPromptView(state, { consumeAudit: false }).view,
};

export function createProjectionRegistry(): ProjectionRegistry {
  const registry = new ProjectionRegistry();
  registry.register(legacyProjectionV158);
  registry.register(projectionV160);
  registry.register(projectionV170);
  registry.register(projectionV180);
  registry.register(currentProjectionV190);
  return registry;
}
