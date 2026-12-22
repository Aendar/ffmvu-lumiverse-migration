import { CURRENT_PROJECTION_VERSION, LEGACY_PROJECTION_VERSION, V160_PROJECTION_VERSION, V170_PROJECTION_VERSION, V180_PROJECTION_VERSION } from './state-schema.js';
import { buildPromptView, buildPromptViewV158, buildPromptViewV160, buildPromptViewV170, buildPromptViewV180 } from './projection.js';
export class ProjectionRegistry {
    implementations = new Map();
    register(implementation) {
        if (this.implementations.has(implementation.version))
            throw new Error('Projection version already registered: ' + implementation.version);
        this.implementations.set(implementation.version, implementation);
    }
    get(version) {
        const implementation = this.implementations.get(version);
        if (!implementation)
            throw new Error('Unknown projection version: ' + version);
        return implementation;
    }
}
export const legacyProjectionV158 = {
    version: LEGACY_PROJECTION_VERSION,
    build: state => buildPromptViewV158(state, { consumeAudit: false }).view,
};
/** Frozen 1.6 projection for existing journal nodes. */
export const projectionV160 = {
    version: V160_PROJECTION_VERSION,
    build: state => buildPromptViewV160(state, { consumeAudit: false }).view,
};
/** Frozen 1.7 projection for existing journal nodes. */
export const projectionV170 = {
    version: V170_PROJECTION_VERSION,
    build: state => buildPromptViewV170(state, { consumeAudit: false }).view,
};
/** Frozen 1.8 projection for existing journal nodes. */
export const projectionV180 = {
    version: V180_PROJECTION_VERSION,
    build: state => buildPromptViewV180(state, { consumeAudit: false }).view,
};
export const currentProjectionV190 = {
    version: CURRENT_PROJECTION_VERSION,
    build: state => buildPromptView(state, { consumeAudit: false }).view,
};
export function createProjectionRegistry() {
    const registry = new ProjectionRegistry();
    registry.register(legacyProjectionV158);
    registry.register(projectionV160);
    registry.register(projectionV170);
    registry.register(projectionV180);
    registry.register(currentProjectionV190);
    return registry;
}
//# sourceMappingURL=projection-registry.js.map