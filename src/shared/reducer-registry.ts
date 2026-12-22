import type { FFMVUState } from './state-schema.js';
import { CURRENT_REDUCER_VERSION, LEGACY_REDUCER_VERSION, V160_REDUCER_VERSION, V170_REDUCER_VERSION, V180_REDUCER_VERSION } from './state-schema.js';
import { normalizeState, normalizeStateV158, normalizeStateV160, normalizeStateV170, normalizeStateV180 } from './state-normalize.js';
import { validateState, validateStateV158, validateStateV160, validateStateV170, validateStateV180 } from './state-validate.js';

export interface ReducerImplementation {
  readonly version: string;
  normalize(input: unknown): FFMVUState;
  validate(state: unknown): string[];
}

const UNKNOWN_REDUCER = 'Unknown reducer version: ';

/** The state was written by a newer build than this one (the extension was rolled back). */
export function isUnknownReducerVersion(error: unknown): boolean {
  return String(error).includes(UNKNOWN_REDUCER);
}

export class ReducerRegistry {
  private readonly implementations = new Map<string, ReducerImplementation>();

  register(implementation: ReducerImplementation): void {
    if (this.implementations.has(implementation.version)) throw new Error('Reducer version already registered: ' + implementation.version);
    this.implementations.set(implementation.version, implementation);
  }

  get(version: string): ReducerImplementation {
    const implementation = this.implementations.get(version);
    if (!implementation) throw new Error(UNKNOWN_REDUCER + version);
    return implementation;
  }
}

export const legacyReducerV158: ReducerImplementation = {
  version: LEGACY_REDUCER_VERSION,
  normalize: input => normalizeStateV158(input) as unknown as FFMVUState,
  validate: validateStateV158,
};

/** Frozen 1.6 implementation for existing journal nodes. */
export const reducerV160: ReducerImplementation = {
  version: V160_REDUCER_VERSION,
  normalize: normalizeStateV160,
  validate: validateStateV160,
};

/** Frozen 1.7 implementation for existing journal nodes. */
export const reducerV170: ReducerImplementation = {
  version: V170_REDUCER_VERSION,
  normalize: normalizeStateV170,
  validate: validateStateV170,
};

/** Frozen 1.8 implementation for existing journal nodes. */
export const reducerV180: ReducerImplementation = {
  version: V180_REDUCER_VERSION,
  normalize: normalizeStateV180,
  validate: validateStateV180,
};

export const currentReducerV190: ReducerImplementation = {
  version: CURRENT_REDUCER_VERSION,
  normalize: normalizeState,
  validate: validateState,
};

export function createReducerRegistry(): ReducerRegistry {
  const registry = new ReducerRegistry();
  registry.register(legacyReducerV158);
  registry.register(reducerV160);
  registry.register(reducerV170);
  registry.register(reducerV180);
  registry.register(currentReducerV190);
  return registry;
}
