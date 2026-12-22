import type { MutableRecord } from '../state-schema.js';
import { asRecord, isRecord, text, tupleValue } from './value-utils.js';
import { effectStatBonus } from './effects.js';

export const EQUIPMENT_RECONCILIATION_VERSION = 'equipment-derived-v1';

export const EQUIP_STAT_MAP: Record<string, string> = {
  StrBonus: 'Strength',
  AgiBonus: 'Agility',
  IntBonus: 'Intelligence',
  ConBonus: 'Constitution',
  WisBonus: 'Wisdom',
  ChaBonus: 'Charisma',
};

export const SLOT_LIMITS: Record<string, number> = {
  Hand: 2,
  Body: 1,
  Finger: 2,
  Wrist: 2,
  Ankle: 2,
  Neck: 1,
  Misc: 10,
};

export const ACCESSORY_SLOTS = new Set(['Finger', 'Wrist', 'Ankle', 'Neck']);

/**
 * The preset speaks of STR, AGI…, so a familiar written by the model often
 * keeps attributes under those names, at times inside a group of their own.
 */
export const ATTRIBUTE_SHORT_NAMES: Record<string, readonly string[]> = {
  Strength: ['str'],
  Agility: ['agi'],
  Constitution: ['con'],
  Intelligence: ['int'],
  Wisdom: ['wis'],
  Charisma: ['cha'],
  'Core-points': ['core_points', 'corepoints', 'core points', 'core'],
};

const ATTRIBUTE_GROUP = /^(core[_ -]?)?(attributes?|attrs?|stats?)$/i;

/** Where a number really lives: the usual field, or the short name the model gave it. */
function numberHome(owner: MutableRecord, key: string): [MutableRecord, string] {
  const short = ATTRIBUTE_SHORT_NAMES[key];
  if (!short || owner[key] !== undefined) return [owner, key];
  const groups = Object.entries(owner).filter(([name, value]) => ATTRIBUTE_GROUP.test(name) && isRecord(value)).map(([, value]) => value as MutableRecord);
  for (const home of [owner, ...groups]) {
    for (const name of Object.keys(home)) {
      if (name.toLowerCase() === key.toLowerCase() || short.includes(name.toLowerCase())) return [home, name];
    }
  }
  return [owner, key];
}

/** The attribute as stored, null when the state has none. */
export function attributeValue(owner: MutableRecord, key: string): number | null {
  const [home, name] = numberHome(owner, key);
  const raw = tupleValue(home[name]);
  if (raw === undefined || raw === null || raw === '' || typeof raw === 'object') return null;
  return Number.isFinite(Number(raw)) ? Number(raw) : null;
}

export function numericValue(owner: MutableRecord, key: string, fallback = 0): number {
  const [home, name] = numberHome(owner, key);
  const n = Number(tupleValue(home[name]));
  return Number.isFinite(n) ? n : fallback;
}

export function setNumeric(owner: MutableRecord, key: string, value: number): void {
  const [home, name] = numberHome(owner, key);
  const current = home[name];
  if (Array.isArray(current) && current.length >= 2 && typeof current[1] === 'string') current[0] = value;
  else home[name] = value;
}

export function applyEquipmentItemStatDelta(owner: MutableRecord, item: MutableRecord, direction: 1 | -1): void {
  for (const [itemKey, statKey] of Object.entries(EQUIP_STAT_MAP)) {
    if (item[itemKey] === undefined) continue;
    const bonus = Number(item[itemKey]) || 0;
    if (!bonus) continue;
    setNumeric(owner, statKey, numericValue(owner, statKey, 0) + direction * bonus);
  }
}

function aggregateEquipmentStatBonuses(equipmentValue: unknown): Record<string, number> {
  const totals: Record<string, number> = {};
  for (const itemKey of Object.keys(EQUIP_STAT_MAP)) totals[itemKey] = 0;
  for (const raw of Object.values(asRecord(equipmentValue))) {
    if (!isRecord(raw)) continue;
    for (const itemKey of Object.keys(EQUIP_STAT_MAP)) {
      const n = Number(raw[itemKey] ?? 0);
      if (Number.isFinite(n)) totals[itemKey] += n;
    }
  }
  return totals;
}

/**
 * The stored core attributes include active equipment stat bonuses in the
 * current FFMVU schema. When model JSONPatch changes Equipment, apply only the
 * aggregate equipment delta to the already-written post-model attributes.
 * This preserves independent model changes to the same core stat while keeping
 * equipment effects identical to typed GUI equip/unequip behavior.
 */
export function applyEquipmentAggregateStatDelta(
  owner: MutableRecord,
  beforeEquipment: unknown,
  afterEquipment: unknown,
): void {
  const before = aggregateEquipmentStatBonuses(beforeEquipment);
  const after = aggregateEquipmentStatBonuses(afterEquipment);
  for (const [itemKey, statKey] of Object.entries(EQUIP_STAT_MAP)) {
    const delta = (after[itemKey] ?? 0) - (before[itemKey] ?? 0);
    if (delta) setNumeric(owner, statKey, numericValue(owner, statKey, 0) + delta);
  }
}

/**
 * Validate the same runtime slot/cap model used by the typed GUI path. Direct
 * model JSONPatch has no unambiguous custody/source semantics for an automatic
 * displacement, so over-cap model equipment is rejected atomically instead of
 * inventing an inventory transfer.
 */
export function assertEquipmentCapacity(owner: MutableRecord): void {
  const equipment = asRecord(owner.Equipment);
  let accessoryCount = 0;
  const ordinaryCounts = new Map<string, number>();

  for (const [key, raw] of Object.entries(equipment)) {
    if (!isRecord(raw)) throw new Error('EQUIPMENT_RECONCILIATION_INVALID_ITEM: ' + key);
    const slot = text(raw.Slot || raw.slot).trim();
    if (!slot || SLOT_LIMITS[slot] === undefined) throw new Error('EQUIPMENT_RECONCILIATION_INVALID_SLOT: ' + (slot || '<empty>'));
    if (ACCESSORY_SLOTS.has(slot)) accessoryCount += 1;
    else ordinaryCounts.set(slot, (ordinaryCounts.get(slot) ?? 0) + 1);
  }

  if (accessoryCount > 3) throw new Error('EQUIPMENT_RECONCILIATION_ACCESSORY_LIMIT');
  for (const [slot, count] of ordinaryCounts) {
    if (count > SLOT_LIMITS[slot]) throw new Error('EQUIPMENT_RECONCILIATION_SLOT_LIMIT: ' + slot);
  }
}

export const DERIVED_STATS = ['Hp_max', 'Mp_max', 'Sta_max', 'Physical_attack', 'Physical_defense', 'Magic_attack', 'Magic_defense', 'Magic_assist'] as const;
export type DerivedStat = typeof DERIVED_STATS[number];

/** What the worn equipment adds directly to each derived stat. */
export function equipmentDerivedBonus(owner: MutableRecord): Record<DerivedStat, number> {
  const bonus: Record<DerivedStat, number> = { Hp_max: 0, Mp_max: 0, Sta_max: 0, Physical_attack: 0, Physical_defense: 0, Magic_attack: 0, Magic_defense: 0, Magic_assist: 0 };
  for (const raw of Object.values(asRecord(owner.Equipment))) {
    if (!isRecord(raw)) continue;
    bonus.Hp_max += Number(raw.MaxHPBonus || 0);
    bonus.Mp_max += Number(raw.MaxMPBonus || 0);
    bonus.Physical_attack += Number(raw.WeaponDamage || 0);
    bonus.Magic_attack += Number(raw.WeaponMagDamage || 0);
    bonus.Physical_defense += Number(raw.ArmorPDefBonus || 0);
    bonus.Magic_defense += Number(raw.ArmorMDefBonus || 0);
  }
  return bonus;
}

/** Derived stats by the rules alone: level, attributes and worn equipment. */
export function derivedStats(owner: MutableRecord): Record<DerivedStat, number> {
  const level = numericValue(owner, 'Level', 1);
  const con = numericValue(owner, 'Constitution', 0);
  const str = numericValue(owner, 'Strength', 0);
  const agi = numericValue(owner, 'Agility', 0);
  const intel = numericValue(owner, 'Intelligence', 0);
  const wis = numericValue(owner, 'Wisdom', 0);
  const worn = equipmentDerivedBonus(owner);
  return {
    Hp_max: Math.floor(20 + con * 3 + level * 6) + worn.Hp_max,
    Mp_max: Math.floor((50 + intel * 4 + wis * 2 + level * 5) / 3) + worn.Mp_max,
    Sta_max: Math.floor(50 + con * 3 + agi * 2 + Math.floor(level * 5 / 3)),
    Physical_attack: Math.floor(str * 2 + level * 2) + worn.Physical_attack,
    Physical_defense: Math.floor(con / 2 + level * 3) + worn.Physical_defense,
    Magic_attack: Math.floor(intel * 2 + level * 2) + worn.Magic_attack,
    Magic_defense: Math.floor(wis / 2 + level * 3) + worn.Magic_defense,
    Magic_assist: Math.floor(wis * 1.5 + intel * 0.5 + level * 1.5),
  };
}

export const CORE_POINT_ATTRIBUTES = ['Strength', 'Agility', 'Constitution', 'Intelligence', 'Wisdom'] as const;
export type CorePointAttribute = typeof CORE_POINT_ATTRIBUTES[number];

/**
 * One free core point becomes +1 to an attribute. Derived values move by the
 * difference the point makes, so whatever else they hold (a buff) stays.
 */
export function spendCorePoint(owner: MutableRecord, attribute: CorePointAttribute): void {
  const free = numericValue(owner, 'Core-points', 0);
  if (free < 1) throw new Error('GUI_NO_CORE_POINTS');
  const before = derivedStats(owner);
  setNumeric(owner, 'Core-points', free - 1);
  setNumeric(owner, attribute, numericValue(owner, attribute, 0) + 1);
  const after = derivedStats(owner);
  for (const stat of DERIVED_STATS) {
    const gain = after[stat] - before[stat];
    if (!gain) continue;
    setNumeric(owner, stat, numericValue(owner, stat, before[stat]) + gain);
    const current = { Hp_max: 'Hp_curr', Mp_max: 'Mp_curr', Sta_max: 'Sta_curr' }[stat as string];
    if (current) setNumeric(owner, current, numericValue(owner, current, 0) + gain);
  }
}

/**
 * Canonical current derived-stat formula owner. Effects with Mods (buffs,
 * conditions) are added on top, so a bonus survives every recalculation. This runs only while preparing
 * a new explicit transaction; historical replay never calls it.
 */
export function recalculateEquipmentDerivedStats(owner: MutableRecord): void {
  // Nothing to count from: zeros would overwrite the numbers the model gave this person.
  if (CORE_POINT_ATTRIBUTES.every(key => attributeValue(owner, key) === null)) return;
  const oldMaxHp = numericValue(owner, 'Hp_max', 0);
  const oldMaxMp = numericValue(owner, 'Mp_max', 0);
  const oldMaxSta = numericValue(owner, 'Sta_max', 0);

  const rules = derivedStats(owner);
  const effects = effectStatBonus(owner);
  const next = Object.fromEntries(DERIVED_STATS.map(stat => [stat, rules[stat] + effects[stat]])) as Record<DerivedStat, number>;
  const { Hp_max: hpMax, Mp_max: mpMax, Sta_max: staMax } = next;

  for (const stat of DERIVED_STATS) setNumeric(owner, stat, next[stat]);

  if (oldMaxHp > 0) setNumeric(owner, 'Hp_curr', Math.max(0, numericValue(owner, 'Hp_curr', 0) + (hpMax - oldMaxHp)));
  if (oldMaxMp > 0) setNumeric(owner, 'Mp_curr', Math.max(0, numericValue(owner, 'Mp_curr', 0) + (mpMax - oldMaxMp)));
  if (oldMaxSta > 0) setNumeric(owner, 'Sta_curr', Math.max(0, numericValue(owner, 'Sta_curr', 0) + (staMax - oldMaxSta)));

  if (numericValue(owner, 'Hp_curr', 0) > hpMax) setNumeric(owner, 'Hp_curr', hpMax);
  if (numericValue(owner, 'Mp_curr', 0) > mpMax) setNumeric(owner, 'Mp_curr', mpMax);
  if (numericValue(owner, 'Sta_curr', 0) > staMax) setNumeric(owner, 'Sta_curr', staMax);
}
