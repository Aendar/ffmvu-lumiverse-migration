import { CURRENT_REDUCER_VERSION, LEGACY_REDUCER_VERSION, V160_REDUCER_VERSION, V170_REDUCER_VERSION, V180_REDUCER_VERSION } from './state-schema.js';
import { normalizeState, normalizeStateV158, normalizeStateV160, normalizeStateV170, normalizeStateV180 } from './state-normalize.js';
import { validateState, validateStateV158, validateStateV160, validateStateV170, validateStateV180 } from './state-validate.js';
const UNKNOWN_REDUCER = 'Unknown reducer version: ';
/** The state was written by a newer build than this one (the extension was rolled back). */
export function isUnknownReducerVersion(error) {
    return String(error).includes(UNKNOWN_REDUCER);
}
export class ReducerRegistry {
    implementations = new Map();
    register(implementation) {
        if (this.implementations.has(implementation.version))
            throw new Error('Reducer version already registered: ' + implementation.version);
        this.implementations.set(implementation.version, implementation);
    }
    get(version) {
        const implementation = this.implementations.get(version);
        if (!implementation)
            throw new Error(UNKNOWN_REDUCER + version);
        return implementation;
    }
}
export const legacyReducerV158 = {
    version: LEGACY_REDUCER_VERSION,
    normalize: input => normalizeStateV158(input),
    validate: validateStateV158,
};
/** Frozen 1.6 implementation for existing journal nodes. */
export const reducerV160 = {
    version: V160_REDUCER_VERSION,
    normalize: normalizeStateV160,
    validate: validateStateV160,
};
/** Frozen 1.7 implementation for existing journal nodes. */
export const reducerV170 = {
    version: V170_REDUCER_VERSION,
    normalize: normalizeStateV170,
    validate: validateStateV170,
};
/** Frozen 1.8 implementation for existing journal nodes. */
export const reducerV180 = {
    version: V180_REDUCER_VERSION,
    normalize: normalizeStateV180,
    validate: validateStateV180,
};
export const currentReducerV190 = {
    version: CURRENT_REDUCER_VERSION,
    normalize: normalizeState,
    validate: validateState,
};
export function createReducerRegistry() {
    const registry = new ReducerRegistry();
    registry.register(legacyReducerV158);
    registry.register(reducerV160);
    registry.register(reducerV170);
    registry.register(reducerV180);
    registry.register(currentReducerV190);
    return registry;
}
//# sourceMappingURL=reducer-registry.js.map