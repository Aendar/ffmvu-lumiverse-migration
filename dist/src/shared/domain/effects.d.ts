import type { MutableRecord } from '../state-schema.js';
/**
 * Effects, schema 1.9. A buff or a condition that changes a number carries
 * `Mods`, written once by the model when the effect begins:
 *
 *   "vynoslivost": { Name: "Выносливость", Description: "…", Mods: { Sta_max: 10 } }
 *   "kremnevka":   { Name: "Кремнёвка", Mods: { SemenMl: "x1.5", Thirst: 0.5 }, Until: { Date: "…", Time: "18:00" } }
 *
 * A number adds to the stat (or, for a rate, per hour); "x1.5" multiplies a
 * rate. The system counts them while the effect lasts, so a bonus no longer
 * disappears when equipment is recalculated, and a dated effect ends by itself.
 */
export declare const STAT_MOD_KEYS: readonly ["Hp_max", "Mp_max", "Sta_max", "Physical_attack", "Physical_defense", "Magic_attack", "Magic_defense", "Magic_assist"];
export declare const RATE_KEYS: readonly ["Hunger", "Thirst", "Bladder", "SemenMl", "Stamina"];
export type StatModKey = typeof STAT_MOD_KEYS[number];
export type RateKey = typeof RATE_KEYS[number];
export interface RateMod {
    add: number;
    times: number;
}
/** What the active effects add to each derived stat. */
export declare function effectStatBonus(owner: MutableRecord): Record<StatModKey, number>;
/** How the active effects change each rate: an addition per hour and a multiplier. */
export declare function effectRateMods(owner: MutableRecord): Record<RateKey, RateMod>;
/** Keep only Mods the system understands; anything else stays free text elsewhere. */
export declare function normalizeMods(value: unknown): MutableRecord | undefined;
