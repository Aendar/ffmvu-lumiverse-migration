import type { MutableRecord } from '../state-schema.js';
export declare const EQUIPMENT_RECONCILIATION_VERSION = "equipment-derived-v1";
export declare const EQUIP_STAT_MAP: Record<string, string>;
export declare const SLOT_LIMITS: Record<string, number>;
export declare const ACCESSORY_SLOTS: Set<string>;
/**
 * The preset speaks of STR, AGI…, so a familiar written by the model often
 * keeps attributes under those names, at times inside a group of their own.
 */
export declare const ATTRIBUTE_SHORT_NAMES: Record<string, readonly string[]>;
/** The attribute as stored, null when the state has none. */
export declare function attributeValue(owner: MutableRecord, key: string): number | null;
export declare function numericValue(owner: MutableRecord, key: string, fallback?: number): number;
export declare function setNumeric(owner: MutableRecord, key: string, value: number): void;
export declare function applyEquipmentItemStatDelta(owner: MutableRecord, item: MutableRecord, direction: 1 | -1): void;
/**
 * The stored core attributes include active equipment stat bonuses in the
 * current FFMVU schema. When model JSONPatch changes Equipment, apply only the
 * aggregate equipment delta to the already-written post-model attributes.
 * This preserves independent model changes to the same core stat while keeping
 * equipment effects identical to typed GUI equip/unequip behavior.
 */
export declare function applyEquipmentAggregateStatDelta(owner: MutableRecord, beforeEquipment: unknown, afterEquipment: unknown): void;
/**
 * Validate the same runtime slot/cap model used by the typed GUI path. Direct
 * model JSONPatch has no unambiguous custody/source semantics for an automatic
 * displacement, so over-cap model equipment is rejected atomically instead of
 * inventing an inventory transfer.
 */
export declare function assertEquipmentCapacity(owner: MutableRecord): void;
export declare const DERIVED_STATS: readonly ["Hp_max", "Mp_max", "Sta_max", "Physical_attack", "Physical_defense", "Magic_attack", "Magic_defense", "Magic_assist"];
export type DerivedStat = typeof DERIVED_STATS[number];
/** What the worn equipment adds directly to each derived stat. */
export declare function equipmentDerivedBonus(owner: MutableRecord): Record<DerivedStat, number>;
/** Derived stats by the rules alone: level, attributes and worn equipment. */
export declare function derivedStats(owner: MutableRecord): Record<DerivedStat, number>;
export declare const CORE_POINT_ATTRIBUTES: readonly ["Strength", "Agility", "Constitution", "Intelligence", "Wisdom"];
export type CorePointAttribute = typeof CORE_POINT_ATTRIBUTES[number];
/**
 * One free core point becomes +1 to an attribute. Derived values move by the
 * difference the point makes, so whatever else they hold (a buff) stays.
 */
export declare function spendCorePoint(owner: MutableRecord, attribute: CorePointAttribute): void;
/**
 * Canonical current derived-stat formula owner. Effects with Mods (buffs,
 * conditions) are added on top, so a bonus survives every recalculation. This runs only while preparing
 * a new explicit transaction; historical replay never calls it.
 */
export declare function recalculateEquipmentDerivedStats(owner: MutableRecord): void;
