import type { MutableRecord } from '../state-schema.js';
import { asRecord, isRecord, lower, text } from './value-utils.js';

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
export const STAT_MOD_KEYS = ['Hp_max', 'Mp_max', 'Sta_max', 'Physical_attack', 'Physical_defense', 'Magic_attack', 'Magic_defense', 'Magic_assist'] as const;
export const RATE_KEYS = ['Hunger', 'Thirst', 'Bladder', 'SemenMl', 'Stamina'] as const;
export type StatModKey = typeof STAT_MOD_KEYS[number];
export type RateKey = typeof RATE_KEYS[number];

export interface RateMod { add: number; times: number }

/** Containers whose entries may carry Mods. */
const FX_CONTAINERS = ['Buffs', 'Conditions'] as const;

function fxEntries(owner: MutableRecord): MutableRecord[] {
  const entries: MutableRecord[] = [];
  for (const container of FX_CONTAINERS) {
    for (const value of Object.values(asRecord(owner[container]))) {
      if (!isRecord(value)) continue;
      const status = lower(value.Status);
      if (status && status !== 'active') continue;
      if (isRecord(value.Mods)) entries.push(value);
    }
  }
  return entries;
}

function fxMultiplier(value: unknown): number | null {
  const match = /^\s*[x×*]\s*(\d+(?:[.,]\d+)?)\s*$/i.exec(text(value));
  return match ? Number(match[1].replace(',', '.')) : null;
}

function fxNumber(value: unknown): number | null {
  if (typeof value === 'number') return Number.isFinite(value) ? value : null;
  const parsed = Number(text(value).trim().replace(',', '.').replace(/^\+/, ''));
  return text(value).trim() && Number.isFinite(parsed) ? parsed : null;
}

/** What the active effects add to each derived stat. */
export function effectStatBonus(owner: MutableRecord): Record<StatModKey, number> {
  const bonus = Object.fromEntries(STAT_MOD_KEYS.map(key => [key, 0])) as Record<StatModKey, number>;
  for (const entry of fxEntries(owner)) {
    const mods = asRecord(entry.Mods);
    for (const key of STAT_MOD_KEYS) {
      const value = fxNumber(mods[key]);
      if (value !== null) bonus[key] += value;
    }
  }
  return bonus;
}

/** How the active effects change each rate: an addition per hour and a multiplier. */
export function effectRateMods(owner: MutableRecord): Record<RateKey, RateMod> {
  const result = Object.fromEntries(RATE_KEYS.map(key => [key, { add: 0, times: 1 }])) as Record<RateKey, RateMod>;
  for (const entry of fxEntries(owner)) {
    const mods = asRecord(entry.Mods);
    for (const key of RATE_KEYS) {
      if (mods[key] === undefined) continue;
      const times = fxMultiplier(mods[key]);
      if (times !== null) { result[key].times *= times; continue; }
      const add = fxNumber(mods[key]);
      if (add !== null) result[key].add += add;
    }
  }
  return result;
}

/** Keep only Mods the system understands; anything else stays free text elsewhere. */
export function normalizeMods(value: unknown): MutableRecord | undefined {
  if (!isRecord(value)) return undefined;
  const result: MutableRecord = {};
  for (const key of [...STAT_MOD_KEYS, ...RATE_KEYS]) {
    const raw = value[key];
    if (raw === undefined || raw === null) continue;
    const times = fxMultiplier(raw);
    if (times !== null) { if ((RATE_KEYS as readonly string[]).includes(key)) result[key] = 'x' + times; continue; }
    const add = fxNumber(raw);
    if (add !== null) result[key] = add;
  }
  return Object.keys(result).length ? result : undefined;
}
