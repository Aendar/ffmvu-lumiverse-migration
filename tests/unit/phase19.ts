import { attributeValue, CORE_POINT_ATTRIBUTES, DERIVED_STATS, derivedStats, equipmentDerivedBonus, recalculateEquipmentDerivedStats, setNumeric, spendCorePoint } from '../../src/shared/domain/equipment-rules.js';
import { applyGuiIntent, assertGuiIntent } from '../../src/shared/domain/gui-intents.js';
import { createDefaultState } from '../../src/shared/state-defaults.js';
import { validateState } from '../../src/shared/state-validate.js';

// Free core points: «+» next to an attribute on the Attributes tab.

let passed = 0;
function assert(value: unknown, message: string): asserts value {
  if (!value) throw new Error('ASSERT: ' + message);
  passed += 1;
}
function equal(actual: unknown, expected: unknown, message: string): void {
  assert(JSON.stringify(actual) === JSON.stringify(expected), `${message}; actual=${JSON.stringify(actual)} expected=${JSON.stringify(expected)}`);
}
function throws(run: () => unknown, code: string, message: string): void {
  let thrown = '';
  try { run(); } catch (error) { thrown = error instanceof Error ? error.message : String(error); }
  assert(thrown.includes(code), `${message}; thrown=${thrown || 'nothing'}`);
}

/** Stored numbers keep their old tuple: [value, label]. */
const num = (value: unknown): unknown => Array.isArray(value) ? value[0] : value;
const pick = (owner: Record<string, any>, ...fields: string[]): unknown[] => fields.map(field => num(owner[field]));

const state = createDefaultState();
const hero = state.Mainchar as unknown as Record<string, any>;
for (const [field, value] of Object.entries({ Level: 1, Strength: 20, Agility: 15, Constitution: 20, Intelligence: 10, Wisdom: 10, 'Core-points': 2 })) {
  hero[field] = Array.isArray(hero[field]) ? [value, hero[field][1]] : value;
}
hero.Equipment = { ring: { Name: 'Кольцо', Type: 'Accessory', MaxHPBonus: 20 }, sword: { Name: 'Меч', Type: 'Weapon', WeaponDamage: 7 } };
recalculateEquipmentDerivedStats(hero);
equal(pick(hero, ...DERIVED_STATS), [106, 38, 141, 49, 13, 22, 8, 21], 'the formulas give the numbers of the original menu');
equal(derivedStats(hero), Object.fromEntries(DERIVED_STATS.map(stat => [stat, num(hero[stat])])), 'the panel explains the same numbers the engine stores');
equal([equipmentDerivedBonus(hero).Hp_max, equipmentDerivedBonus(hero).Physical_attack], [20, 7], 'equipment is counted apart');

// A buff the model wrote over the formula, and a wounded hero.
hero.Sta_max = [151, 'Max Stamina'];
hero.Hp_curr = [50, 'HP'];
const before = JSON.stringify(state);
const next = applyGuiIntent(state, { type: 'attribute.spend', owner: { kind: 'player' }, attribute: 'Constitution' });
const after = next.Mainchar as unknown as Record<string, any>;
equal(pick(after, 'Core-points', 'Constitution'), [1, 21], 'one point becomes one Constitution');
equal(pick(after, 'Hp_max', 'Hp_curr'), [109, 53], 'maximum and current HP grow by the same 3');
equal(num(after.Sta_max), 154, 'the buff above the formula is kept');
equal(num(after.Physical_attack), 49, 'an unrelated stat does not move');
assert(JSON.stringify(state) === before, 'the source state is not changed');
equal(validateState(next), [], 'the result is a valid state');

const twice = applyGuiIntent(next, { type: 'attribute.spend', owner: { kind: 'player' }, attribute: 'Strength' });
equal(pick(twice.Mainchar as unknown as Record<string, any>, 'Core-points', 'Strength', 'Physical_attack'), [0, 21, 51], 'the last point can be spent');
throws(() => applyGuiIntent(twice, { type: 'attribute.spend', owner: { kind: 'player' }, attribute: 'Strength' }), 'GUI_NO_CORE_POINTS', 'no points, no growth');
throws(() => spendCorePoint({ 'Core-points': 0, Wisdom: 3 }, 'Wisdom'), 'GUI_NO_CORE_POINTS', 'the rule itself refuses too');

for (const attribute of CORE_POINT_ATTRIBUTES) assertGuiIntent({ type: 'attribute.spend', owner: { kind: 'player' }, attribute });
throws(() => assertGuiIntent({ type: 'attribute.spend', owner: { kind: 'player' }, attribute: 'Charisma' }), 'GUI_INTENT_INVALID_ATTRIBUTE_SPEND', 'Charisma is not bought with points');
throws(() => assertGuiIntent({ type: 'attribute.spend', owner: { kind: 'player' }, attribute: 'Hp_max' }), 'GUI_INTENT_INVALID_ATTRIBUTE_SPEND', 'only attributes can be named');

// A familiar the model wrote with the preset's short names.
const pet: Record<string, any> = { Level: 1, STR: 4, AGI: 9, CON: 6, Stats: { INT: [14, 'INT'], WIS: 10 }, Hp_max: 26, Hp_curr: 26, Equipment: {} };
equal(['Strength', 'Agility', 'Constitution', 'Intelligence', 'Wisdom', 'Charisma'].map(key => attributeValue(pet, key)), [4, 9, 6, 14, 10, null], 'short names and a group of their own are found');
recalculateEquipmentDerivedStats(pet);
equal(pick(pet, 'Hp_max', 'Hp_curr', 'Physical_attack', 'Physical_defense'), [44, 44, 10, 6], 'derived values are counted from them');
assert(pet.Strength === undefined && JSON.stringify(pet.Stats.INT) === '[14,"INT"]', 'no second copy of an attribute appears');
setNumeric(pet, 'Intelligence', 15);
equal(pet.Stats.INT, [15, 'INT'], 'a change goes where the attribute lives');
const unknown: Record<string, any> = { Level: 1, Hp_max: 44, Hp_curr: 30, Physical_attack: 10, Equipment: {} };
recalculateEquipmentDerivedStats(unknown);
equal(unknown, { Level: 1, Hp_max: 44, Hp_curr: 30, Physical_attack: 10, Equipment: {} }, 'without attributes the stored numbers stay');

console.log('phase19 core point checks passed: ' + passed);
