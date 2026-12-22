import type { JsonPatchOperation } from '../json-patch.js';
import type { FFMVUState, MutableRecord } from '../state-schema.js';
/**
 * Schema 1.9: one fact, one place, and the system keeps what follows from time.
 * See docs/design/STATE_1.9.md for every field: what it was, what it is, why.
 */
/** Hourly need rates of the preset, awake and asleep. Rates.<Need> overrides awake, Rates.<Need>Sleep asleep. */
export declare const DEFAULT_RATES: {
    readonly Hunger: 0.25;
    readonly HungerSleep: 0.12;
    readonly Thirst: 0.45;
    readonly ThirstSleep: 0.2;
    readonly Bladder: 0.85;
    readonly BladderSleep: 0.575;
    /** Share of maximum SP restored per hour of rest. */
    readonly Stamina: 0.15;
};
export declare const RATE_FIELDS: readonly ["Hunger", "HungerSleep", "Thirst", "ThirstSleep", "Bladder", "BladderSleep", "Stamina", "SemenMl"];
/** Old free-text key for the whole scene from schemas before 1.9. */
export declare const SCENE_FOCUS_KEY = "\u0441\u0446\u0435\u043D\u0430";
/** Ids of NPCs and familiars: the keys of Scene.Focus that mean "this person is here". */
export declare function actorIds(state: FFMVUState): Set<string>;
export declare function presentIds(state: FFMVUState): string[];
export declare function normalizeRates(value: unknown): MutableRecord | undefined;
/** World.Date as the calendar's display text, and the numbers it stands for. */
export declare function syncCalendar(state: FFMVUState): void;
/**
 * Brings any normalized 1.8 state to 1.9. Idempotent: the chain before it
 * re-adds defaults of older schemas on every call, and this removes them again.
 */
export declare function migrateToV190(state: FFMVUState): void;
export declare function translateRetiredOperations(state: FFMVUState, patch: readonly JsonPatchOperation[]): JsonPatchOperation[];
