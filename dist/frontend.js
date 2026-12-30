// ---- bundled from dist/src/shared/domain/value-utils.js ----
export function clone(value) {
    if (typeof structuredClone === 'function')
        return structuredClone(value);
    return JSON.parse(JSON.stringify(value));
}
export function isRecord(value) {
    return Boolean(value) && typeof value === 'object' && !Array.isArray(value);
}
export function asRecord(value) {
    return isRecord(value) ? value : {};
}
export function asArray(value) {
    return Array.isArray(value) ? value : [];
}
export function text(value) {
    return value === null || value === undefined ? '' : String(value);
}
export function lower(value) {
    return text(value).trim().toLowerCase();
}
export function clamp(value, min, max) {
    return Math.max(min, Math.min(max, Number(value) || 0));
}
export function tupleValue(value) {
    return Array.isArray(value) ? value[0] : value;
}
export function uniqueStrings(values) {
    const result = [];
    const seen = new Set();
    for (const value of asArray(values)) {
        if (typeof value !== 'string' || !value.trim() || seen.has(value))
            continue;
        seen.add(value);
        result.push(value);
    }
    return result;
}
export function isLabeledTuple(value) {
    return Array.isArray(value) && value.length >= 2 && typeof value[1] === 'string';
}

// ---- bundled from dist/src/shared/domain/gui-variable-policy.js ----
const VARIABLE_DYNAMIC_COLLECTION_PATTERNS = [
    ['World_Calc', 'Factions'],
    ['World_Calc', 'Locations'],
    ['World_Calc', 'Ruins'],
    ['World_Calc', 'Events'],
    ['Mainchar', 'Inventory'],
    ['Mainchar', 'Quests'],
    ['Mainchar', 'Skills'],
    ['Mainchar', 'Talents'],
    ['Mainchar', 'Buffs'],
    ['Mainchar', 'Ailments'],
    ['Mainchar', 'Conditions'],
    ['Mainchar', 'Outfit'],
    ['Mainchar', 'Outfit', '*'],
    ['Mainchar', 'Real_estate', 'Estates'],
    ['Mainchar', 'Real_estate', 'Buildings'],
    ['Mainchar', 'Real_estate', 'Assets'],
    ['Familiar', '*', 'Inventory'],
    ['Familiar', '*', 'Quests'],
    ['Familiar', '*', 'Skills'],
    ['Familiar', '*', 'Talents'],
    ['Familiar', '*', 'Buffs'],
    ['Familiar', '*', 'Ailments'],
    ['Familiar', '*', 'Conditions'],
    ['Familiar', '*', 'MentalStates'],
    ['Familiar', '*', 'InnerThreads'],
    ['Familiar', '*', 'Spells'],
    ['Familiar', '*', 'Outfit'],
    ['Familiar', '*', 'Outfit', '*'],
    ['Narrative', 'GM_Notes', 'Active'],
    ['Narrative', 'GM_Notes', 'Archive'],
    // 1.9: who is here; the retired collections above stay editable for chats not yet upgraded.
    ['Narrative', 'Scene', 'Focus'],
    ['Narrative', 'WorldSim', 'Threads'],
    ['Narrative', 'WorldSim', 'Pressures'],
    ['Narrative', 'WorldSim', 'Archive'],
];
export function isGuiVariableDynamicCollectionPath(path) {
    return VARIABLE_DYNAMIC_COLLECTION_PATTERNS.some(pattern => pattern.length === path.length &&
        pattern.every((segment, index) => segment === '*' || segment === path[index]));
}
export function isGuiVariableCoupledDomainPath(path) {
    return (path.length >= 2 && path[0] === 'Mainchar' && path[1] === 'Equipment')
        || (path.length >= 3 && path[0] === 'Familiar' && path[2] === 'Equipment');
}

// ---- bundled from dist/src/shared/domain/tuple-paths.js ----
const WORLD_LABELED_FIELDS = new Set([
    'Date', 'Time', 'Location', 'Weather',
]);
const CHARACTER_LABELED_FIELDS = new Set([
    'Name', 'Image', 'Race', 'Age', 'Gender', 'Occupation', 'Level', 'Exp', 'Core-points',
    'Strength', 'Agility', 'Constitution', 'Intelligence', 'Wisdom', 'Charisma',
    'Hp_curr', 'Hp_max', 'Mp_curr', 'Mp_max', 'Sta_curr', 'Sta_max',
    'Physical_attack', 'Physical_defense', 'Magic_attack', 'Magic_defense', 'Magic_assist',
    'Starting_weapon_request', 'Starting_weapon_status',
]);
const FAMILIAR_LABELED_FIELDS = new Set([
    ...CHARACTER_LABELED_FIELDS,
    'Is_present', 'Is_in_battle_team', 'Familiar_Status', 'Identity', 'Location',
    'Affection', 'Height', 'Cup_Size', 'Body_Measurements',
    'M_level', 'Lewdness', 'Control_desire', 'Sex_count',
]);
export function isKnownLabeledTuplePath(path) {
    if (path.length === 2 && path[0] === 'World')
        return WORLD_LABELED_FIELDS.has(path[1]);
    if (path.length === 2 && path[0] === 'Mainchar')
        return CHARACTER_LABELED_FIELDS.has(path[1]);
    if (path.length === 3 && path[0] === 'Familiar')
        return FAMILIAR_LABELED_FIELDS.has(path[2]);
    return false;
}
export function isLabeledTupleAtPath(path, value) {
    return isKnownLabeledTuplePath(path) && Array.isArray(value) && value.length >= 2 && typeof value[1] === 'string';
}
export function isKnownOrdinaryArrayPath(path) {
    if (path.length === 3 && path[0] === 'Narrative' && path[1] === 'Scene') {
        return ['OpenLoops', 'PresentNPCs', 'RelevantWorldKeys'].includes(path[2]);
    }
    if (path.length === 4 && path[0] === 'Narrative' && path[1] === 'NPCs') {
        return ['Aliases', 'Knowledge'].includes(path[3]);
    }
    if (path.length === 3 && path[0] === 'Familiar') {
        return ['Aliases', 'Knowledge'].includes(path[2]);
    }
    return false;
}

// ---- bundled from dist/src/shared/domain/effects.js ----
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
export const STAT_MOD_KEYS = ['Hp_max', 'Mp_max', 'Sta_max', 'Physical_attack', 'Physical_defense', 'Magic_attack', 'Magic_defense', 'Magic_assist'];
export const RATE_KEYS = ['Hunger', 'Thirst', 'Bladder', 'SemenMl', 'Stamina'];
/** Containers whose entries may carry Mods. */
const FX_CONTAINERS = ['Buffs', 'Conditions'];
function fxEntries(owner) {
    const entries = [];
    for (const container of FX_CONTAINERS) {
        for (const value of Object.values(asRecord(owner[container]))) {
            if (!isRecord(value))
                continue;
            const status = lower(value.Status);
            if (status && status !== 'active')
                continue;
            if (isRecord(value.Mods))
                entries.push(value);
        }
    }
    return entries;
}
function fxMultiplier(value) {
    const match = /^\s*[x×*]\s*(\d+(?:[.,]\d+)?)\s*$/i.exec(text(value));
    return match ? Number(match[1].replace(',', '.')) : null;
}
function fxNumber(value) {
    if (typeof value === 'number')
        return Number.isFinite(value) ? value : null;
    const parsed = Number(text(value).trim().replace(',', '.').replace(/^\+/, ''));
    return text(value).trim() && Number.isFinite(parsed) ? parsed : null;
}
/** What the active effects add to each derived stat. */
export function effectStatBonus(owner) {
    const bonus = Object.fromEntries(STAT_MOD_KEYS.map(key => [key, 0]));
    for (const entry of fxEntries(owner)) {
        const mods = asRecord(entry.Mods);
        for (const key of STAT_MOD_KEYS) {
            const value = fxNumber(mods[key]);
            if (value !== null)
                bonus[key] += value;
        }
    }
    return bonus;
}
/** How the active effects change each rate: an addition per hour and a multiplier. */
export function effectRateMods(owner) {
    const result = Object.fromEntries(RATE_KEYS.map(key => [key, { add: 0, times: 1 }]));
    for (const entry of fxEntries(owner)) {
        const mods = asRecord(entry.Mods);
        for (const key of RATE_KEYS) {
            if (mods[key] === undefined)
                continue;
            const times = fxMultiplier(mods[key]);
            if (times !== null) {
                result[key].times *= times;
                continue;
            }
            const add = fxNumber(mods[key]);
            if (add !== null)
                result[key].add += add;
        }
    }
    return result;
}
/** Keep only Mods the system understands; anything else stays free text elsewhere. */
export function normalizeMods(value) {
    if (!isRecord(value))
        return undefined;
    const result = {};
    for (const key of [...STAT_MOD_KEYS, ...RATE_KEYS]) {
        const raw = value[key];
        if (raw === undefined || raw === null)
            continue;
        const times = fxMultiplier(raw);
        if (times !== null) {
            if (RATE_KEYS.includes(key))
                result[key] = 'x' + times;
            continue;
        }
        const add = fxNumber(raw);
        if (add !== null)
            result[key] = add;
    }
    return Object.keys(result).length ? result : undefined;
}

// ---- bundled from dist/src/shared/domain/equipment-rules.js ----
export const EQUIPMENT_RECONCILIATION_VERSION = 'equipment-derived-v1';
export const EQUIP_STAT_MAP = {
    StrBonus: 'Strength',
    AgiBonus: 'Agility',
    IntBonus: 'Intelligence',
    ConBonus: 'Constitution',
    WisBonus: 'Wisdom',
    ChaBonus: 'Charisma',
};
export const SLOT_LIMITS = {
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
export const ATTRIBUTE_SHORT_NAMES = {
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
function numberHome(owner, key) {
    const short = ATTRIBUTE_SHORT_NAMES[key];
    if (!short || owner[key] !== undefined)
        return [owner, key];
    const groups = Object.entries(owner).filter(([name, value]) => ATTRIBUTE_GROUP.test(name) && isRecord(value)).map(([, value]) => value);
    for (const home of [owner, ...groups]) {
        for (const name of Object.keys(home)) {
            if (name.toLowerCase() === key.toLowerCase() || short.includes(name.toLowerCase()))
                return [home, name];
        }
    }
    return [owner, key];
}
/** The attribute as stored, null when the state has none. */
export function attributeValue(owner, key) {
    const [home, name] = numberHome(owner, key);
    const raw = tupleValue(home[name]);
    if (raw === undefined || raw === null || raw === '' || typeof raw === 'object')
        return null;
    return Number.isFinite(Number(raw)) ? Number(raw) : null;
}
export function numericValue(owner, key, fallback = 0) {
    const [home, name] = numberHome(owner, key);
    const n = Number(tupleValue(home[name]));
    return Number.isFinite(n) ? n : fallback;
}
export function setNumeric(owner, key, value) {
    const [home, name] = numberHome(owner, key);
    const current = home[name];
    if (Array.isArray(current) && current.length >= 2 && typeof current[1] === 'string')
        current[0] = value;
    else
        home[name] = value;
}
export function applyEquipmentItemStatDelta(owner, item, direction) {
    for (const [itemKey, statKey] of Object.entries(EQUIP_STAT_MAP)) {
        if (item[itemKey] === undefined)
            continue;
        const bonus = Number(item[itemKey]) || 0;
        if (!bonus)
            continue;
        setNumeric(owner, statKey, numericValue(owner, statKey, 0) + direction * bonus);
    }
}
function aggregateEquipmentStatBonuses(equipmentValue) {
    const totals = {};
    for (const itemKey of Object.keys(EQUIP_STAT_MAP))
        totals[itemKey] = 0;
    for (const raw of Object.values(asRecord(equipmentValue))) {
        if (!isRecord(raw))
            continue;
        for (const itemKey of Object.keys(EQUIP_STAT_MAP)) {
            const n = Number(raw[itemKey] ?? 0);
            if (Number.isFinite(n))
                totals[itemKey] += n;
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
export function applyEquipmentAggregateStatDelta(owner, beforeEquipment, afterEquipment) {
    const before = aggregateEquipmentStatBonuses(beforeEquipment);
    const after = aggregateEquipmentStatBonuses(afterEquipment);
    for (const [itemKey, statKey] of Object.entries(EQUIP_STAT_MAP)) {
        const delta = (after[itemKey] ?? 0) - (before[itemKey] ?? 0);
        if (delta)
            setNumeric(owner, statKey, numericValue(owner, statKey, 0) + delta);
    }
}
/**
 * Validate the same runtime slot/cap model used by the typed GUI path. Direct
 * model JSONPatch has no unambiguous custody/source semantics for an automatic
 * displacement, so over-cap model equipment is rejected atomically instead of
 * inventing an inventory transfer.
 */
export function assertEquipmentCapacity(owner) {
    const equipment = asRecord(owner.Equipment);
    let accessoryCount = 0;
    const ordinaryCounts = new Map();
    for (const [key, raw] of Object.entries(equipment)) {
        if (!isRecord(raw))
            throw new Error('EQUIPMENT_RECONCILIATION_INVALID_ITEM: ' + key);
        const slot = text(raw.Slot || raw.slot).trim();
        if (!slot || SLOT_LIMITS[slot] === undefined)
            throw new Error('EQUIPMENT_RECONCILIATION_INVALID_SLOT: ' + (slot || '<empty>'));
        if (ACCESSORY_SLOTS.has(slot))
            accessoryCount += 1;
        else
            ordinaryCounts.set(slot, (ordinaryCounts.get(slot) ?? 0) + 1);
    }
    if (accessoryCount > 3)
        throw new Error('EQUIPMENT_RECONCILIATION_ACCESSORY_LIMIT');
    for (const [slot, count] of ordinaryCounts) {
        if (count > SLOT_LIMITS[slot])
            throw new Error('EQUIPMENT_RECONCILIATION_SLOT_LIMIT: ' + slot);
    }
}
export const DERIVED_STATS = ['Hp_max', 'Mp_max', 'Sta_max', 'Physical_attack', 'Physical_defense', 'Magic_attack', 'Magic_defense', 'Magic_assist'];
/** What the worn equipment adds directly to each derived stat. */
export function equipmentDerivedBonus(owner) {
    const bonus = { Hp_max: 0, Mp_max: 0, Sta_max: 0, Physical_attack: 0, Physical_defense: 0, Magic_attack: 0, Magic_defense: 0, Magic_assist: 0 };
    for (const raw of Object.values(asRecord(owner.Equipment))) {
        if (!isRecord(raw))
            continue;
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
export function derivedStats(owner) {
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
export const CORE_POINT_ATTRIBUTES = ['Strength', 'Agility', 'Constitution', 'Intelligence', 'Wisdom'];
/**
 * One free core point becomes +1 to an attribute. Derived values move by the
 * difference the point makes, so whatever else they hold (a buff) stays.
 */
export function spendCorePoint(owner, attribute) {
    const free = numericValue(owner, 'Core-points', 0);
    if (free < 1)
        throw new Error('GUI_NO_CORE_POINTS');
    const before = derivedStats(owner);
    setNumeric(owner, 'Core-points', free - 1);
    setNumeric(owner, attribute, numericValue(owner, attribute, 0) + 1);
    const after = derivedStats(owner);
    for (const stat of DERIVED_STATS) {
        const gain = after[stat] - before[stat];
        if (!gain)
            continue;
        setNumeric(owner, stat, numericValue(owner, stat, before[stat]) + gain);
        const current = { Hp_max: 'Hp_curr', Mp_max: 'Mp_curr', Sta_max: 'Sta_curr' }[stat];
        if (current)
            setNumeric(owner, current, numericValue(owner, current, 0) + gain);
    }
}
/**
 * Canonical current derived-stat formula owner. Effects with Mods (buffs,
 * conditions) are added on top, so a bonus survives every recalculation. This runs only while preparing
 * a new explicit transaction; historical replay never calls it.
 */
export function recalculateEquipmentDerivedStats(owner) {
    // Nothing to count from: zeros would overwrite the numbers the model gave this person.
    if (CORE_POINT_ATTRIBUTES.every(key => attributeValue(owner, key) === null))
        return;
    const oldMaxHp = numericValue(owner, 'Hp_max', 0);
    const oldMaxMp = numericValue(owner, 'Mp_max', 0);
    const oldMaxSta = numericValue(owner, 'Sta_max', 0);
    const rules = derivedStats(owner);
    const effects = effectStatBonus(owner);
    const next = Object.fromEntries(DERIVED_STATS.map(stat => [stat, rules[stat] + effects[stat]]));
    const { Hp_max: hpMax, Mp_max: mpMax, Sta_max: staMax } = next;
    for (const stat of DERIVED_STATS)
        setNumeric(owner, stat, next[stat]);
    if (oldMaxHp > 0)
        setNumeric(owner, 'Hp_curr', Math.max(0, numericValue(owner, 'Hp_curr', 0) + (hpMax - oldMaxHp)));
    if (oldMaxMp > 0)
        setNumeric(owner, 'Mp_curr', Math.max(0, numericValue(owner, 'Mp_curr', 0) + (mpMax - oldMaxMp)));
    if (oldMaxSta > 0)
        setNumeric(owner, 'Sta_curr', Math.max(0, numericValue(owner, 'Sta_curr', 0) + (staMax - oldMaxSta)));
    if (numericValue(owner, 'Hp_curr', 0) > hpMax)
        setNumeric(owner, 'Hp_curr', hpMax);
    if (numericValue(owner, 'Mp_curr', 0) > mpMax)
        setNumeric(owner, 'Mp_curr', mpMax);
    if (numericValue(owner, 'Sta_curr', 0) > staMax)
        setNumeric(owner, 'Sta_curr', staMax);
}

// ---- bundled from dist/src/lumi/statusmenu-model.js ----
export function statusTupleValue(value) {
    return tupleValue(value);
}
export function statusText(value, fallback = '—') {
    const raw = tupleValue(value);
    if (raw === null || raw === undefined || raw === '')
        return fallback;
    if (typeof raw === 'object')
        return JSON.stringify(raw);
    return String(raw);
}
export function statusNumber(value) {
    const number = Number(tupleValue(value));
    return Number.isFinite(number) ? number : null;
}
export function statusPath(root, path) {
    let current = root;
    for (const segment of path.split('.').filter(Boolean)) {
        if (!isRecord(current) && !Array.isArray(current))
            return undefined;
        current = current[segment];
    }
    return current;
}
/**
 * A Familiar is a promoted NPC record: the model writes `ID`/`DisplayName` and
 * usually no `Name` tuple, so every label has to fall back to `DisplayName`.
 */
export function familiarDisplayName(member, id) {
    const source = asRecord(member);
    for (const candidate of [source.Name, source.DisplayName]) {
        const shown = statusText(candidate, '').trim();
        if (shown && shown !== '???' && shown !== '—')
            return shown;
    }
    return id;
}
export function statusOwners(state) {
    const owners = [{
            id: 'player',
            label: statusText(state.Mainchar.Name, 'Main Character'),
            ref: { kind: 'player' },
            record: state.Mainchar,
        }];
    for (const [id, raw] of Object.entries(asRecord(state.Familiar))) {
        if (!isRecord(raw))
            continue;
        owners.push({
            id: 'familiar:' + id,
            label: familiarDisplayName(raw, id),
            ref: { kind: 'familiar', id },
            record: raw,
        });
    }
    return owners;
}
export function statusOwnerById(state, id) {
    return statusOwners(state).find(owner => owner.id === id) ?? statusOwners(state)[0];
}
export function statusItems(record) {
    const result = [];
    for (const [key, raw] of Object.entries(asRecord(record))) {
        if (!isRecord(raw)) {
            result.push({ key, name: key, qty: null, record: { Value: raw }, equippable: false });
            continue;
        }
        const qtyRaw = raw.Qty ?? raw.qty;
        const qtyNumber = qtyRaw === undefined ? null : Number(qtyRaw);
        const slot = text(raw.Slot ?? raw.slot).trim();
        const type = text(raw.Type ?? raw.type).toLowerCase();
        result.push({
            key,
            name: text(raw.Name ?? raw.name).trim() || key,
            qty: qtyNumber !== null && Number.isFinite(qtyNumber) ? qtyNumber : null,
            record: raw,
            equippable: Boolean(slot) || ['equipment', 'weapon', 'armor', 'accessory'].includes(type),
        });
    }
    return result;
}
export function statusHphOverview(state) {
    const hph = statusPath(state, 'Narrative.Scene.HPH.player');
    if (!isRecord(hph))
        return null;
    const read = (path) => statusNumber(statusPath(hph, path));
    return {
        bladder: read('Physiology.Bladder'),
        arousal: read('Physiology.Arousal'),
        erection: read('Physiology.ErectionLevel') ?? read('Physiology.ErectionCapacity'),
        semenMl: read('Physiology.SemenMl'),
        semenCapacityMl: read('Physiology.SemenCapacityMl'),
        lengthCm: read('Penis.LengthCm'),
        girthCm: read('Penis.GirthCm'),
    };
}
export function statusCoreBudget(values) {
    const list = [values.str, values.agi, values.con, values.int, values.wis];
    const integer = list.every(value => Number.isInteger(value) && value >= 5);
    const spent = list.reduce((sum, value) => sum + (value - 5), 0);
    return { spent, remaining: 50 - spent, valid: integer && spent <= 50 };
}
export function statusCompactObject(value, maxEntries = 8) {
    return Object.entries(asRecord(value)).slice(0, maxEntries).map(([key, raw]) => {
        if (isRecord(raw)) {
            const shown = raw.Name ?? raw.name ?? raw.Desc ?? raw.description ?? raw.Status ?? raw.status;
            return [key, shown === undefined ? JSON.stringify(raw) : statusText(shown)];
        }
        return [key, statusText(raw)];
    });
}
const LEGACY_SAFE_DELETE_COLLECTIONS = new Set(['Quests', 'Buffs', 'Ailments']);
export function statusLegacyDeletePath(owner, relativeListPath, itemKey) {
    const parts = relativeListPath.split('.').filter(Boolean);
    if (!owner || parts.length !== 1 || !LEGACY_SAFE_DELETE_COLLECTIONS.has(parts[0]) || !itemKey)
        return null;
    return owner.kind === 'player'
        ? ['Mainchar', parts[0], itemKey]
        : ['Familiar', owner.id, parts[0], itemKey];
}
const STATUS_SLOT_LABELS = {
    Outerwear: 'верхнее', Head: 'голова', Torso: 'верх', Legs: 'низ', Underwear: 'бельё', Feet: 'обувь', Extra: 'прочее',
};
/** Garments of one actor, dressed from the outside in and from the head down. */
export function statusGarments(outfit) {
    const order = Object.keys(STATUS_SLOT_LABELS);
    return Object.entries(asRecord(outfit))
        .filter(([, raw]) => isRecord(raw))
        .map(([key, raw]) => {
        const item = asRecord(raw);
        return { key, name: statusText(item.Name, key), slot: statusText(item.Slot, 'Extra'), look: statusText(item.Look, ''), state: statusText(item.State, ''), worn: item.Worn === true };
    })
        .sort((a, b) => order.indexOf(a.slot) - order.indexOf(b.slot) || a.name.localeCompare(b.name, 'ru'))
        .map(item => ({ ...item, slot: STATUS_SLOT_LABELS[item.slot] ?? item.slot }));
}

// ---- bundled from dist/src/lumi/statusmenu-legacy-template.js ----
// Generated from legacy-reference/statusmenu.json (StatusMenu FF + MVU v2.8.1).
// Keep this visual template synchronized with the frozen legacy reference.
// Runtime behavior is rebound to Lumiverse/StateService in frontend.ts.
export const LEGACY_STATUS_CSS = ":root {\n        --text-primary: #e0f7fa;\n        --text-secondary: #81d4fa;\n        --accent-primary: #00e5ff;\n        --border-color: rgba(0, 229, 255, 0.3);\n        --background-card: rgba(0, 20, 40, 0.65);\n    }\n    /* mvu-row-sync-v4 */\n    * { box-sizing: border-box; }\n    /* Gradient Animation */\n    @keyframes gradient-flow {\n        0% { background-position: 0% 50%; }\n        50% { background-position: 100% 50%; }\n        100% { background-position: 0% 50%; }\n    }\n\n    body {\n        font-family: 'Segoe UI', sans-serif;\n        background: transparent;\n        color: var(--text-primary);\n        margin: 0; padding: 10px;\n        font-size: 16px;\n    }\n\n    .status-container, .status-card {\n        display: flex; flex-direction: column;\n        background: linear-gradient(-45deg, #001f3f, #003366, #006064, #013243);\n        background-size: 400% 400%;\n        animation: gradient-flow 30s ease infinite;\n        border: 1px solid var(--border-color);\n        border-radius: 8px;\n        min-height: 500px;\n        overflow: hidden;\n        max-width: 100%;\n        box-sizing: border-box;\n        transition: width 0.3s;\n        margin: 0 auto;\n    }\n\n    /* .tab-nav is the canonical tab container. PreviewRenderer uses it too (was .preview-tabs). */\n    .tab-nav {\n        display: flex;\n        background: rgba(0,0,0,0.3);\n        border-bottom: 1px solid var(--border-color);\n        overflow-x: auto;\n    }\n    .tab-btn {\n        padding: 12px 20px; color: var(--text-secondary); cursor: pointer;\n        border-bottom: 2px solid transparent; user-select: none;\n    }\n    .tab-btn.active {\n        color: var(--accent-primary); border-bottom-color: var(--accent-primary);\n    }\n    /* Builder Preview tab buttons — display-only (cursor: default, no click handler) */\n    .p-tab-btn {\n        padding: 12px 20px;\n        color: var(--text-secondary);\n        cursor: default;\n        border-bottom: 2px solid transparent;\n        user-select: none;\n    }\n    .p-tab-btn.active {\n        color: var(--accent-primary);\n        border-bottom: 2px solid var(--accent-primary);\n    }\n\n    /* Pagination — shared flex layout */\n    .pagination-controls,\n    .pagination-controls-sm {\n        display: flex;\n        justify-content: center;\n        align-items: center;\n    }\n    /* Large pagination (PreviewRenderer top-level list pager) */\n    .pagination-controls {\n        gap: 15px;\n        margin-top: 15px;\n        padding-top: 10px;\n        border-top: 1px solid var(--border-color);\n    }\n    .pager-btn {\n        background: transparent;\n        border: 1px solid var(--accent-primary);\n        color: var(--accent-primary);\n        width: 30px;\n        height: 30px;\n        border-radius: 4px;\n        cursor: pointer;\n        font-weight: bold;\n    }\n    .pager-btn:disabled {\n        border-color: #555;\n        color: #555;\n        cursor: not-allowed;\n    }\n    .pager-btn:hover:not(:disabled) {\n        background: rgba(0, 229, 255, 0.2);\n    }\n    .page-info {\n        font-size: 0.9em;\n        color: #aaa;\n    }\n    .tab-content { display: none; padding: 10px; height: 100%; overflow-y: auto; }\n    .tab-content.active { display: block; }\n\n    .grid-row { display: flex; flex-wrap: wrap; margin: 0 -5px; align-items: stretch; align-content: flex-start; max-width: 100%; }\n    .responsive-stats-grid {\n        display: grid;\n        grid-template-columns: repeat(auto-fit, minmax(55px, 1fr));\n        gap: 2px;\n        width: 100%;\n    }\n    /* When .grid-row and .responsive-stats-grid are used together, flex wins via specificity (0,2,0 > 0,1,0).\n       This replaces the old duplicate .grid-row rule that was previously used as a cascade anchor. */\n    .grid-row.responsive-stats-grid { display: flex; flex-wrap: wrap; margin: 0 -5px; align-items: stretch; align-content: flex-start; }\n    .grid-full-width {\n        grid-column: 1 / -1;\n    }\n    \n    /* Responsive Grid Layout Adjustments */\n    .responsive-stats-grid .checkbox-display {\n        justify-content: flex-start;\n    }\n    .col-wrapper { padding: 5px; box-sizing: border-box; min-width: 0; max-width: 100%; overflow: hidden; }\n    .info-card {\n        background: var(--background-card);\n        border: 1px solid var(--border-color);\n        border-radius: 6px;\n        padding: 8px;\n        height: 100%;\n    }\n    .card-header {\n        color: var(--accent-primary); font-weight: bold;\n        border-bottom: 1px solid var(--border-color);\n        padding-bottom: 3px; margin-bottom: 4px;\n    }\n\n    .prop-list {\n        display: flex;\n        flex-wrap: wrap;\n        margin: 0 -4px;\n        width: 100%;\n    }\n    .prop-row-wrapper { \n        padding: 1px 4px; \n        box-sizing: border-box; \n        min-width: 55px;\n        flex: 1 0 auto;\n    }\n    .prop-row {\n        display: flex;\n        flex-wrap: wrap;\n        align-items: center;\n        border-bottom: 1px dashed rgba(255,255,255,0.1);\n        padding: 2px 0; margin: 0;\n        line-height: 1.2;\n        font-size: 0.875em;\n        min-width: 0;\n        gap: 4px;\n    }\n    .prop-label {\n        color: #81d4fa;\n        flex: 0 0 auto;\n        max-width: 100%;\n        margin-right: 4px;\n        margin-bottom: 1px;\n        padding-top: 2px;\n        white-space: nowrap !important;\n        overflow: visible !important;\n        text-overflow: clip !important;\n    }\n    .prop-val-container {\n        flex: 1 1 auto;\n        width: auto;\n        display: flex;\n        justify-content: flex-end;\n        align-items: center;\n        min-width: 0;\n    }\n    .prop-val {\n        font-weight: 400;\n        width: auto;\n        max-width: 100%;\n        min-width: 0;\n        overflow-wrap: break-word;\n        word-break: normal;\n    }\n    .checkbox-display {\n        width: 100%;\n        display: flex;\n        justify-content: flex-start;\n    }\n\n    /* List content fallback (works even where :has is unsupported) */\n    .prop-val ul,\n    .prop-val ol {\n        margin: 0;\n        padding-left: 1.2em;\n        text-align: left;\n        line-height: 1.35;\n        list-style-position: outside;\n        list-style-type: disc;\n    }\n    .prop-val ol { list-style-type: decimal; }\n    .prop-val li { margin-bottom: 4px; }\n    .prop-val li:last-child { margin-bottom: 0; }\n    .hidden { display: none !important; }\n\n    /* Stat Bars */\n    .stat-bar-box,\n    .stat-bar-card {\n        margin-bottom: 4px; padding: 4px;\n        background: rgba(0,0,0,0.2); border-radius: 6px;\n        border: 1px solid rgba(255,255,255,0.05);\n    }\n    .stat-bar-header {\n        display: flex; justify-content: space-between; margin-bottom: 4px; font-size: 0.9em;\n    }\n    .stat-bar-label { font-weight: bold; color: #fff; }\n    .stat-bar-val { font-family: monospace; color: #ccc; }\n    \n    .stat-bar-track {\n        width: 100%;\n        height: 8px;\n        background: rgba(0,0,0,0.5);\n        border-radius: 4px;\n        overflow: hidden;\n    }\n    .stat-bar-fill {\n        height: 100%;\n        border-radius: 4px;\n        transition: width 0.3s ease;\n    }\n    /* Bar Colors with Gradients */\n    .bar-red { background: linear-gradient(90deg, #ff5252, #ff8a80); box-shadow: 0 0 5px rgba(255,82,82,0.5); }\n    .bar-green { background: linear-gradient(90deg, #50fa7b, #69f0ae); box-shadow: 0 0 5px rgba(80,250,123,0.5); }\n    .bar-darkgreen { background: linear-gradient(90deg, #05870e, #2e7d32); box-shadow: 0 0 5px rgba(5,135,14,0.5); }\n    .bar-blue { background: linear-gradient(90deg, #4272f5, #82b1ff); box-shadow: 0 0 5px rgba(66,114,245,0.5); }\n    .bar-cyan { background: linear-gradient(90deg, #00e5ff, #84ffff); box-shadow: 0 0 5px rgba(0,229,255,0.5); }\n    .bar-orange { background: linear-gradient(90deg, #fab025, #ffe082); box-shadow: 0 0 5px rgba(250,176,37,0.5); }\n    .bar-yellow { background: linear-gradient(90deg, #faf325, #ffffb0); box-shadow: 0 0 5px rgba(250,243,37,0.5); }\n    .bar-purple { background: linear-gradient(90deg, #8a42f5, #b388ff); box-shadow: 0 0 5px rgba(138,66,245,0.5); }\n    .bar-pink { background: linear-gradient(90deg, #fc8bd5, #ff80ab); box-shadow: 0 0 5px rgba(252,139,213,0.5); }\n    .bar-brown { background: linear-gradient(90deg, #a15012, #8d6e63); box-shadow: 0 0 5px rgba(161,80,18,0.5); }\n    .bar-default { background: linear-gradient(90deg, #ff5252, #ff8a80); }\n\n    /* Grid Layout */\n    .list-grid-view {\n        display: grid;\n        grid-template-columns: repeat(auto-fill, minmax(120px, 1fr));\n        gap: 8px;\n        width: 100%;\n    }\n    .list-inventory-view {\n        display: grid;\n        grid-template-columns: repeat(auto-fill, minmax(200px, 1fr));\n        gap: 8px;\n        width: 100%;\n    }\n    .grid-tile {\n        background: rgba(0, 40, 60, 0.8);\n        border: 1px solid var(--border-color);\n        padding: 6px 10px;\n        border-radius: 4px;\n        display: flex;\n        justify-content: space-between;\n        align-items: center;\n        color: #fff;\n        font-weight: bold;\n        font-size: 0.95em;\n    }\n    .tile-name { \n        overflow: hidden; text-overflow: ellipsis; white-space: nowrap; \n    }\n    .tile-qty {\n        color: var(--accent-primary);\n        font-size: 0.85em;\n        margin-left: 8px;\n        flex-shrink: 0;\n    }\n    /* Shared header style — .nested-section-header used in exported HTML; .grid-group-header builder-only */\n    .nested-section-header,\n    .grid-group-header {\n        font-size: 0.9em; font-weight: bold; color: var(--accent-primary);\n        border-bottom: 1px solid rgba(0, 229, 255, 0.3);\n        text-transform: uppercase; letter-spacing: 0.5px;\n    }\n    .nested-section-header { padding-bottom: 2px; margin-bottom: 4px; margin-top: 8px; }\n    /* .grid-group-header has more vertical breathing room */\n    .grid-group-header { padding-bottom: 4px; margin-bottom: 8px; }\n    .simple-list { margin-top: 4px; }\n    .list-entry { padding: 1px 0; border-bottom: 1px dashed rgba(255,255,255,0.1); }\n    .entry-title { color: var(--text-primary); font-weight: bold; font-size: 0.95em; }\n    .entry-desc { font-size: 0.85em; color: #ccc; }\n    \n    /* Checkbox Row */\n    .kin-checkbox-row {\n        font-size: 0.9em;\n        background: rgba(0,0,0,0.2);\n        padding: 4px 8px;\n        border-radius: 4px;\n        width: 100%;\n        gap: 8px;\n        display: flex;\n        align-items: center;\n        justify-content: space-between;\n        flex-wrap: wrap;\n    }\n    .kin-checkbox-label {\n        display: flex; align-items: center; gap: 6px;\n        cursor: pointer; color: var(--text-primary);\n        user-select: none;\n    }\n    .kin-checkbox-text {\n        color: #81d4fa;\n        display: block;\n        flex: 1 1 auto;\n        min-width: 0;\n        white-space: normal;\n        overflow-wrap: anywhere;\n        word-break: break-word;\n    }\n    .kin-checkbox-control {\n        flex: 0 0 auto;\n        width: auto;\n        min-width: 20px;\n        margin-left: auto;\n        justify-content: flex-end;\n    }\n    .kin-checkbox-label input { margin: 0; cursor: pointer; }\n\n    /* On narrow layouts, place checkbox on next line so long labels remain fully visible */\n    @media (max-width: 560px) {\n        .kin-checkbox-text {\n            flex: 1 0 100%;\n        }\n        .kin-checkbox-control {\n            flex: 1 0 100%;\n            width: 100%;\n            margin-left: 0;\n            justify-content: flex-end;\n        }\n    }\n\n    .img-wrapper {\n        position: relative;\n    }\n    .avatar-img {\n        max-width: 100%;\n        height: auto;\n    }\n    \n    .img-popup-overlay {\n        position: fixed;\n        top: 0;\n        left: 0;\n        width: 100%;\n        height: 100%;\n        background: rgba(0,0,0,0.85);\n        z-index: 9999;\n        display: none;\n        align-items: center;\n        justify-content: center;\n        cursor: zoom-out;\n        padding: 12px;\n        box-sizing: border-box;\n    }\n    .img-popup-content {\n        max-width: calc(100vw - 24px);\n        max-height: calc(100vh - 24px);\n        width: auto;\n        height: auto;\n        display: block;\n        border-radius: 4px;\n        box-shadow: 0 0 20px rgba(0,0,0,0.5);\n        object-fit: contain;\n    }\n    .img-edit-btn {\n        position: absolute;\n        bottom: 8px;\n        right: 8px;\n        background: rgba(0,0,0,0.6);\n        color: white;\n        width: 32px;\n        height: 32px;\n        border-radius: 50%;\n        display: flex;\n        align-items: center;\n        justify-content: center;\n        cursor: pointer;\n        font-size: 16px;\n        border: 1px solid rgba(255,255,255,0.3);\n        transition: background 0.2s;\n        z-index: 10;\n    }\n    .img-edit-btn:hover {\n        background: rgba(0,0,0,0.9);\n        border-color: white;\n    }\n\n    .st-checkbox { width: 20px; height: 20px; cursor: pointer; accent-color: #50fa7b; }\n    .ar-checkbox-input {\n        width: 20px;\n        height: 20px;\n        margin: 0;\n        cursor: pointer;\n        accent-color: #50fa7b;\n        appearance: auto;\n        -webkit-appearance: checkbox;\n        position: static;\n        transform: none;\n    }\n    .lorebook-placeholder-img { width: 100%; height: 150px; border: 2px dashed #ff5252; background: rgba(255, 82, 82, 0.1); border-radius: 4px; display: flex; align-items: center; justify-content: center; color: #ff5252; font-size: 0.9em; padding: 10px; text-align: center; }\n\n    /* Local Pagination (Small) — CardRenderer inline pager; base flex from shared rule above */\n    .pagination-controls-sm { gap: 10px; margin-top: 8px; padding-top: 4px; border-top: 1px dashed rgba(0, 229, 255, 0.15); }\n    .pager-btn-sm { background: transparent; border: 1px solid rgba(0, 229, 255, 0.5); color: #00e5ff; width: 20px; height: 20px; font-size: 0.8em; border-radius: 3px; cursor: pointer; display: flex; align-items: center; justify-content: center; }\n    .pager-btn-sm:disabled { color: #555; border-color: #555; cursor: not-allowed; }\n    .page-info-sm { font-size: 0.75em; color: #888; }\n\n    /* Grid Container & Groups (Builder-side layout wrapper) */\n    .grid-group-card { border: 1px solid rgba(0, 229, 255, 0.15); border-radius: 4px; padding: 8px; background: rgba(0,0,0,0.2); margin-top: 5px; }\n    .grid-group-content { display: flex; flex-wrap: wrap; margin: 0 -4px; }\n    .grid-item { box-sizing: border-box; padding: 4px; min-width: 80px; flex: 1 0 auto; }\n    .grid-item .prop-row { border-bottom: none; background: rgba(255,255,255,0.03); padding: 4px 8px; border-radius: 3px; }\n\n    /* Image Card Layout Wrapper */\n    .image-card { display: flex; flex-direction: column; align-items: center; gap: 10px; }\n    .p-avatar { width: 100%; border: 1px solid #00e5ff; border-radius: 4px; }\n    .p-name { font-family: serif; font-size: 1.2em; color: #00e5ff; }\n\n    /* Quest List Card — canonical class, used by both Builder preview and exported HTML template (tmpl-quest) */\n    .quest-card { background: rgba(255,255,255,0.05); padding: 10px; border-radius: 4px; margin-bottom: 8px; border-left: 3px solid var(--accent-primary); position: relative; }\n    .quest-card-header { display: flex; justify-content: space-between; margin-bottom: 4px; }\n    .quest-card-title { font-weight: bold; color: var(--text-primary); }\n    .quest-card-actions { display: flex; gap: 8px; align-items: center; }\n    .quest-delete-btn { background: rgba(255,100,100,0.2); border: 1px solid rgba(255,100,100,0.4); color: #ff6b6b; padding: 2px 8px; border-radius: 4px; cursor: pointer; font-size: 0.9em; line-height: 1; }\n    .quest-difficulty { font-size: 0.8em; background: #333; padding: 2px 6px; border-radius: 4px; }\n    .quest-desc { font-size: 0.9em; color: var(--text-secondary); margin-bottom: 4px; }\n    .quest-reward { font-size: 0.8em; color: #ffd700; }\n    .quest-last-updated { font-size: 0.75em; color: #888; margin-top: 4px; }\n\n    /* Inventory / Equipment Action item controls */\n    .item-action-wrap { position: relative; width: 24px; display: flex; align-items: center; justify-content: center; flex-shrink: 0; }\n    .item-menu-btn { background: rgba(0,229,255,0.15); border: 1px solid rgba(0,229,255,0.4); color: #00e5ff; border-radius: 4px; font-size: 14px; cursor: pointer; padding: 0 6px; line-height: 18px; z-index: 10; }\n    .item-action-menu { display: none; position: absolute; bottom: 22px; right: 0; min-width: 100px; background: rgba(0,31,63,0.95); border: 1px solid rgba(0,229,255,0.4); border-radius: 4px; box-shadow: 0 4px 12px rgba(0,0,0,0.4); z-index: 9999; overflow: hidden; }\n    .action-equip-btn, .action-delete-btn { display: none; width: 100%; text-align: left; background: transparent; border: none; padding: 6px 10px; cursor: pointer; font-size: 0.8em; }\n    .action-equip-btn { display: none; color: #00e5ff; }\n    .action-delete-btn { display: block; color: #ff8a80; }\n    .unequip-btn { background: rgba(255,100,100,0.2); border: 1px solid rgba(255,100,100,0.4); color: #ff6b6b; padding: 4px 8px; border-radius: 4px; cursor: pointer; font-size: 1em; line-height: 1; min-width: 30px; }\n\n    /* Item Detail Modal — ID-based; used only in exported HTML (detail-modal popup for item inspection) */\n    #detail-modal { display: none; position: fixed; inset: 0; background: rgba(0,0,0,0.85); z-index: 10000; justify-content: center; align-items: center; backdrop-filter: blur(2px); }\n    #detail-content { background: #001f3f; border: 1px solid #00e5ff; padding: 20px; border-radius: 8px; width: 90%; max-width: 500px; max-height: 80vh; overflow-y: auto; color: #e0f7fa; position: relative; box-shadow: 0 0 20px rgba(0, 229, 255, 0.2); }\n    #detail-close-btn { position: absolute; top: 10px; right: 15px; background: none; border: none; color: #81d4fa; font-size: 24px; cursor: pointer; }\n    #detail-close-btn:hover { color: #fff; }\n    #detail-title { margin-top: 0; color: #00e5ff; border-bottom: 1px solid rgba(0,229,255,0.3); padding-bottom: 10px; }\n    .detail-row { display: flex; margin-bottom: 5px; font-size: 0.9em; }\n    .detail-key { font-weight: bold; color: #81d4fa; min-width: 100px; }\n    .detail-val { color: #e0f7fa; white-space: pre-wrap; }\n\n    /* FF + MVU Narrative state */\n    .ffsm-toolbar { display:flex; gap:6px; align-items:center; position:sticky; top:0; z-index:5; padding:4px 0 8px; background:#002b4c; }\n    .ffsm-search { flex:1; min-width:120px; background:rgba(0,0,0,.32); border:1px solid var(--border-color); color:var(--text-primary); border-radius:4px; padding:7px 9px; font:inherit; }\n    .ffsm-btn { background:rgba(0,229,255,.1); border:1px solid var(--border-color); color:var(--accent-primary); border-radius:4px; padding:6px 9px; cursor:pointer; white-space:nowrap; }\n    .ffsm-scroll { height:clamp(620px, calc(100vh - 170px), 840px); overflow-y:auto; overflow-x:hidden; padding-right:4px; }\n    .ffsm-stack { display:flex; flex-direction:column; gap:7px; padding-bottom:10px; }\n    .ffsm-top, .ffsm-node { background:rgba(0,20,40,.55); border:1px solid rgba(0,229,255,.22); border-radius:5px; overflow:hidden; }\n    .ffsm-node { margin:4px 0 0 10px; background:rgba(0,0,0,.14); border-color:rgba(129,212,250,.16); }\n    .ffsm-top > summary, .ffsm-node > summary { cursor:pointer; list-style:none; color:var(--accent-primary); font-weight:700; padding:7px 9px; display:flex; align-items:center; gap:6px; overflow-wrap:anywhere; }\n    .ffsm-top > summary::-webkit-details-marker, .ffsm-node > summary::-webkit-details-marker { display:none; }\n    .ffsm-top > summary::before, .ffsm-node > summary::before { content:'▸'; color:var(--text-secondary); transition:transform .15s; }\n    .ffsm-top[open] > summary::before, .ffsm-node[open] > summary::before { transform:rotate(90deg); }\n    .ffsm-body { padding:0 8px 8px; }\n    .ffsm-row { display:grid; grid-template-columns:minmax(100px,32%) minmax(0,1fr); gap:8px; padding:5px 2px; border-top:1px dashed rgba(255,255,255,.08); font-size:.84em; }\n    .ffsm-key { color:var(--text-secondary); overflow-wrap:anywhere; }\n    .ffsm-val { color:var(--text-primary); white-space:pre-wrap; overflow-wrap:anywhere; }\n    .ffsm-empty { color:#90a4ae; padding:10px; text-align:center; }\n    .ffsm-count { margin-left:auto; color:#90a4ae; font-size:.78em; font-weight:400; }\n    .ffsm-relbar { height:4px; background:rgba(0,0,0,.42); border-radius:2px; overflow:hidden; margin-top:3px; }\n    .ffsm-relfill { height:100%; background:linear-gradient(90deg,#00b8d4,#69f0ae); }\n\n\n\n    /* Compact Overview v2.3 */\n    .ff23-overview { display:flex; flex-direction:column; gap:10px; }\n    /* Overview v2.5 — compact Figma-based layout */\n    .ff25-grid {\n        display:grid;\n        grid-template-columns:minmax(245px,29%) minmax(0,1fr);\n        grid-template-areas:\"left right\" \"quests quests\";\n        gap:12px;\n        align-items:stretch;\n    }\n    .ff25-left { grid-area:left; display:grid; grid-template-rows:190px 448px; gap:14px; min-width:0; }\n    .ff25-right { grid-area:right; display:grid; grid-template-rows:228px 412px; gap:12px; min-width:0; }\n    .ff25-lower { display:grid; grid-template-columns:minmax(255px,47.3%) minmax(370px,1fr); gap:12px; min-width:0; }\n    .ff25-lower.ff25-no-hph { grid-template-columns:1fr; }\n    .ff25-card {\n        min-width:0;\n        padding:11px 12px;\n        border:1px solid var(--border-color);\n        border-radius:8px;\n        background:var(--background-card);\n        overflow:hidden;\n    }\n    .ff25-title {\n        color:var(--accent-primary);\n        font-weight:700;\n        line-height:1.25;\n        padding-bottom:7px;\n        margin-bottom:8px;\n        border-bottom:1px solid var(--border-color);\n    }\n    .ff25-stats,.ff25-world,.ff25-avatar,.ff25-character { min-height:0; }\n    .ff25-hph { display:flex; flex-direction:column; min-height:0; }\n    .ff25-quests { grid-area:quests; }\n\n    .ff25-stat-list {\n        display:grid;\n        grid-template-columns:repeat(3,minmax(0,1fr));\n        gap:7px;\n        min-height:106px;\n        align-items:center;\n    }\n    .ff25-stat {\n        display:grid;\n        grid-template-columns:30px minmax(38px,1fr);\n        grid-template-rows:1fr auto;\n        column-gap:7px;\n        justify-content:center;\n        min-width:0;\n    }\n    .ff25-stat-track {\n        grid-row:1;\n        position:relative;\n        width:30px;\n        height:88px;\n        overflow:hidden;\n        border:1px solid rgba(196,239,249,.46);\n        border-radius:17px;\n        background:rgba(127,163,175,.42);\n        box-shadow:inset 0 0 0 1px rgba(0,0,0,.12);\n    }\n    .ff25-stat-fill {\n        position:absolute;\n        inset:auto 0 0;\n        height:0;\n        border-radius:16px;\n        transition:height .3s ease;\n    }\n    .ff25-stat-numbers {\n        align-self:center;\n        min-width:0;\n        color:#eefaff;\n        font:700 .96em/1.15 ui-monospace,SFMono-Regular,Consolas,monospace;\n    }\n    .ff25-stat-current,.ff25-stat-max { display:block; overflow:hidden; text-overflow:ellipsis; }\n    .ff25-stat-max { color:#8fc6d8; margin-top:10px; font-weight:500; }\n    .ff25-stat-name {\n        grid-column:1 / -1;\n        color:var(--text-secondary);\n        font-size:.76em;\n        font-weight:700;\n        text-align:left;\n        padding-left:8px;\n        margin-top:4px;\n    }\n    .ff25-hp { background:linear-gradient(180deg,#ff8d88,#ff5c63); }\n    .ff25-mp { background:linear-gradient(180deg,#75a9ff,#4276ef); }\n    .ff25-sp { background:linear-gradient(180deg,#69e8aa,#2fcf82); }\n\n    .ff25-rows { display:flex; flex-direction:column; }\n    .ff25-row {\n        display:grid;\n        grid-template-columns:minmax(82px,31%) minmax(0,1fr);\n        gap:10px;\n        padding:6px 0;\n        border-bottom:1px dashed rgba(255,255,255,.1);\n        font-size:calc(.875em + .5px);\n        line-height:1.25;\n    }\n    .ff25-row:last-child { border-bottom:0; }\n    .ff25-label { color:var(--text-secondary); white-space:nowrap; }\n    .ff25-value { min-width:0; color:var(--text-primary); text-align:right; overflow-wrap:anywhere; }\n    .ff25-world .ff25-row { padding:7px 0; }\n\n    .ff25-avatar-center { display:flex; justify-content:center; align-items:flex-start; }\n    .ff25-avatar-shell { position:relative; width:min(92%,353px); }\n    .ff25-avatar-image {\n        display:none;\n        width:100%;\n        height:auto;\n        max-height:390px;\n        object-fit:contain;\n        border:1px solid var(--accent-primary);\n        border-radius:5px;\n        cursor:pointer;\n    }\n    .ff25-avatar-placeholder {\n        display:flex;\n        align-items:center;\n        justify-content:center;\n        width:100%;\n        height:390px;\n        border:1px solid rgba(0,229,255,.34);\n        border-radius:5px;\n        background:rgba(255,255,255,.015);\n        color:#719eae;\n        font-weight:700;\n    }\n    .ff25-avatar-shell:has(.ff25-avatar-image[style*=\"display: block\"]) .ff25-avatar-placeholder { display:none; }\n    .ff25-character { display:flex; flex-direction:column; }\n    .ff25-character .ff25-rows { flex:1; justify-content:space-evenly; }\n\n    .ff25-hph-head { display:flex; align-items:center; }\n    .ff25-hph-layout {\n        width:min(100%,357px);\n        margin:0 auto;\n        display:flex;\n        flex-direction:column;\n        justify-content:space-between;\n        min-height:344px;\n        flex:1;\n    }\n    .ff25-reservoirs,.ff25-hph-bottom { position:relative; width:100%; aspect-ratio:357/158; }\n    .ff25-reservoir {\n        position:absolute;\n        top:0;\n        width:44.26%;\n        aspect-ratio:1;\n        overflow:hidden;\n        border:1.5px solid var(--accent-primary);\n        border-radius:50%;\n        background:#052938;\n    }\n    .ff25-reservoir:last-child { left:55.74%; }\n    .ff25-reservoir-fill { position:absolute; inset:auto 0 0; height:0; transition:height .3s ease; opacity:.78; }\n    .ff25-bladder-fill { background:linear-gradient(180deg,#f4d66e,#d9aa31); }\n    .ff25-semen-fill { background:linear-gradient(180deg,#fff,#dce9ed); }\n    .ff25-reservoir-copy { position:absolute; inset:0; z-index:1; display:flex; flex-direction:column; align-items:center; justify-content:center; text-align:center; text-shadow:0 1px 2px #00141d; }\n    .ff25-reservoir-label,.ff25-meter-label,.ff25-dimension-label { color:var(--text-secondary); font-size:.62em; font-weight:700; letter-spacing:.04em; }\n    .ff25-reservoir-value { color:#f3fbff; font:700 1.05em/1.1 ui-monospace,SFMono-Regular,Consolas,monospace; margin-top:7px; }\n    .ff25-reservoir-unit { color:#9ac5d2; font-size:.62em; margin-top:3px; }\n    .ff25-meter {\n        position:absolute;\n        top:0;\n        width:18.21%;\n        height:100%;\n        overflow:hidden;\n        border:1.5px solid var(--accent-primary);\n        border-radius:999px;\n        background:#052938;\n    }\n    .ff25-meter-arousal { left:22.13%; }\n    .ff25-meter-fill { position:absolute; inset:auto 0 0; height:0; transition:height .3s ease; opacity:.9; }\n    .ff25-erection-fill { background:linear-gradient(180deg,#f07179,#c53f50); }\n    .ff25-arousal-fill { background:linear-gradient(180deg,#ee8ac4,#c75399); }\n    .ff25-meter-copy { position:absolute; inset:0; z-index:1; display:flex; flex-direction:column; align-items:center; justify-content:space-between; padding:13px 3px; text-align:center; text-shadow:0 1px 2px #00141d; }\n    .ff25-meter-value { color:#f3fbff; font:700 .9em/1 ui-monospace,SFMono-Regular,Consolas,monospace; }\n    .ff25-dimension-box {\n        position:absolute;\n        left:54.62%;\n        top:0;\n        width:44.26%;\n        height:100%;\n        display:grid;\n        grid-template-rows:1fr 1fr;\n        border:1.5px solid var(--accent-primary);\n        border-radius:18px;\n        overflow:hidden;\n        background:#0b3c4d;\n    }\n    .ff25-dimension { display:flex; align-items:center; justify-content:space-between; gap:5px; padding:8px 12px; min-width:0; }\n    .ff25-dimension + .ff25-dimension { border-top:1px solid rgba(0,229,255,.38); }\n    .ff25-dimension-main { text-align:right; white-space:nowrap; }\n    .ff25-dimension-number { color:#f2fbff; font:700 1.05em/1 ui-monospace,SFMono-Regular,Consolas,monospace; }\n    .ff25-dimension-unit { color:#8ab9c8; font-size:.58em; margin-left:2px; }\n\n    .ff25-quests .prop-list { margin:0; }\n    .ff25-quests .prop-row-wrapper { padding:0; }\n    .ff25-quests .list-collapse-wrapper { margin:0; }\n\n    @media (max-width:960px) {\n        .ff25-grid { grid-template-columns:1fr; grid-template-areas:\"left\" \"right\" \"quests\"; }\n        .ff25-left,.ff25-right { grid-template-rows:auto; }\n        .ff25-left { grid-template-columns:minmax(230px,.7fr) minmax(270px,1fr); }\n        .ff25-right { grid-template-rows:auto; }\n        .ff25-lower { grid-template-columns:minmax(255px,.9fr) minmax(370px,1.1fr); }\n    }\n    @media (max-width:720px) {\n        .ff25-grid { gap:8px; }\n        .ff25-left,.ff25-lower { grid-template-columns:1fr; gap:8px; }\n        .ff25-avatar-shell { width:min(84%,310px); }\n        .ff25-hph-layout { min-height:auto; }\n    }\n    @media (max-width:430px) {\n        body { padding:4px; }\n        .tab-content { padding:6px; }\n        .ff25-card { padding:9px; }\n        .ff25-stat-list { gap:2px; }\n        .ff25-stat { grid-template-columns:25px minmax(32px,1fr); column-gap:4px; }\n        .ff25-stat-track { width:25px; height:76px; }\n        .ff25-stat-numbers { font-size:.82em; }\n        .ff25-dimension { padding-inline:7px; }\n        .ff25-reservoir-label,.ff25-meter-label,.ff25-dimension-label { font-size:.55em; }\n    }\n\n    /* Persistent Outfit / Wardrobe */\n    .outfit-tab-btn { color:#f3a6da; }\n    .outfit-tab-btn.active { color:#ff7ac8; border-bottom-color:#ff7ac8; }\n    .outfit-shell { --outfit-accent:#ff7ac8; --outfit-soft:#f3a6da; --outfit-border:rgba(255,122,200,.38); display:flex; flex-direction:column; gap:10px; }\n    .outfit-toolbar { display:flex; align-items:center; gap:8px; flex-wrap:wrap; padding:8px; background:rgba(54,8,42,.42); border:1px solid var(--outfit-border); border-radius:7px; }\n    .outfit-toolbar-label { color:var(--outfit-soft); font-size:.82em; font-weight:700; margin-right:2px; }\n    .outfit-owner-tabs { display:flex; flex-wrap:wrap; gap:6px; }\n    .outfit-owner-btn { appearance:none; border:1px solid var(--outfit-border); background:rgba(255,122,200,.08); color:#f7d7ec; border-radius:999px; padding:5px 11px; cursor:pointer; font:inherit; font-size:.8em; }\n    .outfit-owner-btn:hover { background:rgba(255,122,200,.16); }\n    .outfit-owner-btn.active { color:#fff; border-color:var(--outfit-accent); background:rgba(255,122,200,.28); box-shadow:0 0 10px rgba(255,122,200,.12); }\n    .outfit-status { margin-left:auto; color:#cfa9c4; font-size:.74em; }\n    .outfit-columns { display:grid; grid-template-columns:minmax(0,1fr) minmax(0,1fr); gap:10px; }\n    .outfit-panel { min-width:0; background:rgba(45,5,34,.48); border:1px solid var(--outfit-border); border-radius:7px; padding:9px; }\n    .outfit-panel-title { color:var(--outfit-accent); font-weight:800; font-size:.92em; padding-bottom:5px; margin-bottom:7px; border-bottom:1px solid var(--outfit-border); display:flex; justify-content:space-between; gap:8px; }\n    .outfit-count { color:#cfa9c4; font-weight:400; }\n    .outfit-list { display:flex; flex-direction:column; gap:6px; }\n    .outfit-empty { color:#a9799a; font-size:.8em; text-align:center; padding:14px 6px; }\n    .outfit-item { display:grid; grid-template-columns:minmax(0,1fr) auto; gap:5px 8px; padding:8px; border:1px solid rgba(255,122,200,.22); border-radius:6px; background:linear-gradient(135deg,rgba(255,122,200,.1),rgba(98,34,90,.1)); }\n    .outfit-item-main { min-width:0; }\n    .outfit-item-name { color:#fff0fa; font-size:.86em; font-weight:700; overflow-wrap:anywhere; }\n    .outfit-badges { display:flex; flex-wrap:wrap; gap:4px; margin-top:4px; }\n    .outfit-badge { border:1px solid rgba(255,122,200,.28); border-radius:999px; padding:1px 6px; color:#e9b9d8; font-size:.66em; line-height:1.45; }\n    .outfit-item-detail { grid-column:1 / -1; color:#cdb6c6; font-size:.72em; line-height:1.35; overflow-wrap:anywhere; }\n    .outfit-item-state { color:#f0a9d5; }\n    .outfit-action { align-self:start; appearance:none; border:1px solid var(--outfit-accent); color:#ffd9ef; background:rgba(255,122,200,.13); border-radius:5px; padding:4px 8px; cursor:pointer; font:inherit; font-size:.7em; white-space:nowrap; }\n    .outfit-action:hover { background:rgba(255,122,200,.28); }\n    @media (max-width:680px) { .outfit-columns { grid-template-columns:1fr; } .outfit-status { width:100%; margin-left:0; } }";
export const LEGACY_STATUS_BODY_HTML = "<!-- DB Upgrade Utility Placeholder -->\n    <UpgradeAR_DB_Holder/>\n\n    <!-- Main Container -->\n    <!-- Forced to 100% width for export as requested -->\n    <div class=\"status-container\" style=\"width: 100%\">\n        \n        <!-- Tab Navigation -->\n        <div class=\"tab-nav\">\n            <div class=\"tab-btn active\" onclick=\"selectTab('tab-tab-1', this)\">Overview</div>\n            <div class=\"tab-btn \" onclick=\"selectTab('tab-tab-1770046656361', this)\">Attributes</div>\n            <div class=\"tab-btn \" onclick=\"selectTab('tab-tab-1770138241595', this)\">Familiars</div>\n            <div class=\"tab-btn outfit-tab-btn\" onclick=\"selectTab('tab-outfits', this)\">Wardrobe</div>\n            <div class=\"tab-btn \" onclick=\"selectTab('tab-tab-1770203490813', this)\">Equipments</div>\n            <div class=\"tab-btn \" onclick=\"selectTab('tab-tab-1770205420551', this)\">Items</div>\n            <div class=\"tab-btn \" onclick=\"selectTab('tab-tab-1770205502569', this)\">Others</div>\n            <div class=\"tab-btn \" onclick=\"selectTab('tab-ff-state', this)\">FF State</div>\n        </div>\n\n        <!-- Tab Content -->\n\n    <div id=\"tab-tab-1\" class=\"tab-content active\">\n        <div class=\"ff25-grid\" id=\"ff25-grid\">\n            <div class=\"ff25-left\">\n                <section class=\"ff25-card ff25-stats\">\n                    <div class=\"ff25-title\">Main Stats</div>\n                    <div class=\"ff25-stat-list\">\n                        <div class=\"ff25-stat\" data-ff25-cur=\"Mainchar.Hp_curr\" data-ff25-max=\"Mainchar.Hp_max\"><div class=\"ff25-stat-track\"><div class=\"ff25-stat-fill ff25-hp\"></div></div><div class=\"ff25-stat-numbers\"><span class=\"ff25-stat-current\">—</span><span class=\"ff25-stat-max\">—</span></div><div class=\"ff25-stat-name\">HP</div></div>\n                        <div class=\"ff25-stat\" data-ff25-cur=\"Mainchar.Mp_curr\" data-ff25-max=\"Mainchar.Mp_max\"><div class=\"ff25-stat-track\"><div class=\"ff25-stat-fill ff25-mp\"></div></div><div class=\"ff25-stat-numbers\"><span class=\"ff25-stat-current\">—</span><span class=\"ff25-stat-max\">—</span></div><div class=\"ff25-stat-name\">MP</div></div>\n                        <div class=\"ff25-stat\" data-ff25-cur=\"Mainchar.Sta_curr\" data-ff25-max=\"Mainchar.Sta_max\"><div class=\"ff25-stat-track\"><div class=\"ff25-stat-fill ff25-sp\"></div></div><div class=\"ff25-stat-numbers\"><span class=\"ff25-stat-current\">—</span><span class=\"ff25-stat-max\">—</span></div><div class=\"ff25-stat-name\">ST</div></div>\n                    </div>\n                </section>\n                <section class=\"ff25-card ff25-avatar\">\n                    <div class=\"ff25-title\">Avatar</div>\n                    <div class=\"ff25-avatar-center\"><div class=\"ff25-avatar-shell img-wrapper\" data-bind-fullpath=\"Mainchar.Image\"><img class=\"ff25-avatar-image\" data-bind-img=\"Mainchar.Image\" alt=\"Avatar\" onclick=\"showImagePopup(this.src)\"><div class=\"ff25-avatar-placeholder\">IMAGE</div><div class=\"img-edit-btn\" data-save-root=\"Mainchar\" data-save-leaf=\"Image\" onclick=\"handleEditClick(event,this)\">✎</div></div></div>\n                </section>\n            </div>\n            <div class=\"ff25-right\">\n                <section class=\"ff25-card ff25-world\">\n                    <div class=\"ff25-title\">World Info</div>\n                    <div class=\"ff25-rows\">\n                        <div class=\"ff25-row\"><span class=\"ff25-label\">Date</span><span class=\"ff25-value\" data-bind-val=\"World.Date\">—</span></div>\n                        <div class=\"ff25-row\"><span class=\"ff25-label\">Time</span><span class=\"ff25-value\" data-bind-val=\"World.Time\">—</span></div>\n                        <div class=\"ff25-row\"><span class=\"ff25-label\">Location</span><span class=\"ff25-value\" data-bind-val=\"World.Location\">—</span></div>\n                        <div class=\"ff25-row\"><span class=\"ff25-label\">Weather</span><span class=\"ff25-value\" data-bind-val=\"World.Weather\">—</span></div>\n                    </div>\n                </section>\n                <div class=\"ff25-lower\" id=\"ff25-lower\">\n                    <section class=\"ff25-card ff25-character\">\n                        <div class=\"ff25-title\">Character Status</div>\n                        <div class=\"ff25-rows\">\n                            <div class=\"ff25-row\"><span class=\"ff25-label\">Name</span><span class=\"ff25-value\" data-bind-val=\"Mainchar.Name\">—</span></div>\n                            <div class=\"ff25-row\"><span class=\"ff25-label\">Age</span><span class=\"ff25-value\" data-bind-val=\"Mainchar.Age\">—</span></div>\n                            <div class=\"ff25-row\"><span class=\"ff25-label\">Gender</span><span class=\"ff25-value\" data-bind-val=\"Mainchar.Gender\">—</span></div>\n                            <div class=\"ff25-row\"><span class=\"ff25-label\">Occupation</span><span class=\"ff25-value\" data-bind-val=\"Mainchar.Occupation\">—</span></div>\n                            <div class=\"ff25-row\"><span class=\"ff25-label\">Race</span><span class=\"ff25-value\" data-bind-val=\"Mainchar.Race\">—</span></div>\n                            <div class=\"ff25-row\"><span class=\"ff25-label\">Level / Exp</span><span class=\"ff25-value\"><span data-bind-val=\"Mainchar.Level\">—</span> / <span data-bind-val=\"Mainchar.Exp\">—</span></span></div>\n                            <div class=\"ff25-row\"><span class=\"ff25-label\">Mental State</span><span class=\"ff25-value\" data-bind-val=\"Mainchar.Mental_state\">—</span></div>\n                            <div class=\"ff25-row\"><span class=\"ff25-label\">Core Point</span><span class=\"ff25-value\" data-bind-val=\"Mainchar.Core-points\">—</span></div>\n                        </div>\n                    </section>\n                    <section class=\"ff25-card ff25-hph\" id=\"ff25-hph\">\n                        <div class=\"ff25-title ff25-hph-head\">Genitalia Info</div>\n                        <div class=\"ff25-hph-layout\">\n                            <div class=\"ff25-reservoirs\">\n                                <div class=\"ff25-reservoir\"><div class=\"ff25-reservoir-fill ff25-bladder-fill\" id=\"ff25-bladder-fill\"></div><div class=\"ff25-reservoir-copy\"><div class=\"ff25-reservoir-label\">BLADDER</div><div class=\"ff25-reservoir-value\" id=\"ff25-bladder-value\">—</div><div class=\"ff25-reservoir-unit\">/ 10</div></div></div>\n                                <div class=\"ff25-reservoir\"><div class=\"ff25-reservoir-fill ff25-semen-fill\" id=\"ff25-semen-fill\"></div><div class=\"ff25-reservoir-copy\"><div class=\"ff25-reservoir-label\">SEMEN</div><div class=\"ff25-reservoir-value\" id=\"ff25-semen-value\">—</div><div class=\"ff25-reservoir-unit\">ml</div></div></div>\n                            </div>\n                            <div class=\"ff25-hph-bottom\">\n                                <div class=\"ff25-meter\"><div class=\"ff25-meter-fill ff25-erection-fill\" id=\"ff25-erection-fill\"></div><div class=\"ff25-meter-copy\"><div class=\"ff25-meter-label\">ERECTION</div><div class=\"ff25-meter-value\"><span id=\"ff25-erection-value\">—</span><small>/10</small></div></div></div>\n                                <div class=\"ff25-meter ff25-meter-arousal\"><div class=\"ff25-meter-fill ff25-arousal-fill\" id=\"ff25-arousal-fill\"></div><div class=\"ff25-meter-copy\"><div class=\"ff25-meter-label\">AROUSAL</div><div class=\"ff25-meter-value\"><span id=\"ff25-arousal-value\">—</span><small>/10</small></div></div></div>\n                                <div class=\"ff25-dimension-box\">\n                                    <div class=\"ff25-dimension\"><div class=\"ff25-dimension-label\">LENGTH</div><div class=\"ff25-dimension-main\"><span class=\"ff25-dimension-number\" id=\"ff25-length-value\">—</span><span class=\"ff25-dimension-unit\">cm</span></div></div>\n                                    <div class=\"ff25-dimension\"><div class=\"ff25-dimension-label\">GIRTH</div><div class=\"ff25-dimension-main\"><span class=\"ff25-dimension-number\" id=\"ff25-girth-value\">—</span><span class=\"ff25-dimension-unit\">cm</span></div></div>\n                                </div>\n                            </div>\n                        </div>\n                    </section>\n                </div>\n            </div>\n            <section class=\"ff25-card ff25-quests\">\n                <div class=\"ff25-title\" id=\"lbl_blk_blk_1770135834327\">Current Quests</div>\n                <div id=\"blk-blk-1770135834327\" class=\"prop-list\" data-bind-root=\"Mainchar\" data-template=\"tpl-blk-blk-1770135834327\" data-page-size=\"5\"></div>\n                <template id=\"tpl-blk-blk-1770135834327\"><div class=\"prop-row-wrapper\" style=\"width:100%\"><div class=\"list-collapse-wrapper\"><div class=\"nested-section-header list-collapse-header\" data-target=\"list-crd-1770135842396\" style=\"cursor:pointer;display:flex;justify-content:space-between;align-items:center\"><span></span><span class=\"list-collapse-arrow\" style=\"font-size:.8em;opacity:.6\">▼</span></div><div class=\"list-collapse-body\"><div id=\"list-crd-1770135842396\" class=\"simple-list\" data-bind-list=\"Quests\" data-bind-list-fullpath=\"Mainchar.Quests\" data-list-type=\"quest\" data-allow-delete=\"1\"></div></div></div></div></template>\n            </section>\n        </div>\n    </div>\n\n    <div id=\"tab-tab-1770046656361\" class=\"tab-content \">\n        <div class=\"grid-row\">\n            \n        <div class=\"col-wrapper\" style=\"width:50%\">\n            <div class=\"info-card\" style=\"\">\n                <div class=\"card-header\" id=\"lbl_blk_blk_1770046675226\">Base Attributes</div>\n                \n                <!-- Container for Dynamic Content -->\n                <div id=\"blk-blk-1770046675226\" class=\"prop-list\" data-bind-root=\"Mainchar\" data-template=\"tpl-blk-blk-1770046675226\" data-page-size=\"5\">\n                    <!-- Content will be injected here -->\n                </div>\n\n                <!-- Template -->\n                <template id=\"tpl-blk-blk-1770046675226\">\n                    \n            <div class=\"prop-row-wrapper\" style=\"width:100%\">\n                \n                <div class=\"prop-row\" data-bind-fullpath=\"Mainchar.Strength\">\n                    <span class=\"prop-label\" id=\"lbl_statrow_crd_1770136694112\" >Str</span>\n                    <div class=\"prop-val-container\">\n                        <span class=\"prop-val\"  data-bind-val=\"Strength\">???</span>\n                    </div>\n                </div> \n            </div>\n            <div class=\"prop-row-wrapper\" style=\"width:100%\">\n                \n                <div class=\"prop-row\" data-bind-fullpath=\"Mainchar.Agility\">\n                    <span class=\"prop-label\" id=\"lbl_statrow_crd_1770136714637\" >Agi</span>\n                    <div class=\"prop-val-container\">\n                        <span class=\"prop-val\"  data-bind-val=\"Agility\">???</span>\n                    </div>\n                </div> \n            </div>\n            <div class=\"prop-row-wrapper\" style=\"width:100%\">\n                \n                <div class=\"prop-row\" data-bind-fullpath=\"Mainchar.Constitution\">\n                    <span class=\"prop-label\" id=\"lbl_statrow_crd_1770137031643\" >Con</span>\n                    <div class=\"prop-val-container\">\n                        <span class=\"prop-val\"  data-bind-val=\"Constitution\">???</span>\n                    </div>\n                </div> \n            </div>\n            <div class=\"prop-row-wrapper\" style=\"width:100%\">\n                \n                <div class=\"prop-row\" data-bind-fullpath=\"Mainchar.Intelligence\">\n                    <span class=\"prop-label\" id=\"lbl_statrow_crd_1770137041752\" >Int</span>\n                    <div class=\"prop-val-container\">\n                        <span class=\"prop-val\"  data-bind-val=\"Intelligence\">???</span>\n                    </div>\n                </div> \n            </div>\n            <div class=\"prop-row-wrapper\" style=\"width:100%\">\n                \n                <div class=\"prop-row\" data-bind-fullpath=\"Mainchar.Wisdom\">\n                    <span class=\"prop-label\" id=\"lbl_statrow_crd_1770137088501\" >Wis</span>\n                    <div class=\"prop-val-container\">\n                        <span class=\"prop-val\"  data-bind-val=\"Wisdom\">???</span>\n                    </div>\n                </div> \n            </div>\n            <div class=\"prop-row-wrapper\" style=\"width:100%\">\n                \n                <div class=\"prop-row\" data-bind-fullpath=\"Mainchar.Charisma\">\n                    <span class=\"prop-label\" id=\"lbl_statrow_crd_1770137108059\" >Cha</span>\n                    <div class=\"prop-val-container\">\n                        <span class=\"prop-val\"  data-bind-val=\"Charisma\">???</span>\n                    </div>\n                </div> \n            </div>\n                </template>\n            </div>\n        </div>\n        <div class=\"col-wrapper\" style=\"width:50%\">\n            <div class=\"info-card\" style=\"\">\n                <div class=\"card-header\" id=\"lbl_blk_blk_1770136606429\">Combat Stats</div>\n                \n                <!-- Container for Dynamic Content -->\n                <div id=\"blk-blk-1770136606429\" class=\"prop-list\" data-bind-root=\"Mainchar\" data-template=\"tpl-blk-blk-1770136606429\" data-page-size=\"5\">\n                    <!-- Content will be injected here -->\n                </div>\n\n                <!-- Template -->\n                <template id=\"tpl-blk-blk-1770136606429\">\n                    \n            <div class=\"prop-row-wrapper\" style=\"width:100%\">\n                \n                <div class=\"prop-row\" data-bind-fullpath=\"Mainchar.Physical_attack\">\n                    <span class=\"prop-label\" id=\"lbl_statrow_crd_1770137968763\" >P_Atk</span>\n                    <div class=\"prop-val-container\">\n                        <span class=\"prop-val\"  data-bind-val=\"Physical_attack\">???</span>\n                    </div>\n                </div> \n            </div>\n            <div class=\"prop-row-wrapper\" style=\"width:100%\">\n                \n                <div class=\"prop-row\" data-bind-fullpath=\"Mainchar.Physical_defense\">\n                    <span class=\"prop-label\" id=\"lbl_statrow_crd_1770138024815\" >P_Def</span>\n                    <div class=\"prop-val-container\">\n                        <span class=\"prop-val\"  data-bind-val=\"Physical_defense\">???</span>\n                    </div>\n                </div> \n            </div>\n            <div class=\"prop-row-wrapper\" style=\"width:100%\">\n                \n                <div class=\"prop-row\" data-bind-fullpath=\"Mainchar.Magic_attack\">\n                    <span class=\"prop-label\" id=\"lbl_statrow_crd_1770138039757\" >M_Atk</span>\n                    <div class=\"prop-val-container\">\n                        <span class=\"prop-val\"  data-bind-val=\"Magic_attack\">???</span>\n                    </div>\n                </div> \n            </div>\n            <div class=\"prop-row-wrapper\" style=\"width:100%\">\n                \n                <div class=\"prop-row\" data-bind-fullpath=\"Mainchar.Magic_defense\">\n                    <span class=\"prop-label\" id=\"lbl_statrow_crd_1770138066356\" >M_Def</span>\n                    <div class=\"prop-val-container\">\n                        <span class=\"prop-val\"  data-bind-val=\"Magic_defense\">???</span>\n                    </div>\n                </div> \n            </div>\n            <div class=\"prop-row-wrapper\" style=\"width:100%\">\n                \n                <div class=\"prop-row\" data-bind-fullpath=\"Mainchar.Magic_assist\">\n                    <span class=\"prop-label\" id=\"lbl_statrow_crd_1770138086951\" >M_Ast</span>\n                    <div class=\"prop-val-container\">\n                        <span class=\"prop-val\"  data-bind-val=\"Magic_assist\">???</span>\n                    </div>\n                </div> \n            </div>\n                </template>\n            </div>\n        </div>\n        <div class=\"col-wrapper\" style=\"width:100%\">\n            <div class=\"info-card\" style=\"\">\n                <div class=\"card-header\" id=\"lbl_blk_blk_1770136622937\">Skill List</div>\n                \n                <!-- Container for Dynamic Content -->\n                <div id=\"blk-blk-1770136622937\" class=\"prop-list\" data-bind-root=\"Mainchar\" data-template=\"tpl-blk-blk-1770136622937\" data-page-size=\"5\">\n                    <!-- Content will be injected here -->\n                </div>\n\n                <!-- Template -->\n                <template id=\"tpl-blk-blk-1770136622937\">\n                    \n            <div class=\"prop-row-wrapper\" style=\"width:100%\">\n                \n                <div class=\"list-collapse-wrapper\">\n                    <div class=\"nested-section-header list-collapse-header\" data-target=\"list-crd-1770138116086\" style=\"cursor:pointer; display:flex; justify-content:space-between; align-items:center;\">\n                        <span></span><span class=\"list-collapse-arrow\" style=\"font-size:0.8em; opacity:0.6;\">▼</span>\n                    </div>\n                    <div class=\"list-collapse-body\">\n                        <div id=\"list-crd-1770138116086\" class=\"simple-list\" data-bind-list=\"Skills\" data-bind-list-fullpath=\"Mainchar.Skills\" data-list-type=\"simple\" data-allow-edit=\"1\" data-allow-delete=\"1\"></div>\n                    </div>\n                </div> \n            </div>\n                </template>\n            </div>\n        </div>\n        </div>\n    </div>\n\n    <div id=\"tab-tab-1770138241595\" class=\"tab-content \">\n        <div class=\"grid-row\">\n            \n        <div class=\"col-wrapper\" style=\"width:100%\">\n            <div class=\"info-card\" style=\"\">\n                <div class=\"card-header\" id=\"lbl_blk_blk_1770140160072\">Familiar List</div>\n                \n                <!-- Container for Dynamic Content -->\n                <div id=\"blk-blk-1770140160072\" class=\"prop-list\" data-bind-root=\"Familiar\" data-template=\"tpl-blk-blk-1770140160072\" data-page-size=\"5\" data-quick-jump=\"1\">\n                    <!-- Content will be injected here -->\n                </div>\n\n                <!-- Template -->\n                <template id=\"tpl-blk-blk-1770140160072\">\n                    \n            <div class=\"prop-row-wrapper\" style=\"width:25%\">\n                \n                <div class=\"grid-group-card\">\n                    <div class=\"grid-group-header\" id=\"lbl_gc_crd_1774572430588\">&lt;br&gt;</div>\n                    <div class=\"grid-group-content\"><div class=\"prop-row-wrapper\" style=\"width:100%\"><div style=\"text-align:center;\">\n                    <div class=\"img-wrapper\" style=\"text-align:center; position:relative; display:inline-block; width:90%; max-width:100%;\" data-bind-fullpath=\"Familiar.Image\">\n                        <img \n                            src=\"\" \n                            alt=\"Card Title\" \n                            id=\"lbl_img_crd_1774572509680\"\n                            class=\"avatar-img\" \n                            style=\"width:100%; border-radius:4px; border:1px solid var(--accent-primary); cursor:pointer; display:block;\" \n                            data-bind-img=\"Image\" \n                            onclick=\"showImagePopup(this.src)\"\n                        />\n                        <!-- Edit Button -->\n                        <div class=\"img-edit-btn\" \n                            data-save-root=\"Familiar\" \n                            data-save-leaf=\"Image\"\n                            onclick=\"handleEditClick(event, this)\"\n                        >\n                            ✎\n                        </div>\n                    </div></div></div></div>\n                </div> \n            </div>\n            <div class=\"prop-row-wrapper\" style=\"width:75%\">\n                \n                <div class=\"grid-group-card\">\n                    <div class=\"grid-group-header\" id=\"lbl_gc_crd_1770140317759\">Basic Stats</div>\n                    <div class=\"grid-group-content\"><div class=\"prop-row-wrapper\" style=\"width:33%\">\n                <div class=\"stat-bar-box\" data-bind-fullpath=\"Familiar.Hp_curr\">\n                    <div class=\"stat-bar-header\">\n                        <span class=\"stat-bar-label\" id=\"lbl_statbar_crd_1770140617427\" >HP</span>\n                        <span class=\"stat-bar-val\"><span data-bind-curr=\"Hp_curr\">?</span> / <span data-bind-max=\"Hp_max\">?</span></span>\n                    </div>\n                    <div class=\"stat-bar-track\">\n                        <div class=\"stat-bar-fill bar-red\" style=\"width:50%;\" data-bind-bar=\"Hp_curr\" data-bind-bar-max=\"Hp_max\"></div>\n                    </div>\n                </div></div><div class=\"prop-row-wrapper\" style=\"width:33%\">\n                <div class=\"stat-bar-box\" data-bind-fullpath=\"Familiar.Mp_curr\">\n                    <div class=\"stat-bar-header\">\n                        <span class=\"stat-bar-label\" id=\"lbl_statbar_crd_1770140759187\" >MP</span>\n                        <span class=\"stat-bar-val\"><span data-bind-curr=\"Mp_curr\">?</span> / <span data-bind-max=\"Mp_max\">?</span></span>\n                    </div>\n                    <div class=\"stat-bar-track\">\n                        <div class=\"stat-bar-fill bar-blue\" style=\"width:50%;\" data-bind-bar=\"Mp_curr\" data-bind-bar-max=\"Mp_max\"></div>\n                    </div>\n                </div></div><div class=\"prop-row-wrapper\" style=\"width:33%\">\n                <div class=\"stat-bar-box\" data-bind-fullpath=\"Familiar.Sta_curr\">\n                    <div class=\"stat-bar-header\">\n                        <span class=\"stat-bar-label\" id=\"lbl_statbar_crd_1770140810258\" >SP</span>\n                        <span class=\"stat-bar-val\"><span data-bind-curr=\"Sta_curr\">?</span> / <span data-bind-max=\"Sta_max\">?</span></span>\n                    </div>\n                    <div class=\"stat-bar-track\">\n                        <div class=\"stat-bar-fill bar-orange\" style=\"width:50%;\" data-bind-bar=\"Sta_curr\" data-bind-bar-max=\"Sta_max\"></div>\n                    </div>\n                </div></div><div class=\"prop-row-wrapper\" style=\"width:33%\">\n                <div class=\"prop-row\" data-bind-fullpath=\"Familiar.Name\">\n                    <span class=\"prop-label\" id=\"lbl_statrow_crd_1770140326850\" >Name</span>\n                    <div class=\"prop-val-container\">\n                        <span class=\"prop-val\"  data-bind-val=\"Name\">???</span>\n                    </div>\n                </div></div><div class=\"prop-row-wrapper\" style=\"width:33%\">\n                <div class=\"prop-row\" data-bind-fullpath=\"Familiar.Race\">\n                    <span class=\"prop-label\" id=\"lbl_statrow_crd_1770140342151\" >Race</span>\n                    <div class=\"prop-val-container\">\n                        <span class=\"prop-val\"  data-bind-val=\"Race\">???</span>\n                    </div>\n                </div></div><div class=\"prop-row-wrapper\" style=\"width:33%\">\n                <div class=\"prop-row\" data-bind-fullpath=\"Familiar.Occupation\">\n                    <span class=\"prop-label\" id=\"lbl_statrow_crd_1770140534232\" >Job</span>\n                    <div class=\"prop-val-container\">\n                        <span class=\"prop-val\"  data-bind-val=\"Occupation\">???</span>\n                    </div>\n                </div></div><div class=\"prop-row-wrapper\" style=\"width:33%\">\n                <div class=\"prop-row\" data-bind-fullpath=\"Familiar.Level\">\n                    <span class=\"prop-label\" id=\"lbl_statrow_crd_1770140979467\" >Lv</span>\n                    <div class=\"prop-val-container\">\n                        <span class=\"prop-val\"  data-bind-val=\"Level\">???</span>\n                    </div>\n                </div></div><div class=\"prop-row-wrapper\" style=\"width:33%\">\n                <div class=\"prop-row\" data-bind-fullpath=\"Familiar.Exp\">\n                    <span class=\"prop-label\" id=\"lbl_statrow_crd_1770140991096\" >Exp</span>\n                    <div class=\"prop-val-container\">\n                        <span class=\"prop-val\"  data-bind-val=\"Exp\">???</span>\n                    </div>\n                </div></div><div class=\"prop-row-wrapper\" style=\"width:33%\">\n                <div class=\"prop-row\" data-bind-fullpath=\"Familiar.Core-points\">\n                    <span class=\"prop-label\" id=\"lbl_statrow_crd_1770141013213\" >Core Point</span>\n                    <div class=\"prop-val-container\">\n                        <span class=\"prop-val\" data-dynamic-logic=\"Ly8gJ3N0YXQnIElTIHRoZSBjdXJyZW50IGZhbWlsaWFyIChlLmcuIEVuZ25pKQovLyBTbyB3ZSBqdXN0IGFzayBmb3IgaXRzIHByb3BlcnR5IGRpcmVjdGx5CmxldCB2YWwgPSBnZXRWKHN0YXQsICdDb3JlLXBvaW50cycsIDApOyAKCmlmIChOdW1iZXIodmFsKSA+IDApIHsKICAgIF9vdXRwdXQgPSBgPHNwYW4gc3R5bGU9ImNvbG9yOiByZWQ7IGZvbnQtd2VpZ2h0OiBib2xkOyI+JHt2YWx9PC9zcGFuPmA7Cn0gZWxzZSB7CiAgICBfb3V0cHV0ID0gdmFsOwp9\" data-bind-val=\"Core-points\">???</span>\n                    </div>\n                </div></div><div class=\"prop-row-wrapper\" style=\"width:49%\">\n                <div class=\"prop-row kin-checkbox-row\" data-bind-fullpath=\"Familiar.Is_present\">\n                    <span class=\"kin-checkbox-text\" id=\"lbl_checkbox_crd_1770141076983\">Present</span>\n                    <div class=\"prop-val-container kin-checkbox-control\">\n                        <input \n                            type=\"checkbox\"\n                            class=\"ar-checkbox-input\"\n                            style=\"margin:0; flex-shrink:0;\"\n                            data-bind-checked=\"Is_present\" \n                            data-save-root=\"Familiar\" \n                            data-save-leaf=\"Is_present\" \n                        />\n                    </div>\n                </div></div><div class=\"prop-row-wrapper\" style=\"width:49%\">\n                <div class=\"prop-row kin-checkbox-row\" data-bind-fullpath=\"Familiar.Is_in_battle_team\">\n                    <span class=\"kin-checkbox-text\" id=\"lbl_checkbox_crd_1770141497406\">BattleTeam</span>\n                    <div class=\"prop-val-container kin-checkbox-control\">\n                        <input \n                            type=\"checkbox\"\n                            class=\"ar-checkbox-input\"\n                            style=\"margin:0; flex-shrink:0;\"\n                            data-bind-checked=\"Is_in_battle_team\" \n                            data-save-root=\"Familiar\" \n                            data-save-leaf=\"Is_in_battle_team\" \n                        />\n                    </div>\n                </div></div><div class=\"prop-row-wrapper\" style=\"width:50%\">\n                <div class=\"prop-row\" data-bind-fullpath=\"Familiar.Familiar_Status\">\n                    <span class=\"prop-label\" id=\"lbl_statrow_crd_1770141545080\" >Familiar</span>\n                    <div class=\"prop-val-container\">\n                        <span class=\"prop-val\"  data-bind-val=\"Familiar_Status\">???</span>\n                    </div>\n                </div></div><div class=\"prop-row-wrapper\" style=\"width:100%\">\n                <div class=\"prop-row\" data-bind-fullpath=\"Familiar.Identity\">\n                    <span class=\"prop-label\" id=\"lbl_statrow_crd_1770141666787\" >ID</span>\n                    <div class=\"prop-val-container\">\n                        <span class=\"prop-val\" data-dynamic-logic=\"bGV0IG91dCA9IGdldFYoc3RhdCwgJ0lkZW50aXR5JywgJycpOwppZiAoIW91dCAmJiByb290ICYmIHJvb3QuTmFycmF0aXZlICYmIHJvb3QuTmFycmF0aXZlLk5QQ3MpIHsKICBjb25zdCBrZXkgPSBTdHJpbmcoc3RhdC4ka2V5IHx8ICcnKS50cmltKCkudG9Mb3dlckNhc2UoKTsKICBjb25zdCBuYW1lID0gU3RyaW5nKGdldFYoc3RhdCwgJ05hbWUnLCAnJykgfHwgJycpLnRyaW0oKS50b0xvd2VyQ2FzZSgpOwogIGZvciAoY29uc3QgW2lkLCBucGNdIG9mIE9iamVjdC5lbnRyaWVzKHJvb3QuTmFycmF0aXZlLk5QQ3MpKSB7CiAgICBjb25zdCBkaXNwbGF5ID0gU3RyaW5nKG5wYyAmJiAobnBjLkRpc3BsYXlOYW1lIHx8IG5wYy5OYW1lKSB8fCAnJykudHJpbSgpLnRvTG93ZXJDYXNlKCk7CiAgICBjb25zdCBhbGlhc2VzID0gQXJyYXkuaXNBcnJheShucGMgJiYgbnBjLkFsaWFzZXMpID8gbnBjLkFsaWFzZXMubWFwKHYgPT4gU3RyaW5nKHYpLnRyaW0oKS50b0xvd2VyQ2FzZSgpKSA6IFtdOwogICAgaWYgKChrZXkgJiYgKGRpc3BsYXkgPT09IGtleSB8fCBhbGlhc2VzLmluY2x1ZGVzKGtleSkpKSB8fCAobmFtZSAmJiAoZGlzcGxheSA9PT0gbmFtZSB8fCBhbGlhc2VzLmluY2x1ZGVzKG5hbWUpKSkpIHsgb3V0ID0gaWQ7IGJyZWFrOyB9CiAgfQp9Cl9vdXRwdXQgPSBvdXQgfHwgJ+KAlCc7\" data-bind-val=\"Identity\">???</span>\n                    </div>\n                </div></div><div class=\"prop-row-wrapper\" style=\"width:100%\">\n                <div class=\"prop-row\" data-bind-fullpath=\"Familiar.Location\">\n                    <span class=\"prop-label\" id=\"lbl_statrow_crd_1770141679187\" >Loc</span>\n                    <div class=\"prop-val-container\">\n                        <span class=\"prop-val\"  data-bind-val=\"Location\">???</span>\n                    </div>\n                </div></div><div class=\"prop-row-wrapper\" style=\"width:100%\"><div class=\"nested-section-header\" id=\"lbl_rt_crd_1770142444444\"  >Combat Stats</div></div><div class=\"prop-row-wrapper\" style=\"width:20%\">\n                <div class=\"prop-row\" data-bind-fullpath=\"Familiar.Strength\">\n                    <span class=\"prop-label\" id=\"lbl_statrow_crd_1770142523667\" >Str</span>\n                    <div class=\"prop-val-container\">\n                        <span class=\"prop-val\"  data-bind-val=\"Strength\">???</span>\n                    </div>\n                </div></div><div class=\"prop-row-wrapper\" style=\"width:19%\">\n                <div class=\"prop-row\" data-bind-fullpath=\"Familiar.Agility\">\n                    <span class=\"prop-label\" id=\"lbl_statrow_crd_1770142560800\" >Agi</span>\n                    <div class=\"prop-val-container\">\n                        <span class=\"prop-val\"  data-bind-val=\"Agility\">???</span>\n                    </div>\n                </div></div><div class=\"prop-row-wrapper\" style=\"width:19%\">\n                <div class=\"prop-row\" data-bind-fullpath=\"Familiar.Constitution\">\n                    <span class=\"prop-label\" id=\"lbl_statrow_crd_1770142575909\" >Con</span>\n                    <div class=\"prop-val-container\">\n                        <span class=\"prop-val\"  data-bind-val=\"Constitution\">???</span>\n                    </div>\n                </div></div><div class=\"prop-row-wrapper\" style=\"width:20%\">\n                <div class=\"prop-row\" data-bind-fullpath=\"Familiar.Intelligence\">\n                    <span class=\"prop-label\" id=\"lbl_statrow_crd_1770142600383\" >Int</span>\n                    <div class=\"prop-val-container\">\n                        <span class=\"prop-val\"  data-bind-val=\"Intelligence\">???</span>\n                    </div>\n                </div></div><div class=\"prop-row-wrapper\" style=\"width:20%\">\n                <div class=\"prop-row\" data-bind-fullpath=\"Familiar.Wisdom\">\n                    <span class=\"prop-label\" id=\"lbl_statrow_crd_1770142623498\" >Wis</span>\n                    <div class=\"prop-val-container\">\n                        <span class=\"prop-val\"  data-bind-val=\"Wisdom\">???</span>\n                    </div>\n                </div></div><div class=\"prop-row-wrapper\" style=\"width:20%\">\n                <div class=\"prop-row\" data-bind-fullpath=\"Familiar.Physical_attack\">\n                    <span class=\"prop-label\" id=\"lbl_statrow_crd_1770143697349\" >P_Atk</span>\n                    <div class=\"prop-val-container\">\n                        <span class=\"prop-val\"  data-bind-val=\"Physical_attack\">???</span>\n                    </div>\n                </div></div><div class=\"prop-row-wrapper\" style=\"width:20%\">\n                <div class=\"prop-row\" data-bind-fullpath=\"Familiar.Physical_defense\">\n                    <span class=\"prop-label\" id=\"lbl_statrow_crd_1770143741756\" >P_Def</span>\n                    <div class=\"prop-val-container\">\n                        <span class=\"prop-val\"  data-bind-val=\"Physical_defense\">???</span>\n                    </div>\n                </div></div><div class=\"prop-row-wrapper\" style=\"width:20%\">\n                <div class=\"prop-row\" data-bind-fullpath=\"Familiar.Magic_attack\">\n                    <span class=\"prop-label\" id=\"lbl_statrow_crd_1770143782402\" >M_Atk</span>\n                    <div class=\"prop-val-container\">\n                        <span class=\"prop-val\"  data-bind-val=\"Magic_attack\">???</span>\n                    </div>\n                </div></div><div class=\"prop-row-wrapper\" style=\"width:19%\">\n                <div class=\"prop-row\" data-bind-fullpath=\"Familiar.Magic_defense\">\n                    <span class=\"prop-label\" id=\"lbl_statrow_crd_1770143800419\" >M_Def</span>\n                    <div class=\"prop-val-container\">\n                        <span class=\"prop-val\"  data-bind-val=\"Magic_defense\">???</span>\n                    </div>\n                </div></div><div class=\"prop-row-wrapper\" style=\"width:19%\">\n                <div class=\"prop-row\" data-bind-fullpath=\"Familiar.Magic_assist\">\n                    <span class=\"prop-label\" id=\"lbl_statrow_crd_1770143814954\" >M_Ast</span>\n                    <div class=\"prop-val-container\">\n                        <span class=\"prop-val\"  data-bind-val=\"Magic_assist\">???</span>\n                    </div>\n                </div></div><div class=\"prop-row-wrapper\" style=\"width:100%\"><div class=\"nested-section-header\" id=\"lbl_rt_crd_1770143850337\"  >Personal Info</div></div><div class=\"prop-row-wrapper\" style=\"width:58%\">\n                <div class=\"prop-row\" data-bind-fullpath=\"Familiar.Age\">\n                    <span class=\"prop-label\" id=\"lbl_statrow_crd_1775040487053\" >Age</span>\n                    <div class=\"prop-val-container\">\n                        <span class=\"prop-val\"  data-bind-val=\"Age\">???</span>\n                    </div>\n                </div></div><div class=\"prop-row-wrapper\" style=\"width:23%\">\n                <div class=\"prop-row\" data-bind-fullpath=\"Familiar.Affection\">\n                    <span class=\"prop-label\" id=\"lbl_statrow_crd_1770200742766\" >Affection</span>\n                    <div class=\"prop-val-container\">\n                        <span class=\"prop-val\"  data-bind-val=\"Affection\">???</span>\n                    </div>\n                </div></div><div class=\"prop-row-wrapper\" style=\"width:17%\">\n                <div class=\"prop-row\" data-bind-fullpath=\"Familiar.Charisma\">\n                    <span class=\"prop-label\" id=\"lbl_statrow_crd_1770200711417\" >Cha</span>\n                    <div class=\"prop-val-container\">\n                        <span class=\"prop-val\"  data-bind-val=\"Charisma\">???</span>\n                    </div>\n                </div></div><div class=\"prop-row-wrapper\" style=\"width:25%\">\n                <div class=\"prop-row\" data-bind-fullpath=\"Familiar.Gender\">\n                    <span class=\"prop-label\" id=\"lbl_statrow_crd_1775040577803\" >Gender</span>\n                    <div class=\"prop-val-container\">\n                        <span class=\"prop-val\"  data-bind-val=\"Gender\">???</span>\n                    </div>\n                </div></div><div class=\"prop-row-wrapper\" style=\"width:24%\">\n                <div class=\"prop-row\" data-bind-fullpath=\"Familiar.Height\">\n                    <span class=\"prop-label\" id=\"lbl_statrow_crd_1770144495122\" >Height</span>\n                    <div class=\"prop-val-container\">\n                        <span class=\"prop-val\"  data-bind-val=\"Height\">???</span>\n                    </div>\n                </div></div><div class=\"prop-row-wrapper\" style=\"width:19%\">\n                <div class=\"prop-row\" data-bind-fullpath=\"Familiar.Cup_Size\">\n                    <span class=\"prop-label\" id=\"lbl_statrow_crd_1770200609456\" >Cup</span>\n                    <div class=\"prop-val-container\">\n                        <span class=\"prop-val\"  data-bind-val=\"Cup_Size\">???</span>\n                    </div>\n                </div></div><div class=\"prop-row-wrapper\" style=\"width:30%\">\n                <div class=\"prop-row\" data-bind-fullpath=\"Familiar.Body_Measurements\">\n                    <span class=\"prop-label\" id=\"lbl_statrow_crd_1770200619133\" >B/W/H</span>\n                    <div class=\"prop-val-container\">\n                        <span class=\"prop-val\"  data-bind-val=\"Body_Measurements\">???</span>\n                    </div>\n                </div></div><div class=\"prop-row-wrapper\" style=\"width:19%\">\n                <div class=\"prop-row\" data-bind-fullpath=\"Familiar.M_level\">\n                    <span class=\"prop-label\" id=\"lbl_statrow_crd_1770202149384\" >M_Lv</span>\n                    <div class=\"prop-val-container\">\n                        <span class=\"prop-val\"  data-bind-val=\"M_level\">???</span>\n                    </div>\n                </div></div><div class=\"prop-row-wrapper\" style=\"width:19%\">\n                <div class=\"prop-row\" data-bind-fullpath=\"Familiar.Lewdness\">\n                    <span class=\"prop-label\" id=\"lbl_statrow_crd_1770202108897\" >Lewd</span>\n                    <div class=\"prop-val-container\">\n                        <span class=\"prop-val\"  data-bind-val=\"Lewdness\">???</span>\n                    </div>\n                </div></div><div class=\"prop-row-wrapper\" style=\"width:25%\">\n                <div class=\"prop-row\" data-bind-fullpath=\"Familiar.Control_desire\">\n                    <span class=\"prop-label\" id=\"lbl_statrow_crd_1770202126686\" >Control</span>\n                    <div class=\"prop-val-container\">\n                        <span class=\"prop-val\"  data-bind-val=\"Control_desire\">???</span>\n                    </div>\n                </div></div><div class=\"prop-row-wrapper\" style=\"width:25%\">\n                <div class=\"prop-row\" data-bind-fullpath=\"Familiar.Sex_count\">\n                    <span class=\"prop-label\" id=\"lbl_statrow_crd_1770202172072\" >Sex_count</span>\n                    <div class=\"prop-val-container\">\n                        <span class=\"prop-val\"  data-bind-val=\"Sex_count\">???</span>\n                    </div>\n                </div></div><div class=\"prop-row-wrapper\" style=\"width:100%\">\n                <div class=\"grid-group-card\">\n                    <div class=\"grid-group-header\" id=\"lbl_gc_crd_1770202748305\">Equipments</div>\n                    <div class=\"grid-group-content\"><div class=\"prop-row-wrapper\" style=\"width:100%\">\n                <div class=\"list-collapse-wrapper\">\n                    <div class=\"nested-section-header list-collapse-header\" data-target=\"list-crd-1770288152164\" style=\"cursor:pointer; display:flex; justify-content:space-between; align-items:center;\">\n                        <span></span><span class=\"list-collapse-arrow\" style=\"font-size:0.8em; opacity:0.6;\">▼</span>\n                    </div>\n                    <div class=\"list-collapse-body\">\n                        <div id=\"list-crd-1770288152164\" class=\"simple-list\" data-bind-list=\"Equipment\" data-bind-list-fullpath=\"Familiar.Equipment\" data-list-type=\"equipment-action\" data-allow-delete=\"1\"></div>\n                    </div>\n                </div></div></div>\n                </div></div><div class=\"prop-row-wrapper\" style=\"width:100%\">\n                <div class=\"grid-group-card\">\n                    <div class=\"grid-group-header\">Inventory</div>\n                    <div class=\"grid-group-content\"><div class=\"prop-row-wrapper\" style=\"width:100%\">\n                <div class=\"list-collapse-wrapper\">\n                    <div class=\"nested-section-header list-collapse-header\" data-target=\"list-familiar-inventory\" style=\"cursor:pointer; display:flex; justify-content:space-between; align-items:center;\">\n                        <span></span><span class=\"list-collapse-arrow\" style=\"font-size:0.8em; opacity:0.6;\">▼</span>\n                    </div>\n                    <div class=\"list-collapse-body\">\n                        <div id=\"list-familiar-inventory\" class=\"simple-list\" data-bind-list=\"Inventory\" data-bind-list-fullpath=\"Familiar.Inventory\" data-list-type=\"inventory\" data-allow-delete=\"1\"></div>\n                    </div>\n                </div></div></div>\n                </div></div><div class=\"prop-row-wrapper\" style=\"width:100%\"><div class=\"nested-section-header\" id=\"lbl_rt_crd_1770203081539\"  >Biography</div></div><div class=\"prop-row-wrapper\" style=\"width:100%\">\n                <div class=\"prop-row\" data-bind-fullpath=\"Familiar.Hair_Style\">\n                    <span class=\"prop-label\" id=\"lbl_statrow_crd_1770203123194\" >Hair Style</span>\n                    <div class=\"prop-val-container\">\n                        <span class=\"prop-val\"  data-bind-val=\"Hair_Style\">???</span>\n                    </div>\n                </div></div><div class=\"prop-row-wrapper\" style=\"width:100%\">\n                <div class=\"prop-row\" data-bind-fullpath=\"Familiar.Personality\">\n                    <span class=\"prop-label\" id=\"lbl_statrow_crd_1770203143265\" >Personality</span>\n                    <div class=\"prop-val-container\">\n                        <span class=\"prop-val\"  data-bind-val=\"Personality\">???</span>\n                    </div>\n                </div></div><div class=\"prop-row-wrapper\" style=\"width:100%\">\n                <div class=\"prop-row\" data-bind-fullpath=\"Familiar.Physical_Features\">\n                    <span class=\"prop-label\" id=\"lbl_statrow_crd_1770203169089\" >Physical Feature</span>\n                    <div class=\"prop-val-container\">\n                        <span class=\"prop-val\"  data-bind-val=\"Physical_Features\">???</span>\n                    </div>\n                </div></div><div class=\"prop-row-wrapper\" style=\"width:100%\">\n                <div class=\"prop-row\" data-bind-fullpath=\"Familiar.ExSkill\">\n                    <span class=\"prop-label\" id=\"lbl_statrow_crd_1770203184716\" >Ex_Skill</span>\n                    <div class=\"prop-val-container\">\n                        <span class=\"prop-val\"  data-bind-val=\"ExSkill\">???</span>\n                    </div>\n                </div></div><div class=\"prop-row-wrapper\" style=\"width:100%\">\n                <div class=\"prop-row\" data-bind-fullpath=\"Familiar.Biography\">\n                    <span class=\"prop-label\" id=\"lbl_statrow_crd_1770203198356\" >Bio</span>\n                    <div class=\"prop-val-container\">\n                        <span class=\"prop-val\"  data-bind-val=\"Biography\">???</span>\n                    </div>\n                </div></div><div class=\"prop-row-wrapper\" style=\"width:100%\">\n                <div class=\"prop-row\" data-bind-fullpath=\"Familiar.Secret\">\n                    <span class=\"prop-label\" id=\"lbl_statrow_crd_1774135573596\" >Secret</span>\n                    <div class=\"prop-val-container\">\n                        <span class=\"prop-val\" data-dynamic-logic=\"X291dHB1dCA9IE51bWJlcihnZXRWKHN0YXQsICdBZmZlY3Rpb24nLCAwKSkgPj0gOTAgPyBnZXRWKHN0YXQsICdTZWNyZXQnLCAnJykgOiAnUmVxdWlyZSA5MCUgQWZmZWN0aW9uJzs=\" data-bind-val=\"Secret\">???</span>\n                    </div>\n                </div></div></div>\n                </div> \n            </div>\n                </template>\n            </div>\n        </div>\n        </div>\n    </div>\n\n    <div id=\"tab-outfits\" class=\"tab-content\">\n        <div class=\"outfit-shell\">\n            <div class=\"outfit-toolbar\">\n                <span class=\"outfit-toolbar-label\">Владелец</span>\n                <div class=\"outfit-owner-tabs\" id=\"outfit-owner-tabs\"></div>\n                <span class=\"outfit-status\" id=\"outfit-status\"></span>\n            </div>\n            <div class=\"outfit-columns\">\n                <section class=\"outfit-panel\">\n                    <div class=\"outfit-panel-title\"><span>Надето</span><span class=\"outfit-count\" id=\"outfit-worn-count\">0</span></div>\n                    <div class=\"outfit-list\" id=\"outfit-worn-list\"></div>\n                </section>\n                <section class=\"outfit-panel\">\n                    <div class=\"outfit-panel-title\"><span>Гардероб</span><span class=\"outfit-count\" id=\"outfit-wardrobe-count\">0</span></div>\n                    <div class=\"outfit-list\" id=\"outfit-wardrobe-list\"></div>\n                </section>\n            </div>\n        </div>\n    </div>\n\n    <div id=\"tab-tab-1770203490813\" class=\"tab-content \">\n        <div class=\"grid-row\">\n            \n        <div class=\"col-wrapper\" style=\"width:100%\">\n            <div class=\"info-card\" style=\"\">\n                <div class=\"card-header\" id=\"lbl_blk_blk_1770203491926\">Equipments</div>\n                \n                <!-- Container for Dynamic Content -->\n                <div id=\"blk-blk-1770203491926\" class=\"prop-list\" data-bind-root=\"Mainchar\" data-template=\"tpl-blk-blk-1770203491926\" data-page-size=\"5\">\n                    <!-- Content will be injected here -->\n                </div>\n\n                <!-- Template -->\n                <template id=\"tpl-blk-blk-1770203491926\">\n                    \n            <div class=\"prop-row-wrapper\" style=\"width:100%\">\n                \n                <div class=\"list-collapse-wrapper\">\n                    <div class=\"nested-section-header list-collapse-header\" data-target=\"list-crd-1770203898894\" style=\"cursor:pointer; display:flex; justify-content:space-between; align-items:center;\">\n                        <span></span><span class=\"list-collapse-arrow\" style=\"font-size:0.8em; opacity:0.6;\">▼</span>\n                    </div>\n                    <div class=\"list-collapse-body\">\n                        <div id=\"list-crd-1770203898894\" class=\"simple-list\" data-bind-list=\"Equipment\" data-bind-list-fullpath=\"Mainchar.Equipment\" data-list-type=\"equipment-action\" data-allow-delete=\"1\"></div>\n                    </div>\n                </div> \n            </div>\n                </template>\n            </div>\n        </div>\n        </div>\n    </div>\n\n    <div id=\"tab-tab-1770205420551\" class=\"tab-content \">\n        <div class=\"grid-row\">\n            \n        <div class=\"col-wrapper\" style=\"width:100%\">\n            <div class=\"info-card\" style=\"\">\n                <div class=\"card-header\" id=\"lbl_blk_blk_1770205452062\">Inventory</div>\n                \n                <!-- Container for Dynamic Content -->\n                <div id=\"blk-blk-1770205452062\" class=\"prop-list\" data-bind-root=\"Mainchar\" data-template=\"tpl-blk-blk-1770205452062\" data-page-size=\"5\">\n                    <!-- Content will be injected here -->\n                </div>\n\n                <!-- Template -->\n                <template id=\"tpl-blk-blk-1770205452062\">\n                    \n            <div class=\"prop-row-wrapper\" style=\"width:100%\">\n                \n                <div class=\"list-collapse-wrapper\">\n                    <div class=\"nested-section-header list-collapse-header\" data-target=\"list-crd-1770205456788\" style=\"cursor:pointer; display:flex; justify-content:space-between; align-items:center;\">\n                        <span></span><span class=\"list-collapse-arrow\" style=\"font-size:0.8em; opacity:0.6;\">▼</span>\n                    </div>\n                    <div class=\"list-collapse-body\">\n                        <div id=\"list-crd-1770205456788\" class=\"simple-list\" data-bind-list=\"Inventory\" data-bind-list-fullpath=\"Mainchar.Inventory\" data-list-type=\"inventory\" data-allow-delete=\"1\"></div>\n                    </div>\n                </div> \n            </div>\n                </template>\n            </div>\n        </div>\n        </div>\n    </div>\n\n    <div id=\"tab-tab-1770205502569\" class=\"tab-content \">\n        <div class=\"grid-row\">\n            \n        <div class=\"col-wrapper\" style=\"width:50%\">\n            <div class=\"info-card\" style=\"\">\n                <div class=\"card-header\" id=\"lbl_blk_blk_1770205519586\">Talents</div>\n                \n                <!-- Container for Dynamic Content -->\n                <div id=\"blk-blk-1770205519586\" class=\"prop-list\" data-bind-root=\"Mainchar\" data-template=\"tpl-blk-blk-1770205519586\" data-page-size=\"5\">\n                    <!-- Content will be injected here -->\n                </div>\n\n                <!-- Template -->\n                <template id=\"tpl-blk-blk-1770205519586\">\n                    \n            <div class=\"prop-row-wrapper\" style=\"width:100%\">\n                \n                <div class=\"list-collapse-wrapper\">\n                    <div class=\"nested-section-header list-collapse-header\" data-target=\"list-crd-1770205569992\" style=\"cursor:pointer; display:flex; justify-content:space-between; align-items:center;\">\n                        <span></span><span class=\"list-collapse-arrow\" style=\"font-size:0.8em; opacity:0.6;\">▼</span>\n                    </div>\n                    <div class=\"list-collapse-body\">\n                        <div id=\"list-crd-1770205569992\" class=\"simple-list\" data-bind-list=\"Talents\" data-bind-list-fullpath=\"Mainchar.Talents\" data-list-type=\"simple\" data-allow-edit=\"1\" data-allow-delete=\"1\"></div>\n                    </div>\n                </div> \n            </div>\n                </template>\n            </div>\n        </div>\n        <div class=\"col-wrapper\" style=\"width:50%\">\n            <div class=\"info-card\" style=\"\">\n                <div class=\"card-header\" id=\"lbl_blk_blk_1770205524852\">Estates</div>\n                \n                <!-- Container for Dynamic Content -->\n                <div id=\"blk-blk-1770205524852\" class=\"prop-list\" data-bind-root=\"Mainchar\" data-template=\"tpl-blk-blk-1770205524852\" data-page-size=\"5\">\n                    <!-- Content will be injected here -->\n                </div>\n\n                <!-- Template -->\n                <template id=\"tpl-blk-blk-1770205524852\">\n                    \n            <div class=\"prop-row-wrapper\" style=\"width:100%\">\n                \n                <div class=\"list-collapse-wrapper\">\n                    <div class=\"nested-section-header list-collapse-header\" data-target=\"list-crd-1770205594899\" style=\"cursor:pointer; display:flex; justify-content:space-between; align-items:center;\">\n                        <span></span><span class=\"list-collapse-arrow\" style=\"font-size:0.8em; opacity:0.6;\">▶</span>\n                    </div>\n                    <div class=\"list-collapse-body\" style=\"display:none;\">\n                        <div id=\"list-crd-1770205594899\" class=\"simple-list\" data-bind-list=\"Real_estate\" data-bind-list-fullpath=\"Mainchar.Real_estate\" data-list-type=\"simple\" data-allow-edit=\"1\" data-allow-delete=\"1\"></div>\n                    </div>\n                </div> \n            </div>\n                </template>\n            </div>\n        </div>\n        <div class=\"col-wrapper\" style=\"width:50%\">\n            <div class=\"info-card\" style=\"\">\n                <div class=\"card-header\" id=\"lbl_blk_blk_1770205528854\">Buff and Ailments</div>\n                \n                <!-- Container for Dynamic Content -->\n                <div id=\"blk-blk-1770205528854\" class=\"prop-list\" data-bind-root=\"Mainchar\" data-template=\"tpl-blk-blk-1770205528854\" data-page-size=\"5\">\n                    <!-- Content will be injected here -->\n                </div>\n\n                <!-- Template -->\n                <template id=\"tpl-blk-blk-1770205528854\">\n                    \n            <div class=\"prop-row-wrapper\" style=\"width:100%\">\n                \n                <div class=\"list-collapse-wrapper\">\n                    <div class=\"nested-section-header list-collapse-header\" data-target=\"list-crd-1770205662494\" style=\"cursor:pointer; display:flex; justify-content:space-between; align-items:center;\">\n                        <span>Buffs</span><span class=\"list-collapse-arrow\" style=\"font-size:0.8em; opacity:0.6;\">▼</span>\n                    </div>\n                    <div class=\"list-collapse-body\">\n                        <div id=\"list-crd-1770205662494\" class=\"simple-list\" data-bind-list=\"Buffs\" data-bind-list-fullpath=\"Mainchar.Buffs\" data-list-type=\"simple\" data-allow-delete=\"1\"></div>\n                    </div>\n                </div> \n            </div>\n            <div class=\"prop-row-wrapper\" style=\"width:100%\">\n                \n                <div class=\"list-collapse-wrapper\">\n                    <div class=\"nested-section-header list-collapse-header\" data-target=\"list-crd-1770205677565\" style=\"cursor:pointer; display:flex; justify-content:space-between; align-items:center;\">\n                        <span>Ailments</span><span class=\"list-collapse-arrow\" style=\"font-size:0.8em; opacity:0.6;\">▼</span>\n                    </div>\n                    <div class=\"list-collapse-body\">\n                        <div id=\"list-crd-1770205677565\" class=\"simple-list\" data-bind-list=\"Ailments\" data-bind-list-fullpath=\"Mainchar.Ailments\" data-list-type=\"simple\" data-allow-delete=\"1\"></div>\n                    </div>\n                </div> \n            </div>\n                </template>\n            </div>\n        </div>\n        <div class=\"col-wrapper\" style=\"width:50%\">\n            <div class=\"info-card\" style=\"\">\n                <div class=\"card-header\" id=\"lbl_blk_blk_1770205538619\">Map</div>\n                \n                <!-- Container for Dynamic Content -->\n                <div id=\"blk-blk-1770205538619\" class=\"prop-list\" data-bind-root=\"World\" data-template=\"tpl-blk-blk-1770205538619\" data-page-size=\"5\">\n                    <!-- Content will be injected here -->\n                </div>\n\n                <!-- Template -->\n                <template id=\"tpl-blk-blk-1770205538619\">\n                    \n            <div class=\"prop-row-wrapper\" style=\"width:100%\">\n                <div style=\"text-align:center;\">\n                    <div class=\"img-wrapper\" style=\"text-align:center; position:relative; display:inline-block; width:100%; max-width:100%;\" data-bind-fullpath=\"World.MapImage\">\n                        <img \n                            src=\"\" \n                            alt=\"Card Title\" \n                            id=\"lbl_img_crd_1770205727421\"\n                            class=\"avatar-img\" \n                            style=\"width:100%; border-radius:4px; border:1px solid var(--accent-primary); cursor:pointer; display:block;\" \n                            data-bind-img=\"MapImage\" \n                            onclick=\"showImagePopup(this.src)\"\n                        />\n                        <!-- Edit Button -->\n                        <div class=\"img-edit-btn\" \n                            data-save-root=\"World\" \n                            data-save-leaf=\"MapImage\"\n                            onclick=\"handleEditClick(event, this)\"\n                        >\n                            ✎\n                        </div>\n                    </div></div> \n            </div>\n                </template>\n            </div>\n        </div>\n        <div class=\"col-wrapper\" style=\"width:100%\">\n            <div class=\"info-card\" style=\"\">\n                <div class=\"card-header\" id=\"lbl_blk_blk_1776467005665\">World Events</div>\n                \n                <!-- Container for Dynamic Content -->\n                <div id=\"blk-blk-1776467005665\" class=\"prop-list\" data-bind-root=\"World_Calc\" data-template=\"tpl-blk-blk-1776467005665\" data-page-size=\"5\">\n                    <!-- Content will be injected here -->\n                </div>\n\n                <!-- Template -->\n                <template id=\"tpl-blk-blk-1776467005665\">\n                    \n            <div class=\"prop-row-wrapper\" style=\"width:100%\">\n                \n                <div class=\"grid-group-card\">\n                    \n                    <div class=\"grid-group-content\"><div class=\"prop-row-wrapper\" style=\"width:100%\">\n                <div class=\"list-collapse-wrapper\">\n                    <div class=\"nested-section-header list-collapse-header\" data-target=\"list-crd-1776467032936\" style=\"cursor:pointer; display:flex; justify-content:space-between; align-items:center;\">\n                        <span>Factions</span><span class=\"list-collapse-arrow\" style=\"font-size:0.8em; opacity:0.6;\">▶</span>\n                    </div>\n                    <div class=\"list-collapse-body\" style=\"display:none;\">\n                        <div id=\"list-crd-1776467032936\" class=\"simple-list\" data-bind-list=\"Factions\" data-bind-list-fullpath=\"World_Calc.Factions\" data-list-type=\"simple\" data-allow-edit=\"1\" data-allow-delete=\"1\"></div>\n                    </div>\n                </div></div><div class=\"prop-row-wrapper\" style=\"width:100%\">\n                <div class=\"list-collapse-wrapper\">\n                    <div class=\"nested-section-header list-collapse-header\" data-target=\"list-crd-1776467290754\" style=\"cursor:pointer; display:flex; justify-content:space-between; align-items:center;\">\n                        <span>Locations</span><span class=\"list-collapse-arrow\" style=\"font-size:0.8em; opacity:0.6;\">▶</span>\n                    </div>\n                    <div class=\"list-collapse-body\" style=\"display:none;\">\n                        <div id=\"list-crd-1776467290754\" class=\"simple-list\" data-bind-list=\"Locations\" data-bind-list-fullpath=\"World_Calc.Locations\" data-list-type=\"simple\" data-allow-edit=\"1\" data-allow-delete=\"1\"></div>\n                    </div>\n                </div></div><div class=\"prop-row-wrapper\" style=\"width:100%\">\n                <div class=\"list-collapse-wrapper\">\n                    <div class=\"nested-section-header list-collapse-header\" data-target=\"list-crd-1776467309736\" style=\"cursor:pointer; display:flex; justify-content:space-between; align-items:center;\">\n                        <span>Ruins</span><span class=\"list-collapse-arrow\" style=\"font-size:0.8em; opacity:0.6;\">▶</span>\n                    </div>\n                    <div class=\"list-collapse-body\" style=\"display:none;\">\n                        <div id=\"list-crd-1776467309736\" class=\"simple-list\" data-bind-list=\"Ruins\" data-bind-list-fullpath=\"World_Calc.Ruins\" data-list-type=\"simple\" data-allow-edit=\"1\" data-allow-delete=\"1\"></div>\n                    </div>\n                </div></div><div class=\"prop-row-wrapper\" style=\"width:100%\">\n                <div class=\"list-collapse-wrapper\">\n                    <div class=\"nested-section-header list-collapse-header\" data-target=\"list-crd-1776467328410\" style=\"cursor:pointer; display:flex; justify-content:space-between; align-items:center;\">\n                        <span>Events</span><span class=\"list-collapse-arrow\" style=\"font-size:0.8em; opacity:0.6;\">▶</span>\n                    </div>\n                    <div class=\"list-collapse-body\" style=\"display:none;\">\n                        <div id=\"list-crd-1776467328410\" class=\"simple-list\" data-bind-list=\"Events\" data-bind-list-fullpath=\"World_Calc.Events\" data-list-type=\"simple\" data-allow-edit=\"1\" data-allow-delete=\"1\"></div>\n                    </div>\n                </div></div></div>\n                </div> \n            </div>\n                </template>\n            </div>\n        </div>\n        </div>\n    </div>\n\n    <div id=\"tab-ff-state\" class=\"tab-content\">\n        <div class=\"ffsm-toolbar\">\n            <input id=\"ffsm-search\" class=\"ffsm-search\" type=\"search\" placeholder=\"Search FF state...\" aria-label=\"Search FF state\">\n            <button class=\"ffsm-btn\" type=\"button\" onclick=\"setAllFFSMDetails(true)\">Expand</button>\n            <button class=\"ffsm-btn\" type=\"button\" onclick=\"setAllFFSMDetails(false)\">Collapse</button>\n        </div>\n        <div class=\"ffsm-scroll\">\n            <div id=\"ffsm-root\" class=\"ffsm-stack\"><div class=\"ffsm-empty\">Narrative state is not initialized yet.</div></div>\n        </div>\n    </div>\n\n    </div>\n\n    <!-- Templates -->\n    \n    <!-- Simple List Template -->\n    <template id=\"tmpl-simple\">\n        <div class=\"list-entry\" style=\"display:flex; justify-content:space-between; align-items:center;\">\n            <div>\n                <div class=\"entry-title\" data-slot=\"title\"></div>\n                <div class=\"entry-desc\" data-slot=\"desc\"></div>\n            </div>\n            <button class=\"list-delete-btn\" title=\"Delete\">&times;</button>\n        </div>\n    </template>\n\n    <!-- Grid List Template -->\n    <template id=\"tmpl-grid\">\n        <div class=\"grid-tile\" style=\"position:relative;\">\n            <span class=\"tile-name\" data-slot=\"name\"></span>\n            <span class=\"tile-qty\" data-slot=\"qty\"></span>\n            <button class=\"list-delete-btn\" style=\"position:absolute; top:2px; right:2px;\" title=\"Delete\">&times;</button>\n        </div>\n    </template>\n\n    <!-- Inventory List Template -->\n    <template id=\"tmpl-inventory\">\n        <div class=\"grid-tile\" style=\"cursor:pointer; position:relative; display:flex; flex-direction:row; align-items:center; justify-content:space-between; padding:6px 10px; height:100%; min-height:40px; text-align:left; border: 1px solid rgba(255,255,255,0.1); border-radius:4px; gap: 8px;\">\n            <span class=\"tile-name\" style=\"font-weight:bold; pointer-events:none; flex: 1; white-space: nowrap; overflow: hidden; text-overflow: ellipsis;\" data-slot=\"name\" title=\"\"></span>\n            <span class=\"tile-qty\" style=\"pointer-events:none; flex-shrink: 0;\" data-slot=\"qty\"></span>\n            <div class=\"item-action-wrap\">\n                <button class=\"item-menu-btn\" title=\"Actions\">⋮</button>\n                <div class=\"item-action-menu\">\n                    <button class=\"action-equip-btn\">⚔ Equip</button>\n                    <button class=\"action-delete-btn list-delete-btn\">🗑 Delete</button>\n                </div>\n            </div>\n            <div style=\"display:none\" data-slot=\"desc\"></div>\n        </div>\n    </template>\n\n    <!-- Equipment List Template -->\n    <template id=\"tmpl-equipment-action\">\n        <div class=\"list-entry\" style=\"display:flex; justify-content:space-between; align-items:center;\">\n            <div>\n                <div class=\"entry-title\" data-slot=\"title\"></div>\n                <div class=\"entry-desc\" data-slot=\"desc\"></div>\n            </div>\n            <div style=\"display:flex; gap:4px; align-items:center;\">\n                <button class=\"unequip-btn\" title=\"Unequip\">📤</button>\n                <button class=\"list-delete-btn\" title=\"Delete\">&times;</button>\n            </div>\n        </div>\n    </template>\n\n    <!-- Quest List Template -->\n    <template id=\"tmpl-quest\">\n        <div class=\"quest-card\">\n            <div class=\"quest-card-header\">\n                <span class=\"quest-card-title\" data-slot=\"title\"></span>\n                <div class=\"quest-card-actions\">\n                    <span class=\"quest-difficulty\" style=\"display:none\" data-slot=\"difficulty\"></span>\n                    <button class=\"quest-delete-btn list-delete-btn\" data-delete-key=\"\" title=\"Delete Quest\">&times;</button>\n                </div>\n            </div>\n            <div class=\"quest-desc\" style=\"display:none\" data-slot=\"desc\"></div>\n            <div class=\"quest-reward\" data-slot=\"reward\" style=\"display:none\">🏆 <span data-slot=\"reward-text\"></span></div>\n            <div class=\"quest-status\" data-slot=\"status-row\" style=\"display:none\">Status: <span data-slot=\"status\"></span></div>\n            <div class=\"quest-last-updated\" data-slot=\"last-updated-row\" style=\"display:none\">Last Updated: <span data-slot=\"LastUpdated\"></span></div>\n        </div>\n    </template>\n\n    \n\n    <!-- Item Detail Modal -->\n    <div id=\"detail-modal\">\n        <div id=\"detail-content\">\n            <button id=\"detail-close-btn\" onclick=\"document.getElementById('detail-modal').style.display='none'\">&times;</button>\n            <h3 id=\"detail-title\">Item Details</h3>\n            <div id=\"detail-body\"></div>\n        </div>\n    </div>";

// ---- bundled from dist/src/lumi/overlay-layer.js ----
/**
 * Lumiverse wraps the composer in a container with backdrop-filter and CSS
 * containment, and the StatusMenu body is scaled; both turn `position:fixed`
 * into "fixed to that box", so overlays rendered in place landed off-screen.
 * Every overlay is presented in the browser top layer via <dialog>.showModal(),
 * which no ancestor can clip or reposition, and gets Esc-to-close for free.
 */
export function layerOf(element) {
    const parent = element.parentElement;
    return parent instanceof HTMLDialogElement && parent.classList.contains('ffsm-layer') ? parent : null;
}
const layerClosedListeners = new Set();
/** Runs after any overlay closes; returns the unsubscribe function. */
export function onLayerClosed(listener) {
    layerClosedListeners.add(listener);
    return () => { layerClosedListeners.delete(listener); };
}
/** True while the player has an overlay of this menu open. */
export function layerIsOpen(root) {
    return Boolean(root?.querySelector('dialog.ffsm-layer[open]'));
}
export function openLayer(element, onCancel) {
    let layer = layerOf(element);
    if (!layer) {
        layer = document.createElement('dialog');
        layer.className = 'ffsm-layer';
        layer.addEventListener('close', () => layerClosedListeners.forEach(listener => listener()));
        element.replaceWith(layer);
        layer.appendChild(element);
    }
    layer.oncancel = event => { event.preventDefault(); onCancel(); };
    if (!layer.isConnected)
        return;
    if (!layer.open) {
        try {
            layer.showModal();
        }
        catch {
            layer.setAttribute('open', '');
        }
    }
}
export function closeLayer(element) {
    const layer = layerOf(element);
    if (layer?.open)
        layer.close();
}
/** Present a transient overlay; returns a dismiss function that removes it. */
export function presentOverlay(root, overlay) {
    root.appendChild(overlay);
    const dismiss = () => {
        const layer = layerOf(overlay);
        if (layer) {
            if (layer.open)
                layer.close();
            layer.remove();
        }
        else
            overlay.remove();
    };
    openLayer(overlay, dismiss);
    return dismiss;
}

// ---- bundled from dist/src/lumi/variables-editor.js ----
export const VARIABLES_EDITOR_CSS = `
  .ve-shell{display:flex;flex-direction:column;gap:8px;height:100%;min-height:0;color:var(--text-primary);}
  .ve-toolbar{display:flex;align-items:center;gap:6px;position:sticky;top:0;z-index:4;padding:4px 8px 8px;background:rgba(0,31,63,.96);}
  .ve-search{flex:1;min-width:0;background:rgba(0,0,0,.22);border:1px solid var(--border-color);color:var(--text-primary);padding:7px 9px;border-radius:5px;outline:none;}
  .ve-search:focus{border-color:var(--accent-primary);box-shadow:0 0 0 1px rgba(0,229,255,.16);}
  .ve-hint{font-size:.88em;color:var(--text-secondary);min-width:0;flex:0 1 auto;}
  .ve-tree{display:flex;flex-direction:column;gap:4px;padding-bottom:12px;}
  .ve-node,.ve-leaf{border:1px solid rgba(0,229,255,.18);border-radius:5px;background:rgba(0,12,28,.28);}
  .ve-node>summary{display:flex;align-items:center;gap:6px;min-height:34px;padding:5px 7px;cursor:pointer;list-style:none;}
  .ve-node>summary::-webkit-details-marker{display:none;}
  .ve-node>summary::before{content:'▸';color:var(--text-secondary);width:12px;flex:0 0 12px;}
  .ve-node[open]>summary::before{content:'▾';color:var(--accent-primary);}
  .ve-key{min-width:0;font-weight:600;color:var(--text-primary);overflow-wrap:anywhere;}
  .ve-meta{font-size:.86em;color:var(--text-secondary);opacity:.85;overflow-wrap:anywhere;}
  .ve-count{flex:none;font-size:.84em;color:var(--text-secondary);border:1px solid rgba(129,212,250,.2);border-radius:10px;padding:1px 6px;}
  .ve-spacer{flex:1;}
  .ve-actions{display:flex;align-items:center;gap:3px;flex:0 0 auto;}
  .ve-btn{border:1px solid rgba(0,229,255,.25);background:rgba(0,229,255,.07);color:var(--text-secondary);border-radius:4px;padding:3px 7px;cursor:pointer;font-size:.88em;line-height:1.25;white-space:nowrap;}
  .ve-btn:hover:not(:disabled){color:var(--accent-primary);border-color:rgba(0,229,255,.55);background:rgba(0,229,255,.12);}
  .ve-btn.danger{color:#ff9a9a;border-color:rgba(255,100,100,.25);background:rgba(255,80,80,.05);}
  .ve-btn.danger:hover:not(:disabled){color:#ff6b6b;border-color:rgba(255,100,100,.55);}
  .ve-btn:disabled{opacity:.35;cursor:not-allowed;}
  .ve-children{display:flex;flex-direction:column;gap:4px;padding:0 6px 6px 18px;}
  .ve-leaf{display:grid;grid-template-columns:minmax(130px,.8fr) minmax(180px,1.4fr) auto;align-items:center;gap:7px;padding:6px 7px;}
  .ve-value{min-width:0;color:var(--text-primary);overflow:hidden;white-space:pre-wrap;word-break:break-word;display:-webkit-box;-webkit-box-orient:vertical;-webkit-line-clamp:4;cursor:default;}
  .ve-value.ve-expanded{display:block;-webkit-line-clamp:unset;}
  .ve-value-empty{color:var(--text-secondary);font-style:italic;opacity:.7;}
  .ve-leaf .ve-actions,.ve-node>summary .ve-actions{opacity:.18;transition:opacity .12s;}
  .ve-leaf:hover .ve-actions,.ve-leaf:focus-within .ve-actions,.ve-node>summary:hover .ve-actions,.ve-node>summary:focus-within .ve-actions{opacity:1;}
  .ve-type{font-size:.84em;color:var(--text-secondary);opacity:.72;margin-left:5px;}
  .ve-empty{padding:16px;text-align:center;color:var(--text-secondary);}
  .ve-modal-overlay{position:absolute;inset:0;font-size:15px;z-index:60000;background:rgba(0,0,0,.76);display:flex;align-items:center;justify-content:center;padding:16px;box-sizing:border-box;backdrop-filter:blur(2px);}
  .ve-modal{width:min(520px,calc(100% - 32px));max-height:calc(100% - 32px);overflow:auto;background:#001f3f;border:1px solid var(--accent-primary);border-radius:7px;padding:14px;color:var(--text-primary);box-shadow:0 16px 48px rgba(0,0,0,.48);}
  .ve-modal-title{font-weight:700;color:var(--accent-primary);font-size:1.05em;margin-bottom:10px;padding-bottom:7px;border-bottom:1px solid var(--border-color);}
  .ve-field{display:flex;flex-direction:column;gap:5px;margin:9px 0;}
  .ve-field>label{font-size:.9em;color:var(--text-secondary);}
  .ve-input,.ve-textarea,.ve-select{width:100%;box-sizing:border-box;background:rgba(0,0,0,.25);border:1px solid var(--border-color);border-radius:5px;color:var(--text-primary);padding:8px;outline:none;}
  .ve-textarea{min-height:110px;resize:vertical;}
  .ve-modal-actions{display:flex;justify-content:flex-end;gap:7px;margin-top:12px;}
  .ve-error{margin:8px 0 0;padding:7px 9px;border-radius:5px;background:rgba(255,90,90,.12);border:1px solid rgba(255,110,110,.4);color:#ffc4c4;font-size:.86em;}
  .ve-path{font-size:.86em;color:var(--text-secondary);opacity:.7;word-break:break-all;margin-top:2px;}
  @media(max-width:680px){.ve-leaf{grid-template-columns:1fr;}.ve-actions{justify-content:flex-start;}.ve-hint{display:none;}}
`;
const VE_PROTECTED_ROOT = new Set([
    'World_Calc', 'World', 'Mainchar', 'Familiar', 'Narrative',
    'MVUStatMenu_DB_Ver', 'GameStarted',
]);
const RETIRED_NPC_FIELDS = new Set(['CurrentThought', 'Mental_state', 'InternalThoughts', 'Thoughts']);
/**
 * Returns true for state paths that are kept only for legacy replay/migration
 * compatibility and must not be presented as editable current variables.
 * This is a display rule only; it never mutates the authoritative state.
 */
export function isStatePathHiddenFromUi(path) {
    if (path.length === 1 && (path[0] === 'ProjectionMeta' || path[0] === 'ColdIndex'))
        return true;
    if (path.length >= 2 && path[0] === 'Mainchar' && path[1] === 'Mental_state')
        return true;
    if (path.length >= 2 && path[0] === 'Narrative' && path[1] === 'Chekhov')
        return true;
    if (path.length >= 4 && path[0] === 'Narrative' && path[1] === 'NPCs' && RETIRED_NPC_FIELDS.has(path[3]))
        return true;
    if (path.length >= 3 && path[0] === 'Familiar' && RETIRED_NPC_FIELDS.has(path[2]))
        return true;
    return false;
}
/** Whether a state contains any retired paths that are currently hidden. */
export function hasRetiredStateFields(state) {
    let found = false;
    const visit = (value, path) => {
        if (found || isStatePathHiddenFromUi(path)) {
            found = true;
            return;
        }
        if (Array.isArray(value)) {
            value.forEach((child, index) => visit(child, [...path, String(index)]));
            return;
        }
        if (isRecord(value)) {
            for (const [key, child] of Object.entries(value))
                visit(child, [...path, key]);
        }
    };
    visit(state, []);
    return found;
}
function veIsTuple(path, value) {
    return isLabeledTupleAtPath(path, value);
}
function veType(value) {
    if (value === null)
        return 'null';
    if (Array.isArray(value))
        return 'array';
    return typeof value;
}
function veNormalizedName(value) {
    return value.toLowerCase().replace(/[\s_\-.]+/g, '');
}
function vePrimitiveText(value) {
    if (value === null)
        return 'null';
    if (typeof value === 'string')
        return value || '""';
    if (typeof value === 'boolean')
        return value ? 'true' : 'false';
    if (typeof value === 'number')
        return String(value);
    return String(value ?? '');
}
function veCloneJson(value) {
    return structuredClone(value);
}
function vePathText(path) {
    return path.join(' › ');
}
function veCanEditValue(path) {
    return !(path.length === 1 && VE_PROTECTED_ROOT.has(path[0])) && !isGuiVariableCoupledDomainPath(path);
}
function veCanManageEntry(path) {
    return isGuiVariableDynamicCollectionPath(path.slice(0, -1));
}
function veMatches(key, value, query, path, depth = 0) {
    if (!query)
        return true;
    if (depth > 20)
        return false;
    if (key.toLocaleLowerCase('ru').includes(query))
        return true;
    if (veIsTuple(path, value))
        return veMatches(key, value[0], query, [...path, '0'], depth + 1) || value[1].toLocaleLowerCase('ru').includes(query);
    if (value === null || typeof value !== 'object')
        return vePrimitiveText(value).toLocaleLowerCase('ru').includes(query);
    if (Array.isArray(value))
        return value.some((child, index) => veMatches(String(index), child, query, [...path, String(index)], depth + 1));
    if (isRecord(value))
        return Object.entries(value).some(([childKey, child]) => veMatches(childKey, child, query, [...path, childKey], depth + 1));
    return false;
}
/** Show a validation message inside a dialog without closing it. */
function veFieldError(modal, text) {
    let box = modal.querySelector('.ve-error');
    if (!box) {
        box = document.createElement('div');
        box.className = 've-error';
        const actions = modal.querySelector('.ve-modal-actions');
        modal.insertBefore(box, actions);
    }
    box.textContent = text;
}
function veClearFieldError(modal) {
    modal.querySelector('.ve-error')?.remove();
}
function veParentAt(state, path) {
    let current = state;
    for (const segment of path.slice(0, -1)) {
        if (current === null || typeof current !== 'object')
            return undefined;
        current = current[segment];
    }
    return current;
}
function veButton(label, className = '') {
    const button = document.createElement('button');
    button.type = 'button';
    button.className = 've-btn' + (className ? ' ' + className : '');
    button.textContent = label;
    return button;
}
function veModalBase(root, title) {
    const previous = root.getElementById('ve-modal-overlay');
    (previous && layerOf(previous) ? layerOf(previous) : previous)?.remove();
    const overlay = document.createElement('div');
    overlay.id = 've-modal-overlay';
    overlay.className = 've-modal-overlay';
    const modal = document.createElement('div');
    modal.className = 've-modal';
    const heading = document.createElement('div');
    heading.className = 've-modal-title';
    heading.textContent = title;
    modal.appendChild(heading);
    overlay.appendChild(modal);
    const close = presentOverlay(root, overlay);
    overlay.addEventListener('click', event => { if (event.target === overlay)
        close(); });
    return { overlay, modal, close };
}
/** Focus the first field; Enter saves single-line fields, Ctrl/⌘+Enter saves anywhere. */
function veWireKeyboard(modal, onSave) {
    modal.addEventListener('keydown', event => {
        if (event.key !== 'Enter' || event.isComposing)
            return;
        const target = event.target;
        const multiline = target instanceof HTMLTextAreaElement;
        if (multiline && !(event.ctrlKey || event.metaKey))
            return;
        if (target instanceof HTMLButtonElement)
            return;
        event.preventDefault();
        onSave();
    });
    queueMicrotask(() => {
        const field = modal.querySelector('input, textarea, select');
        field?.focus();
        if (field instanceof HTMLInputElement && field.type === 'text')
            field.select();
    });
}
function veModalActions(modal, close, saveLabel, onSave) {
    const actions = document.createElement('div');
    actions.className = 've-modal-actions';
    const cancel = veButton('Cancel');
    const save = veButton(saveLabel);
    save.style.color = 'var(--accent-primary)';
    cancel.addEventListener('click', close);
    save.addEventListener('click', onSave);
    actions.append(cancel, save);
    modal.appendChild(actions);
    veWireKeyboard(modal, onSave);
}
function veShowEdit(root, path, value, options) {
    const dialog = veModalBase(root, 'Edit value');
    const pathLine = document.createElement('div');
    pathLine.className = 've-path';
    pathLine.textContent = vePathText(path);
    dialog.modal.appendChild(pathLine);
    const field = document.createElement('div');
    field.className = 've-field';
    const label = document.createElement('label');
    label.textContent = 'Value';
    field.appendChild(label);
    let read;
    if (typeof value === 'boolean') {
        const select = document.createElement('select');
        select.className = 've-select';
        for (const bool of [true, false]) {
            const option = document.createElement('option');
            option.value = String(bool);
            option.textContent = String(bool);
            option.selected = bool === value;
            select.appendChild(option);
        }
        field.appendChild(select);
        read = () => select.value === 'true';
    }
    else if (typeof value === 'number') {
        const input = document.createElement('input');
        input.className = 've-input';
        input.type = 'number';
        input.step = 'any';
        input.value = String(value);
        field.appendChild(input);
        input.type = 'text';
        input.inputMode = 'decimal';
        read = () => {
            const raw = input.value.trim().replace(',', '.');
            if (!raw)
                throw new Error('Введи число.');
            const number = Number(raw);
            if (!Number.isFinite(number))
                throw new Error('Это не число: «' + input.value.trim() + '».');
            return number;
        };
    }
    else {
        const input = document.createElement('textarea');
        input.className = 've-textarea';
        input.value = value === null ? '' : String(value ?? '');
        field.appendChild(input);
        read = () => input.value;
    }
    dialog.modal.appendChild(field);
    veModalActions(dialog.modal, dialog.close, 'Save', () => {
        try {
            const next = read();
            // Saving an unchanged value is a no-op, not an error.
            if (Object.is(next, value) || (value === null && next === '')) {
                dialog.close();
                return;
            }
            options.onIntent({ type: 'variable.set', path, value: next });
            dialog.close();
        }
        catch (error) {
            veFieldError(dialog.modal, error instanceof Error ? error.message : String(error));
        }
    });
    dialog.modal.addEventListener('input', () => veClearFieldError(dialog.modal));
}
function veShowRename(root, path, key, options) {
    const dialog = veModalBase(root, 'Rename key');
    const pathLine = document.createElement('div');
    pathLine.className = 've-path';
    pathLine.textContent = vePathText(path.slice(0, -1));
    dialog.modal.appendChild(pathLine);
    const field = document.createElement('div');
    field.className = 've-field';
    const label = document.createElement('label');
    label.textContent = 'New name';
    const input = document.createElement('input');
    input.className = 've-input';
    input.value = key;
    field.append(label, input);
    dialog.modal.appendChild(field);
    veModalActions(dialog.modal, dialog.close, 'Rename', () => {
        const newKey = input.value.trim();
        if (!newKey) {
            veFieldError(dialog.modal, 'Имя не может быть пустым.');
            return;
        }
        if (newKey === key) {
            dialog.close();
            return;
        }
        const parent = veParentAt(options.state, path);
        if (parent && typeof parent === 'object' && Object.prototype.hasOwnProperty.call(parent, newKey)) {
            veFieldError(dialog.modal, 'Запись «' + newKey + '» здесь уже есть.');
            return;
        }
        options.onIntent({ type: 'variable.rename', path, newKey });
        dialog.close();
    });
    dialog.modal.addEventListener('input', () => veClearFieldError(dialog.modal));
    queueMicrotask(() => { input.focus(); input.select(); });
}
function veShowAdd(root, parentPath, parent, options) {
    const dialog = veModalBase(root, 'Add entry');
    const pathLine = document.createElement('div');
    pathLine.className = 've-path';
    pathLine.textContent = vePathText(parentPath) || 'State';
    dialog.modal.appendChild(pathLine);
    const keyField = document.createElement('div');
    keyField.className = 've-field';
    const keyLabel = document.createElement('label');
    keyLabel.textContent = 'Name';
    const keyInput = document.createElement('input');
    keyInput.className = 've-input';
    keyInput.placeholder = 'New entry';
    keyField.append(keyLabel, keyInput);
    const structureField = document.createElement('div');
    structureField.className = 've-field';
    const structureLabel = document.createElement('label');
    structureLabel.textContent = 'Structure';
    const structure = document.createElement('select');
    structure.className = 've-select';
    const basics = [
        ['object', 'Empty object'],
        ['text', 'Text'],
        ['number', 'Number'],
        ['boolean', 'Boolean'],
    ];
    for (const [value, labelText] of basics) {
        const option = document.createElement('option');
        option.value = value;
        option.textContent = labelText;
        structure.appendChild(option);
    }
    for (const siblingKey of Object.keys(parent).slice(0, 80)) {
        const option = document.createElement('option');
        option.value = 'copy:' + siblingKey;
        option.textContent = 'Copy structure/value from “' + siblingKey + '”';
        structure.appendChild(option);
    }
    structureField.append(structureLabel, structure);
    dialog.modal.append(keyField, structureField);
    dialog.modal.addEventListener('input', () => veClearFieldError(dialog.modal));
    veModalActions(dialog.modal, dialog.close, 'Add', () => {
        const key = keyInput.value.trim();
        if (!key) {
            veFieldError(dialog.modal, 'Укажи имя записи.');
            return;
        }
        if (Object.prototype.hasOwnProperty.call(parent, key)) {
            veFieldError(dialog.modal, 'Запись «' + key + '» здесь уже есть.');
            return;
        }
        let value;
        if (structure.value === 'text')
            value = '';
        else if (structure.value === 'number')
            value = 0;
        else if (structure.value === 'boolean')
            value = false;
        else if (structure.value.startsWith('copy:')) {
            const sourceKey = structure.value.slice(5);
            value = veCloneJson(parent[sourceKey]);
        }
        else
            value = {};
        options.onIntent({ type: 'variable.add', parentPath, key, value });
        dialog.close();
    });
    queueMicrotask(() => keyInput.focus());
}
function veActionButtons(root, path, key, value, parentIsArray, options) {
    const actions = document.createElement('div');
    actions.className = 've-actions';
    const editable = veCanEditValue(path);
    const manageable = !parentIsArray && veCanManageEntry(path);
    if (editable && (value === null || typeof value !== 'object' || veIsTuple(path, value))) {
        const edit = veButton('Edit');
        edit.disabled = options.mutationDisabled;
        edit.addEventListener('click', event => {
            event.stopPropagation();
            const editPath = veIsTuple(path, value) ? [...path, '0'] : path;
            const editValue = veIsTuple(path, value) ? value[0] : value;
            veShowEdit(root, editPath, editValue, options);
        });
        actions.appendChild(edit);
    }
    if (manageable) {
        const rename = veButton('Rename');
        rename.disabled = options.mutationDisabled;
        rename.addEventListener('click', event => {
            event.stopPropagation();
            veShowRename(root, path, key, options);
        });
        actions.appendChild(rename);
    }
    if (manageable) {
        const remove = veButton('Delete', 'danger');
        remove.disabled = options.mutationDisabled;
        remove.addEventListener('click', event => {
            event.stopPropagation();
            if (!window.confirm('Удалить «' + key + '»?'))
                return;
            options.onIntent({ type: 'variable.delete', path });
        });
        actions.appendChild(remove);
    }
    return actions;
}
function veRenderEntry(root, key, value, path, parentIsArray, depth, query, options) {
    if (isStatePathHiddenFromUi(path))
        return null;
    if (!veMatches(key, value, query, path))
        return null;
    const tuple = veIsTuple(path, value);
    const effectiveValue = tuple ? value[0] : value;
    const isContainer = !tuple && effectiveValue !== null && typeof effectiveValue === 'object';
    if (!isContainer) {
        const row = document.createElement('div');
        row.className = 've-leaf';
        const keyBox = document.createElement('div');
        const keyLine = document.createElement('div');
        keyLine.className = 've-key';
        keyLine.textContent = key;
        keyBox.appendChild(keyLine);
        // A labeled tuple's label is noise when it just repeats the key.
        if (tuple && veNormalizedName(String(value[1])) !== veNormalizedName(key)) {
            const label = document.createElement('div');
            label.className = 've-meta';
            label.textContent = value[1];
            keyBox.appendChild(label);
        }
        const valueBox = document.createElement('div');
        valueBox.className = 've-value';
        const emptyValue = effectiveValue === null || effectiveValue === '';
        if (emptyValue) {
            valueBox.classList.add('ve-value-empty');
            valueBox.textContent = effectiveValue === null ? 'не задано' : 'пусто';
        }
        else {
            valueBox.textContent = vePrimitiveText(effectiveValue);
        }
        const actions = veActionButtons(root, path, key, value, parentIsArray, options);
        const editButton = Array.from(actions.querySelectorAll('button')).find(button => button.textContent === 'Edit');
        valueBox.title = editButton && !editButton.disabled ? 'Двойной клик — изменить' : '';
        // Long values are clamped; a click expands/collapses them instead of a nested scrollbar.
        valueBox.addEventListener('click', () => {
            if (valueBox.classList.contains('ve-expanded') || valueBox.scrollHeight > valueBox.clientHeight + 1)
                valueBox.classList.toggle('ve-expanded');
        });
        valueBox.addEventListener('dblclick', event => {
            event.preventDefault();
            if (editButton && !editButton.disabled)
                editButton.click();
        });
        row.append(keyBox, valueBox, actions);
        return row;
    }
    // When the container's own name matches, show everything inside it.
    const childQuery = query && key.toLocaleLowerCase('ru').includes(query) ? '' : query;
    const details = document.createElement('details');
    details.className = 've-node';
    details.dataset.uiKey = 've:' + JSON.stringify(path);
    details.open = Boolean(query) || depth < 1;
    const summary = document.createElement('summary');
    const keyElement = document.createElement('span');
    keyElement.className = 've-key';
    keyElement.textContent = key;
    const childEntries = Array.isArray(effectiveValue)
        ? effectiveValue.map((child, index) => [String(index), child])
        : Object.entries(effectiveValue);
    const visibleEntries = childEntries.filter(([childKey]) => !isStatePathHiddenFromUi([...path, childKey]));
    const count = document.createElement('span');
    count.className = 've-count';
    count.textContent = String(visibleEntries.length);
    const spacer = document.createElement('span');
    spacer.className = 've-spacer';
    summary.append(keyElement, count, spacer, veActionButtons(root, path, key, value, parentIsArray, options));
    const children = document.createElement('div');
    children.className = 've-children';
    if (Array.isArray(effectiveValue)) {
        visibleEntries.forEach(([childKey, child]) => {
            const rendered = veRenderEntry(root, childKey, child, [...path, childKey], true, depth + 1, childQuery, options);
            if (rendered)
                children.appendChild(rendered);
        });
    }
    else {
        const object = effectiveValue;
        for (const [childKey, child] of visibleEntries) {
            const rendered = veRenderEntry(root, childKey, child, [...path, childKey], false, depth + 1, childQuery, options);
            if (rendered)
                children.appendChild(rendered);
        }
        if (isGuiVariableDynamicCollectionPath(path)) {
            const add = veButton('+ Add entry');
            add.disabled = options.mutationDisabled;
            add.style.alignSelf = 'flex-start';
            add.addEventListener('click', event => {
                event.stopPropagation();
                veShowAdd(root, path, object, options);
            });
            children.appendChild(add);
        }
    }
    if (!children.children.length) {
        const empty = document.createElement('div');
        empty.className = 've-empty';
        empty.textContent = 'No matching entries';
        children.appendChild(empty);
    }
    details.append(summary, children);
    return details;
}
export function renderVariablesEditor(root, options) {
    const shell = document.createElement('div');
    shell.className = 've-shell';
    const toolbar = document.createElement('div');
    toolbar.className = 've-toolbar';
    const search = document.createElement('input');
    search.className = 've-search';
    search.type = 'search';
    search.placeholder = 'Search variables…';
    search.value = options.search;
    const hint = document.createElement('span');
    hint.className = 've-hint';
    hint.textContent = 'Двойной клик по значению — изменить';
    toolbar.append(search, hint);
    const tree = document.createElement('div');
    tree.className = 've-tree';
    const draw = () => {
        tree.replaceChildren();
        const query = search.value.trim().toLocaleLowerCase('ru');
        for (const [key, value] of Object.entries(options.state)) {
            const rendered = veRenderEntry(root, key, value, [key], false, 0, query, options);
            if (rendered)
                tree.appendChild(rendered);
        }
        if (!tree.children.length) {
            const empty = document.createElement('div');
            empty.className = 've-empty';
            empty.textContent = 'Nothing found';
            tree.appendChild(empty);
        }
    };
    search.addEventListener('input', () => {
        options.onSearch(search.value);
        draw();
    });
    shell.append(toolbar, tree);
    draw();
    return shell;
}

// ---- bundled from dist/src/lumi/statusmenu-overview.js ----
const OV_SVG_NS = 'http://www.w3.org/2000/svg';
const ovLastFill = new Map();
const OV_HEART = 'M26 46 C20 41 5 32 5 19 C5 11 11 6 17 6 C21 6 24 8 26 12 C28 8 31 6 35 6 C41 6 47 11 47 19 C47 32 32 41 26 46Z';
const OV_DROP = 'M26 3 C26 3 44 23 44 33 A18 18 0 1 1 8 33 C8 23 26 3 26 3Z';
const OV_BOWL = 'M5 18 H47 C47 34 38 44 26 44 C14 44 5 34 5 18Z';
const OV_SHAPES = {
    bladder: { clip: '<circle cx="26" cy="26" r="23"/>', outline: '<circle cx="26" cy="26" r="23"/>', top: 3, bottom: 49 },
    thirst: { clip: '<path d="' + OV_DROP + '"/>', outline: '<path d="' + OV_DROP + '"/>', top: 3, bottom: 51 },
    hunger: { clip: '<path d="' + OV_BOWL + '"/>', outline: '<path d="' + OV_BOWL + '"/><path d="M20 48 H32"/>', top: 18, bottom: 44 },
    reserve: {
        clip: '<path d="M10 7 H42 V46 H10 Z"/>',
        outline: '<path d="M5 4 L10 7.5 V46 H42 V7.5 L46 4"/>',
        extra: '<path class="ov-vessel-ticks" d="M34 16 H42 M37 24 H42 M34 32 H42 M37 40 H42"/>',
        top: 7,
        bottom: 46,
    },
    arousal: { clip: '<path d="' + OV_HEART + '"/>', outline: '<path d="' + OV_HEART + '"/>', top: 6, bottom: 46 },
};
const OV_GRADIENTS = {
    bladder: ['#f4d66e', '#d9aa31'],
    thirst: ['#82b1ff', '#4272f5'],
    hunger: ['#ffe082', '#fab025'],
    reserve: ['#ffffff', '#dce9ed'],
    arousal: ['#ff80ab', '#fc8bd5'],
};
export const OVERVIEW_CSS = `
  #tab-tab-1.tab-content.active { display:flex; flex-direction:column; }
  .ov-defs { position:absolute; width:0; height:0; overflow:hidden; }
  .ov-grid { flex:1 1 0; min-height:700px; display:grid; grid-template-columns:250px minmax(0,1fr) 250px; grid-template-rows:auto minmax(0,1fr) auto; gap:8px; color:var(--text-primary); font-size:16px; line-height:1.35; }
  .ov-card { min-width:0; min-height:0; background:var(--background-card); border:1px solid var(--border-color); border-radius:8px; padding:10px 12px; overflow:hidden; }
  .ov-col { display:flex; flex-direction:column; gap:8px; min-width:0; min-height:0; }
  .ov-muted { color:var(--text-secondary); }
  .ov-ellip { min-width:0; white-space:nowrap; overflow:hidden; text-overflow:ellipsis; }
  .ov-cap { flex:none; font-size:13px; font-weight:700; letter-spacing:.07em; text-transform:uppercase; color:var(--text-secondary); }
  .ov-head { flex:none; display:flex; justify-content:space-between; align-items:baseline; gap:10px; padding-bottom:5px; margin-bottom:2px; border-bottom:1px solid var(--border-color); color:var(--accent-primary); font-size:15px; font-weight:700; letter-spacing:.05em; text-transform:uppercase; }
  .ov-head.ov-head-solo { padding-bottom:0; margin-bottom:0; border-bottom:0; }
  .ov-head-note { min-width:0; color:var(--text-secondary); font-size:14px; font-weight:400; letter-spacing:0; text-transform:none; }

  .ov-world { grid-column:1/-1; min-height:46px; padding:5px 14px; box-sizing:border-box; display:flex; align-items:center; gap:14px; line-height:1.25; }
  .ov-world > span { min-width:0; overflow-wrap:anywhere; }
  .ov-world > .ov-world-time, .ov-world > .ov-sep { flex:none; }
  .ov-world-time { color:#f3fbff; font:700 20px/1 ui-monospace,SFMono-Regular,Consolas,monospace; }
  .ov-sep { flex:none; width:1px; height:20px; background:var(--border-color); }

  .ov-hero { flex:none; display:flex; flex-direction:column; gap:10px; }
  .ov-id { display:flex; align-items:center; gap:10px; min-width:0; }
  .ov-avatar { position:relative; flex:none; width:46px; height:46px; border:1px solid var(--accent-primary); border-radius:50%; background:rgba(0,229,255,.05); }
  .ov-avatar .ov-avatar-img { position:absolute; inset:0; width:100%; height:100%; max-height:none; aspect-ratio:auto; object-fit:cover; border:0; border-radius:50%; cursor:zoom-in; }
  .ov-avatar .ov-avatar-ph { width:100%; height:100%; aspect-ratio:auto; display:flex; align-items:center; justify-content:center; border:0; border-radius:50%; background:transparent; color:var(--text-secondary); font-size:18px; font-weight:700; }
  .ov-avatar:has(.ov-avatar-img[style*="display: block"]) .ov-avatar-ph { display:none; }
  .ov-avatar .ov-avatar-edit { width:20px; height:20px; right:-5px; bottom:-5px; font-size:12px; opacity:0; transition:opacity .15s; }
  .ov-avatar:hover .ov-avatar-edit, .ov-avatar .ov-avatar-edit:focus-visible { opacity:1; }
  .ov-name-row { display:flex; align-items:center; gap:7px; min-width:0; }
  .ov-name { min-width:0; color:#f3fbff; font-size:17px; font-weight:700; line-height:1.2; overflow-wrap:break-word; hyphens:auto; }
  .ov-info { flex:none; width:18px; height:18px; padding:0; display:grid; place-items:center; border:1px solid var(--border-color); border-radius:50%; background:transparent; color:var(--text-secondary); font:italic 700 11px/1 Georgia,serif; cursor:pointer; }
  .ov-info:hover { border-color:var(--accent-primary); color:var(--accent-primary); }
  .ov-sub { color:var(--text-secondary); font-size:14px; }
  .ov-caps { display:grid; grid-template-columns:repeat(3,minmax(0,1fr)); gap:4px; }
  .ov-capsule { display:grid; grid-template-columns:30px minmax(0,1fr); column-gap:7px; row-gap:4px; align-items:center; min-width:0; }
  .ov-capsule-track { position:relative; width:30px; height:100px; overflow:hidden; border:1px solid rgba(196,239,249,.46); border-radius:16px; background:rgba(127,163,175,.42); box-shadow:inset 0 0 0 1px rgba(0,0,0,.12); }
  .ov-capsule-fill { position:absolute; inset:auto 0 0; height:0; border-radius:15px; transition:height .9s cubic-bezier(.22,.8,.3,1); }
  .ov-hp { background:linear-gradient(180deg,#ff8d88,#ff5c63); }
  .ov-mp { background:linear-gradient(180deg,#75a9ff,#4276ef); }
  .ov-st { background:linear-gradient(180deg,#69e8aa,#2fcf82); }
  .ov-capsule-num { min-width:0; color:#eefaff; font:700 15px/1.15 ui-monospace,SFMono-Regular,Consolas,monospace; }
  .ov-capsule-num small { display:block; margin-top:8px; color:#8fc6d8; font-size:15px; font-weight:500; }
  .ov-capsule-name { grid-column:1/-1; padding-left:4px; color:var(--text-secondary); font-size:14px; font-weight:700; }
  .ov-attrs { display:grid; grid-template-columns:repeat(3,minmax(0,1fr)); gap:4px 12px; padding-top:9px; border-top:1px solid var(--border-color); }
  .ov-attr { display:flex; justify-content:space-between; align-items:baseline; font-size:14px; }
  .ov-attr span { color:var(--text-secondary); }
  .ov-attr b { color:#f3fbff; font-size:16px; }

  .ov-kit { flex:1; display:flex; flex-direction:column; gap:10px; overflow-y:auto; }
  .ov-kit > * { flex:none; }
  .ov-line { display:flex; flex-wrap:wrap; align-items:baseline; gap:6px 8px; min-width:0; }
  .ov-cond { padding:0 6px; border:1px solid var(--border-color); border-radius:4px; font-size:14px; overflow-wrap:anywhere; }
  .ov-cond.sev-moderate { border-color:rgba(255,213,79,.6); color:#ffe082; }
  .ov-cond.sev-high { border-color:rgba(255,138,128,.7); color:#ffb4ab; }
  .ov-list { display:flex; flex-direction:column; gap:3px; overflow-wrap:anywhere; }
  .ov-worn { padding-left:10px; text-indent:-10px; }

  .ov-scene { flex:none; display:flex; flex-direction:column; gap:7px; padding:9px 12px; }
  .ov-focus { flex:1; min-width:0; overflow-wrap:anywhere; line-height:1.3; color:#f3fbff; font-size:17px; font-weight:700; }
  .ov-scene .ov-line { flex-wrap:nowrap; align-items:baseline; }
  .ov-chips { display:flex; flex-wrap:wrap; gap:5px 6px; min-width:0; }
  .ov-chip { min-width:0; max-width:100%; padding:1px 10px; border:1px solid rgba(0,229,255,.35); border-radius:12px; background:rgba(0,229,255,.06); font-size:15px; overflow-wrap:anywhere; }
  .ov-chip span { color:var(--text-secondary); }

  .ov-fams { flex:1; display:flex; flex-direction:column; padding:9px 12px; }
  /* Rows share the height up to 124px, and grow past it only when the text needs it. */
  .ov-fam-list { flex:1; min-height:0; display:grid; grid-auto-rows:minmax(min-content,124px); align-content:start; overflow-y:auto; }
  .ov-fam-list.ov-npc-list { grid-auto-rows:min-content; }
  .ov-fam { min-height:82px; display:grid; grid-template-columns:172px 180px 98px minmax(0,1fr); column-gap:12px; align-items:center; border-top:1px dashed rgba(255,255,255,.1); cursor:pointer; }
  .ov-fam:first-child { border-top:0; }
  .ov-fam:hover { background:rgba(0,229,255,.04); }
  .ov-npc { min-height:0; padding:9px 0; grid-template-columns:250px minmax(0,1fr); align-items:start; cursor:default; }
  .ov-npc .ov-who { align-items:flex-start; }
  .ov-clamp2 { display:-webkit-box; -webkit-line-clamp:2; -webkit-box-orient:vertical; overflow:hidden; white-space:normal; }
  .ov-npc:hover { background:transparent; }
  .ov-who { display:flex; align-items:center; gap:9px; min-width:0; }
  .ov-face { position:relative; flex:none; width:36px; height:36px; overflow:hidden; display:grid; place-items:center; border:1px solid var(--accent-primary); border-radius:50%; background:rgba(0,229,255,.05); color:var(--text-secondary); font-size:16px; font-weight:700; }
  .ov-face img { position:absolute; inset:0; width:100%; height:100%; object-fit:cover; cursor:zoom-in; }
  .ov-who-text { min-width:0; overflow-wrap:anywhere; line-height:1.25; }
  .ov-who-name { color:#f3fbff; font-weight:700; }
  .ov-who-where { color:var(--text-secondary); font-size:14px; }
  .ov-bars { display:flex; flex-direction:column; gap:5px; }
  .ov-bar { display:grid; grid-template-columns:22px minmax(0,1fr) minmax(64px,auto); align-items:center; gap:6px; font-size:14px; }
  .ov-bar > span:first-child { color:var(--text-secondary); font-weight:700; }
  .ov-bar-track { height:6px; overflow:hidden; border-radius:3px; background:rgba(0,0,0,.5); }
  .ov-bar-fill { width:0; height:100%; border-radius:3px; transition:width .9s cubic-bezier(.22,.8,.3,1); }
  .ov-bar-val { color:#cfe8f0; font:13.5px/1 ui-monospace,SFMono-Regular,Consolas,monospace; text-align:right; white-space:nowrap; }
  .ov-needs { display:grid; grid-template-columns:repeat(2,minmax(0,1fr)); gap:5px 8px; }
  .ov-need { display:inline-flex; align-items:center; gap:5px; color:#f3fbff; font-size:15px; font-weight:700; }
  .ov-mood { min-width:0; font-size:15px; overflow-wrap:anywhere; }
  .ov-mood span { color:var(--text-secondary); }
  .ov-empty { color:#90a4ae; font-size:15px; padding:8px 0; }

  .ov-phys { display:flex; flex-direction:column; padding:9px 12px; }
  .ov-phys-row { flex:1; min-height:0; display:flex; align-items:center; gap:10px; border-bottom:1px dashed rgba(255,255,255,.1); }
  .ov-phys-row:last-child { border-bottom:0; }
  .ov-phys-text { flex:1; min-width:min-content; }
  .ov-phys-band { color:#cfe8f0; font-size:14px; }
  .ov-phys-num { color:#f3fbff; font:700 20px/1 ui-monospace,SFMono-Regular,Consolas,monospace; white-space:nowrap; }
  .ov-phys-num small { color:var(--text-secondary); font-size:13px; font-weight:400; }
  .ov-phys-num.ov-stack { display:flex; flex-direction:column; align-items:flex-end; gap:3px; }
  .ov-body { flex:none; display:flex; flex-wrap:wrap; align-items:baseline; gap:4px 10px; padding-top:8px; font-size:15px; }
  .ov-body b { color:#f3fbff; font-size:16px; }
  .ov-buffs { padding:0; border:0; background:transparent; color:var(--text-secondary); font:inherit; font-size:14px; text-decoration:underline dotted rgba(129,212,250,.5); text-underline-offset:3px; cursor:pointer; }
  .ov-buffs:hover { color:var(--accent-primary); }

  .ov-vessel { flex:none; width:40px; height:40px; overflow:visible; }
  .ov-vessel.ov-mini { width:16px; height:16px; }
  .ov-vessel-bg { fill:#052938; }
  .ov-vessel-line { fill:none; stroke:rgba(0,229,255,.85); stroke-width:2.2; stroke-linecap:round; stroke-linejoin:round; }
  .ov-mini .ov-vessel-line { stroke:#81d4fa; stroke-width:4.6; }
  .ov-vessel-ticks { fill:none; stroke:rgba(0,229,255,.6); stroke-width:1.6; }
  .ov-fill { transition:transform .9s cubic-bezier(.22,.8,.3,1); }

  .ov-quests { grid-column:1/-1; display:flex; flex-direction:column; gap:6px; padding:9px 12px; }
  .ov-quest-list { display:grid; grid-auto-flow:column; grid-auto-columns:calc((100% - 16px) / 3); gap:8px; overflow-x:auto; }
  .ov-quest { position:relative; min-width:0; display:flex; flex-direction:column; gap:3px; padding:7px 10px; border-left:3px solid var(--accent-primary); border-radius:4px; background:rgba(255,255,255,.05); cursor:pointer; }
  .ov-quest:hover { background:rgba(0,229,255,.07); }
  .ov-quest-top { display:flex; flex-wrap:wrap; align-items:baseline; gap:2px 8px; min-width:0; padding-right:20px; }
  .ov-quest-title { min-width:0; color:#f3fbff; font-weight:700; overflow-wrap:anywhere; }
  .ov-quest-diff { flex:none; padding:1px 6px; border-radius:4px; background:#333; font-size:13px; }
  .ov-quest-desc { color:var(--text-secondary); font-size:14.5px; display:-webkit-box; -webkit-line-clamp:4; -webkit-box-orient:vertical; overflow:hidden; overflow-wrap:anywhere; }
  .ov-quest-reward { color:#ffd700; font-size:14px; overflow-wrap:anywhere; }
  .ov-quest-del { position:absolute; top:5px; right:6px; padding:0 6px; border:1px solid rgba(255,100,100,.4); border-radius:4px; background:rgba(255,100,100,.2); color:#ff6b6b; font-size:14px; line-height:16px; cursor:pointer; opacity:0; transition:opacity .15s; }
  .ov-quest:hover .ov-quest-del, .ov-quest-del:focus-visible { opacity:1; }
  .ov-quest-del:disabled { display:none; }

  @container panel (max-width:1100px) {
    .ov-grid { grid-template-columns:232px minmax(0,1fr) 232px; }
    .ov-fam { grid-template-columns:150px minmax(0,1fr) 104px; column-gap:10px; row-gap:3px; align-content:center; }
    .ov-fam > .ov-who { grid-row:span 2; }
    .ov-fam > .ov-mood { grid-column:2/-1; }
    .ov-phys-row { gap:8px; }
    .ov-phys-num { font-size:18px; }
    .ov-npc > .ov-who { grid-row:auto; }
    .ov-npc > .ov-mood { grid-column:auto; }
    .ov-npc { grid-template-columns:200px minmax(0,1fr); }
  }
  @container panel (max-width:900px) {
    .ov-grid { flex:none; min-height:0; grid-template-columns:minmax(0,1fr) minmax(0,1fr); grid-template-rows:none; }
    .ov-world, .ov-quests, .ov-center { grid-column:1/-1; }
    .ov-world { flex-wrap:wrap; gap:4px 14px; }
    .ov-quest-list { grid-auto-flow:row; grid-auto-columns:auto; }
  }
`;
export function ovEl(tag, className = '', text) {
    const element = document.createElement(tag);
    if (className)
        element.className = className;
    if (text !== undefined)
        element.textContent = text;
    return element;
}
export function ovGet(root, path) {
    let value = root;
    for (const part of path.split('.').filter(Boolean)) {
        if (!isRecord(value))
            return undefined;
        value = value[part];
    }
    return tupleValue(value);
}
export function ovNum(root, path) {
    const raw = ovGet(root, path);
    if (raw === null || raw === undefined || raw === '' || typeof raw === 'object')
        return null;
    const value = Number(raw);
    return Number.isFinite(value) ? value : null;
}
export function ovStr(root, path) {
    const value = statusText(ovGet(root, path), '').trim();
    return value === '???' ? '' : value;
}
export function ovShown(value) {
    if (value === null)
        return '—';
    return String(Number.isInteger(value) ? value : Math.round(value * 10) / 10);
}
export function ovPct(current, maximum) {
    if (current === null || maximum === null || maximum <= 0)
        return 0;
    return Math.max(0, Math.min(100, current / maximum * 100));
}
export function ovNeedPct(value) {
    return value === null ? 0 : Math.max(0, Math.min(100, value * 10));
}
const OV_NEED_WORDS = {
    bladder: ['пусто', 'немного', 'заметно', 'сильно', 'на грани', 'предел'],
    thirst: ['нет', 'лёгкая', 'заметная', 'сильная', 'на грани', 'предел'],
    hunger: ['нет', 'лёгкий', 'заметный', 'сильный', 'на грани', 'предел'],
    arousal: ['нейтрально', 'слабое', 'умеренное', 'сильное', 'на грани оргазма', 'порог'],
};
/** The four needs every body has, in the order they are shown. */
export const OV_NEEDS = [
    ['bladder', 'Bladder', 'Пузырь'], ['thirst', 'Thirst', 'Жажда'], ['hunger', 'Hunger', 'Голод'], ['arousal', 'Arousal', 'Возбуждение'],
];
/** Preset bands: 0 | 1–3 | 4–6 | 7–8 | 9 | 10. */
export function ovBand(kind, value) {
    if (value === null)
        return '—';
    const level = Math.round(Math.max(0, Math.min(10, value)));
    const index = level === 0 ? 0 : level <= 3 ? 1 : level <= 6 ? 2 : level <= 8 ? 3 : level === 9 ? 4 : 5;
    return OV_NEED_WORDS[kind][index];
}
function ovReserveBand(current, capacity) {
    if (current === null || capacity === null || capacity <= 0)
        return '—';
    const ratio = current / capacity;
    if (ratio >= 0.995)
        return 'полный';
    if (ratio >= 0.75)
        return 'почти полный';
    if (ratio >= 0.4)
        return 'наполовину';
    if (ratio >= 0.1)
        return 'мало';
    return 'пусто';
}
export function ovFillAttrs(element, key, mode, pct) {
    element.setAttribute('data-ov-key', key);
    element.setAttribute('data-ov-mode', mode);
    element.setAttribute('data-ov-pct', String(pct));
}
function ovApplyFill(element, pct) {
    const mode = element.getAttribute('data-ov-mode');
    const clamped = Math.max(0, Math.min(100, pct));
    if (mode === 'v') {
        const top = Number(element.getAttribute('data-ov-top')) || 0;
        const bottom = Number(element.getAttribute('data-ov-bottom')) || 52;
        element.style.transform = 'translateY(' + (top + (1 - clamped / 100) * (bottom - top)) + 'px)';
    }
    else if (mode === 'h') {
        element.style.height = clamped + '%';
    }
    else {
        element.style.width = clamped + '%';
    }
}
export function ovDefs() {
    const holder = ovEl('div', 'ov-defs');
    holder.setAttribute('aria-hidden', 'true');
    let defs = '';
    for (const kind of Object.keys(OV_SHAPES)) {
        const [from, to] = OV_GRADIENTS[kind];
        defs += '<clipPath id="ovc-' + kind + '">' + OV_SHAPES[kind].clip + '</clipPath>';
        defs += '<linearGradient id="ovg-' + kind + '" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="' + from + '"/><stop offset="1" stop-color="' + to + '"/></linearGradient>';
    }
    holder.innerHTML = '<svg xmlns="' + OV_SVG_NS + '" width="0" height="0" focusable="false"><defs>' + defs + '</defs></svg>';
    return holder;
}
export function ovVessel(kind, key, pct, mini = false) {
    const shape = OV_SHAPES[kind];
    const holder = ovEl('span');
    holder.style.display = 'contents';
    holder.innerHTML = '<svg xmlns="' + OV_SVG_NS + '" class="ov-vessel' + (mini ? ' ov-mini' : '') + '" viewBox="0 0 52 52" aria-hidden="true" focusable="false">'
        + '<g clip-path="url(#ovc-' + kind + ')"><rect class="ov-vessel-bg" width="52" height="52"/>'
        + '<rect class="ov-fill" width="52" height="52" fill="url(#ovg-' + kind + ')" data-ov-top="' + shape.top + '" data-ov-bottom="' + shape.bottom + '"/></g>'
        + '<g class="ov-vessel-line">' + shape.outline + '</g>' + (shape.extra ?? '') + '</svg>';
    const fill = holder.querySelector('.ov-fill');
    if (fill)
        ovFillAttrs(fill, key, 'v', pct);
    return holder;
}
function ovWorld(state) {
    const card = ovEl('section', 'ov-card ov-world');
    const timeRaw = ovStr(state.World, 'Time');
    const comma = timeRaw.indexOf(',');
    const time = comma > 0 ? timeRaw.slice(0, comma).trim() : timeRaw;
    const era = comma > 0 ? timeRaw.slice(comma + 1).trim() : '';
    card.appendChild(ovEl('span', 'ov-world-time', time || '—'));
    const date = ovEl('span', '', ovStr(state.World, 'Date') || '—');
    if (era) {
        const eraElement = ovEl('span', 'ov-muted', ' · ' + era);
        date.appendChild(eraElement);
    }
    card.appendChild(date);
    card.appendChild(ovEl('span', 'ov-sep'));
    card.appendChild(ovEl('span', '', ovStr(state.World, 'Weather') || '—'));
    card.appendChild(ovEl('span', 'ov-sep'));
    card.appendChild(ovEl('span', 'ov-world-loc', ovStr(state.World, 'Location') || '—'));
    return card;
}
export function ovCapsule(name, cls, key, current, maximum) {
    const box = ovEl('div', 'ov-capsule');
    const track = ovEl('div', 'ov-capsule-track');
    const fill = ovEl('div', 'ov-capsule-fill ' + cls);
    ovFillAttrs(fill, key, 'h', ovPct(current, maximum));
    track.appendChild(fill);
    const numbers = ovEl('div', 'ov-capsule-num', ovShown(current));
    numbers.appendChild(ovEl('small', '', ovShown(maximum)));
    box.append(track, numbers, ovEl('div', 'ov-capsule-name', name));
    return box;
}
function ovHero(state, hooks) {
    const main = state.Mainchar;
    const card = ovEl('section', 'ov-card ov-hero');
    const name = ovStr(main, 'Name') || 'Персонаж';
    const id = ovEl('div', 'ov-id');
    const avatar = ovEl('div', 'ov-avatar img-wrapper');
    avatar.setAttribute('data-bind-fullpath', 'Mainchar.Image');
    const image = ovEl('img', 'ov-avatar-img ff25-avatar-image');
    image.setAttribute('data-bind-img', 'Mainchar.Image');
    image.alt = '';
    const placeholder = ovEl('div', 'ov-avatar-ph ff25-avatar-placeholder', name.slice(0, 1).toUpperCase());
    const edit = ovEl('div', 'ov-avatar-edit img-edit-btn', '✎');
    edit.setAttribute('data-save-root', 'Mainchar');
    edit.setAttribute('data-save-leaf', 'Image');
    edit.title = 'Сменить портрет';
    avatar.append(image, placeholder, edit);
    const text = ovEl('div');
    text.style.minWidth = '0';
    const nameRow = ovEl('div', 'ov-name-row');
    const nameElement = ovEl('span', 'ov-name', name);
    const info = ovEl('button', 'ov-info', 'i');
    info.type = 'button';
    info.title = 'Подробнее о персонаже';
    info.addEventListener('click', () => {
        const details = {};
        const fields = [
            ['Возраст', 'Age'], ['Пол', 'Gender'], ['Раса', 'Race'], ['Занятие', 'Occupation'],
            ['Физ. атака', 'Physical_attack'], ['Физ. защита', 'Physical_defense'],
            ['Маг. атака', 'Magic_attack'], ['Маг. защита', 'Magic_defense'], ['Маг. поддержка', 'Magic_assist'],
        ];
        for (const [label, path] of fields) {
            const value = ovStr(main, path);
            if (value)
                details[label] = value;
        }
        hooks.showDetail(name, details);
    });
    nameRow.append(nameElement, info);
    const sub = ovEl('div', 'ov-sub', 'LVL ' + ovShown(ovNum(main, 'Level')) + ' · EXP ' + ovShown(ovNum(main, 'Exp')) + ' · CORE ' + ovShown(ovNum(main, 'Core-points')));
    text.append(nameRow, sub);
    id.append(avatar, text);
    const caps = ovEl('div', 'ov-caps');
    caps.append(ovCapsule('HP', 'ov-hp', 'hp', ovNum(main, 'Hp_curr'), ovNum(main, 'Hp_max')), ovCapsule('MP', 'ov-mp', 'mp', ovNum(main, 'Mp_curr'), ovNum(main, 'Mp_max')), ovCapsule('ST', 'ov-st', 'st', ovNum(main, 'Sta_curr'), ovNum(main, 'Sta_max')));
    const attrs = ovEl('div', 'ov-attrs');
    const attrList = [
        ['STR', 'Strength'], ['AGI', 'Agility'], ['CON', 'Constitution'],
        ['INT', 'Intelligence'], ['WIS', 'Wisdom'], ['CHA', 'Charisma'],
    ];
    for (const [label, path] of attrList) {
        const row = ovEl('div', 'ov-attr');
        row.append(ovEl('span', '', label), ovEl('b', '', ovShown(ovNum(main, path))));
        attrs.appendChild(row);
    }
    card.append(id, caps, attrs);
    return card;
}
function ovKit(state) {
    const main = state.Mainchar;
    const card = ovEl('section', 'ov-card ov-kit');
    const conditions = Object.values(asRecord(main.Conditions))
        .filter(isRecord)
        .filter(entry => statusText(entry.Status, 'active') !== 'resolved')
        .map(entry => ({ state: statusText(entry.State, '').trim(), severity: statusText(entry.Severity, 'low'), cause: statusText(entry.Cause, '') }))
        .filter(entry => entry.state);
    const condLine = ovEl('div', 'ov-line');
    condLine.appendChild(ovEl('span', 'ov-cap', 'Состояния'));
    if (!conditions.length)
        condLine.appendChild(ovEl('span', 'ov-muted', 'нет'));
    for (const entry of conditions) {
        const chip = ovEl('span', 'ov-cond sev-' + entry.severity, entry.state);
        if (entry.cause)
            chip.title = entry.cause;
        condLine.appendChild(chip);
    }
    const worn = statusGarments(main.Outfit).filter(item => item.worn);
    const wornBox = ovEl('div', 'ov-col');
    wornBox.style.gap = '3px';
    wornBox.appendChild(ovEl('div', 'ov-cap', 'Надето'));
    const list = ovEl('div', 'ov-list');
    if (!worn.length)
        list.appendChild(ovEl('span', 'ov-muted', 'ничего'));
    for (const item of worn) {
        // The column is narrow: the colour in brackets stays in the hint.
        const line = ovEl('span', 'ov-worn', item.name.replace(/\s*\([^()]*\)$/, '') || item.name);
        line.title = [item.name, item.look, item.state].filter(Boolean).join('\n');
        list.appendChild(line);
    }
    wornBox.appendChild(list);
    card.append(condLine, wornBox);
    return card;
}
/** Who is here: since 1.9 the NPC keys of Scene.Focus (before it, Scene.PresentNPCs). */
function ovPresentIds(state) {
    const scene = asRecord(asRecord(state.Narrative).Scene);
    if (Array.isArray(scene.PresentNPCs))
        return scene.PresentNPCs.map(String);
    const npcs = asRecord(asRecord(state.Narrative).NPCs);
    return Object.keys(asRecord(scene.Focus)).filter(key => isRecord(npcs[key]));
}
/** Scene.Focus as one line: "Остап: за стойкой; Эйлис: у двери". */
function ovFocusText(state) {
    const scene = asRecord(asRecord(state.Narrative).Scene);
    if (!isRecord(scene.Focus))
        return statusText(scene.Focus, '').trim();
    const npcs = asRecord(asRecord(state.Narrative).NPCs);
    const familiar = asRecord(state.Familiar);
    const nameOf = (key) => {
        if (key === 'сцена')
            return '';
        if (key === 'player')
            return statusText(asRecord(state.Mainchar).Name, 'Герой');
        if (isRecord(familiar[key]))
            return familiarDisplayName(familiar[key], key);
        if (isRecord(npcs[key]))
            return statusText(npcs[key].DisplayName ?? npcs[key].Name, key);
        return key;
    };
    return Object.entries(scene.Focus)
        .map(([key, phrase]) => [nameOf(key), statusText(phrase, '').trim()])
        .filter(([, phrase]) => phrase)
        .map(([name, phrase]) => name ? name + ': ' + phrase : phrase)
        .join('; ');
}
function ovSceneNpcs(state) {
    const npcs = asRecord(asRecord(state.Narrative).NPCs);
    const ids = ovPresentIds(state);
    return ids.map(id => {
        const npc = asRecord(npcs[String(id)]);
        return {
            name: statusText(npc.DisplayName ?? npc.Name, String(id)),
            role: statusText(npc.Role, '').trim(),
            where: statusText(npc.Location, '').trim(),
        };
    });
}
function ovShortRole(role) {
    return role.split(/[;,(.]/)[0].trim();
}
function ovScene(state, npcs, withChips) {
    const card = ovEl('section', 'ov-card ov-scene');
    const focusLine = ovEl('div', 'ov-line');
    focusLine.appendChild(ovEl('span', 'ov-cap', 'Сцена'));
    const focusText = ovFocusText(state);
    focusLine.appendChild(ovEl('span', 'ov-focus', focusText || '—'));
    card.appendChild(focusLine);
    if (withChips) {
        const line = ovEl('div', 'ov-line');
        line.appendChild(ovEl('span', 'ov-cap', 'В сцене'));
        const chips = ovEl('div', 'ov-chips');
        if (!npcs.length)
            chips.appendChild(ovEl('span', 'ov-muted', 'никого'));
        for (const npc of npcs) {
            const chip = ovEl('span', 'ov-chip', npc.name);
            const role = ovShortRole(npc.role);
            if (role)
                chip.appendChild(ovEl('span', '', ' · ' + role));
            chip.title = [npc.name, npc.role, npc.where].filter(Boolean).join('\n');
            chips.appendChild(chip);
        }
        line.appendChild(chips);
        card.appendChild(line);
    }
    return card;
}
function ovFace(name, src, hooks) {
    const face = ovEl('div', 'ov-face', name.slice(0, 1).toUpperCase());
    if (src) {
        const image = ovEl('img');
        image.src = src;
        image.alt = '';
        image.addEventListener('click', event => { event.stopPropagation(); hooks.showImage(src); });
        face.appendChild(image);
    }
    return face;
}
export function ovBar(label, cls, key, current, maximum) {
    const row = ovEl('div', 'ov-bar');
    const track = ovEl('div', 'ov-bar-track');
    const fill = ovEl('div', 'ov-bar-fill ' + cls);
    ovFillAttrs(fill, key, 'w', ovPct(current, maximum));
    track.appendChild(fill);
    row.append(ovEl('span', '', label), track, ovEl('span', 'ov-bar-val', ovShown(current) + '/' + ovShown(maximum)));
    return row;
}
function ovFamiliars(state, npcs, hooks) {
    const card = ovEl('section', 'ov-card ov-fams');
    const entries = Object.entries(asRecord(state.Familiar))
        .filter(([, value]) => isRecord(value))
        .map(([id, value]) => ({ id, member: value }))
        .sort((a, b) => Number(ovGet(b.member, 'Is_present') === true) - Number(ovGet(a.member, 'Is_present') === true));
    const head = ovEl('div', 'ov-head');
    const list = ovEl('div', 'ov-fam-list');
    if (!entries.length) {
        head.appendChild(ovEl('span', '', 'В сцене · ' + npcs.length));
        head.appendChild(ovEl('span', 'ov-head-note', 'фамильяров нет'));
        if (!npcs.length)
            list.appendChild(ovEl('div', 'ov-empty', 'Никого рядом.'));
        for (const npc of npcs) {
            list.classList.add('ov-npc-list');
            const row = ovEl('div', 'ov-fam ov-npc');
            const who = ovEl('div', 'ov-who');
            const text = ovEl('div', 'ov-who-text');
            text.append(ovEl('div', 'ov-who-name', npc.name));
            const role = ovEl('div', 'ov-who-where', npc.role || '—');
            role.title = npc.role;
            text.appendChild(role);
            who.append(ovFace(npc.name, '', hooks), text);
            const where = ovEl('div', 'ov-mood');
            where.append(ovEl('span', '', 'Где: '), document.createTextNode(npc.where || '—'));
            where.title = npc.where;
            row.append(who, where);
            list.appendChild(row);
        }
        card.append(head, list);
        return card;
    }
    head.appendChild(ovEl('span', '', 'Фамильяры · ' + entries.length));
    for (const { id, member } of entries) {
        const name = familiarDisplayName(member, id);
        const row = ovEl('div', 'ov-fam');
        row.title = 'Открыть на вкладке Familiars';
        row.addEventListener('click', () => hooks.openFamiliar(id));
        const who = ovEl('div', 'ov-who');
        const text = ovEl('div', 'ov-who-text');
        text.appendChild(ovEl('div', 'ov-who-name', name));
        const location = ovStr(member, 'Location');
        const present = ovGet(member, 'Is_present') === true;
        const whereText = location && location !== 'Unspecified' ? location : present ? 'рядом' : '—';
        text.appendChild(ovEl('div', 'ov-who-where', whereText));
        who.append(ovFace(name, hooks.imageFor('Familiar.' + id + '.Image'), hooks), text);
        const bars = ovEl('div', 'ov-bars');
        bars.append(ovBar('HP', 'bar-red', 'fam:' + id + ':hp', ovNum(member, 'Hp_curr'), ovNum(member, 'Hp_max')), ovBar('ST', 'bar-green', 'fam:' + id + ':st', ovNum(member, 'Sta_curr'), ovNum(member, 'Sta_max')), ovBar('MP', 'bar-blue', 'fam:' + id + ':mp', ovNum(member, 'Mp_curr'), ovNum(member, 'Mp_max')));
        const needs = ovEl('div', 'ov-needs');
        const needSpecs = [
            ['bladder', 'Bladder', 'Пузырь'], ['thirst', 'Thirst', 'Жажда'],
            ['hunger', 'Hunger', 'Голод'], ['arousal', 'Arousal', 'Возбуждение'],
        ];
        for (const [kind, field, label] of needSpecs) {
            const value = ovNum(member, 'Physiology.' + field);
            const need = ovEl('span', 'ov-need');
            need.title = label + ': ' + ovShown(value);
            need.append(ovVessel(kind, 'fam:' + id + ':' + kind, ovNeedPct(value), true), ovEl('span', '', ovShown(value)));
            needs.appendChild(need);
        }
        const moods = Object.values(asRecord(member.MentalStates))
            .filter(isRecord)
            .filter(entry => statusText(entry.Status, 'active') !== 'resolved')
            .map(entry => statusText(entry.State, '').trim())
            .filter(Boolean);
        const mood = ovEl('div', 'ov-mood');
        mood.append(ovEl('span', '', 'Настрой: '), document.createTextNode(moods.join(', ') || '—'));
        mood.title = moods.join(', ');
        row.append(who, bars, needs, mood);
        list.appendChild(row);
    }
    card.append(head, list);
    return card;
}
function ovPhysRow(kind, label, band, pct, value) {
    const row = ovEl('div', 'ov-phys-row');
    const text = ovEl('div', 'ov-phys-text');
    text.append(ovEl('div', 'ov-cap', label), ovEl('div', 'ov-phys-band', band));
    row.append(ovVessel(kind, 'phys:' + kind, pct), text, value);
    return row;
}
function ovNeedValue(value) {
    return ovEl('b', 'ov-phys-num', value === null ? '—' : value.toFixed(1));
}
function ovPhysiology(state, hooks) {
    const main = state.Mainchar;
    const card = ovEl('section', 'ov-card ov-phys');
    const head = ovEl('div', 'ov-head');
    head.appendChild(ovEl('span', '', 'Physiology'));
    const lastTime = ovStr(main, 'Physiology.LastPhysAt.Time');
    if (lastTime) {
        const note = ovEl('span', 'ov-head-note', lastTime);
        note.title = 'Последний пересчёт: ' + [ovStr(main, 'Physiology.LastPhysAt.Date'), lastTime].filter(Boolean).join(', ');
        head.appendChild(note);
    }
    card.appendChild(head);
    const bladder = ovNum(main, 'Physiology.Bladder');
    const thirst = ovNum(main, 'Physiology.Thirst');
    const hunger = ovNum(main, 'Physiology.Hunger');
    const arousal = ovNum(main, 'Physiology.Arousal');
    const semen = ovNum(main, 'Physiology.Reproductive.SemenMl');
    const capacity = ovNum(main, 'Physiology.Reproductive.SemenCapacityMl');
    const reserveValue = ovEl('b', 'ov-phys-num ov-stack');
    reserveValue.append(ovEl('span', '', ovShown(semen)), ovEl('small', '', 'из ' + ovShown(capacity) + ' мл'));
    card.append(ovPhysRow('bladder', 'Пузырь', ovBand('bladder', bladder), ovNeedPct(bladder), ovNeedValue(bladder)), ovPhysRow('thirst', 'Жажда', ovBand('thirst', thirst), ovNeedPct(thirst), ovNeedValue(thirst)), ovPhysRow('hunger', 'Голод', ovBand('hunger', hunger), ovNeedPct(hunger), ovNeedValue(hunger)), ovPhysRow('reserve', 'Резерв', ovReserveBand(semen, capacity), ovPct(semen, capacity), reserveValue), ovPhysRow('arousal', 'Возбуждение', ovBand('arousal', arousal), ovNeedPct(arousal), ovNeedValue(arousal)));
    const length = ovNum(state, 'Narrative.Scene.HPH.player.Penis.LengthCm');
    const girth = ovNum(state, 'Narrative.Scene.HPH.player.Penis.GirthCm');
    const buffs = Object.entries(asRecord(main.Buffs)).filter(([, value]) => isRecord(value));
    if (length !== null || girth !== null || buffs.length) {
        const body = ovEl('div', 'ov-body');
        body.appendChild(ovEl('span', 'ov-cap', length !== null || girth !== null ? 'Тело' : 'Эффекты'));
        if (length !== null) {
            const item = ovEl('span');
            item.append(ovEl('b', '', ovShown(length)), ovEl('span', 'ov-muted', ' см'));
            body.appendChild(item);
        }
        if (girth !== null) {
            const item = ovEl('span');
            item.append(ovEl('b', '', ovShown(girth)), ovEl('span', 'ov-muted', ' см обхв.'));
            body.appendChild(item);
        }
        if (buffs.length) {
            const groups = new Map();
            for (const [key] of buffs) {
                const group = key.includes('_') ? key.split('_')[0] : key;
                groups.set(group, (groups.get(group) ?? 0) + 1);
            }
            const parts = [...groups.entries()].map(([group, count]) => count > 1
                ? group.toLowerCase() + ' ×' + count
                : group.replace(/_+/g, ' '));
            const shown = parts.slice(0, 2).join(', ') + (parts.length > 2 ? ' +' + (parts.length - 2) : '');
            const button = ovEl('button', 'ov-buffs', shown);
            button.type = 'button';
            button.title = buffs.map(([key]) => key.replace(/_+/g, ' ')).join('\n');
            const detail = {};
            for (const [key, value] of buffs)
                detail[key.replace(/_+/g, ' ')] = statusText(value.Desc, '');
            button.addEventListener('click', () => hooks.showDetail('Эффекты', detail));
            body.appendChild(button);
        }
        card.appendChild(body);
    }
    return card;
}
function ovQuests(state, hooks) {
    const main = state.Mainchar;
    const card = ovEl('section', 'ov-card ov-quests');
    const quests = Object.entries(asRecord(main.Quests)).filter(([key, value]) => isRecord(value) && !key.startsWith('$'));
    const head = ovEl('div', 'ov-head');
    head.appendChild(ovEl('span', '', 'Current Quests · ' + quests.length));
    card.appendChild(head);
    if (!quests.length) {
        head.classList.add('ov-head-solo');
        head.appendChild(ovEl('span', 'ov-head-note', 'активных квестов нет'));
        return card;
    }
    const list = ovEl('div', 'ov-quest-list');
    for (const [key, raw] of quests) {
        const quest = raw;
        const title = statusText(quest.Name ?? quest.Title ?? quest.name, '').trim() || key.replace(/_+/g, ' ').trim();
        const item = ovEl('div', 'ov-quest');
        item.addEventListener('click', () => hooks.showDetail(title, quest));
        const top = ovEl('div', 'ov-quest-top');
        top.appendChild(ovEl('span', 'ov-quest-title', title));
        const difficulty = statusText(quest.Difficulty, '').trim();
        if (difficulty)
            top.appendChild(ovEl('span', 'ov-quest-diff', difficulty));
        item.appendChild(top);
        const desc = statusText(quest.Desc ?? quest.Description, '').trim();
        if (desc)
            item.appendChild(ovEl('div', 'ov-quest-desc', desc));
        const reward = statusText(quest.Reward, '').trim();
        if (reward && !/^[—–-]+$/.test(reward)) {
            item.appendChild(ovEl('div', 'ov-quest-reward', '🏆 ' + reward));
        }
        const remove = ovEl('button', 'ov-quest-del', '×');
        remove.type = 'button';
        remove.title = 'Удалить квест';
        remove.disabled = hooks.mutationDisabled;
        remove.addEventListener('click', event => { event.stopPropagation(); hooks.deleteQuest(key, title); });
        item.appendChild(remove);
        list.appendChild(item);
    }
    card.appendChild(list);
    return card;
}
/** Move every marked fill from where it was on the previous render to its new level. */
export function ovAnimateFills(root) {
    const fills = Array.from(root.querySelectorAll('[data-ov-key]'));
    for (const fill of fills)
        ovApplyFill(fill, ovLastFill.get(fill.getAttribute('data-ov-key') || '') ?? 0);
    const settle = () => {
        for (const fill of fills) {
            const key = fill.getAttribute('data-ov-key') || '';
            const pct = Number(fill.getAttribute('data-ov-pct')) || 0;
            ovApplyFill(fill, pct);
            ovLastFill.set(key, pct);
        }
    };
    if (typeof requestAnimationFrame === 'function')
        requestAnimationFrame(() => requestAnimationFrame(settle));
    else
        settle();
}
/** Replaces the Overview tab's content. Call before image binding; `ovDefs()` must be in the same root. */
export function renderOverview(tab, state, hooks) {
    const npcs = ovSceneNpcs(state);
    const hasFamiliars = Object.values(asRecord(state.Familiar)).some(isRecord);
    const grid = ovEl('div', 'ov-grid');
    const left = ovEl('div', 'ov-col');
    left.append(ovHero(state, hooks), ovKit(state));
    const center = ovEl('div', 'ov-col ov-center');
    center.append(ovScene(state, npcs, hasFamiliars), ovFamiliars(state, npcs, hooks));
    grid.append(ovWorld(state), left, center, ovPhysiology(state, hooks), ovQuests(state, hooks));
    tab.replaceChildren(grid);
    ovAnimateFills(tab);
}

// ---- bundled from dist/src/lumi/statusmenu-detail.js ----
/**
 * The window behind every record: the whole text, and a form with a field for
 * each kind of value. A date is a date and a time, a list is a list, a level
 * out of three is a choice; nobody edits JSON by hand.
 */
export const DETAIL_CSS = `
  #detail-content { max-width:660px; padding:20px 22px; box-sizing:border-box; font-size:15px; line-height:1.4; scrollbar-width:thin; scrollbar-color:rgba(0,229,255,.35) transparent; outline:none; }
  #detail-title { margin:0 0 4px; padding-right:34px; font-size:20px; line-height:1.25; overflow-wrap:anywhere; }
  .dt-rows { display:flex; flex-direction:column; }
  .dt-row { display:grid; grid-template-columns:148px minmax(0,1fr); gap:4px 16px; padding:9px 0; border-top:1px dashed rgba(255,255,255,.12); }
  .dt-row:first-child { border-top:0; }
  .dt-label { color:var(--text-secondary); overflow-wrap:anywhere; }
  .dt-value { min-width:0; color:#f3fbff; white-space:pre-wrap; overflow-wrap:anywhere; }
  .dt-value ul { margin:0; padding-left:18px; }
  .dt-sub { grid-column:1/-1; padding-left:14px; border-left:2px solid rgba(0,229,255,.25); }
  .dt-empty { padding:10px 0; color:#90a4ae; }
  .dt-form .dt-row { align-items:start; border-top:0; padding:6px 0; }
  .dt-form .dt-label { padding-top:8px; }
  .dt-input { width:100%; min-width:0; box-sizing:border-box; padding:7px 10px; border:1px solid var(--border-color); border-radius:6px; background:rgba(0,0,0,.28); color:#f3fbff; font:inherit; outline:none; }
  .dt-input:focus { border-color:var(--accent-primary); box-shadow:0 0 0 1px rgba(0,229,255,.25); }
  .dt-input.dt-wrong { border-color:#ff8a80; }
  textarea.dt-input { display:block; resize:none; overflow:hidden; line-height:1.4; }
  select.dt-input { cursor:pointer; }
  select.dt-input option { background:#001f3f; color:#f3fbff; }
  .dt-number { max-width:150px; }
  .dt-when { display:grid; grid-template-columns:minmax(0,1fr) 104px; gap:8px; }
  .dt-check { display:inline-flex; align-items:center; gap:8px; padding-top:7px; cursor:pointer; }
  .dt-check input { width:18px; height:18px; margin:0; accent-color:#00e5ff; cursor:inherit; }
  .dt-list { display:flex; flex-direction:column; gap:6px; }
  .dt-item { display:grid; grid-template-columns:minmax(0,1fr) 30px; gap:6px; align-items:start; }
  .dt-mini { height:34px; padding:0; border:1px solid rgba(255,100,100,.4); border-radius:6px; background:rgba(255,100,100,.1); color:#ff8a8a; font:inherit; cursor:pointer; }
  .dt-add { justify-self:start; padding:5px 12px; border:1px dashed rgba(0,229,255,.45); border-radius:6px; background:transparent; color:#b3ecff; font:inherit; font-size:14px; cursor:pointer; }
  .dt-add:hover { border-color:var(--accent-primary); color:#f3fbff; }
  .dt-acts { position:sticky; bottom:-20px; display:flex; justify-content:flex-end; gap:8px; margin:8px -22px -20px; padding:12px 22px 16px; border-top:1px solid rgba(0,229,255,.2); background:#001f3f; }
  .dt-btn { padding:7px 18px; border:1px solid rgba(0,229,255,.45); border-radius:6px; background:rgba(0,229,255,.12); color:#b3f5ff; font:inherit; cursor:pointer; }
  .dt-btn:hover { border-color:var(--accent-primary); background:rgba(0,229,255,.24); color:#fff; }
  .dt-btn:disabled { opacity:.4; cursor:not-allowed; }
  .dt-btn.dt-main { border-color:rgba(105,240,174,.55); background:rgba(105,240,174,.16); color:#b9f6ca; }
  .dt-btn.dt-main:hover { background:rgba(105,240,174,.3); }
  .dt-btn.dt-danger { margin-right:auto; border-color:rgba(255,100,100,.4); background:rgba(255,100,100,.1); color:#ff8a8a; }
  .dt-error { margin-right:auto; align-self:center; color:#ffb4ab; font-size:14px; }
`;
/** Field names the player sees; anything not listed is shown as it is stored. */
const DT_LABELS = {
    Name: 'Название', DisplayName: 'Имя', Title: 'Название', Desc: 'Описание', Description: 'Описание', Summary: 'Что случилось', Notes: 'Заметки',
    Appearance: 'Внешний вид', Look: 'Внешний вид', Type: 'Тип', Kind: 'Вид', Slot: 'Место', Rarity: 'Редкость', Level: 'Уровень', Tier: 'Ранг', Qty: 'Количество',
    Cost: 'Стоимость', Price: 'Цена', Effects: 'Эффекты', Effect: 'Эффект', SpecialAbility: 'Особое', Duration: 'Длится', Worn: 'Надето',
    State: 'Состояние', Severity: 'Сила', Cause: 'Причина', ClearWhen: 'Пройдёт, когда', Status: 'Статус', Subject: 'О чём', Stance: 'Решает', Tension: 'Мешает',
    WeaponDamage: 'Урон', WeaponMagDamage: 'Маг. урон', ArmorPDefBonus: 'P.DEF', ArmorMDefBonus: 'M.DEF', MaxHPBonus: 'HP', MaxMPBonus: 'MP',
    StrBonus: 'STR', AgiBonus: 'AGI', ConBonus: 'CON', IntBonus: 'INT', WisBonus: 'WIS', ChaBonus: 'CHA',
    Reward: 'Награда', Difficulty: 'Сложность', Objective: 'Цель', Issuer: 'Заказчик', DueAt: 'Срок', Deadline: 'Срок', Proof: 'Доказательство', ContractTier: 'Разряд', Progress: 'Ход дела',
    SettlementKey: 'Поселение', LocationKey: 'Где', Location: 'Где', Region: 'Край', Population: 'Население', Leader: 'Во главе', Members: 'Участники', Participants: 'Участники',
    Goal: 'Цель', Goals: 'Цели', Danger: 'Опасность', Consequences: 'Последствия', Outcome: 'Итог', ReputationTier: 'Отношение', Reputation: 'Отношение', Role: 'Кто',
    OccurredAt: 'Произошло', ObservedAt: 'Увидели', LearnedAt: 'Узнали', BelievedOccurredAt: 'Предположительно', StartedAt: 'Началось', EndedAt: 'Закончилось', UpdatedAt: 'Обновлено', LastSeenAt: 'Виделись',
    Date: 'Дата', Time: 'Время',
};
const DT_CHOICES = [
    { low: 'слабо', moderate: 'заметно', high: 'сильно' },
    { hostile: 'враждебны', strained: 'натянуто', neutral: 'нейтрально', favorable: 'расположены', respected: 'уважают' },
    { active: 'активно', ready_to_turn_in: 'можно сдавать', resolved: 'завершено', failed: 'провалено', expired: 'срок вышел', cancelled: 'отменено' },
    { routine: 'обычный', demanding: 'трудный', hazardous: 'опасный', exceptional: 'исключительный' },
    { Outerwear: 'верхнее', Head: 'голова', Torso: 'верх', Legs: 'низ', Underwear: 'бельё', Feet: 'обувь', Extra: 'прочее' },
];
/** Which list a field chooses from; a value outside its list stays free text. */
const DT_CHOICE_FIELDS = { Severity: 0, ReputationTier: 1, Status: 2, ContractTier: 3, Slot: 4 };
/** Bookkeeping of the engine and the model. */
const DT_HIDDEN = new Set(['$meta', '$key', '$raw', 'template', 'name', 'LastTouchedTurn']);
const dtLabel = (key) => DT_LABELS[key] ?? key.replace(/_+/g, ' ');
const dtPlain = (text) => text.toLowerCase().replace(/[\s_-]+/g, '');
/** `[value, "Label"]`, where the label repeats the field: a list of two names is not one. */
const dtIsTuple = (key, value) => Array.isArray(value) && value.length === 2 && typeof value[1] === 'string' && dtPlain(value[1]) === dtPlain(key);
const dtIsWhen = (value) => isRecord(value) && 'Date' in value && Object.keys(value).every(key => key === 'Date' || key === 'Time');
const dtPrimitive = (value) => value === null || typeof value !== 'object';
function dtChoice(key, value) {
    const list = DT_CHOICES[DT_CHOICE_FIELDS[key] ?? -1];
    return list && typeof value === 'string' && value in list ? list : null;
}
/** Stable ids read as names; set by the view for the state on screen. */
let dtNameOf = (id) => id;
export function detailNames(nameOf) { dtNameOf = nameOf; }
function dtIsEmpty(value) {
    if (value === null || value === undefined || value === '')
        return true;
    if (Array.isArray(value))
        return !value.length;
    return isRecord(value) && Object.values(value).every(dtIsEmpty);
}
function dtShow(key, value) {
    if (dtIsTuple(key, value))
        return dtShow(key, value[0]);
    if (dtIsWhen(value))
        return document.createTextNode([value.Date, value.Time].filter(part => !dtIsEmpty(part)).join(', '));
    if (Array.isArray(value)) {
        const list = ovEl('ul');
        for (const item of value) {
            const line = ovEl('li');
            line.appendChild(isRecord(item) ? dtRows(item) : dtShow(key, item));
            list.appendChild(line);
        }
        return list;
    }
    if (typeof value === 'boolean')
        return document.createTextNode(value ? 'да' : 'нет');
    return document.createTextNode(dtChoice(key, value)?.[String(value)] ?? dtNameOf(String(value)));
}
function dtRows(record) {
    const rows = ovEl('div', 'dt-rows');
    for (const [key, value] of Object.entries(record)) {
        if (DT_HIDDEN.has(key) || dtIsEmpty(value))
            continue;
        const row = ovEl('div', 'dt-row');
        row.appendChild(ovEl('div', 'dt-label', dtLabel(key)));
        const nested = isRecord(value) && !dtIsWhen(value);
        const box = ovEl('div', nested ? 'dt-sub' : 'dt-value');
        box.appendChild(nested ? dtRows(value) : dtShow(key, value));
        row.appendChild(box);
        rows.appendChild(row);
    }
    return rows;
}
/** A text field as tall as its text. */
function dtText(value) {
    const input = ovEl('textarea', 'dt-input');
    input.rows = 1;
    input.defaultValue = value;
    const grow = () => {
        if (!input.scrollHeight)
            return;
        input.style.height = 'auto';
        input.style.height = input.scrollHeight + 2 + 'px';
    };
    input.addEventListener('input', grow);
    if (typeof ResizeObserver === 'function') {
        let width = 0;
        new ResizeObserver(() => { if (input.clientWidth !== width) {
            width = input.clientWidth;
            grow();
        } }).observe(input);
    }
    return input;
}
/** One field: its control, and what the player changed in it. */
function dtField(key, value, path) {
    if (dtIsTuple(key, value))
        return dtField(key, value[0], [...path, '0']);
    const choice = dtChoice(key, value);
    if (choice) {
        const select = ovEl('select', 'dt-input');
        for (const [option, label] of Object.entries(choice)) {
            const element = ovEl('option', '', label);
            element.value = option;
            element.selected = option === value;
            select.appendChild(element);
        }
        return { element: select, read: () => select.value === value ? [] : [{ path, value: select.value }] };
    }
    if (typeof value === 'boolean') {
        const label = ovEl('label', 'dt-check');
        const input = ovEl('input');
        input.type = 'checkbox';
        input.checked = value;
        const word = ovEl('span', '', value ? 'да' : 'нет');
        input.addEventListener('change', () => { word.textContent = input.checked ? 'да' : 'нет'; });
        label.append(input, word);
        return { element: label, read: () => input.checked === value ? [] : [{ path, value: input.checked }] };
    }
    if (typeof value === 'number') {
        const input = ovEl('input', 'dt-input dt-number');
        input.inputMode = 'decimal';
        input.value = String(value);
        input.addEventListener('input', () => input.classList.remove('dt-wrong'));
        return {
            element: input,
            read: () => {
                const text = input.value.trim().replace(',', '.');
                const next = Number(text);
                if (!text || !Number.isFinite(next)) {
                    input.classList.add('dt-wrong');
                    input.focus();
                    throw new Error('«' + dtLabel(key) + '»: нужно число');
                }
                return next === value ? [] : [{ path, value: next }];
            },
        };
    }
    if (dtIsWhen(value)) {
        const box = ovEl('div', 'dt-when');
        const parts = ['Date', 'Time'].map(part => {
            const input = part === 'Date' ? dtText(String(value[part] ?? '')) : ovEl('input', 'dt-input');
            if (part === 'Time')
                input.value = String(value[part] ?? '');
            input.setAttribute('aria-label', dtLabel(part));
            input.placeholder = dtLabel(part).toLowerCase();
            box.appendChild(input);
            return { part, input };
        });
        return { element: box, read: () => parts.flatMap(({ part, input }) => input.value.trim() === String(value[part] ?? '').trim() ? [] : [{ path: [...path, part], value: input.value.trim() }]) };
    }
    if (Array.isArray(value) && value.every(dtPrimitive)) {
        const numeric = value.length > 0 && value.every(item => typeof item === 'number');
        const box = ovEl('div', 'dt-list');
        const inputs = [];
        const add = ovEl('button', 'dt-add', '+ добавить');
        add.type = 'button';
        const addItem = (text) => {
            const line = ovEl('div', 'dt-item');
            const input = dtText(text);
            const remove = ovEl('button', 'dt-mini', '×');
            remove.type = 'button';
            remove.title = 'Убрать';
            remove.addEventListener('click', () => { inputs.splice(inputs.indexOf(input), 1); line.remove(); });
            inputs.push(input);
            line.append(input, remove);
            box.insertBefore(line, add);
            return input;
        };
        box.appendChild(add);
        for (const item of value)
            addItem(item === null ? '' : String(item));
        add.addEventListener('click', () => addItem('').focus());
        const before = JSON.stringify(value.map(item => item === null ? '' : String(item)));
        return {
            element: box,
            read: () => {
                const now = inputs.map(input => input.value);
                if (JSON.stringify(now) === before)
                    return [];
                return [{ path, value: now.filter(text => text.trim()).map(text => numeric && Number.isFinite(Number(text)) ? Number(text) : text) }];
            },
        };
    }
    if (value !== null && typeof value === 'object') {
        const form = dtForm(value, path);
        return { ...form, wide: true };
    }
    const shown = value === null || value === undefined ? '' : String(value);
    const input = dtText(shown);
    return { element: input, read: () => input.value === shown ? [] : [{ path, value: input.value }] };
}
function dtForm(record, path) {
    const form = ovEl('div', 'dt-rows dt-form');
    const reads = [];
    for (const [key, value] of Object.entries(record)) {
        if (DT_HIDDEN.has(key))
            continue;
        const field = dtField(key, value, [...path, key]);
        reads.push(field.read);
        const row = ovEl('div', 'dt-row');
        const label = ovEl('div', 'dt-label', Array.isArray(record) ? String(Number(key) + 1) : dtLabel(key));
        const box = ovEl('div', field.wide ? 'dt-sub' : '');
        box.style.minWidth = '0';
        box.appendChild(field.element);
        row.append(label, box);
        form.appendChild(row);
    }
    return { element: form, read: () => reads.flatMap(read => read()) };
}
/** Lay the edits over a record; parts that are gone by now are created again. */
export function dtApply(record, edits) {
    const next = structuredClone(record);
    for (const { path, value } of edits) {
        let node = next;
        for (const key of path.slice(0, -1)) {
            if (node[key] === null || typeof node[key] !== 'object')
                node[key] = {};
            node = node[key];
        }
        node[path[path.length - 1]] = value;
    }
    return next;
}
export function hideDetail(modal) {
    if (!modal)
        return;
    modal.style.display = 'none';
    closeLayer(modal);
}
export function showDetail(root, title, value, edit) {
    const modal = root.getElementById('detail-modal');
    const heading = root.getElementById('detail-title');
    const body = root.getElementById('detail-body');
    if (!modal || !heading || !body)
        return;
    heading.textContent = title;
    const record = isRecord(value) ? value : null;
    const button = (label, className, onClick, disabled = false) => {
        const element = ovEl('button', 'dt-btn' + className, label);
        element.type = 'button';
        element.disabled = disabled;
        element.addEventListener('click', onClick);
        return element;
    };
    const view = () => {
        body.replaceChildren();
        if (record) {
            const rows = dtRows(record);
            body.appendChild(rows.childElementCount ? rows : ovEl('div', 'dt-empty', 'Подробностей нет.'));
        }
        else {
            const text = ovEl('div', 'dt-value');
            text.appendChild(dtShow('', value ?? ''));
            body.appendChild(text);
        }
        if (!edit || !record)
            return;
        const acts = ovEl('div', 'dt-acts');
        if (edit.onRemove)
            acts.appendChild(button('Удалить', ' dt-danger', () => { hideDetail(modal); edit.onRemove?.(); }, edit.mutationDisabled));
        acts.appendChild(button('Изменить', '', form, edit.mutationDisabled));
        body.appendChild(acts);
    };
    const form = () => {
        if (!record || !edit)
            return;
        const fields = dtForm(record, []);
        const acts = ovEl('div', 'dt-acts');
        const error = ovEl('span', 'dt-error');
        const save = () => {
            let edits;
            try {
                edits = fields.read();
            }
            catch (failure) {
                error.textContent = failure instanceof Error ? failure.message : String(failure);
                return;
            }
            if (edits.length)
                edit.onSave(edits);
            hideDetail(modal);
        };
        acts.append(error, button('Отмена', '', view), button('Сохранить', ' dt-main', save, edit.mutationDisabled));
        fields.element.addEventListener('keydown', event => {
            if (event.key === 'Enter' && (event.ctrlKey || event.metaKey) && !edit.mutationDisabled) {
                event.preventDefault();
                save();
            }
        });
        body.replaceChildren(fields.element, acts);
        fields.element.querySelector('textarea, input, select')?.focus();
    };
    view();
    // The window itself takes the focus, not its close button.
    const content = root.getElementById('detail-content');
    content?.setAttribute('tabindex', '-1');
    content?.setAttribute('autofocus', '');
    modal.style.display = 'flex';
    openLayer(modal, () => hideDetail(modal));
}

// ---- bundled from dist/src/lumi/statusmenu-tabkit.js ----
export const TABKIT_CSS = `
  .tk-tab.active { display:flex!important; flex-direction:column; }
  .tk-fill { flex:1 1 0; min-height:700px; display:grid; gap:8px; color:var(--text-primary); font-size:16px; line-height:1.35; }
  .tk-card { display:flex; flex-direction:column; gap:8px; }
  .tk-grow { flex:1 1 0; min-height:0; }
  .tk-scroll { flex:1 1 0; min-height:0; overflow-y:auto; scrollbar-width:thin; scrollbar-color:rgba(0,229,255,.35) transparent; }
  .tk-none { color:#90a4ae; font-size:15px; }
  .tk-entry { position:relative; min-width:0; padding:6px 0 5px; border-top:1px dashed rgba(255,255,255,.12); cursor:pointer; }
  .tk-card > .tk-scroll > .tk-entry:first-child, .tk-card > .tk-list > .tk-entry:first-child { border-top:0; }
  .tk-entry:hover { background:rgba(0,229,255,.04); }
  .tk-entry.tk-plain { cursor:default; }
  .tk-entry.tk-plain:hover { background:transparent; }
  .tk-entry-top { display:flex; flex-wrap:wrap; align-items:baseline; gap:0 8px; min-width:0; }
  .tk-entry-name { flex:1 1 auto; min-width:0; max-width:100%; color:#f3fbff; font-weight:700; overflow-wrap:anywhere; }
  .tk-entry-meta { flex:0 1 auto; max-width:100%; color:var(--text-secondary); font-size:14px; overflow-wrap:anywhere; }
  .tk-desc { color:#cfe8f0; font-size:15px; display:-webkit-box; -webkit-line-clamp:var(--tk-lines,99); -webkit-box-orient:vertical; overflow:hidden; overflow-wrap:anywhere; }
  .tk-card > .ov-head { flex-wrap:wrap; gap:0 10px; }
  .tk-x { flex:none; align-self:center; padding:0 6px; border:1px solid rgba(255,100,100,.5); border-radius:4px; background:#3a1d2b; color:#ff6b6b; font:inherit; font-size:14px; line-height:16px; cursor:pointer; opacity:0; transition:opacity .15s; }
  .tk-entry .tk-x { position:absolute; top:7px; right:0; }
  .tk-entry:hover .tk-x, .tk-x:focus-visible { opacity:1; }
  .tk-x:disabled { display:none; }
  .tk-btn { flex:none; padding:2px 10px; border:1px solid rgba(0,229,255,.4); border-radius:5px; background:rgba(0,229,255,.08); color:#b3ecff; font:inherit; font-size:14px; line-height:1.4; white-space:nowrap; cursor:pointer; }
  .tk-btn:hover { border-color:var(--accent-primary); background:rgba(0,229,255,.2); color:#f3fbff; }
  .tk-btn:disabled { opacity:.4; cursor:not-allowed; }
  .tk-owners { flex:none; display:flex; flex-wrap:wrap; align-items:center; gap:6px 16px; min-width:0; padding:7px 12px; }
  .tk-owner-list { flex:1 1 auto; display:flex; flex-wrap:wrap; gap:6px 8px; min-width:0; }
  .tk-owner { max-width:100%; padding:2px 13px; border:1px solid rgba(0,229,255,.35); border-radius:14px; background:rgba(0,229,255,.05); color:var(--text-primary); font:inherit; font-size:15.5px; text-align:left; overflow-wrap:anywhere; cursor:pointer; }
  .tk-owner:hover { border-color:var(--accent-primary); }
  .tk-owner.active { border-color:var(--accent-primary); background:rgba(0,229,255,.22); color:#f3fbff; font-weight:700; cursor:default; }
  .tk-owner.away { color:#9fb8c2; }
  .tk-tag { flex:none; padding:0 6px; border:1px solid var(--border-color); border-radius:4px; color:var(--text-secondary); font-size:13.5px; white-space:nowrap; }
  .tk-tag.tk-warn { border-color:rgba(255,213,79,.6); color:#ffe082; }
  .tk-mono { font-family:ui-monospace,SFMono-Regular,Consolas,monospace; }
`;
export function tkHead(title, note = '') {
    const head = ovEl('div', 'ov-head');
    head.style.marginBottom = '0';
    head.appendChild(ovEl('span', '', title));
    if (note) {
        const element = ovEl('span', 'ov-head-note', note);
        element.title = note;
        head.appendChild(element);
    }
    return head;
}
export function tkCard(className = '', ...children) {
    const card = ovEl('section', 'ov-card tk-card' + (className ? ' ' + className : ''));
    for (const child of children)
        if (child)
            card.appendChild(child);
    return card;
}
export function tkButton(label, disabled, onClick) {
    const button = ovEl('button', 'tk-btn', label);
    button.type = 'button';
    button.disabled = disabled;
    button.addEventListener('click', event => { event.stopPropagation(); onClick(); });
    return button;
}
export function tkEntry(entry, hooks) {
    const item = ovEl('div', 'tk-entry' + (entry.value === undefined ? ' tk-plain' : ''));
    const top = ovEl('div', 'tk-entry-top');
    const name = ovEl('span', 'tk-entry-name', entry.name);
    name.title = entry.name;
    top.appendChild(name);
    if (entry.meta)
        top.appendChild(ovEl('span', 'tk-entry-meta', entry.meta));
    if (entry.path) {
        const path = entry.path;
        const remove = ovEl('button', 'tk-x', '×');
        remove.type = 'button';
        remove.title = 'Удалить';
        remove.disabled = hooks.mutationDisabled;
        remove.addEventListener('click', event => { event.stopPropagation(); hooks.remove(entry.name, path); });
        top.appendChild(remove);
    }
    item.appendChild(top);
    if (entry.desc)
        item.appendChild(ovEl('div', 'tk-desc', entry.desc));
    if (entry.value !== undefined)
        item.addEventListener('click', () => hooks.detail(entry.name, entry.value, entry.path));
    return item;
}
/** Records of one collection, without service keys. */
export function tkRecords(value) {
    return Object.entries(asRecord(value))
        .filter(([key]) => !key.startsWith('$') && key !== 'template')
        .map(([key, raw]) => [key, isRecord(raw) ? raw : { Desc: statusText(raw, '') }]);
}
export function tkTitle(key, item) {
    return statusText(item.Name ?? item.name ?? item.DisplayName ?? item.Title, '').trim() || key.replace(/_+/g, ' ').trim();
}
export function tkDesc(item) {
    return statusText(item.Desc ?? item.desc ?? item.Description ?? item.description ?? item.Summary ?? item.summary, '').trim();
}
/**
 * When something was, as short as it can be said: whatever repeats the current
 * date (the year, the month) is left out, today is «сегодня».
 */
export function tkWhen(state, date, time) {
    const split = (text) => text.split(/\s*[,·;]\s*/).filter(Boolean);
    const now = new Set([...split(ovStr(state.World, 'Date')), ...split(ovStr(state.World, 'Time')).slice(1)]);
    const rest = split(date).filter(part => !now.has(part));
    return [date && (rest.join(', ') || 'сегодня'), time].filter(Boolean).join(', ');
}
/** Condition-like entries that still matter. */
export function tkActive(value) {
    return tkRecords(value).filter(([, item]) => statusText(item.Status, 'active') !== 'resolved');
}
const TK_SEVERITY = { low: 'слабо', moderate: 'заметно', high: 'сильно' };
export function tkSeverity(item) {
    const value = statusText(item.Severity, '');
    return TK_SEVERITY[value] ?? value;
}
export function tkOwnerBar(hooks, right) {
    const bar = ovEl('section', 'ov-card tk-owners');
    const list = ovEl('div', 'tk-owner-list');
    for (const owner of statusOwners(hooks.state)) {
        const away = owner.ref.kind === 'familiar' && statusText(owner.record.Is_present, '') !== 'true';
        const button = ovEl('button', 'tk-owner' + (owner.id === hooks.ownerId ? ' active' : '') + (away ? ' away' : ''), owner.label);
        button.type = 'button';
        if (away)
            button.title = 'Сейчас не рядом';
        button.addEventListener('click', () => { if (owner.id !== hooks.ownerId)
            hooks.selectOwner(owner.id); });
        list.appendChild(button);
    }
    bar.appendChild(list);
    if (right)
        bar.appendChild(right);
    return bar;
}
/**
 * Show as many lines of every description as fit without scrolling: full text
 * first, then shorter. A `.tk-fit-col` column with room left then gets more,
 * and the last free lines go to single texts, from the top down.
 * Re-runs when the tab opens or the panel is resized.
 */
export function tkFitLines(container, steps) {
    const fit = () => {
        if (!container.clientHeight)
            return;
        const columns = Array.from(container.querySelectorAll('.tk-fit-col'));
        const texts = Array.from(container.querySelectorAll('.tk-desc,.it-row-desc'));
        for (const item of [...columns, ...texts])
            item.style.removeProperty('--tk-lines');
        const fits = () => container.scrollHeight <= container.clientHeight + 1;
        const common = steps.find(lines => { container.style.setProperty('--tk-lines', String(lines)); return fits(); });
        if (common === undefined)
            return;
        for (const column of columns) {
            for (const lines of steps) {
                if (lines <= common) {
                    column.style.removeProperty('--tk-lines');
                    break;
                }
                column.style.setProperty('--tk-lines', String(lines));
                if (fits())
                    break;
            }
        }
        for (const text of texts) {
            if (text.scrollHeight <= text.clientHeight + 1)
                continue;
            const shown = Math.round(text.clientHeight / parseFloat(getComputedStyle(text).lineHeight)) || 1;
            const grown = [99, shown + 4, shown + 3, shown + 2, shown + 1].some(lines => { text.style.setProperty('--tk-lines', String(lines)); return fits(); });
            if (!grown)
                text.style.removeProperty('--tk-lines');
        }
    };
    if (typeof ResizeObserver === 'function')
        new ResizeObserver(fit).observe(container);
    else
        fit();
}

// ---- bundled from dist/src/lumi/statusmenu-attributes.js ----
/**
 * Attributes tab, layout A: numbers on the left, what the character can do and
 * what acts on them on the right. Belongings live on the Items tab.
 */
export const ATTRIBUTES_CSS = `
  .at-grid { grid-template-columns:440px minmax(0,1fr); grid-template-rows:minmax(0,1fr); }
  .at-level { flex:none; flex-direction:row; align-items:center; flex-wrap:wrap; gap:4px 14px; padding:9px 12px; }
  .at-level b { color:#f3fbff; font-size:18px; }
  .at-exp { flex:1 1 60px; height:9px; overflow:hidden; border-radius:5px; background:rgba(0,0,0,.5); }
  .at-exp div { width:0; height:100%; border-radius:5px; background:linear-gradient(90deg,#00b8d4,#00e5ff); transition:width .9s cubic-bezier(.22,.8,.3,1); }
  .at-core.at-free, .at-core.at-free b { color:#ffd700; }
  .at-tiles { display:grid; grid-template-columns:repeat(3,minmax(0,1fr)); gap:7px; }
  .at-tile { min-width:0; padding:5px 10px 6px; border:1px solid rgba(0,229,255,.18); border-radius:6px; background:rgba(0,0,0,.18); }
  .at-tile-top { display:flex; align-items:center; gap:8px; }
  .at-tile-top span { flex:1; color:var(--text-secondary); font-size:14px; font-weight:700; letter-spacing:.06em; }
  .at-tile-top b { color:#f3fbff; font-size:22px; line-height:1.15; }
  .at-tile small { color:#9fc4d0; font-size:13.5px; }
  .at-plus { width:22px; height:22px; padding:0; display:grid; place-items:center; border-color:rgba(255,215,0,.6); background:rgba(255,215,0,.12); color:#ffd700; font-size:17px; line-height:1; }
  .at-plus:hover { border-color:#ffd700; background:rgba(255,215,0,.28); color:#fff; }
  .at-combat { flex:1 1 0; min-height:0; display:flex; flex-direction:column; }
  .at-row { flex:1 0 auto; min-height:42px; display:grid; grid-template-columns:minmax(0,1fr) auto; align-items:center; column-gap:12px; border-top:1px dashed rgba(255,255,255,.12); }
  .at-row:first-child { border-top:0; }
  .at-row-name b { color:#f3fbff; letter-spacing:.03em; }
  .at-row-name span { color:var(--text-secondary); }
  .at-why { color:#9fc4d0; font-size:13.5px; line-height:1.25; }
  .at-why i { color:#e0f7fa; font-style:normal; }
  .at-total { color:#f3fbff; font-size:22px; font-weight:700; }
  .at-top { flex:0 1 auto; min-height:0; max-height:46%; display:flex; gap:8px; }
  .at-top > .ov-card { flex:1 1 0; }
  .at-top > .at-skills.at-many { flex-grow:2; }
  .at-two { display:grid; grid-template-columns:repeat(2,minmax(0,1fr)); gap:0 20px; align-content:start; }
  .at-two > .tk-entry:nth-child(2) { border-top:0; }
  .at-columns { display:grid; grid-template-columns:repeat(2,minmax(0,1fr)); gap:0 24px; }
  .at-columns .tk-entry { padding-bottom:9px; }
  .at-columns:first-child > div > .tk-entry:first-child { border-top:0; }
  .at-group { padding:2px 0 5px; color:var(--text-secondary); overflow-wrap:anywhere; }
  .at-group b { margin-right:10px; color:#f3fbff; font-size:17px; }
  @container panel (max-width:950px) {
    .at-grid { grid-template-columns:minmax(0,1fr); grid-template-rows:none; flex:none; }
    .at-columns { grid-template-columns:minmax(0,1fr); }
  }
`;
const AT_ATTRIBUTES = [
    ['STR', 'Strength', 'сила'], ['AGI', 'Agility', 'ловкость'], ['CON', 'Constitution', 'телосложение'],
    ['INT', 'Intelligence', 'интеллект'], ['WIS', 'Wisdom', 'мудрость'], ['CHA', 'Charisma', 'харизма'],
];
function atLevel(main) {
    const card = tkCard('at-level');
    const exp = ovNum(main, 'Exp');
    const core = ovNum(main, 'Core-points') ?? 0;
    const track = ovEl('div', 'at-exp');
    const fill = ovEl('div');
    ovFillAttrs(fill, 'exp', 'w', ovPct(exp, 1000));
    track.appendChild(fill);
    const coreBox = ovEl('span', 'at-core' + (core > 0 ? ' at-free' : ''), 'CORE ');
    coreBox.title = 'Свободные очки атрибутов';
    coreBox.appendChild(ovEl('b', '', ovShown(core)));
    card.append(ovEl('b', '', 'LVL ' + ovShown(ovNum(main, 'Level'))), track, ovEl('span', 'ov-muted', 'EXP ' + ovShown(exp) + ' / 1000'), ovEl('span', 'ov-sep'), coreBox);
    return card;
}
function atAttributes(main, hooks) {
    const core = ovNum(main, 'Core-points') ?? 0;
    const tiles = ovEl('div', 'at-tiles');
    for (const [label, field, word] of AT_ATTRIBUTES) {
        const tile = ovEl('div', 'at-tile');
        const top = ovEl('div', 'at-tile-top');
        top.append(ovEl('span', '', label), ovEl('b', '', ovShown(ovNum(main, field))));
        if (core >= 1 && CORE_POINT_ATTRIBUTES.includes(field)) {
            const plus = tkButton('+', hooks.mutationDisabled, () => hooks.intent({ type: 'attribute.spend', owner: { kind: 'player' }, attribute: field }));
            plus.classList.add('at-plus');
            plus.title = 'Потратить одно свободное очко: ' + label + ' +1';
            top.appendChild(plus);
        }
        tile.append(top, ovEl('small', '', word));
        tiles.appendChild(tile);
    }
    const card = tkCard('', tkHead('Атрибуты', core > 0 ? 'свободных очков: ' + ovShown(core) : ''), tiles);
    card.style.flex = 'none';
    return card;
}
const atHalf = (value) => String(value).replace('.', ',');
/** Every derived stat with the parts it is made of, by the same formulas the engine uses. */
function atCombat(main) {
    const n = (field) => ovNum(main, field) ?? 0;
    const level = n('Level'), str = n('Strength'), agi = n('Agility'), con = n('Constitution'), int = n('Intelligence'), wis = n('Wisdom');
    const rules = derivedStats(main);
    const worn = equipmentDerivedBonus(main);
    const effects = effectStatBonus(main);
    const rows = [
        { stat: 'Hp_max', label: 'HP', word: 'здоровье', parts: [[20, 'база'], [con * 3, 'CON×3'], [level * 6, 'LVL×6']] },
        { stat: 'Mp_max', label: 'MP', word: 'мана', parts: [[50, 'база'], [int * 4, 'INT×4'], [wis * 2, 'WIS×2'], [level * 5, 'LVL×5']], third: true },
        { stat: 'Sta_max', label: 'ST', word: 'выносливость', parts: [[50, 'база'], [con * 3, 'CON×3'], [agi * 2, 'AGI×2'], [Math.floor(level * 5 / 3), 'LVL×5÷3']] },
        { stat: 'Physical_attack', label: 'P.ATK', word: 'физ. атака', parts: [[str * 2, 'STR×2'], [level * 2, 'LVL×2']], gear: 'оружие' },
        { stat: 'Physical_defense', label: 'P.DEF', word: 'физ. защита', parts: [[con / 2, 'CON÷2'], [level * 3, 'LVL×3']], gear: 'броня' },
        { stat: 'Magic_attack', label: 'M.ATK', word: 'маг. атака', parts: [[int * 2, 'INT×2'], [level * 2, 'LVL×2']], gear: 'оружие' },
        { stat: 'Magic_defense', label: 'M.DEF', word: 'маг. защита', parts: [[wis / 2, 'WIS÷2'], [level * 3, 'LVL×3']], gear: 'броня' },
        { stat: 'Magic_assist', label: 'M.AST', word: 'маг. поддержка', parts: [[wis * 1.5, 'WIS×1,5'], [int / 2, 'INT÷2'], [level * 1.5, 'LVL×1,5']] },
    ];
    const list = ovEl('div', 'at-combat');
    for (const row of rows) {
        const stored = ovNum(main, row.stat);
        const why = ovEl('div', 'at-why');
        const add = (value, name) => {
            if (why.childNodes.length)
                why.append(value < 0 ? ' − ' : ' + ');
            why.append(ovEl('i', '', atHalf(why.childNodes.length ? Math.abs(value) : value)), ' ' + name);
        };
        for (const [value, name] of row.parts)
            add(value, name);
        if (row.third) {
            why.prepend('(');
            why.append(') ÷ 3');
        }
        if (worn[row.stat])
            add(worn[row.stat], row.gear ?? 'вещи');
        if (effects[row.stat])
            add(effects[row.stat], 'эффекты');
        // Anything the formula does not know about: a bonus written by hand.
        const rest = stored === null ? 0 : stored - rules[row.stat] - effects[row.stat];
        if (rest)
            add(rest, 'ещё');
        const name = ovEl('div', 'at-row-name');
        name.append(ovEl('b', '', row.label), ovEl('span', '', ' ' + row.word));
        const left = ovEl('div');
        left.style.minWidth = '0';
        left.append(name, why);
        const line = ovEl('div', 'at-row');
        line.append(left, ovEl('span', 'at-total', ovShown(stored)));
        list.appendChild(line);
    }
    return tkCard('tk-grow', tkHead('Боевые', 'из чего складывается'), list);
}
function atList(title, className, entries, emptyText, hooks) {
    if (!entries.length)
        return tkCard(className, tkHead(title + ' · 0', emptyText));
    const list = ovEl('div', 'tk-scroll' + (entries.length > 2 && className.includes('at-skills') ? ' at-two' : ''));
    list.style.flex = '0 1 auto';
    list.dataset.scrollKey = 'at:' + title;
    for (const entry of entries)
        list.appendChild(tkEntry(entry, hooks));
    tkFitLines(list, [5, 4, 3, 2]);
    return tkCard(className + (entries.length > 2 ? ' at-many' : ''), tkHead(title + ' · ' + entries.length), list);
}
/** Buffs whose keys start with the same word ("Отвар_…") read as one group. */
function atBuffGroups(buffs) {
    const byPrefix = new Map();
    for (const entry of buffs) {
        const prefix = entry[0].includes('_') ? entry[0].split('_')[0] : '';
        const group = prefix && buffs.filter(([key]) => key.startsWith(prefix + '_')).length > 1 ? prefix : '';
        byPrefix.set(group, [...(byPrefix.get(group) ?? []), entry]);
    }
    return [...byPrefix.entries()].map(([name, items]) => {
        const first = name ? new Set(items.map(([, item]) => (/^[^.]*\.\s+/.exec(tkDesc(item)) ?? [''])[0])) : new Set();
        const shared = first.size === 1 ? [...first][0] : '';
        return {
            name,
            shared: shared.trim(),
            entries: items.map(([key, item]) => {
                const own = statusText(item.Name, '').trim() || key.slice(name ? name.length + 1 : 0).replace(/_+/g, ' ').trim();
                return { name: own.slice(0, 1).toUpperCase() + own.slice(1), desc: tkDesc(item).slice(shared.length), value: item, path: ['Mainchar', 'Buffs', key] };
            }),
        };
    });
}
function atEffects(main, hooks) {
    const loose = [
        ...tkActive(main.Conditions).map(([key, item]) => ({ name: statusText(item.State, key), desc: statusText(item.Cause, ''), meta: ['состояние', tkSeverity(item)].filter(Boolean).join(' · '), value: item, path: ['Mainchar', 'Conditions', key] })),
        ...tkRecords(main.Ailments).map(([key, item]) => ({ name: tkTitle(key, item), desc: tkDesc(item), meta: 'недуг', value: item, path: ['Mainchar', 'Ailments', key] })),
    ];
    const groups = atBuffGroups(tkRecords(main.Buffs));
    const total = loose.length + groups.reduce((sum, group) => sum + group.entries.length, 0);
    if (!total)
        return tkCard('', tkHead('Эффекты · 0', 'ни состояний, ни недугов, ни баффов'));
    const body = ovEl('div', 'tk-scroll');
    body.dataset.scrollKey = 'at:effects';
    const block = (entries) => {
        const columns = ovEl('div', entries.length > 1 ? 'at-columns' : '');
        const half = Math.ceil(entries.length / 2);
        for (const part of entries.length > 1 ? [entries.slice(0, half), entries.slice(half)] : [entries]) {
            const column = ovEl('div', 'tk-fit-col');
            for (const entry of part)
                column.appendChild(tkEntry(entry, hooks));
            columns.appendChild(column);
        }
        return columns;
    };
    const plain = groups.find(group => !group.name);
    if (loose.length || plain)
        body.appendChild(block([...loose, ...(plain?.entries ?? [])]));
    for (const group of groups) {
        if (!group.name)
            continue;
        const head = ovEl('div', 'at-group');
        head.append(ovEl('b', '', group.name + ' ×' + group.entries.length), group.shared);
        body.append(head, block(group.entries));
    }
    tkFitLines(body, [99, 8, 7, 6, 5, 4, 3, 2]);
    return tkCard('tk-grow', tkHead('Эффекты · ' + total, 'клик — весь текст, правка, удаление'), body);
}
export function renderAttributesTab(tab, hooks) {
    const main = hooks.state.Mainchar;
    const left = ovEl('div', 'ov-col');
    left.append(atLevel(main), atAttributes(main, hooks), atCombat(main));
    // 1.9: talents are skills with Passive: true; they keep their own list.
    const skills = tkRecords(main.Skills).filter(([, item]) => item.Passive !== true).map(([key, item]) => {
        const tier = statusText(item.Tier, '').trim();
        const cost = statusText(item.Cost, '').trim();
        return { name: tkTitle(key, item), desc: tkDesc(item), meta: [tier && (/^\d+$/.test(tier) ? 'Tier ' + tier : tier), /^[—–-]*$/.test(cost) ? '' : cost].filter(Boolean).join(' · '), value: item, path: ['Mainchar', 'Skills', key] };
    });
    const talents = [
        ...tkRecords(main.Skills).filter(([, item]) => item.Passive === true).map(([key, item]) => ({ name: tkTitle(key, item), desc: tkDesc(item), value: item, path: ['Mainchar', 'Skills', key] })),
        ...tkRecords(main.Talents).map(([key, item]) => ({ name: tkTitle(key, item), desc: tkDesc(item), value: item, path: ['Mainchar', 'Talents', key] })),
    ];
    const top = ovEl('div', 'at-top');
    top.append(atList('Навыки', 'at-skills', skills, 'навыков пока нет', hooks), atList('Таланты', '', talents, 'талантов пока нет', hooks));
    const right = ovEl('div', 'ov-col');
    right.append(top, atEffects(main, hooks));
    const grid = ovEl('div', 'tk-fill at-grid');
    grid.append(left, right);
    tab.replaceChildren(grid);
    ovAnimateFills(tab);
}

// ---- bundled from dist/src/lumi/statusmenu-items.js ----
/**
 * Items tab, layout A: worn equipment on the left, everything carried on the
 * right, money in the owner bar. Clothes have their own tab.
 */
export const ITEMS_CSS = `
  .it-grid { grid-template-columns:505px minmax(0,1fr); grid-template-rows:auto minmax(0,1fr); }
  .it-grid > .tk-owners { grid-column:1/-1; }
  .it-grid { align-items:start; }
  .it-grid > .tk-card { max-height:100%; }
  .it-grid .tk-scroll { flex:0 1 auto; }
  .it-money { display:flex; flex-wrap:wrap; align-items:baseline; gap:2px 16px; color:var(--text-secondary); }
  .it-coin { cursor:pointer; }
  .it-coin:hover { color:#fff; }
  .it-money b { color:#ffd700; font-size:17px; }
  .it-money .it-silver b { color:#e3eef2; }
  .it-money .it-copper b { color:#e0a37a; }
  .it-zone { padding-bottom:8px; }
  .it-zone:last-child { padding-bottom:0; }
  .it-gear { display:flex; flex-direction:column; gap:2px; min-width:0; padding:6px 0 4px; border-top:1px dashed rgba(255,255,255,.12); cursor:pointer; }
  .it-gear:hover { background:rgba(0,229,255,.04); }
  .it-gear-top { display:flex; flex-wrap:wrap; align-items:baseline; justify-content:space-between; gap:0 8px; overflow-wrap:anywhere; }
  .it-gear-top b:first-child { flex:1 1 auto; min-width:0; max-width:100%; color:#f3fbff; font-size:16px; }
  .it-bonus { color:#69f0ae; font-size:14.5px; }
  .it-gear-line { display:flex; align-items:center; gap:8px; min-width:0; }
  .it-tags { flex:1; min-width:0; overflow-wrap:anywhere; color:#9fc4d0; font-size:14px; }
  .it-looks { color:#9fc4d0; font-size:14.5px; }
  .it-groups { columns:2; column-gap:24px; }
  .it-group { break-inside:avoid; margin-bottom:14px; }
  .it-row { display:grid; grid-template-columns:minmax(0,1fr) auto; align-items:center; column-gap:8px; min-width:0; padding:6px 0 4px; border-top:1px dashed rgba(255,255,255,.12); cursor:pointer; }
  .it-row:hover { background:rgba(0,229,255,.04); }
  .it-row:hover .tk-x { opacity:1; }
  .it-row-name { display:flex; flex-wrap:wrap; align-items:baseline; gap:0 8px; min-width:0; overflow-wrap:anywhere; }
  .it-row-name b { min-width:0; color:#f3fbff; }
  .it-qty { color:var(--text-secondary); font-size:14px; font-weight:400; white-space:nowrap; }
  .it-row-name .tk-tag { white-space:normal; }
  .it-row-acts { display:flex; align-items:center; gap:6px; }
  .it-row .it-bonus { margin-right:6px; font-size:14.5px; }
  .it-row-desc { color:#9fc4d0; font-size:14.5px; display:-webkit-box; overflow-wrap:anywhere; -webkit-line-clamp:var(--tk-lines,99); -webkit-box-orient:vertical; overflow:hidden; }
  @container panel (max-width:950px) {
    .it-grid { grid-template-columns:minmax(0,1fr); grid-template-rows:none; flex:none; }
  }
`;
const IT_ZONES = [['Hand', 'Рука', 2], ['Body', 'Тело', 1], ['Accessory', 'Аксессуары', 3], ['Misc', 'Прочее', 10]];
const IT_BONUS = [
    ['WeaponDamage', 'урон'], ['WeaponMagDamage', 'маг. урон'], ['ArmorPDefBonus', 'P.DEF'], ['ArmorMDefBonus', 'M.DEF'],
    ['MaxHPBonus', 'HP'], ['MaxMPBonus', 'MP'], ['StrBonus', 'STR'], ['AgiBonus', 'AGI'], ['ConBonus', 'CON'],
    ['IntBonus', 'INT'], ['WisBonus', 'WIS'], ['ChaBonus', 'CHA'],
];
function itBonus(item) {
    return IT_BONUS
        .map(([field, label]) => ({ label, value: Number(item[field]) || 0 }))
        .filter(entry => entry.value)
        .map(entry => entry.label + ' ' + (entry.value > 0 ? '+' : '−') + Math.abs(entry.value))
        .join(' · ');
}
const IT_GROUPS = [
    ['Оружие и броня', ['weapon', 'armor', 'accessory', 'equipment']],
    ['Зелья', ['potion', 'consumable', 'medicine']],
    ['Инструменты', ['tool', 'material']],
    ['Еда', ['food', 'drink']],
    ['Документы', ['document', 'book', 'letter', 'map']],
];
const itType = (item) => statusText(item.record.Type ?? item.record.type, '').trim().toLowerCase();
/** Someone else's thing is kept as "Отмычки (Имя хозяина)". */
function itForeignOwner(item) {
    const inKey = /\(([^()]+)\)\s*$/.exec(item.key.replace(/_/g, ' '));
    return inKey && !item.name.includes(inKey[0].trim()) ? inKey[1].trim() : '';
}
function itIsMoney(item) {
    if (itForeignOwner(item))
        return false;
    return /^(currency|money|coins?|валюта|деньги|монеты?)$/.test(itType(item)) || (/монет|\bcoins?\b/i.test(item.name) && !item.equippable);
}
const itRoot = (owner) => owner.ref.kind === 'player' ? ['Mainchar'] : ['Familiar', owner.ref.id];
function itMoney(items, hooks, base) {
    const box = ovEl('div', 'it-money');
    if (!items.length)
        box.textContent = 'денег нет';
    const kinds = [[/золот|gold/i, 'золотых', 'it-gold'], [/серебр|silver/i, 'серебра', 'it-silver'], [/медн|медь|copper/i, 'меди', 'it-copper']];
    // Several stacks of one metal are one number.
    const purses = new Map();
    const kindOf = (item) => kinds.find(([pattern]) => pattern.test(item.name));
    for (const [, label] of kinds)
        purses.set(label, []);
    for (const item of items) {
        const label = kindOf(item)?.[1] ?? item.name;
        purses.set(label, [...purses.get(label) ?? [], item]);
    }
    for (const [label, stacks] of purses) {
        if (!stacks.length)
            continue;
        const coin = ovEl('span', kindOf(stacks[0])?.[2] ?? '');
        coin.title = stacks.map(item => item.name).join('\n');
        coin.append(ovEl('b', 'tk-mono', String(stacks.reduce((sum, item) => sum + Number(item.qty ?? 1), 0))), ' ' + label);
        if (stacks.length === 1) {
            const [item] = stacks;
            coin.classList.add('it-coin');
            coin.addEventListener('click', () => hooks.detail(item.name, item.record, [...base, item.key]));
        }
        box.appendChild(coin);
    }
    return box;
}
function itEquipment(items, hooks, owner) {
    const zoneOf = (item) => {
        const slot = statusText(item.record.Slot ?? item.record.slot, '').trim();
        return ACCESSORY_SLOTS.has(slot) ? 'Accessory' : slot === 'Hand' || slot === 'Body' ? slot : 'Misc';
    };
    const free = IT_ZONES.filter(([zone]) => !items.some(item => zoneOf(item) === zone)).map(([, name, limit]) => name.toLowerCase() + (limit > 1 ? ' ' + limit : ''));
    const head = tkHead('Экипировка · ' + items.length, free.length ? 'свободно: ' + free.join(', ') : '');
    const body = ovEl('div', 'tk-scroll');
    body.dataset.scrollKey = 'it:equipment:' + owner.id;
    if (!items.length)
        body.appendChild(ovEl('div', 'tk-none', 'Ничего не надето.'));
    for (const [zone, name, limit] of IT_ZONES) {
        const here = items.filter(item => zoneOf(item) === zone);
        if (!here.length)
            continue;
        const box = ovEl('div', 'it-zone');
        box.appendChild(ovEl('div', 'ov-cap', name + ' · ' + here.length + ' из ' + limit));
        for (const item of here) {
            const row = ovEl('div', 'it-gear');
            const top = ovEl('div', 'it-gear-top');
            top.append(ovEl('b', '', item.name), ovEl('b', 'it-bonus', itBonus(item.record)));
            const line = ovEl('div', 'it-gear-line');
            const level = statusText(item.record.Level, '').trim();
            line.append(ovEl('span', 'it-tags', [statusText(item.record.Type, ''), statusText(item.record.Rarity, ''), level && 'ур. ' + level].filter(Boolean).join(' · ')), tkButton('Снять', hooks.mutationDisabled, () => hooks.intent({ type: 'equipment.unequip', owner: owner.ref, equipmentKey: item.key })));
            row.append(top, line);
            const desc = tkDesc(item.record);
            if (desc)
                row.appendChild(ovEl('div', 'tk-desc', desc));
            const looks = statusText(item.record.Appearance, '').trim();
            if (looks)
                row.appendChild(ovEl('div', 'it-looks tk-desc', looks));
            const effects = [item.record.Effects, item.record.SpecialAbility].map(value => statusText(value, '').trim()).filter(value => value && !/^(\{\}|\[\]|[—–-]+)$/.test(value)).join('; ');
            if (effects)
                row.appendChild(ovEl('div', 'tk-desc', 'Особое: ' + effects));
            row.addEventListener('click', () => hooks.detail(item.name, item.record));
            box.appendChild(row);
        }
        body.appendChild(box);
    }
    tkFitLines(body, [99, 4, 3, 2, 1]);
    return tkCard('', head, body);
}
function itInventory(items, hooks, owner) {
    if (!items.length)
        return tkCard('', tkHead('Инвентарь · 0', 'пусто'));
    const root = itRoot(owner);
    const groups = ovEl('div', 'it-groups');
    const known = new Set(IT_GROUPS.flatMap(([, types]) => types));
    const sections = [
        ...IT_GROUPS.map(([name, types]) => [name, items.filter(item => types.includes(itType(item)) || (types.includes('weapon') && item.equippable && !known.has(itType(item))))]),
        ['Прочее', items.filter(item => !known.has(itType(item)) && !item.equippable)],
    ];
    for (const [name, here] of sections) {
        if (!here.length)
            continue;
        const group = ovEl('div', 'it-group');
        group.appendChild(ovEl('div', 'ov-cap', name));
        for (const item of here) {
            const row = ovEl('div', 'it-row');
            const text = ovEl('div');
            text.style.minWidth = '0';
            const title = ovEl('div', 'it-row-name');
            const label = ovEl('b', '', item.name);
            if ((item.qty ?? 1) !== 1)
                label.append(' ', ovEl('span', 'it-qty', '×' + item.qty));
            title.appendChild(label);
            const foreign = itForeignOwner(item);
            if (foreign)
                title.appendChild(ovEl('span', 'tk-tag', 'чужое · ' + foreign));
            text.appendChild(title);
            const bonus = itBonus(item.record);
            const desc = ovEl('div', 'it-row-desc');
            if (bonus)
                desc.appendChild(ovEl('span', 'it-bonus', bonus));
            desc.append(tkDesc(item.record));
            if (desc.childNodes.length)
                text.appendChild(desc);
            const acts = ovEl('div', 'it-row-acts');
            const path = [...root, 'Inventory', item.key];
            const remove = ovEl('button', 'tk-x', '×');
            remove.type = 'button';
            remove.title = 'Выбросить';
            remove.disabled = hooks.mutationDisabled;
            remove.addEventListener('click', event => { event.stopPropagation(); hooks.remove(item.name, path); });
            acts.appendChild(remove);
            if (item.equippable)
                acts.appendChild(tkButton('Надеть', hooks.mutationDisabled, () => hooks.equip(owner.id, item.key)));
            row.append(text, acts);
            row.addEventListener('click', () => hooks.detail(item.name, item.record, path));
            group.appendChild(row);
        }
        groups.appendChild(group);
    }
    const body = ovEl('div', 'tk-scroll');
    body.dataset.scrollKey = 'it:inventory:' + owner.id;
    body.appendChild(groups);
    tkFitLines(body, [99, 6, 5, 4, 3, 2, 1]);
    return tkCard('', tkHead('Инвентарь · ' + items.length, 'клик — всё о вещи, правка, выбросить'), body);
}
export function renderItemsTab(tab, hooks) {
    const owner = statusOwnerById(hooks.state, hooks.ownerId);
    const equipment = statusItems(owner.record.Equipment).filter(item => !item.key.startsWith('$'));
    const carried = statusItems(owner.record.Inventory).filter(item => !item.key.startsWith('$'));
    const money = carried.filter(itIsMoney);
    const things = carried.filter(item => !money.includes(item));
    const grid = ovEl('div', 'tk-fill it-grid');
    grid.append(tkOwnerBar(hooks, itMoney(money, hooks, [...itRoot(owner), 'Inventory'])), itEquipment(equipment, hooks, owner), itInventory(things, hooks, owner));
    tab.replaceChildren(grid);
}

// ---- bundled from dist/src/lumi/statusmenu-familiars.js ----
/**
 * Familiars tab, layout A1: a card for every familiar on top, one familiar on
 * the whole screen below. Their clothes and belongings are on Wardrobe and
 * Items, which follow the familiar picked here.
 */
export const FAMILIARS_CSS = `
  /* As tall as its content: both columns end on one line, nothing is blown up to reach the bottom. */
  .fm-grid { flex:0 1 auto; min-height:0; grid-template-columns:278px minmax(0,1fr); grid-template-rows:auto minmax(0,1fr); }
  .fm-grid.fm-solo { grid-template-rows:minmax(0,1fr); }
  .fm-pick { grid-column:1/-1; display:grid; grid-template-columns:repeat(auto-fit,minmax(215px,1fr)); gap:8px; min-width:0; }
  .fm-card { min-width:0; display:flex; align-items:center; gap:11px; padding:7px 12px; border:1px solid var(--border-color); border-radius:8px; background:var(--background-card); color:var(--text-primary); font:inherit; text-align:left; cursor:pointer; }
  .fm-card:hover { border-color:var(--accent-primary); }
  .fm-card.active { border-color:var(--accent-primary); background:rgba(0,229,255,.2); cursor:default; }
  .fm-card.away { opacity:.62; }
  .fm-card.away.active { opacity:1; }
  .fm-card .ov-face { width:40px; height:40px; }
  .fm-card-text { flex:1; min-width:0; display:flex; flex-direction:column; gap:3px; overflow-wrap:anywhere; }
  .fm-card-top { display:flex; flex-wrap:wrap; align-items:center; gap:2px 8px; min-width:0; }
  .fm-card-top b { flex:1 1 auto; min-width:0; max-width:100%; line-height:1.2; color:#f3fbff; font-size:16.5px; }
  .fm-card-where { color:var(--text-secondary); font-size:14px; line-height:1.2; }
  .fm-side { min-height:0; }
  .fm-portrait { flex:1 1 350px; min-height:200px; position:relative; overflow:hidden; border:1px solid var(--border-color); border-radius:8px; background:rgba(0,20,40,.45); }
  .fm-portrait img { position:absolute; inset:0; width:100%; height:100%; max-height:none; aspect-ratio:auto; object-fit:cover; object-position:50% 15%; border:0; border-radius:0; cursor:zoom-in; }
  .fm-portrait .fm-portrait-letter { position:absolute; inset:0; width:auto; height:auto; aspect-ratio:auto; border:0; border-radius:0; background:transparent; display:grid; place-items:center; color:rgba(129,212,250,.35); font-size:84px; font-weight:700; }
  .fm-portrait .img-edit-btn { opacity:0; transition:opacity .15s; }
  .fm-portrait:hover .img-edit-btn, .fm-portrait .img-edit-btn:focus-visible, .fm-portrait.fm-empty .img-edit-btn { opacity:1; }
  .fm-pairs { display:flex; flex-direction:column; }
  .fm-pair { display:flex; justify-content:space-between; gap:10px; padding:3px 0; border-top:1px dashed rgba(255,255,255,.1); font-size:15px; }
  .fm-pair:first-child { border-top:0; }
  .fm-pair span { flex:none; color:var(--text-secondary); }
  .fm-pair b { min-width:0; color:#f3fbff; text-align:right; overflow-wrap:anywhere; }
  .fm-pair.fm-lock b { color:#9aaab2; font-weight:400; font-style:italic; }
  .fm-head { flex:none; flex-direction:row; align-items:center; gap:16px; padding:8px 12px; }
  .fm-head > b { flex:none; color:#f3fbff; font-size:19px; }
  .fm-head > b { max-width:34%; line-height:1.2; overflow-wrap:anywhere; }
  .fm-head > span { flex:1; min-width:0; overflow-wrap:anywhere; color:var(--text-secondary); font-size:15.5px; }
  .fm-flag { flex:none; display:inline-flex; align-items:center; gap:6px; cursor:pointer; }
  .fm-flag input { width:17px; height:17px; margin:0; accent-color:#00e5ff; cursor:inherit; }
  .fm-two { flex:none; display:grid; gap:8px; }
  .fm-kit-card { flex:1 1 auto; min-height:150px; }
  .fm-kit-card .tk-scroll { flex:0 1 auto; }
  .fm-body-cols { flex:1; display:grid; grid-template-columns:minmax(0,1.15fr) minmax(0,1fr); gap:0 26px; align-items:center; }
  .fm-bars { display:flex; flex-direction:column; gap:13px; }
  .fm-bars .ov-bar { grid-template-columns:26px minmax(0,1fr) minmax(74px,auto); font-size:15px; }
  .fm-bars .ov-bar-track { height:9px; border-radius:5px; }
  .fm-bars .ov-bar-val { font-size:14.5px; }
  .fm-needs { display:flex; flex-direction:column; gap:7px; }
  .fm-need { display:grid; grid-template-columns:18px 106px minmax(0,1fr) 30px; align-items:center; gap:7px; font-size:15px; }
  .fm-need > span:nth-child(2) { color:var(--text-secondary); }
  .fm-need b, .fm-axis b { color:#f3fbff; text-align:right; }
  .fm-nums { display:grid; grid-template-columns:repeat(6,minmax(0,1fr)); text-align:center; }
  .fm-nums.fm-five { grid-template-columns:repeat(5,minmax(0,1fr)); padding-top:7px; border-top:1px dashed rgba(255,255,255,.12); }
  .fm-nums span { display:block; color:var(--text-secondary); font-size:13.5px; font-weight:700; letter-spacing:.03em; }
  .fm-nums b { color:#f3fbff; font-size:19px; line-height:1.2; }
  .fm-axes { display:flex; flex-direction:column; gap:7px; }
  .fm-axis { display:grid; grid-template-columns:120px minmax(0,1fr) 32px; align-items:center; gap:10px; font-size:15.5px; }
  .fm-axis > span:first-child { color:var(--text-secondary); }
  .fm-track { position:relative; height:7px; overflow:hidden; border-radius:4px; background:rgba(0,0,0,.5); }
  .fm-track > div { position:absolute; top:0; bottom:0; left:0; width:0; border-radius:4px; transition:width .9s cubic-bezier(.22,.8,.3,1); }
  .fm-track.fm-mid::after { content:''; position:absolute; top:0; bottom:0; left:50%; width:1px; background:rgba(129,212,250,.7); }
  .fm-track.fm-mid > div { left:50%; border-radius:0 4px 4px 0; }
  .fm-track.fm-mid > div.fm-minus { left:auto; right:50%; border-radius:4px 0 0 4px; }
  .fm-last { overflow-wrap:anywhere; padding-top:6px; border-top:1px dashed rgba(255,255,255,.12); font-size:15px; }
  .fm-last span { color:var(--text-secondary); }
  .fm-kit { display:grid; grid-template-columns:repeat(3,minmax(0,1fr)); gap:0 22px; align-content:start; }
  .fm-kit > .tk-entry:nth-child(-n+3) { border-top:0; }
  @container panel (max-width:1120px) {
    .fm-grid { grid-template-columns:240px minmax(0,1fr); }
    .fm-body-cols { grid-template-columns:minmax(0,1fr); gap:10px; }
    .fm-bars { gap:7px; }
  }
  @container panel (max-width:950px) {
    .fm-grid { grid-template-columns:minmax(0,1fr); grid-template-rows:none!important; flex:none; }
    .fm-side { display:grid; grid-template-columns:220px minmax(0,1fr); }
    .fm-portrait { min-height:280px; }
    .fm-two { grid-template-columns:minmax(0,1fr)!important; }
    .fm-kit { grid-template-columns:minmax(0,1fr); }
  }
`;
const FM_STATUS = {
    'Apprentice Familiar': 'договор ученичества', 'Official Familiar': 'официальный фамильяр', 'Non-Familiar': 'без договора',
};
/** Present ones first, otherwise the order of the state. */
export function fmMembers(familiar) {
    return Object.entries(asRecord(familiar))
        .filter(([, value]) => isRecord(value))
        .map(([id, value]) => ({ id, name: familiarDisplayName(value, id), member: value, present: ovGet(value, 'Is_present') === true }))
        .sort((a, b) => Number(b.present) - Number(a.present));
}
function fmWhere(item) {
    const location = ovStr(item.member, 'Location');
    return location && location !== 'Unspecified' ? location : item.present ? 'рядом' : 'неизвестно где';
}
function fmPicker(members, selected, hooks) {
    const row = ovEl('div', 'fm-pick');
    for (const item of members) {
        const card = ovEl('button', 'fm-card' + (item === selected ? ' active' : '') + (item.present ? '' : ' away'));
        card.type = 'button';
        const face = ovEl('div', 'ov-face', item.name.slice(0, 1).toUpperCase());
        const src = hooks.imageFor('Familiar.' + item.id + '.Image');
        if (src) {
            const image = ovEl('img');
            image.src = src;
            image.alt = '';
            image.style.cursor = 'inherit';
            face.appendChild(image);
        }
        const text = ovEl('div', 'fm-card-text');
        const top = ovEl('div', 'fm-card-top');
        top.appendChild(ovEl('b', '', item.name));
        if (ovGet(item.member, 'Is_in_battle_team') === true)
            top.appendChild(ovEl('span', 'tk-tag tk-warn', 'в бою'));
        const where = ovEl('div', 'fm-card-where', fmWhere(item));
        const track = ovEl('div', 'ov-bar-track');
        const fill = ovEl('div', 'ov-bar-fill bar-red');
        const hp = ovNum(item.member, 'Hp_curr'), hpMax = ovNum(item.member, 'Hp_max');
        ovFillAttrs(fill, 'fmpick:' + item.id, 'w', ovPct(hp, hpMax));
        track.title = 'HP ' + ovShown(hp) + ' / ' + ovShown(hpMax);
        track.appendChild(fill);
        text.append(top, where, track);
        card.append(face, text);
        card.addEventListener('click', () => { if (item !== selected)
            hooks.selectOwner('familiar:' + item.id); });
        row.appendChild(card);
    }
    return row;
}
function fmPortrait(item, hooks) {
    const path = 'Familiar.' + item.id + '.Image';
    const src = hooks.imageFor(path);
    const box = ovEl('div', 'fm-portrait img-wrapper' + (src ? '' : ' fm-empty'));
    if (!src)
        box.appendChild(ovEl('div', 'fm-portrait-letter ff25-avatar-placeholder', item.name.slice(0, 1).toUpperCase()));
    const image = ovEl('img', 'ff25-avatar-image');
    image.dataset.bindImg = path;
    image.alt = '';
    if (src)
        image.src = src;
    image.style.display = src ? 'block' : 'none';
    const edit = ovEl('div', 'img-edit-btn', '✎');
    edit.title = 'Сменить портрет';
    edit.setAttribute('data-save-root', 'Familiar');
    edit.setAttribute('data-save-leaf', 'Image');
    edit.dataset.ffmvuFamiliarId = item.id;
    box.append(image, edit);
    return box;
}
function fmPersonal(item, hooks) {
    const member = item.member;
    const pairs = ovEl('div', 'fm-pairs');
    const add = (label, value, locked = false) => {
        if (!value)
            return;
        const row = ovEl('div', 'fm-pair' + (locked ? ' fm-lock' : ''));
        row.append(ovEl('span', '', label), ovEl('b', '', value));
        pairs.appendChild(row);
    };
    for (const [label, field] of [['Пол', 'Gender'], ['Рост', 'Height'], ['Грудь', 'Cup_Size'], ['Фигура', 'Body_Measurements'], ['Волосы', 'CurrentHairstyle'], ['Близость, раз', 'Sex_count'], ['Lewdness', 'Lewdness'], ['Control', 'Control_desire'], ['M-level', 'M_level']]) {
        add(label, ovStr(member, field));
    }
    // 1.9: the gate is the familiar's Bond towards the player (Affection was merged into it).
    const relation = fmRelation(hooks.state, [item.id, statusText(member.ID, item.id)]);
    const open = ((relation ? ovNum(relation, 'Bond') : null) ?? ovNum(member, 'Affection') ?? 0) >= 90;
    const secret = ovStr(member, 'Secret');
    add('Секрет', open ? secret : 'с 90 доверия', !open);
    const card = tkCard('', tkHead('Личное'), pairs);
    card.style.flex = 'none';
    return card;
}
function fmFlag(label, field, item, hooks) {
    const box = ovEl('label', 'fm-flag');
    const input = ovEl('input');
    input.type = 'checkbox';
    input.checked = ovGet(item.member, field) === true;
    input.disabled = hooks.mutationDisabled;
    input.addEventListener('change', () => hooks.intent({ type: 'familiar.flag.set', familiarId: item.id, field, value: input.checked }));
    box.append(input, label);
    return box;
}
function fmHeader(item, solo, hooks) {
    const { member } = item;
    const status = ovStr(member, 'Familiar_Status');
    const age = ovStr(member, 'Age');
    const core = attributeValue(member, 'Core-points');
    const line = [
        ovStr(member, 'Race'), ovStr(member, 'Occupation').toLowerCase(), age,
        'LVL\u00a0' + ovShown(ovNum(member, 'Level')), 'EXP\u00a0' + ovShown(ovNum(member, 'Exp')) + '\u00a0/\u00a01000', core === null ? '' : 'CORE\u00a0' + ovShown(core),
        FM_STATUS[status] ?? status, solo ? fmWhere(item) : '',
    ].filter(Boolean).join(' · ');
    const card = tkCard('fm-head');
    if (solo)
        card.appendChild(ovEl('b', '', item.name));
    card.append(ovEl('span', '', line), fmFlag('рядом', 'Is_present', item, hooks), fmFlag('в бою', 'Is_in_battle_team', item, hooks));
    return card;
}
function fmBody(item) {
    const { id, member } = item;
    const bars = ovEl('div', 'fm-bars');
    bars.append(ovBar('HP', 'bar-red', 'fm:' + id + ':hp', ovNum(member, 'Hp_curr'), ovNum(member, 'Hp_max')), ovBar('MP', 'bar-blue', 'fm:' + id + ':mp', ovNum(member, 'Mp_curr'), ovNum(member, 'Mp_max')), ovBar('ST', 'bar-green', 'fm:' + id + ':st', ovNum(member, 'Sta_curr'), ovNum(member, 'Sta_max')));
    const needs = ovEl('div', 'fm-needs');
    const specs = [
        ['bladder', 'Bladder', 'Пузырь', '#f4d66e,#d9aa31'], ['thirst', 'Thirst', 'Жажда', '#82b1ff,#4272f5'],
        ['hunger', 'Hunger', 'Голод', '#ffe082,#fab025'], ['arousal', 'Arousal', 'Возбуждение', '#ff80ab,#fc8bd5'],
    ];
    for (const [kind, field, label, colors] of specs) {
        const value = ovNum(member, 'Physiology.' + field);
        const row = ovEl('div', 'fm-need');
        const track = ovEl('div', 'fm-track');
        const fill = ovEl('div');
        fill.style.background = 'linear-gradient(90deg,' + colors + ')';
        ovFillAttrs(fill, 'fm:' + id + ':bar:' + kind, 'w', ovNeedPct(value));
        track.appendChild(fill);
        row.append(ovVessel(kind, 'fm:' + id + ':' + kind, ovNeedPct(value), true), ovEl('span', '', label), track, ovEl('b', '', value === null ? '—' : value.toFixed(1)));
        needs.appendChild(row);
    }
    const cols = ovEl('div', 'fm-body-cols');
    cols.append(bars, needs);
    return tkCard('', tkHead('Тело'), cols);
}
function fmNumbers(member) {
    const block = (className, fields) => {
        const box = ovEl('div', 'fm-nums' + className);
        for (const [label, field] of fields) {
            const cell = ovEl('div');
            cell.append(ovEl('span', '', label), ovEl('b', '', ovShown(attributeValue(member, field))));
            box.appendChild(cell);
        }
        return box;
    };
    return tkCard('', tkHead('Характеристики'), block('', [['STR', 'Strength'], ['AGI', 'Agility'], ['CON', 'Constitution'], ['INT', 'Intelligence'], ['WIS', 'Wisdom'], ['CHA', 'Charisma']]), block(' fm-five', [['P.ATK', 'Physical_attack'], ['P.DEF', 'Physical_defense'], ['M.ATK', 'Magic_attack'], ['M.DEF', 'Magic_defense'], ['M.AST', 'Magic_assist']]));
}
/** The relationship between the player and one actor, whichever side it is stored on. */
export function fmRelation(state, actorIds) {
    for (const raw of Object.values(asRecord(asRecord(state.Narrative).Relationships))) {
        if (!isRecord(raw))
            continue;
        const pair = [String(raw.A ?? ''), String(raw.B ?? '')];
        if (pair.includes('player') && pair.some(id => actorIds.includes(id)))
            return raw;
    }
    return null;
}
export function fmAxis(label, key, value, color, centred = false) {
    const row = ovEl('div', 'fm-axis');
    const track = ovEl('div', 'fm-track' + (centred ? ' fm-mid' : ''));
    const fill = ovEl('div', centred && (value ?? 0) < 0 ? 'fm-minus' : '');
    fill.style.background = centred && (value ?? 0) < 0 ? '#ff8a80' : color;
    ovFillAttrs(fill, key, 'w', centred ? Math.abs(value ?? 0) / 2 : value ?? 0);
    track.appendChild(fill);
    row.append(ovEl('span', '', label), track, ovEl('b', '', ovShown(value)));
    return row;
}
export const FM_AXES = [
    ['Доверие', 'Bond', '#69f0ae', true], ['Влечение', 'Sparks', '#ff80ab', false], ['Обида', 'Grudge', '#ffab40', false], ['Страх', 'Fear', '#b39ddb', false],
];
function fmAttitude(item, hooks) {
    const relation = fmRelation(hooks.state, [item.id, statusText(item.member.ID, item.id)]);
    const axes = ovEl('div', 'fm-axes');
    if (relation)
        for (const [label, field, color, centred] of FM_AXES)
            axes.appendChild(fmAxis(label, 'fm:' + item.id + ':' + field, ovNum(relation, field) ?? 0, color, centred));
    const card = tkCard('', tkHead('Отношение к герою'), axes);
    const dynamic = relation ? ovStr(relation, 'Dynamic') : '';
    if (dynamic)
        card.appendChild(ovEl('div', 'fm-last', dynamic));
    return card;
}
function fmMood(item, hooks) {
    const { id, member } = item;
    const at = (domain, key) => ['Familiar', id, domain, key];
    const entries = [
        ...tkActive(member.MentalStates).map(([key, entry]) => ({ name: statusText(entry.State, key), desc: statusText(entry.Cause, ''), meta: tkSeverity(entry), value: entry, path: at('MentalStates', key) })),
        ...tkActive(member.InnerThreads).map(([key, entry]) => ({ name: statusText(entry.Subject, key), desc: [statusText(entry.Stance, ''), statusText(entry.Tension, '')].filter(Boolean).join('; '), meta: 'внутри', value: entry, path: at('InnerThreads', key) })),
        ...tkActive(member.Conditions).map(([key, entry]) => ({ name: statusText(entry.State, key), desc: statusText(entry.Cause, ''), meta: ['тело', tkSeverity(entry)].filter(Boolean).join(' · '), value: entry, path: at('Conditions', key) })),
    ];
    if (!entries.length)
        return tkCard('', tkHead('Настрой и состояние'), ovEl('div', 'tk-none', 'Ничего особенного.'));
    const list = ovEl('div', 'tk-scroll');
    list.dataset.scrollKey = 'fm:mood:' + id;
    for (const entry of entries)
        list.appendChild(tkEntry(entry, hooks));
    tkFitLines(list, [99, 3, 2, 1]);
    return tkCard('', tkHead('Настрой и состояние · ' + entries.length), list);
}
function fmKit(item, hooks) {
    const { id, member } = item;
    const entries = [];
    for (const [domain, label] of [['Skills', ''], ['Spells', 'заклинание'], ['Talents', 'талант'], ['Buffs', 'эффект'], ['Ailments', 'недуг']]) {
        for (const [key, entry] of tkRecords(member[domain])) {
            // 1.9: a talent is a skill with Passive: true.
            const kind = domain === 'Skills' && entry.Passive === true ? 'талант' : label;
            const tier = statusText(entry.Tier, '').trim();
            const cost = statusText(entry.Cost, '').trim();
            entries.push({
                name: tkTitle(key, entry), desc: tkDesc(entry), value: entry, path: ['Familiar', id, domain, key],
                meta: [kind, tier && (/^\d+$/.test(tier) ? 'Tier ' + tier : tier), /^[—–-]*$/.test(cost) ? '' : cost].filter(Boolean).join(' · '),
            });
        }
    }
    if (!entries.length) {
        const empty = tkCard('', tkHead('Навыки, таланты, эффекты · 0', 'пока нет'));
        empty.style.flex = '1 0 auto';
        return empty;
    }
    const list = ovEl('div', 'tk-scroll fm-kit');
    list.dataset.scrollKey = 'fm:kit:' + id;
    for (const entry of entries)
        list.appendChild(tkEntry(entry, hooks));
    tkFitLines(list, [99, 4, 3, 2, 1]);
    return tkCard('fm-kit-card', tkHead('Навыки, таланты, эффекты · ' + entries.length), list);
}
export function renderFamiliarsTab(tab, hooks) {
    const members = fmMembers(hooks.state.Familiar);
    if (!members.length) {
        const empty = tkCard('', tkHead('Фамильяры · 0'), ovEl('div', 'tk-none', 'Фамильяров пока нет. Здесь появится карточка, когда персонаж станет фамильяром.'));
        empty.style.flex = 'none';
        tab.replaceChildren(empty);
        return;
    }
    const selected = members.find(item => 'familiar:' + item.id === hooks.ownerId) ?? members[0];
    const solo = members.length === 1;
    const grid = ovEl('div', 'tk-fill fm-grid' + (solo ? ' fm-solo' : ''));
    if (!solo)
        grid.appendChild(fmPicker(members, selected, hooks));
    const side = ovEl('div', 'ov-col fm-side');
    side.append(fmPortrait(selected, hooks), fmPersonal(selected, hooks));
    const main = ovEl('div', 'ov-col');
    const first = ovEl('div', 'fm-two');
    first.style.gridTemplateColumns = 'minmax(0,1.3fr) minmax(0,1fr)';
    first.append(fmBody(selected), fmNumbers(selected.member));
    const second = ovEl('div', 'fm-two');
    second.style.gridTemplateColumns = 'minmax(0,1fr) minmax(0,1.2fr)';
    second.append(fmAttitude(selected, hooks), fmMood(selected, hooks));
    main.append(fmHeader(selected, solo, hooks), first, second, fmKit(selected, hooks));
    grid.append(side, main);
    tab.replaceChildren(grid);
    ovAnimateFills(tab);
}

// ---- bundled from dist/src/lumi/statusmenu-world.js ----
/**
 * World: what is known about places, factions, ruins and events.
 * People: everybody met who is not a familiar. GM notes, NPC knowledge and
 * agendas are spoilers and stay on Variables.
 */
export const WORLD_CSS = `
  .wd-grid { flex:none; display:grid; grid-template-columns:repeat(2,minmax(0,1fr)); gap:8px; align-items:start; color:var(--text-primary); font-size:16px; line-height:1.35; }
  .wd-person { display:grid; grid-template-columns:minmax(0,1fr) minmax(0,1.25fr); gap:6px 26px; align-items:center; padding:9px 0; border-top:1px dashed rgba(255,255,255,.12); cursor:pointer; }
  .wd-person:first-child { border-top:0; }
  .wd-person:hover { background:rgba(0,229,255,.04); }
  .wd-who { display:flex; align-items:center; gap:12px; min-width:0; }
  .wd-who > div:last-child { flex:1; min-width:0; overflow-wrap:anywhere; }
  .wd-name { display:flex; flex-wrap:wrap; align-items:center; gap:1px 8px; min-width:0; }
  .wd-status { color:#ffe082; }
  .wd-name b { min-width:0; color:#f3fbff; font-size:16.5px; }
  .wd-where { color:#9fc4d0; font-size:14.5px; }
  .wd-axes { display:grid; grid-template-columns:repeat(2,minmax(0,1fr)); gap:3px 22px; }
  .wd-axes .fm-axis { grid-template-columns:74px minmax(0,1fr) 30px; font-size:14.5px; }
  .wd-dynamic { overflow-wrap:anywhere; margin-top:4px; font-size:15px; }
  .wd-dynamic span { color:#9fc4d0; }
  @container panel (max-width:900px) { .wd-grid, .wd-person { grid-template-columns:minmax(0,1fr); } }
`;
const WD_REPUTATION = { hostile: 'враждебны', strained: 'натянуто', neutral: 'нейтрально', favorable: 'расположены', respected: 'уважают' };
/** When an event happened, from whichever date it has. */
function wdWhen(item, state) {
    for (const key of ['OccurredAt', 'BelievedOccurredAt', 'ObservedAt', 'LearnedAt', 'StartedAt']) {
        if (!isRecord(item[key]))
            continue;
        const when = tkWhen(state, ovStr(item[key], 'Date'), ovStr(item[key], 'Time'));
        // 1.9: an uncertain date is OccurredAt with Approximate: true.
        return when && (key === 'BelievedOccurredAt' || (key === 'OccurredAt' && item.Approximate === true)) ? 'примерно ' + when : when;
    }
    return '';
}
const wdCapital = (text) => text.slice(0, 1).toUpperCase() + text.slice(1);
function wdEntry(key, id, item, state) {
    const reputation = statusText(item.ReputationTier, '');
    const when = wdWhen(item, state);
    const own = statusText(item.Name ?? item.name ?? item.DisplayName ?? item.Title, '').trim();
    // Without a name the model leaves only its own key, in English: the date says more.
    const dated = !own && !/[а-яё]/i.test(id) && Boolean(when);
    return {
        name: dated ? wdCapital(when) : own || wdCapital(tkTitle(id, item)), desc: tkDesc(item), value: item, path: ['World_Calc', key, id],
        meta: [WD_REPUTATION[reputation] ?? reputation, dated ? '' : when].filter(Boolean).join(' · '),
    };
}
/** A status that fits beside the name is a mark there; a longer one gets its own line. */
const WD_BESIDE = 38;
export function renderWorldTab(tab, hooks) {
    const world = asRecord(hooks.state.World_Calc);
    const section = (title, key) => {
        // 1.9: ruins are locations with Ruin: true; they keep their own card.
        const source = key === 'Ruins' ? world.Locations : world[key];
        const records = tkRecords(source).filter(([, item]) => key === 'Ruins' ? item.Ruin === true : key === 'Locations' ? item.Ruin !== true : true)
            .concat(key === 'Ruins' ? tkRecords(world.Ruins) : []);
        if (!records.length)
            return null;
        const list = ovEl('div', 'tk-list');
        for (const [id, item] of records)
            list.appendChild(tkEntry(wdEntry(key === 'Ruins' && item.Ruin === true ? 'Locations' : key, id, item, hooks.state), hooks));
        return tkCard('', tkHead(title + ' · ' + records.length), list);
    };
    const left = ovEl('div', 'ov-col');
    const right = ovEl('div', 'ov-col');
    for (const [column, title, key] of [[left, 'События', 'Events'], [right, 'Места', 'Locations'], [left, 'Фракции', 'Factions'], [right, 'Руины', 'Ruins']]) {
        const card = section(title, key);
        if (card)
            column.appendChild(card);
    }
    const grid = ovEl('div', 'wd-grid');
    const columns = [left, right].filter(column => column.childElementCount);
    if (!columns.length)
        grid.appendChild(tkCard('', tkHead('Мир'), ovEl('div', 'tk-none', 'Пока пусто. События, места, фракции и руины появятся здесь, когда модель их запишет.')));
    grid.append(...columns);
    if (columns.length < 2)
        grid.style.gridTemplateColumns = 'minmax(0,1fr)';
    tab.replaceChildren(grid);
}
export function wdPeople(state) {
    const narrative = asRecord(state.Narrative);
    // 1.9: who is here is the set of Scene.Focus keys (before it, Scene.PresentNPCs).
    const scene = asRecord(narrative.Scene);
    const present = new Set(Array.isArray(scene.PresentNPCs) ? scene.PresentNPCs.map(String) : Object.keys(asRecord(scene.Focus)));
    const familiars = new Set(Object.entries(asRecord(state.Familiar)).flatMap(([id, member]) => [id, statusText(asRecord(member).ID, id)]));
    return Object.entries(asRecord(narrative.NPCs))
        .filter(([id, npc]) => isRecord(npc) && !familiars.has(id))
        .map(([id, raw]) => ({ id, name: statusText(raw.DisplayName ?? raw.Name, id), npc: raw, present: present.has(id) }))
        .sort((a, b) => Number(b.present) - Number(a.present));
}
export function renderPeopleTab(tab, hooks) {
    const people = wdPeople(hooks.state);
    const list = ovEl('div');
    for (const person of people) {
        const { id, npc } = person;
        const row = ovEl('div', 'wd-person');
        const who = ovEl('div', 'wd-who');
        const text = ovEl('div');
        const name = ovEl('div', 'wd-name');
        name.appendChild(ovEl('b', '', person.name));
        if (person.present)
            name.appendChild(ovEl('span', 'tk-tag', 'рядом'));
        const status = ovStr(npc, 'Status').toLowerCase() === 'active' ? '' : ovStr(npc, 'Status');
        const beside = person.name.length + status.length <= WD_BESIDE;
        if (status && beside)
            name.appendChild(ovEl('span', 'tk-tag tk-warn', status));
        const role = ovStr(npc, 'Role');
        const seen = person.present ? '' : tkWhen(hooks.state, ovStr(npc, 'LastSeenAt.Date'), ovStr(npc, 'LastSeenAt.Time'));
        const where = [ovStr(npc, 'Location'), seen && 'виделись ' + seen].filter(Boolean).join(' · ');
        text.appendChild(name);
        if (role)
            text.appendChild(ovEl('div', '', role));
        if (status && !beside)
            text.appendChild(ovEl('div', 'wd-status', status));
        if (where)
            text.appendChild(ovEl('div', 'wd-where', where));
        who.append(ovEl('div', 'ov-face', person.name.slice(0, 1).toUpperCase()), text);
        const relation = fmRelation(hooks.state, [id]);
        const side = ovEl('div');
        side.style.minWidth = '0';
        const dynamic = relation ? ovStr(relation, 'Dynamic') : '';
        if (relation) {
            const axes = ovEl('div', 'wd-axes');
            for (const [label, field, color, centred] of FM_AXES)
                axes.appendChild(fmAxis(label, 'wd:' + id + ':' + field, ovNum(relation, field) ?? 0, color, centred));
            side.appendChild(axes);
            if (dynamic)
                side.appendChild(ovEl('div', 'wd-dynamic', dynamic));
        }
        else
            side.appendChild(ovEl('div', 'tk-none', 'отношения ещё не сложились'));
        row.append(who, side);
        row.addEventListener('click', () => {
            const shown = {};
            for (const [label, value] of [['Кто', role], ['Сейчас', status], ['Где', ovStr(npc, 'Location')], ['Виделись', seen], ['Отношение', dynamic], ['Почему', relation ? ovStr(relation, 'Evidence') : '']])
                if (value)
                    shown[label] = value;
            hooks.detail(person.name, shown);
        });
        list.appendChild(row);
    }
    if (!people.length)
        list.appendChild(ovEl('div', 'tk-none', 'Пока никого. Здесь появятся все, с кем сведёт история.'));
    const card = tkCard('', tkHead('Люди · ' + people.length, asRecord(hooks.state.Familiar) && Object.keys(asRecord(hooks.state.Familiar)).length ? 'фамильяры — на своей вкладке' : ''), list);
    const box = ovEl('div', 'wd-grid');
    box.style.gridTemplateColumns = 'minmax(0,1fr)';
    box.appendChild(card);
    tab.replaceChildren(box);
    ovAnimateFills(tab);
}

// ---- bundled from dist/src/lumi/statusmenu-legacy-view.js ----
/** Tab bar, left to right. Overview and Wardrobe keep the containers of the original template. */
const TABS = [
    { tab: 'overview', title: 'Overview', id: 'tab-tab-1' },
    { tab: 'attributes', title: 'Attributes', id: 'tab-attributes' },
    { tab: 'familiars', title: 'Familiars', id: 'tab-familiars' },
    { tab: 'items', title: 'Items', id: 'tab-items' },
    { tab: 'wardrobe', title: 'Wardrobe', id: 'tab-outfits' },
    { tab: 'world', title: 'World', id: 'tab-world' },
    { tab: 'people', title: 'People', id: 'tab-people' },
    { tab: 'variables', title: 'Variables', id: 'tab-variables' },
];
const PLACEHOLDER_IMAGE = "data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 300 200'%3E%3Crect fill='%23e0e0e0' width='300' height='200'/%3E%3Ctext x='50%25' y='50%25' text-anchor='middle' dy='0.3em' fill='%23999' font-size='16' font-family='sans-serif'%3ENo Image%3C/text%3E%3C/svg%3E";
const LOCAL_IMAGE_PREFIX = 'mzsb_img_';
function legacyTupleValue(value) {
    return Array.isArray(value) && value.length >= 2 && typeof value[1] === 'string' ? value[0] : value;
}
function getPath(root, path) {
    let value = root;
    for (const part of path.split('.').filter(Boolean)) {
        if (!isRecord(value) && !Array.isArray(value))
            return undefined;
        value = value[part];
    }
    return legacyTupleValue(value);
}
function imageStoragePath(target) {
    if (target.kind === 'player-avatar')
        return 'Mainchar.Image';
    if (target.kind === 'world-map')
        return 'World.MapImage';
    return 'Familiar.' + target.id + '.Image';
}
function imageStateValue(state, target) {
    if (target.kind === 'player-avatar')
        return statusText(state.Mainchar.Image, '');
    if (target.kind === 'world-map')
        return statusText(state.World.MapImage, '');
    const familiar = asRecord(state.Familiar)[target.id];
    return isRecord(familiar) ? statusText(familiar.Image, '') : '';
}
/**
 * Browser-local images are scoped to the chat they were uploaded in. Older
 * builds stored them under one global key per slot, so an avatar uploaded in
 * one campaign showed up in every chat; such a legacy entry is adopted by the
 * first chat that reads it and removed from the global slot.
 */
let localImageScope = '';
function localImageKey(path) {
    return LOCAL_IMAGE_PREFIX + (localImageScope ? 'chat:' + localImageScope + ':' : '') + path;
}
function readLocalImage(path) {
    try {
        const scoped = window.localStorage.getItem(localImageKey(path));
        if (scoped || !localImageScope)
            return scoped || '';
        const legacy = window.localStorage.getItem(LOCAL_IMAGE_PREFIX + path);
        if (!legacy)
            return '';
        try {
            window.localStorage.setItem(localImageKey(path), legacy);
            window.localStorage.removeItem(LOCAL_IMAGE_PREFIX + path);
        }
        catch { }
        return legacy;
    }
    catch {
        return '';
    }
}
function writeLocalImage(path, value) {
    try {
        window.localStorage.setItem(localImageKey(path), value);
    }
    catch {
        throw new Error('LOCAL_IMAGE_STORAGE_FAILED');
    }
}
function clearLocalImage(path) {
    try {
        window.localStorage.removeItem(localImageKey(path));
    }
    catch { }
}
function imageTargetForButton(button) {
    const root = button.getAttribute('data-save-root');
    const leaf = button.getAttribute('data-save-leaf');
    if (root === 'Mainchar' && leaf === 'Image')
        return { kind: 'player-avatar' };
    if (root === 'World' && leaf === 'MapImage')
        return { kind: 'world-map' };
    if (root === 'Familiar' && leaf === 'Image') {
        const id = button.dataset.ffmvuFamiliarId;
        if (id)
            return { kind: 'familiar-avatar', id };
    }
    return null;
}
function imageBytes(dataUrl) {
    return Math.ceil((dataUrl.split(',')[1] || '').length * 3 / 4);
}
function compressLocalImage(file) {
    return new Promise((resolve, reject) => {
        if (!file)
            return reject(new Error('no_file'));
        const reader = new FileReader();
        reader.onerror = () => reject(new Error('read_failed'));
        reader.onload = () => {
            const image = new Image();
            image.onerror = () => reject(new Error('decode_failed'));
            image.onload = () => {
                const longest = Math.max(image.width, image.height) || 1;
                const scale = Math.min(1, 1920 / longest);
                const width = Math.max(1, Math.round(image.width * scale));
                const height = Math.max(1, Math.round(image.height * scale));
                const canvas = document.createElement('canvas');
                canvas.width = width;
                canvas.height = height;
                const context = canvas.getContext('2d');
                if (!context)
                    return reject(new Error('canvas_failed'));
                context.drawImage(image, 0, 0, width, height);
                let quality = 0.9;
                let out = canvas.toDataURL('image/jpeg', quality);
                while (imageBytes(out) > 1536 * 1024 && quality > 0.6) {
                    quality = Math.max(0.6, quality - 0.1);
                    out = canvas.toDataURL('image/jpeg', quality);
                }
                if (imageBytes(out) > 1536 * 1024)
                    return reject(new Error('compressed_image_too_large'));
                resolve(out);
            };
            image.src = String(reader.result || '');
        };
        reader.readAsDataURL(file);
    });
}
// Runtime layout corrections; the frozen legacy export remains unchanged.
const STATUS_LAYOUT_CSS = `
  :host { container:panel / inline-size; }
  .tab-nav { flex:0 0 auto; }
  .tab-btn { padding:10px 17px; white-space:nowrap; }
  .tab-content { flex:1 1 auto; height:auto; min-height:0; scrollbar-gutter:stable; }
  /* Wardrobe: the original look, with its small print as large as on the other tabs. */
  .outfit-toolbar-label, .outfit-owner-btn, .outfit-item-detail, .outfit-empty { font-size:15px; }
  .outfit-panel-title { font-size:16px; }
  .outfit-item-name { font-size:16px; }
  .outfit-badge, .outfit-action, .outfit-status, .outfit-count { font-size:14px; }
  .outfit-owner-btn { max-width:100%; overflow-wrap:anywhere; }
`;
function shadowCss() {
    return LEGACY_STATUS_CSS
        .replace(/:root\s*\{/g, ':host {')
        .replace(/\bbody\s*\{/g, '.status-body {')
        + '\n'
        + ':host{display:block;width:100%;height:100%;min-height:0;color:#e0f7fa;position:relative;overflow:hidden;}'
        + '.status-body{position:absolute;top:0;left:50%;width:100%;height:calc(100% / .85);min-height:0;padding:0!important;color:var(--text-primary)!important;transform:translateX(-50%) scale(.85);transform-origin:top center;}'
        + '.status-container{height:100%;min-height:0!important;color:var(--text-primary)!important;}'
        + '.tab-content{min-height:0;}'
        + '.prop-val,.ff25-value,.entry-title,.detail-val{color:var(--text-primary)!important;}'
        + 'button,input,textarea,select{font-family:inherit;}'
        + 'dialog.ffsm-layer{position:fixed;inset:0;width:100vw;height:100dvh;max-width:none;max-height:none;margin:0;padding:0;border:0;background:transparent;color:inherit;overflow:hidden;}'
        + 'dialog.ffsm-layer::backdrop{background:transparent;}'
        + 'dialog.ffsm-layer>#detail-modal,dialog.ffsm-layer>.img-popup-overlay{position:absolute!important;inset:0!important;}'
        + '.ve-snapshot-layout{display:flex;flex-direction:column;gap:8px;height:100%;min-height:0;}'
        + '.ve-snapshot-tools{display:flex;align-items:center;gap:6px;flex-wrap:wrap;flex:0 0 auto;padding:2px 0 0;}'
        + '.ve-snapshot-note{flex:1 1 320px;min-width:0;color:var(--text-secondary);font-size:.88em;overflow-wrap:anywhere;}'
        + '.ve-snapshot-layout>.ve-shell{flex:1 1 auto;height:auto;min-height:0;}'
        + STATUS_LAYOUT_CSS
        + OVERVIEW_CSS
        + TABKIT_CSS
        + DETAIL_CSS
        + ATTRIBUTES_CSS
        + ITEMS_CSS
        + FAMILIARS_CSS
        + WORLD_CSS
        + VARIABLES_EDITOR_CSS;
}
function bindValues(root, data) {
    root.querySelectorAll('[data-bind-val]').forEach(element => {
        const path = element.getAttribute('data-bind-val');
        if (path === null)
            return;
        element.textContent = statusText(getPath(data, path), '???');
    });
    root.querySelectorAll('[data-bind-curr]').forEach(element => {
        const path = element.getAttribute('data-bind-curr');
        if (path !== null)
            element.textContent = statusText(getPath(data, path), '0');
    });
    root.querySelectorAll('[data-bind-max]').forEach(element => {
        const path = element.getAttribute('data-bind-max');
        if (path !== null)
            element.textContent = statusText(getPath(data, path), '100');
    });
    root.querySelectorAll('[data-bind-bar]').forEach(element => {
        const path = element.getAttribute('data-bind-bar');
        if (!path)
            return;
        const maxPath = element.getAttribute('data-bind-bar-max') || path.replace('_curr', '_max');
        const current = Number(getPath(data, path)) || 0;
        const maximum = Number(getPath(data, maxPath)) || 100;
        const pct = Math.max(0, Math.min(100, maximum > 0 ? current / maximum * 100 : 0));
        element.style.width = pct + '%';
    });
    root.querySelectorAll('[data-bind-checked]').forEach(element => {
        const path = element.getAttribute('data-bind-checked');
        if (path)
            element.checked = Boolean(getPath(data, path));
    });
    root.querySelectorAll('[data-bind-img]').forEach(element => {
        const path = element.getAttribute('data-bind-img');
        if (!path)
            return;
        const value = statusText(getPath(data, path), '');
        if (value && value !== '—' && value !== 'N/A') {
            element.src = value;
            element.style.display = 'block';
        }
        else if (element.classList.contains('ff25-avatar-image')) {
            element.removeAttribute('src');
            element.style.display = 'none';
        }
        else {
            element.src = PLACEHOLDER_IMAGE;
            element.style.display = 'block';
        }
    });
}
function showImage(root, src) {
    if (!src || src === PLACEHOLDER_IMAGE)
        return;
    const overlay = document.createElement('div');
    overlay.className = 'img-popup-overlay';
    overlay.style.display = 'flex';
    const image = document.createElement('img');
    image.className = 'img-popup-content';
    image.src = src;
    overlay.appendChild(image);
    const dismiss = presentOverlay(root, overlay);
    overlay.addEventListener('click', dismiss);
}
function showEquipTarget(root, state, sourceOwner, itemKey, onIntent) {
    const owners = statusOwners(state);
    if (owners.length === 1) {
        // Nobody else can wear it; skip the picker.
        onIntent({ type: 'equipment.equip', sourceOwner, targetOwner: owners[0].ref, itemKey });
        return;
    }
    const existing = root.getElementById('ffmvu-equip-overlay');
    (existing && layerOf(existing) ? layerOf(existing) : existing)?.remove();
    const overlay = document.createElement('div');
    overlay.id = 'ffmvu-equip-overlay';
    overlay.style.cssText = 'position:fixed;inset:0;width:100vw;height:100dvh;background:rgba(0,0,0,.85);z-index:50000;display:flex;justify-content:center;align-items:center;overflow:auto;padding:12px;box-sizing:border-box;backdrop-filter:blur(2px);';
    const content = document.createElement('div');
    content.style.cssText = 'background:#001f3f;border:1px solid #00e5ff;padding:20px;border-radius:8px;width:90%;max-width:min(400px,calc(100vw - 24px));max-height:calc(100vh - 24px);overflow:auto;color:#e0f7fa;box-shadow:0 0 20px rgba(0,229,255,.2);box-sizing:border-box;';
    const title = document.createElement('h3');
    title.textContent = 'Кому надеть?';
    title.style.cssText = 'margin-top:0;color:#00e5ff;margin-bottom:15px;border-bottom:1px solid rgba(0,229,255,.3);padding-bottom:10px;';
    const list = document.createElement('div');
    list.style.cssText = 'display:flex;flex-direction:column;gap:8px;max-height:300px;overflow-y:auto;margin-bottom:15px;';
    for (const owner of owners) {
        const button = document.createElement('button');
        button.textContent = owner.label;
        button.style.cssText = 'padding:12px;background:rgba(0,229,255,.1);border:1px solid rgba(0,229,255,.3);color:#e0f7fa;border-radius:4px;cursor:pointer;text-align:left;font-size:1em;';
        button.addEventListener('click', () => {
            onIntent({ type: 'equipment.equip', sourceOwner, targetOwner: owner.ref, itemKey });
        });
        list.appendChild(button);
    }
    const cancel = document.createElement('button');
    cancel.textContent = 'Отмена';
    cancel.style.cssText = 'width:100%;padding:10px;background:rgba(255,100,100,.1);border:1px solid rgba(255,100,100,.4);color:#ff6b6b;border-radius:4px;cursor:pointer;font-weight:bold;';
    content.append(title, list, cancel);
    overlay.appendChild(content);
    const dismiss = presentOverlay(root, overlay);
    cancel.addEventListener('click', dismiss);
    overlay.addEventListener('click', event => { if (event.target === overlay)
        dismiss(); });
    list.querySelectorAll('button').forEach(button => button.addEventListener('click', dismiss));
}
function openImageEditor(root, state, target, onIntent, mutationDisabled, onLocalImage) {
    const previous = root.getElementById('ffmvu-image-edit-overlay');
    (previous && layerOf(previous) ? layerOf(previous) : previous)?.remove();
    const overlay = document.createElement('div');
    overlay.id = 'ffmvu-image-edit-overlay';
    overlay.style.cssText = 'position:absolute;inset:0;z-index:60000;display:flex;justify-content:center;align-items:center;background:rgba(0,0,0,.85);padding:12px;box-sizing:border-box;backdrop-filter:blur(2px);';
    const content = document.createElement('div');
    content.style.cssText = 'background:#001f3f;border:1px solid #00e5ff;padding:20px;border-radius:8px;width:90%;max-width:400px;max-height:90%;overflow:auto;color:#e0f7fa;box-shadow:0 0 20px rgba(0,0,0,.5);box-sizing:border-box;';
    const title = document.createElement('h3');
    title.textContent = target.kind === 'world-map' ? 'Картинка карты' : 'Портрет';
    title.style.cssText = 'margin:0 0 14px;color:#00e5ff;';
    const path = imageStoragePath(target);
    const local = readLocalImage(path);
    const urlInput = document.createElement('input');
    urlInput.type = 'text';
    urlInput.placeholder = local ? 'Сейчас стоит файл с компьютера. Ссылка его заменит' : 'https://…';
    const current = imageStateValue(state, target);
    if (!local && /^https?:\/\//i.test(current))
        urlInput.value = current;
    urlInput.style.cssText = 'width:100%;padding:10px;background:rgba(255,255,255,.1);border:1px solid rgba(0,229,255,.3);color:#e0f7fa;border-radius:4px;box-sizing:border-box;';
    const save = document.createElement('button');
    save.textContent = 'Сохранить ссылку';
    save.disabled = mutationDisabled;
    save.style.cssText = 'margin-top:8px;width:100%;padding:10px;background:rgba(0,229,255,.2);border:1px solid #00e5ff;color:#00e5ff;border-radius:4px;cursor:pointer;font-weight:bold;';
    const divider = document.createElement('div');
    divider.textContent = '— или —';
    divider.style.cssText = 'text-align:center;color:#81d4fa;margin:14px 0;';
    const browse = document.createElement('button');
    browse.textContent = '📂 Выбрать файл';
    browse.style.cssText = 'width:100%;padding:10px;background:rgba(0,229,255,.1);border:1px dashed rgba(0,229,255,.4);color:#81d4fa;border-radius:4px;cursor:pointer;font-weight:bold;';
    const hint = document.createElement('div');
    hint.textContent = 'Файл сжимается (до 1920 px, около 1,5 МБ) и хранится только в этом браузере.';
    hint.style.cssText = 'font-size:.8em;color:rgba(129,212,250,.75);margin-top:6px;';
    const close = document.createElement('button');
    close.textContent = 'Отмена';
    close.style.cssText = 'margin-top:14px;width:100%;padding:9px;background:rgba(255,100,100,.08);border:1px solid rgba(255,100,100,.35);color:#ff9b9b;border-radius:4px;cursor:pointer;';
    const error = document.createElement('div');
    error.style.cssText = 'display:none;margin-top:8px;padding:7px 9px;border-radius:4px;background:rgba(255,90,90,.12);border:1px solid rgba(255,110,110,.4);color:#ffc4c4;font-size:.85em;';
    const showError = (text) => { error.textContent = text; error.style.display = 'block'; };
    let dismiss = () => overlay.remove();
    const finishUrl = () => {
        const value = urlInput.value.trim();
        if (!value) {
            showError('Вставь ссылку на картинку.');
            return;
        }
        if (!/^https?:\/\//i.test(value)) {
            showError('Ссылка должна начинаться с http:// или https://');
            return;
        }
        clearLocalImage(path);
        onIntent({ type: 'image.set', target, value });
        dismiss();
    };
    urlInput.addEventListener('input', () => { error.style.display = 'none'; });
    save.addEventListener('click', finishUrl);
    urlInput.addEventListener('keydown', event => { if (event.key === 'Enter') {
        event.preventDefault();
        finishUrl();
    } });
    browse.addEventListener('click', () => {
        const input = document.createElement('input');
        input.type = 'file';
        input.accept = 'image/*';
        input.addEventListener('change', async () => {
            const file = input.files?.[0];
            if (!file)
                return;
            try {
                browse.textContent = 'Сжимаю…';
                browse.setAttribute('disabled', 'true');
                const encoded = await compressLocalImage(file);
                writeLocalImage(path, encoded);
                if (current)
                    onIntent({ type: 'image.set', target, value: '' });
                onLocalImage();
                dismiss();
            }
            catch (failure) {
                showError(String(failure).includes('LOCAL_IMAGE_STORAGE_FAILED')
                    ? 'Не хватило места в хранилище браузера. Используй ссылку или удали старые локальные картинки.'
                    : 'Не удалось обработать картинку: ' + String(failure));
                browse.textContent = '📂 Выбрать файл';
                browse.removeAttribute('disabled');
            }
        });
        input.click();
    });
    content.append(title, urlInput, error, save, divider, browse, hint, close);
    overlay.appendChild(content);
    overlay.style.position = 'absolute';
    dismiss = presentOverlay(root, overlay);
    close.addEventListener('click', () => dismiss());
    overlay.addEventListener('click', event => { if (event.target === overlay)
        dismiss(); });
    urlInput.focus();
}
function wireImages(root, state, onIntent, mutationDisabled, onUnsupported, onLocalImage) {
    root.querySelectorAll('img[data-bind-img]').forEach(image => {
        image.removeAttribute('onclick');
        if (image.dataset.ffmvuImageViewBound !== '1') {
            image.dataset.ffmvuImageViewBound = '1';
            image.addEventListener('click', () => showImage(root, image.src));
        }
    });
    root.querySelectorAll('.img-edit-btn').forEach(button => {
        button.removeAttribute('onclick');
        if (button.dataset.ffmvuImageEditBound === '1')
            return;
        button.dataset.ffmvuImageEditBound = '1';
        const target = imageTargetForButton(button);
        if (!target) {
            button.addEventListener('click', event => {
                event.stopPropagation();
                onUnsupported('This legacy image target is not mapped to a typed Lumiverse intent yet.');
            });
            return;
        }
        const local = readLocalImage(imageStoragePath(target));
        if (local) {
            const image = button.closest('.img-wrapper')?.querySelector('img[data-bind-img]');
            if (image) {
                image.src = local;
                image.style.display = 'block';
                const placeholder = image.closest('.img-wrapper')?.querySelector('.ff25-avatar-placeholder');
                if (placeholder)
                    placeholder.style.display = 'none';
            }
        }
        button.toggleAttribute('aria-disabled', mutationDisabled);
        button.addEventListener('click', event => {
            event.stopPropagation();
            if (mutationDisabled)
                return;
            openImageEditor(root, state, target, onIntent, mutationDisabled, onLocalImage);
        });
    });
}
function renderWardrobe(shadow, options) {
    const tabs = shadow.getElementById('outfit-owner-tabs');
    const status = shadow.getElementById('outfit-status');
    const wornList = shadow.getElementById('outfit-worn-list');
    const wardrobeList = shadow.getElementById('outfit-wardrobe-list');
    const wornCount = shadow.getElementById('outfit-worn-count');
    const wardrobeCount = shadow.getElementById('outfit-wardrobe-count');
    if (!tabs || !status || !wornList || !wardrobeList)
        return;
    const owners = statusOwners(options.state);
    let selected = owners.some(owner => owner.id === options.selectedOwnerId) ? options.selectedOwnerId : owners[0]?.id || 'player';
    const draw = () => {
        tabs.replaceChildren();
        for (const owner of owners) {
            const button = document.createElement('button');
            button.type = 'button';
            button.className = 'outfit-owner-btn' + (owner.id === selected ? ' active' : '');
            button.textContent = owner.label;
            button.addEventListener('click', () => {
                selected = owner.id;
                options.onOwner(selected);
                draw();
            });
            tabs.appendChild(button);
        }
        const owner = statusOwnerById(options.state, selected);
        const garments = statusGarments(owner.record.Outfit);
        const worn = garments.filter(item => item.worn);
        const stored = garments.filter(item => !item.worn);
        status.textContent = garments.length ? 'Наряд записан' : 'Будет создан моделью при следующем RP-ходе';
        if (wornCount)
            wornCount.textContent = String(worn.length);
        if (wardrobeCount)
            wardrobeCount.textContent = String(stored.length);
        const fill = (container, items, emptyText) => {
            container.replaceChildren();
            if (!items.length) {
                const empty = document.createElement('div');
                empty.className = 'outfit-empty';
                empty.textContent = emptyText;
                container.appendChild(empty);
                return;
            }
            for (const item of items) {
                const card = document.createElement('div');
                card.className = 'outfit-item';
                const main = document.createElement('div');
                main.className = 'outfit-item-main';
                const name = document.createElement('div');
                name.className = 'outfit-item-name';
                name.textContent = item.name;
                const badges = document.createElement('div');
                badges.className = 'outfit-badges';
                const badge = document.createElement('span');
                badge.className = 'outfit-badge';
                badge.textContent = item.slot;
                badges.appendChild(badge);
                main.append(name, badges);
                const action = document.createElement('button');
                action.type = 'button';
                action.className = 'outfit-action';
                action.textContent = item.worn ? 'Снять' : 'Надеть';
                action.disabled = options.mutationDisabled;
                action.addEventListener('click', event => {
                    event.stopPropagation();
                    options.onIntent({ type: 'outfit.wear', owner: owner.ref, itemKey: item.key, worn: !item.worn });
                });
                card.append(main, action);
                for (const [textValue, className] of [[item.look, 'outfit-item-detail']]) {
                    if (!textValue)
                        continue;
                    const detail = document.createElement('div');
                    detail.className = className;
                    detail.textContent = textValue;
                    card.appendChild(detail);
                }
                container.appendChild(card);
            }
        };
        fill(wornList, worn, garments.length ? 'Ничего не надето' : 'Одежда ещё не записана');
        fill(wardrobeList, stored, 'Снятой одежды нет');
    };
    draw();
}
function installVariablesTab(shadow, options) {
    const tab = shadow.getElementById('tab-variables');
    if (!tab)
        return;
    const layout = document.createElement('div');
    layout.className = 've-snapshot-layout';
    const tools = document.createElement('div');
    tools.className = 've-snapshot-tools';
    const note = document.createElement('div');
    note.className = 've-snapshot-note';
    note.textContent = options.snapshotExportNotice || 'Снапшот текущего состояния · файл .json можно перетащить на панель';
    const copy = document.createElement('button');
    copy.type = 'button';
    copy.className = 've-btn';
    copy.textContent = options.snapshotExportBusy ? 'Working…' : 'Copy Snapshot';
    copy.disabled = options.snapshotExportDisabled;
    copy.title = 'Copy a full portable snapshot of the current authoritative semantic head.';
    copy.addEventListener('click', () => options.onSnapshotExport('copy'));
    const download = document.createElement('button');
    download.type = 'button';
    download.className = 've-btn';
    download.textContent = 'Download JSON';
    download.disabled = options.snapshotExportDisabled;
    download.title = 'Download the same portable snapshot as JSON.';
    download.addEventListener('click', () => options.onSnapshotExport('download'));
    const paste = document.createElement('button');
    paste.type = 'button';
    paste.className = 've-btn';
    paste.textContent = options.snapshotRestoreBusy ? 'Restoring…' : 'Paste Snapshot';
    paste.disabled = options.snapshotRestoreDisabled;
    paste.title = 'Restore a portable snapshot at the current chat position without editing transcript messages.';
    paste.addEventListener('click', async () => {
        if (options.snapshotRestoreDisabled)
            return;
        try {
            const text = await navigator.clipboard.readText();
            if (!text.trim())
                throw new Error('clipboard is empty');
            options.onSnapshotRestoreText(text);
        }
        catch (error) {
            options.onUnsupported('Не удалось прочитать буфер обмена: ' + (String(error).includes('empty') ? 'он пуст.' : 'браузер не дал доступ. Используй «Import JSON» или перетащи файл.'));
        }
    });
    const file = document.createElement('input');
    file.type = 'file';
    file.accept = '.json,application/json';
    file.style.display = 'none';
    file.addEventListener('change', () => {
        const selected = file.files?.[0];
        file.value = '';
        if (!selected || options.snapshotRestoreDisabled)
            return;
        selected.text()
            .then(text => options.onSnapshotRestoreText(text))
            .catch(error => options.onUnsupported('Не удалось прочитать файл: ' + String(error)));
    });
    const importJson = document.createElement('button');
    importJson.type = 'button';
    importJson.className = 've-btn';
    importJson.textContent = 'Import JSON';
    importJson.disabled = options.snapshotRestoreDisabled;
    importJson.title = 'Choose a portable snapshot JSON and restore it at the current chat position.';
    importJson.addEventListener('click', () => {
        if (!options.snapshotRestoreDisabled)
            file.click();
    });
    tools.append(note, copy, download, paste, importJson, file);
    layout.appendChild(tools);
    layout.appendChild(renderVariablesEditor(shadow, {
        state: options.state,
        mutationDisabled: options.mutationDisabled,
        search: options.variablesSearch,
        onSearch: options.onVariablesSearch,
        onIntent: options.onIntent,
    }));
    tab.appendChild(layout);
}
/** The template's own tab bar and the tabs it no longer has are replaced by `TABS`. */
function buildTabs(shadow) {
    const nav = shadow.querySelector('.tab-nav');
    const container = shadow.querySelector('.status-container');
    if (!nav || !container)
        return;
    const ids = new Set(TABS.map(item => item.id));
    container.querySelectorAll('.tab-content').forEach(tab => { if (!ids.has(tab.id))
        tab.remove(); });
    nav.replaceChildren();
    for (const { tab, title, id } of TABS) {
        const button = document.createElement('div');
        button.className = 'tab-btn';
        button.dataset.tab = tab;
        button.textContent = title;
        nav.appendChild(button);
        if (shadow.getElementById(id))
            continue;
        const content = document.createElement('div');
        content.id = id;
        content.className = 'tab-content' + (tab === 'variables' ? '' : ' tk-tab');
        container.appendChild(content);
    }
}
function selectTab(shadow, tab) {
    const id = TABS.find(item => item.tab === tab)?.id ?? TABS[0].id;
    shadow.querySelectorAll('.tab-content').forEach(element => element.classList.toggle('active', element.id === id));
    shadow.querySelectorAll('.tab-nav > .tab-btn').forEach(element => element.classList.toggle('active', element.dataset.tab === tab));
}
export function renderLegacyStatusMenu(options) {
    localImageScope = String(options.chatId ?? '');
    const host = document.createElement('div');
    host.className = 'ffsm-legacy-host';
    host.style.cssText = 'display:block;width:100%;height:100%;min-height:0;';
    const shadow = host.attachShadow({ mode: 'open' });
    const style = document.createElement('style');
    style.textContent = shadowCss();
    const body = document.createElement('div');
    body.className = 'status-body';
    body.lang = 'ru';
    body.innerHTML = LEGACY_STATUS_BODY_HTML;
    // Shared icon shapes stay outside the tabs: inside a hidden tab their gradients would not paint.
    body.appendChild(ovDefs());
    shadow.append(style, body);
    buildTabs(shadow);
    installVariablesTab(shadow, options);
    const tabElement = (tab) => shadow.getElementById(TABS.find(item => item.tab === tab).id);
    const openTab = (tab) => { selectTab(shadow, tab); options.onTab(tab); };
    const imageFor = (path) => readLocalImage(path) || statusText(getPath(options.state, path), '');
    const confirmRemove = (title, path) => {
        if (!options.mutationDisabled && window.confirm('Удалить «' + title + '»?'))
            options.onIntent({ type: 'variable.delete', path });
    };
    const npcs = asRecord(asRecord(options.state.Narrative).NPCs);
    detailNames(id => id === 'player' ? statusText(options.state.Mainchar.Name, id)
        : /^npc_\d+$/.test(id) ? statusText(asRecord(npcs[id]).DisplayName ?? asRecord(asRecord(options.state.Familiar)[id]).DisplayName, id) : id);
    const hooks = {
        state: options.state,
        mutationDisabled: options.mutationDisabled,
        ownerId: statusOwnerById(options.state, options.selectedOwnerId).id,
        selectOwner: ownerId => {
            hooks.ownerId = ownerId;
            options.onOwner(ownerId);
            renderOwnerTabs();
        },
        intent: intent => options.onIntent(intent),
        detail: (title, value, path) => showDetail(shadow, title, value, path && {
            mutationDisabled: options.mutationDisabled,
            onSave: edits => {
                // A turn may have finished while the form was open: only the edited fields go on top of what is there now.
                const now = path.reduce((node, key) => isRecord(node) ? node[key] : undefined, options.currentState?.() ?? options.state);
                options.onIntent({ type: 'variable.set', path, value: dtApply(isRecord(now) ? now : isRecord(value) ? value : {}, edits) });
            },
            onRemove: () => confirmRemove(title, path),
        }),
        remove: confirmRemove,
        showImage: src => showImage(shadow, src),
        imageFor,
        equip: (ownerId, itemKey) => showEquipTarget(shadow, options.state, statusOwnerById(options.state, ownerId).ref, itemKey, options.onIntent),
    };
    /** Familiars, Items and Wardrobe show the same selected owner. */
    const renderOwnerTabs = () => {
        renderFamiliarsTab(tabElement('familiars'), hooks);
        renderItemsTab(tabElement('items'), hooks);
        renderWardrobe(shadow, { ...options, selectedOwnerId: hooks.ownerId, onOwner: hooks.selectOwner });
        wireImages(shadow, options.state, options.onIntent, options.mutationDisabled, options.onUnsupported, () => { paintOverview(); renderOwnerTabs(); });
    };
    const paintOverview = () => renderOverview(tabElement('overview'), options.state, {
        mutationDisabled: options.mutationDisabled,
        showDetail: (title, value) => showDetail(shadow, title, value),
        showImage: src => showImage(shadow, src),
        imageFor,
        deleteQuest: (key, title) => confirmRemove(title, ['Mainchar', 'Quests', key]),
        openFamiliar: id => { hooks.selectOwner('familiar:' + id); openTab('familiars'); },
    });
    paintOverview();
    renderAttributesTab(tabElement('attributes'), hooks);
    renderWorldTab(tabElement('world'), hooks);
    renderPeopleTab(tabElement('people'), hooks);
    shadow.querySelectorAll('[onclick]').forEach(element => element.removeAttribute('onclick'));
    bindValues(shadow, options.state);
    renderOwnerTabs();
    shadow.querySelectorAll('.tab-nav > .tab-btn').forEach(button => {
        button.addEventListener('click', () => openTab(button.dataset.tab));
    });
    selectTab(shadow, options.activeTab);
    const close = shadow.getElementById('detail-close-btn');
    const modal = shadow.getElementById('detail-modal');
    close?.addEventListener('click', () => hideDetail(modal));
    modal?.addEventListener('click', event => { if (event.target === modal)
        hideDetail(modal); });
    return host;
}

// ---- bundled from dist/src/lumi/frontend.js ----
const PORTABLE_SNAPSHOT_FORMAT_UI = 'FFMVU-Portable-Snapshot-v1';
function make(tag, className = '', text) {
    const node = document.createElement(tag);
    if (className)
        node.className = className;
    if (text !== undefined)
        node.textContent = text;
    return node;
}
function requestId(prefix) {
    try {
        if (globalThis.crypto?.randomUUID)
            return prefix + '_' + globalThis.crypto.randomUUID();
    }
    catch { }
    return prefix + '_' + Date.now() + '_' + Math.random().toString(36).slice(2);
}
const INTENT_LABELS = {
    'outfit.wear': 'Переодеваю',
    'attribute.spend': 'Трачу очко',
    'familiar.flag.set': 'Сохраняю отметку',
    'equipment.equip': 'Экипирую',
    'equipment.unequip': 'Снимаю экипировку',
    'inventory.delete': 'Удаляю предмет',
    'variable.set': 'Сохраняю значение',
    'variable.rename': 'Переименовываю',
    'variable.delete': 'Удаляю запись',
    'variable.add': 'Добавляю запись',
};
/** Turn backend reason codes into something a player can act on. */
export function humanReason(raw) {
    const text = String(raw ?? '').trim();
    const code = (text.match(/^(?:Error:\s*)?([A-Z][A-Z0-9_]{3,})/) ?? [])[1] ?? '';
    const detail = text.replace(/^(?:Error:\s*)?[A-Z][A-Z0-9_]{3,}:?\s*/, '');
    if (code === 'GUI_NO_CORE_POINTS')
        return 'Свободных очков нет.';
    if (code === 'GUI_INTENT_NO_CHANGE')
        return 'Ничего не изменилось.';
    if (/^PORTABLE_SNAPSHOT_(HASH_MISMATCH|STATE_HASH_MISMATCH|PROJECTION_HASH_MISMATCH)$/.test(code))
        return 'Файл снапшота повреждён или изменён вручную: не сходится контрольная сумма. Используй исходный файл экспорта.';
    if (code === 'PORTABLE_SNAPSHOT_FORMAT')
        return 'Это не снапшот FFMVU или файл из несовместимой версии.';
    if (/^PORTABLE_SNAPSHOT_(INVALID_STATE|MIGRATION_INVALID)$/.test(code))
        return 'Состояние в снапшоте не проходит проверку (возможно, файл из слишком старой версии).';
    if (/^SNAPSHOT(_IMPORT)?_STALE_HEAD$/.test(code))
        return 'Состояние чата изменилось, пока шла загрузка. Данные обновлены — попробуй ещё раз.';
    if (/^SNAPSHOT(_IMPORT)?_BLOCKED_DURING_GENERATION$/.test(code))
        return 'Идёт генерация. Загрузить или выгрузить снапшот можно после неё.';
    if (code === 'SNAPSHOT_IMPORT_BRIDGE_DISABLED')
        return 'Мост выключен. Включи его, чтобы загрузить снапшот.';
    if (code === 'REBASE_NOT_NEEDED')
        return 'Состояние уже в порядке, восстанавливать нечего.';
    if (code === 'REBASE_BLOCKED_DURING_GENERATION')
        return 'Идёт генерация. Восстановить состояние можно после неё.';
    if (/^CHECKPOINT_(TRANSCRIPT_CHANGED|STALE_SEMANTIC_HEAD|BOUNDARY_MESSAGE_MISSING|EMPTY_BOUNDARY_CHANGED)$/.test(code))
        return 'Переписка изменилась во время восстановления. Попробуй ещё раз.';
    if (code === 'GUI_VARIABLE_KEY_EXISTS')
        return 'Запись с таким именем здесь уже есть.';
    if (code === 'GUI_VARIABLE_COUPLED_DOMAIN')
        return 'Это поле связано с другими (гардероб, экипировка, инвентарь) — меняй его через соответствующую вкладку.';
    if (code === 'GUI_VARIABLE_VALUE_NOT_JSON')
        return 'Значение должно быть текстом, числом, да/нет или структурой.';
    if (/^GUI_VARIABLE_(PROTECTED_ROOT|ROOT_MUTATION_FORBIDDEN)$/.test(code))
        return 'Корневые разделы состояния нельзя переименовать или удалить.';
    if (code === 'GUI_VARIABLE_RENAME_ARRAY_UNSUPPORTED')
        return 'Элементы списка нельзя переименовать.';
    if (code === 'GUI_WORLDCALC_ITEM_NOT_EDITABLE')
        return 'Эта запись мира не редактируется вручную.';
    if (/^(GUI_ROOT_TIP_CHANGED|GUI_LINEAGE_TIP_CHANGED|GUI_COMMITTED_UNBOUND_BRANCH_CHANGED)$/.test(code))
        return 'Пока ты редактировал, чат изменился (свайп, удаление или новый ход). Данные обновлены — повтори действие.';
    if (/BLOCKED_DURING_GENERATION$/.test(code))
        return 'Идёт генерация. Изменения можно внести, когда модель ответит.';
    if (/STALE|COMMIT_CONFLICT|BRANCH_CHANGED/.test(code))
        return 'Состояние успело измениться (новый ход, свайп или правка). Данные обновлены — повтори действие.';
    if (/BRIDGE_DISABLED$/.test(code))
        return 'Мост выключен. Включи его кнопкой Arm.';
    if (/ALREADY_INITIALIZED$/.test(code))
        return 'В этом чате уже есть состояние FFMVU.';
    if (code === 'GUI_STATE_NOT_INITIALIZED')
        return 'В этом чате ещё нет состояния FFMVU.';
    if (code === 'GUI_IMAGE_URL_INVALID')
        return 'Ссылка на картинку должна начинаться с http:// или https://.';
    if (code === 'GUI_ACCESSORY_LIMIT_REACHED')
        return 'Слоты аксессуаров заняты.';
    if (/NOT_FOUND$/.test(code))
        return 'Запись не найдена — возможно, её уже изменила модель. Данные обновлены.';
    if (/^Invalid (GUI intent|commit) result/i.test(text))
        return 'Такое значение не проходит проверку схемы: ' + text.replace(/^Invalid [^:]*:\s*/i, '');
    if (/STRUCTURAL|PROTECTED/.test(code))
        return 'Это служебное поле, его нельзя переименовать или удалить.';
    if (code)
        return 'Не получилось (' + code + ')' + (detail ? ': ' + detail : '.');
    return text || 'Не получилось.';
}
const PATCH_FAILURE_TEXT = {
    model_state_not_injected: 'модель не получила текущее состояние, поэтому её патч отброшен',
    malformed_json: 'модель выдала битый JSON в патче',
    missing_replace_path: 'патч пытался заменить поле, которого нет',
    missing_remove_path: 'патч пытался удалить поле, которого нет',
    authorization: 'патч трогал поля, которые модели менять нельзя',
    forbidden_operation: 'патч использовал запрещённую операцию',
    schema_validation: 'после патча состояние не прошло проверку схемы',
    resource_limit: 'патч слишком большой',
};
/** Player-facing line for backend lifecycle events worth interrupting for. */
export function statusMessage(status) {
    const phase = String(status.phase ?? '');
    if (phase === 'failed_patch') {
        const why = PATCH_FAILURE_TEXT[String(status.failureClass ?? '')] ?? 'патч не применился';
        return { text: 'Ответ сохранён, но состояние за этот ход не изменилось: ' + why + '. Можно перегенерировать ответ или поправить переменные вручную.', kind: 'error' };
    }
    if (phase === 'commit_complete') {
        const lost = (Array.isArray(status.skippedOperations) ? status.skippedOperations : [])
            .filter((item) => Boolean(item) && typeof item === 'object' && item.kind === 'error');
        if (!lost.length)
            return null;
        const shown = lost.slice(0, 3).map(item => String(item.path ?? '') + ' — ' + String(item.reason ?? '')).join('; ');
        return { text: 'Состояние за ход записано, но ' + lost.length + ' ' + (lost.length === 1 ? 'изменение модели пропущено' : 'изменений модели пропущено') + ': ' + shown + (lost.length > 3 ? '; …' : '') + '. Остальное применено.', kind: 'info' };
    }
    if (phase === 'model_commit_conflict' || phase === 'unreconciled') {
        return { text: 'Состояние за этот ход не записано: пока модель писала, состояние изменилось. Перегенерируй ответ или открой FFMVU, чтобы восстановить.', kind: 'error' };
    }
    if (phase === 'blocked') {
        const reason = String(status.reason ?? '');
        if (/permission/i.test(reason))
            return { text: 'FFMVU остановил генерацию: не выдано разрешение chat_mutation в настройках расширения.', kind: 'error' };
        if (reason === 'pending_generation_exists')
            return { text: 'FFMVU остановил генерацию: предыдущая ещё не завершилась.', kind: 'error' };
        if (/^(diverged_history|unreconciled|stopped_uncommitted|store_error)/.test(reason)) {
            return { text: 'FFMVU остановил генерацию: у последнего ответа нет целого состояния. Открой меню FFMVU — там есть кнопка восстановления.', kind: 'error' };
        }
        if (reason === 'context_handler_aborted_by_host')
            return { text: 'Lumiverse прервал подготовку состояния (таймаут). Попробуй отправить ещё раз.', kind: 'error' };
        return reason ? { text: 'FFMVU остановил генерацию: ' + reason, kind: 'error' } : null;
    }
    if (phase === 'commit_error')
        return { text: 'Не удалось записать состояние хода: ' + String(status.error ?? 'внутренняя ошибка') + '. Открой FFMVU — если чат заблокирован, там есть кнопка восстановления.', kind: 'error' };
    if (phase === 'swipe_navigation_unreconciled')
        return { text: 'Для этого свайпа нет записи о состоянии. Перегенерируй его или восстанови состояние в меню FFMVU.', kind: 'error' };
    if (phase === 'fork_state_adopted')
        return { text: 'Ветка получила состояние из исходного чата.', kind: 'ok' };
    if (phase === 'fork_state_unavailable')
        return { text: 'У этой ветки нет состояния FFMVU: в исходном чате на точке ветвления оно не определено. Можно загрузить снапшот.', kind: 'error' };
    if (phase === 'rebase_complete')
        return { text: 'Состояние восстановлено и привязано к текущей переписке.', kind: 'ok' };
    return null;
}
function tupleText(value) {
    return String(Array.isArray(value) ? value[0] ?? '' : value ?? '').trim();
}
/** Short human summary of a portable snapshot, for the confirmation step. */
export function describeSnapshot(value) {
    const state = value.state ?? {};
    const lines = [
        'Персонаж: ' + (tupleText(state.Mainchar?.Name) || '—'),
        'Ход: ' + (Number(value.source?.turn ?? state.Narrative?.Turn) || 0),
        'Дата в мире: ' + (tupleText(state.World?.Date) || String(value.source?.gameDate ?? '') || '—'),
        'Локация: ' + (tupleText(state.World?.Location) || '—'),
    ];
    if (value.createdAt)
        lines.push('Снят: ' + new Date(String(value.createdAt)).toLocaleString('ru-RU'));
    return lines.join('\n');
}
/** Parse pasted/dropped text into a portable snapshot, or explain why not. */
export function parseSnapshotText(text) {
    const trimmed = text.trim().replace(/^\uFEFF/, '');
    if (!trimmed)
        return { ok: false, reason: 'Пусто: в буфере обмена или файле нет текста.' };
    let parsed;
    try {
        parsed = JSON.parse(trimmed);
    }
    catch {
        return { ok: false, reason: 'Это не JSON. Нужен файл снапшота FFMVU (.ffmvu.json или .json).' };
    }
    const record = parsed;
    if (record && typeof record === 'object' && record.format === PORTABLE_SNAPSHOT_FORMAT_UI)
        return { ok: true, snapshot: record };
    if (record && typeof record === 'object' && ('stat_data' in record || 'ff_mvu_prompt_view' in record)) {
        return { ok: false, reason: 'Это сохранение старого FF+MVU (stat_data). Его загружают через «Import Legacy Save» на экране новой игры.' };
    }
    return { ok: false, reason: 'Формат не распознан: это не снапшот FFMVU (' + PORTABLE_SNAPSHOT_FORMAT_UI + ').' };
}
function safeFilePart(value) {
    return String(value ?? '')
        .replace(/[\\/:*?"<>|\u0000-\u001f]+/g, ' ')
        .replace(/[,.;]+/g, ' ')
        .trim()
        .replace(/\s+/g, '_')
        .slice(0, 40);
}
/** e.g. Андар_Айнзем_ход-7_30_мая.ffmvu.json */
export function snapshotFileName(value) {
    const state = value.state ?? {};
    const name = safeFilePart(Array.isArray(state.Mainchar?.Name) ? state.Mainchar.Name[0] : state.Mainchar?.Name) || 'FFMVU';
    const turn = Number(value.source?.turn) || 0;
    const date = safeFilePart(String(value.source?.gameDate ?? '').split(',')[0]);
    return [name, 'ход-' + turn, date].filter(Boolean).join('_') + '.ffmvu.json';
}
/** The host drops messages while its socket reconnects, so a request without a reply is repeated. */
const STATE_RETRY_MS = 5_000;
const STATE_RETRY_MAX_MS = 30_000;
export function setup(ctx) {
    const removeStyle = ctx.dom.addStyle(`
    .ffsm-app {
      --ffsm-accent:#00e5ff;
      --ffsm-accent-soft:#81d4fa;
      --ffsm-pink:#ff7ac8;
      --ffsm-border:rgba(0,229,255,.28);
      color:var(--lumiverse-text);
      /* 1276px is the width the tabs are laid out for: a wider chat does not
         stretch them, a narrower one still takes the whole composer. */
      position:absolute;
      left:0;
      right:0;
      bottom:calc(100% + 6px);
      z-index:30;
      width:auto;
      max-width:1276px;
      margin:0 auto;
      box-sizing:border-box;
      padding:0;
      display:none;
      min-height:0;
      pointer-events:none;
    }
    .ffsm-app.open {
      display:block;
      height:550px;
      min-height:0;
      pointer-events:auto;
    }
    /* The panel grows out of the composer, and Lumiverse before 1.2 clips the
       composer. A rule, not a style set at start: every chat brings a new composer. */
    [data-component="InputArea"]:has(.ffsm-app.open) { overflow:visible !important; contain:layout style !important; }
    .ffsm-panel-frame {
      width:100%;
      height:100%;
      min-height:0;
      display:flex;
      flex-direction:column;
      box-sizing:border-box;
    }
    .ffsm-resize-grip {
      flex:0 0 10px;
      height:10px;
      cursor:ns-resize;
      touch-action:none;
      display:flex;
      align-items:center;
      justify-content:center;
      user-select:none;
    }
    .ffsm-resize-grip::before {
      content:'';
      display:block;
      width:64px;
      height:3px;
      border-radius:99px;
      background:rgba(0,229,255,.38);
      box-shadow:0 0 8px rgba(0,229,255,.12);
    }
    .ffsm-resize-grip:hover::before,
    .ffsm-resize-grip.dragging::before {
      background:rgba(0,229,255,.72);
    }
    .ffsm-panel-content {
      position:relative;
      flex:1 1 auto;
      min-height:0;
      width:100%;
      overflow:hidden;
      box-sizing:border-box;
    }
    .ffsm-shell {
      height:100%;
      box-sizing:border-box;
      border:1px solid var(--ffsm-border);
      border-radius:10px;
      overflow:auto;
      overscroll-behavior:contain;
      background:linear-gradient(150deg,rgba(0,31,63,.98),rgba(0,62,72,.97));
      box-shadow:0 12px 34px rgba(0,0,0,.2);
    }
    .ffsm-head {
      display:flex;align-items:flex-start;justify-content:space-between;gap:10px;
      padding:12px;border-bottom:1px solid var(--ffsm-border);
      background:rgba(0,0,0,.18);
    }
    .ffsm-head-title { color:var(--ffsm-accent);font-weight:800;font-size:15px; }
    .ffsm-head-sub { color:var(--lumiverse-text-muted);font-size:11px;line-height:1.35;margin-top:3px; }
    .ffsm-head-actions { display:flex;gap:6px;flex-wrap:wrap;justify-content:flex-end; }
    .ffsm-btn {
      appearance:none;border:1px solid var(--ffsm-border);border-radius:6px;
      background:rgba(0,229,255,.08);color:var(--ffsm-accent);padding:6px 9px;
      cursor:pointer;font:inherit;font-size:11px;
    }
    .ffsm-btn:hover:not(:disabled) { background:rgba(0,229,255,.18); }
    .ffsm-btn:disabled { opacity:.4;cursor:not-allowed; }
    .ffsm-btn-danger { color:#ff9a9a;border-color:rgba(255,100,100,.35);background:rgba(255,90,90,.08); }
    .ffsm-btn-pink { color:#ffd9ef;border-color:rgba(255,122,200,.4);background:rgba(255,122,200,.1); }
    .ffsm-toolbar-btn {
      display:flex;align-items:center;justify-content:center;width:30px;height:26px;
      border:0;border-radius:var(--lcs-radius-xs,6px);background:transparent;
      color:var(--lumiverse-text-dim,rgba(230,230,240,.4));cursor:pointer;padding:0;
      transition:color 120ms ease,background 120ms ease;
    }
    .ffsm-toolbar-btn:hover,.ffsm-toolbar-btn.active {
      color:var(--lumiverse-text,rgba(230,230,240,.92));
      background:var(--lumiverse-fill,rgba(255,255,255,.06));
    }
    .ffsm-toolbar-btn.active {
      color:var(--ffsm-accent);
      background:rgba(0,229,255,.1);
    }
    .ffsm-toolbar-btn svg { width:14px;height:14px;display:block; }
    .ffsm-statusline {
      padding:7px 12px;border-bottom:1px solid rgba(255,255,255,.07);
      color:var(--lumiverse-text-muted);font-size:10px;display:flex;gap:8px;flex-wrap:wrap;
    }
    .ffsm-statusline .ok { color:#69f0ae; }
    .ffsm-statusline .warn { color:#ffd36a; }
    .ffsm-statusline .bad { color:#ff8a80; }
    .ffsm-nav {
      display:flex;overflow-x:auto;background:rgba(0,0,0,.24);border-bottom:1px solid var(--ffsm-border);
      scrollbar-width:thin;
    }
    .ffsm-tab {
      appearance:none;border:0;border-bottom:2px solid transparent;background:transparent;
      color:var(--ffsm-accent-soft);padding:10px 12px;cursor:pointer;white-space:nowrap;font:inherit;font-size:11px;
    }
    .ffsm-tab.active { color:var(--ffsm-accent);border-bottom-color:var(--ffsm-accent); }
    .ffsm-tab[data-tab="wardrobe"] { color:#f3a6da; }
    .ffsm-tab[data-tab="wardrobe"].active { color:var(--ffsm-pink);border-bottom-color:var(--ffsm-pink); }
    .ffsm-content { padding:10px;display:grid;gap:10px; }
    .ffsm-grid2 { display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:9px; }
    .ffsm-grid3 { display:grid;grid-template-columns:repeat(3,minmax(0,1fr));gap:7px; }
    .ffsm-card {
      min-width:0;background:rgba(0,20,40,.62);border:1px solid var(--ffsm-border);
      border-radius:7px;padding:9px;overflow:hidden;
    }
    .ffsm-card-title {
      color:var(--ffsm-accent);font-weight:800;font-size:12px;
      padding-bottom:5px;margin-bottom:6px;border-bottom:1px solid var(--ffsm-border);
    }
    .ffsm-row {
      display:grid;grid-template-columns:minmax(82px,34%) minmax(0,1fr);gap:8px;
      padding:5px 0;border-bottom:1px dashed rgba(255,255,255,.08);font-size:11px;line-height:1.3;
    }
    .ffsm-row:last-child { border-bottom:0; }
    .ffsm-label { color:var(--ffsm-accent-soft);overflow-wrap:anywhere; }
    .ffsm-value { color:var(--lumiverse-text);text-align:right;overflow-wrap:anywhere;white-space:pre-wrap; }
    .ffsm-statbox { display:grid;gap:4px; }
    .ffsm-stathead { display:flex;justify-content:space-between;font-size:10px;color:var(--ffsm-accent-soft); }
    .ffsm-track { height:7px;border-radius:99px;background:rgba(0,0,0,.48);overflow:hidden; }
    .ffsm-fill { height:100%;border-radius:99px;background:linear-gradient(90deg,#00b8d4,#69f0ae); }
    .ffsm-fill.hp { background:linear-gradient(90deg,#ff5252,#ff8a80); }
    .ffsm-fill.mp { background:linear-gradient(90deg,#4272f5,#82b1ff); }
    .ffsm-fill.st { background:linear-gradient(90deg,#50c878,#69f0ae); }
    .ffsm-ownerbar { display:flex;gap:6px;align-items:center;flex-wrap:wrap; }
    .ffsm-select,.ffsm-input,.ffsm-textarea {
      min-width:0;border:1px solid var(--ffsm-border);border-radius:5px;background:rgba(0,0,0,.28);
      color:var(--lumiverse-text);padding:6px 8px;font:inherit;font-size:11px;
    }
    .ffsm-select { max-width:100%; }
    .ffsm-input { width:100%;box-sizing:border-box; }
    .ffsm-textarea { width:100%;min-height:62px;resize:vertical;box-sizing:border-box; }
    .ffsm-item-list { display:grid;gap:6px; }
    .ffsm-item {
      display:grid;grid-template-columns:minmax(0,1fr) auto;gap:4px 7px;
      border:1px solid rgba(0,229,255,.18);border-radius:6px;padding:7px;background:rgba(255,255,255,.025);
    }
    .ffsm-item-name { font-weight:700;font-size:11px;color:var(--lumiverse-text);overflow-wrap:anywhere; }
    .ffsm-item-detail { grid-column:1/-1;color:var(--lumiverse-text-muted);font-size:9px;line-height:1.35;overflow-wrap:anywhere; }
    .ffsm-item-actions { display:flex;gap:4px;align-items:start; }
    .ffsm-badges { display:flex;flex-wrap:wrap;gap:3px;margin-top:3px; }
    .ffsm-badge { border:1px solid rgba(129,212,250,.24);border-radius:999px;padding:1px 5px;font-size:8px;color:var(--ffsm-accent-soft); }
    .ffsm-empty { padding:14px;text-align:center;color:var(--lumiverse-text-muted);font-size:11px; }
    .ffsm-familiar { display:grid;gap:5px; }
    .ffsm-familiar-name { color:var(--ffsm-accent);font-weight:800;font-size:13px; }
    .ffsm-kvmini { display:flex;justify-content:space-between;gap:8px;font-size:10px;border-bottom:1px dashed rgba(255,255,255,.06);padding:3px 0; }
    .ffsm-kvmini span:first-child { color:var(--ffsm-accent-soft); }
    .ffsm-avatar { display:block;max-width:100%;max-height:280px;margin:0 auto;border-radius:6px;border:1px solid var(--ffsm-border);object-fit:contain; }
    .ffsm-hph { display:grid;grid-template-columns:repeat(3,minmax(0,1fr));gap:5px; }
    .ffsm-metric { border:1px solid rgba(0,229,255,.2);border-radius:7px;padding:7px;text-align:center;background:rgba(0,0,0,.18); }
    .ffsm-metric-label { color:var(--ffsm-accent-soft);font-size:8px;font-weight:700; }
    .ffsm-metric-value { color:var(--lumiverse-text);font-size:13px;font-weight:800;margin-top:3px; }
    .ffsm-newgame { display:grid;gap:10px;padding:10px; }
    .ffsm-formgrid { display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:8px; }
    .ffsm-field { display:grid;gap:3px;min-width:0; }
    .ffsm-field label { color:var(--ffsm-accent-soft);font-size:9px; }
    .ffsm-budget { font-size:10px;color:var(--ffsm-accent-soft); }
    .ffsm-recovery-text { margin:6px 0 10px;line-height:1.5;font-size:13px; }
    .ffsm-recovery-muted { color:var(--lumiverse-text-muted, #9bb6c4);font-size:12px; }
    .ffsm-recovery-actions { display:flex;gap:8px;flex-wrap:wrap;margin:6px 0 4px; }
    .ffsm-btn-primary { background:rgba(0,229,255,.18)!important;border-color:rgba(0,229,255,.6)!important;color:#c9f6ff!important;font-weight:600; }
    .ffsm-recovery-details { margin-top:10px;font-size:12px;opacity:.8; }
    .ffsm-recovery-details pre { white-space:pre-wrap;word-break:break-word;margin:6px 0 0; }
    .ffsm-app.ffsm-dropping .ffsm-panel-content { outline:2px dashed rgba(0,229,255,.75);outline-offset:-4px;border-radius:10px; }
    .ffsm-app.ffsm-dropping .ffsm-panel-content::after { content:'Отпусти файл снапшота, чтобы загрузить его';position:absolute;inset:0;display:flex;align-items:center;justify-content:center;background:rgba(0,20,35,.72);color:#c9f6ff;font-size:15px;font-weight:600;z-index:40;pointer-events:none;border-radius:10px; }
    .ffsm-toast { position:absolute;bottom:14px;left:50%;transform:translateX(-50%);z-index:30;max-width:min(560px,80%);display:flex;align-items:flex-start;gap:8px;padding:8px 10px;border-radius:8px;font-size:12px;line-height:1.4;box-shadow:0 6px 20px rgba(0,0,0,.45);backdrop-filter:blur(4px); }
    .ffsm-toast-info { background:rgba(8,40,52,.95);border:1px solid rgba(0,229,255,.35);color:#c9f4ff; }
    .ffsm-toast-busy { background:rgba(8,40,52,.95);border:1px solid rgba(0,229,255,.35);color:#c9f4ff; }
    .ffsm-toast-ok { background:rgba(10,52,36,.95);border:1px solid rgba(80,220,150,.45);color:#b8f5d4; }
    .ffsm-toast-error { background:rgba(60,18,22,.96);border:1px solid rgba(255,110,110,.5);color:#ffd0d0; }
    .ffsm-toast-text { flex:1;min-width:0;overflow-wrap:anywhere; }
    .ffsm-toast-close { flex:0 0 auto;background:none;border:0;color:inherit;opacity:.7;cursor:pointer;font-size:15px;line-height:1;padding:0 2px; }
    .ffsm-toast-close:hover { opacity:1; }
    .ffsm-spinner { flex:0 0 auto;width:12px;height:12px;margin-top:1px;border:2px solid rgba(0,229,255,.25);border-top-color:#00e5ff;border-radius:50%;animation:ffsm-spin .8s linear infinite; }
    @keyframes ffsm-spin { to { transform:rotate(360deg); } }
    .ffsm-notice { padding:8px;border-radius:6px;background:rgba(255,211,106,.08);border:1px solid rgba(255,211,106,.25);color:#ffd36a;font-size:10px;line-height:1.4; }
    .ffsm-tree-search { position:sticky;top:0;z-index:2;background:#002b4c;padding-bottom:6px; }
    .ffsm-tree { max-height:70vh;overflow:auto;padding-right:3px; }
    .ffsm-tree details { margin:3px 0 0 6px;border-left:1px solid rgba(129,212,250,.15);padding-left:5px; }
    .ffsm-tree summary { cursor:pointer;color:var(--ffsm-accent-soft);font-size:10px;overflow-wrap:anywhere; }
    .ffsm-tree-leaf { display:grid;grid-template-columns:minmax(80px,32%) minmax(0,1fr);gap:6px;padding:3px 2px;border-top:1px dashed rgba(255,255,255,.06);font-size:9px; }
    .ffsm-tree-key { color:var(--ffsm-accent-soft);overflow-wrap:anywhere; }
    .ffsm-tree-val { color:var(--lumiverse-text);white-space:pre-wrap;overflow-wrap:anywhere; }
    .ffsm-diag { margin:0 10px 10px;border:1px solid rgba(255,255,255,.08);border-radius:6px;background:rgba(0,0,0,.12); }
    .ffsm-diag summary { cursor:pointer;padding:7px;color:var(--lumiverse-text-muted);font-size:9px; }
    .ffsm-diag pre { margin:0;padding:8px;max-height:220px;overflow:auto;font-size:8px;white-space:pre-wrap;word-break:break-word; }
    .ffsm-diagnostic-overlay {
      position:absolute;inset:10px;z-index:60;display:flex;align-items:stretch;justify-content:center;
      background:rgba(0,10,20,.78);backdrop-filter:blur(3px);border:1px solid var(--ffsm-border);
      border-radius:10px;padding:10px;box-sizing:border-box;pointer-events:auto;
    }
    .ffsm-diagnostic-panel {
      width:min(100%,980px);height:100%;min-height:0;display:flex;flex-direction:column;gap:8px;
      background:#001f36;border:1px solid rgba(0,229,255,.32);border-radius:8px;padding:10px;box-sizing:border-box;
      box-shadow:0 14px 40px rgba(0,0,0,.45);
    }
    .ffsm-diagnostic-head { display:flex;align-items:center;justify-content:space-between;gap:8px;flex-wrap:wrap; }
    .ffsm-diagnostic-title { color:var(--ffsm-accent);font-weight:800;font-size:13px; }
    .ffsm-diagnostic-actions { display:flex;gap:6px;flex-wrap:wrap; }
    .ffsm-diagnostic-text {
      flex:1 1 auto;min-height:0;width:100%;box-sizing:border-box;resize:none;
      border:1px solid rgba(129,212,250,.25);border-radius:6px;background:rgba(0,0,0,.32);
      color:var(--lumiverse-text);padding:9px;font:9px/1.35 ui-monospace,SFMono-Regular,Menlo,Consolas,monospace;
      white-space:pre;overflow:auto;
    }
    .ffsm-diagnostic-note { color:var(--lumiverse-text-muted);font-size:9px;line-height:1.35; }
    @media (max-width:560px) {
      .ffsm-app.open { height:46vh;min-height:0;max-height:550px; }
      .ffsm-grid2,.ffsm-grid3,.ffsm-formgrid { grid-template-columns:1fr; }
      .ffsm-head { flex-direction:column; }
      .ffsm-head-actions { justify-content:flex-start; }
      .ffsm-hph { grid-template-columns:repeat(2,minmax(0,1fr)); }
    }
  `);
    const actionMount = ctx.ui.mount('chat_actions');
    const panelMount = ctx.ui.mount('chat_composer_above');
    actionMount.style.display = 'contents';
    panelMount.style.display = 'contents';
    const toggle = make('button', 'ffsm-toolbar-btn');
    toggle.type = 'button';
    toggle.title = 'FF + MVU StatusMenu';
    toggle.setAttribute('aria-label', 'FF + MVU StatusMenu');
    toggle.setAttribute('aria-pressed', 'false');
    toggle.innerHTML = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><ellipse cx="12" cy="5" rx="7" ry="3"/><path d="M5 5v6c0 1.7 3.1 3 7 3s7-1.3 7-3V5"/><path d="M5 11v6c0 1.7 3.1 3 7 3s7-1.3 7-3v-6"/></svg>';
    actionMount.appendChild(toggle);
    const diagnosticsToggle = make('button', 'ffsm-toolbar-btn');
    diagnosticsToggle.type = 'button';
    diagnosticsToggle.title = 'FFMVU Diagnostic Snapshot';
    diagnosticsToggle.setAttribute('aria-label', 'FFMVU Diagnostic Snapshot');
    diagnosticsToggle.setAttribute('aria-pressed', 'false');
    diagnosticsToggle.innerHTML = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M8 2h8"/><path d="M9 2v3"/><path d="M15 2v3"/><rect x="5" y="5" width="14" height="15" rx="3"/><path d="M9 10h6"/><path d="M9 14h6"/></svg>';
    actionMount.appendChild(diagnosticsToggle);
    const app = make('div', 'ffsm-app');
    panelMount.appendChild(app);
    let activeChatId = null;
    let snapshot = null;
    let runtimeStatus = {};
    let enabled = false;
    let busy = false;
    let activeTab = 'overview';
    let selectedOwnerId = 'player';
    let variablesSearch = '';
    let notice = '';
    let noticeKind = 'info';
    let noticeTimer = null;
    /** Show a status line; success/info fade on their own, errors stay until dismissed. */
    function flash(text, kind = 'info') {
        notice = text;
        noticeKind = kind;
        if (noticeTimer)
            clearTimeout(noticeTimer);
        noticeTimer = null;
        if (kind === 'ok' || kind === 'info') {
            const delay = kind === 'ok' ? 2500 : 5000;
            const fade = () => {
                // Behind an open overlay nobody saw it yet.
                if (layerIsOpen(legacyShadow())) {
                    noticeTimer = setTimeout(fade, delay);
                    return;
                }
                if (notice === text) {
                    notice = '';
                    render();
                }
            };
            noticeTimer = setTimeout(fade, delay);
        }
        render();
    }
    function noticeElement() {
        const node = make('div', 'ffsm-toast ffsm-toast-' + noticeKind);
        if (noticeKind === 'busy')
            node.appendChild(make('span', 'ffsm-spinner'));
        node.appendChild(make('span', 'ffsm-toast-text', notice));
        if (noticeKind !== 'busy') {
            const close = make('button', 'ffsm-toast-close', '×');
            close.type = 'button';
            close.title = 'Скрыть';
            close.addEventListener('click', () => { notice = ''; render(); });
            node.appendChild(close);
        }
        return node;
    }
    let panelOpen = false;
    let stateRequestInFlight = false;
    /** Something changed while a request was running: ask once more after the reply. */
    let stateRequestStale = false;
    let stateRequestedAt = 0;
    let stateRetryMs = STATE_RETRY_MS;
    let statusRequestedAt = 0;
    let statusKnown = false;
    let lastStatusAt = '';
    let portableImportOpen = false;
    let portableImportText = '';
    let legacyImportOpen = false;
    let legacyImportText = '';
    let diagnosticsOpen = false;
    let diagnosticsBusy = false;
    let diagnosticReport = null;
    let diagnosticNotice = '';
    let snapshotExportBusy = false;
    let snapshotExportRequestId = null;
    let snapshotExportAction = null;
    let snapshotExportNotice = '';
    const PANEL_HEIGHT_KEY = 'ffmvu.statusmenu.panelHeight.v1';
    const DEFAULT_PANEL_HEIGHT = 550;
    let panelHeight = (() => {
        try {
            const stored = Number(window.localStorage.getItem(PANEL_HEIGHT_KEY));
            return Number.isFinite(stored) && stored > 0 ? stored : DEFAULT_PANEL_HEIGHT;
        }
        catch {
            return DEFAULT_PANEL_HEIGHT;
        }
    })();
    function clampPanelHeight(value) {
        const minimum = 280;
        // The panel grows upward from the composer; use its actual anchor.
        const anchorBottom = Number.parseFloat(window.getComputedStyle(app).bottom);
        const anchor = app.offsetParent instanceof HTMLElement
            ? app.offsetParent.getBoundingClientRect().top + app.offsetParent.clientHeight - (Number.isFinite(anchorBottom) ? anchorBottom : 0)
            : window.innerHeight - 110;
        const maximum = Math.max(1, Math.min(window.innerHeight - 16, anchor - 16));
        return Math.round(Math.min(maximum, Math.max(Math.min(minimum, maximum), value)));
    }
    function applyPanelHeight() {
        panelHeight = clampPanelHeight(panelHeight);
        app.style.height = panelHeight + 'px';
    }
    function persistPanelHeight() {
        try {
            window.localStorage.setItem(PANEL_HEIGHT_KEY, String(panelHeight));
        }
        catch { }
    }
    function resizeGrip() {
        const grip = make('div', 'ffsm-resize-grip');
        grip.title = 'Drag to resize FFMVU StatusMenu';
        grip.setAttribute('role', 'separator');
        grip.setAttribute('aria-orientation', 'horizontal');
        let dragging = false;
        let startY = 0;
        let startHeight = 0;
        const finish = () => {
            if (!dragging)
                return;
            dragging = false;
            grip.classList.remove('dragging');
            persistPanelHeight();
        };
        grip.addEventListener('pointerdown', event => {
            if (event.button !== 0)
                return;
            event.preventDefault();
            dragging = true;
            startY = event.clientY;
            startHeight = app.getBoundingClientRect().height || panelHeight;
            grip.classList.add('dragging');
            grip.setPointerCapture(event.pointerId);
        });
        grip.addEventListener('pointermove', event => {
            if (!dragging)
                return;
            panelHeight = clampPanelHeight(startHeight + (startY - event.clientY));
            applyPanelHeight();
        });
        grip.addEventListener('pointerup', finish);
        grip.addEventListener('pointercancel', finish);
        return grip;
    }
    const viewportResize = () => {
        if (panelOpen)
            applyPanelHeight();
    };
    window.addEventListener('resize', viewportResize);
    function syncPanelVisibility() {
        app.classList.toggle('open', panelOpen);
        toggle.classList.toggle('active', panelOpen);
        toggle.setAttribute('aria-pressed', String(panelOpen));
        diagnosticsToggle.classList.toggle('active', diagnosticsOpen);
        diagnosticsToggle.setAttribute('aria-pressed', String(diagnosticsOpen));
        if (panelOpen)
            applyPanelHeight();
    }
    toggle.addEventListener('click', () => {
        panelOpen = !panelOpen;
        syncPanelVisibility();
        if (panelOpen) {
            syncActiveChat();
            requestStatus();
            requestState();
        }
    });
    function requestDiagnostics() {
        diagnosticsBusy = true;
        diagnosticNotice = 'Collecting read-only runtime snapshot…';
        render();
        ctx.sendToBackend({ type: 'ffmvu_diagnostic_snapshot', chatId: activeChatId ?? '' });
    }
    function clearDiagnosticTrace() {
        diagnosticsBusy = true;
        diagnosticNotice = 'Clearing diagnostic trace…';
        render();
        ctx.sendToBackend({ type: 'ffmvu_diagnostic_clear_trace', chatId: activeChatId ?? '' });
    }
    diagnosticsToggle.addEventListener('click', () => {
        diagnosticsOpen = !diagnosticsOpen;
        if (diagnosticsOpen) {
            panelOpen = true;
            syncPanelVisibility();
            requestState();
            requestDiagnostics();
        }
        else {
            syncPanelVisibility();
            render();
        }
    });
    function activeState() {
        return snapshot?.ok && snapshot.initialized && snapshot.state ? snapshot.state : null;
    }
    function mutationDisabled() {
        return busy || snapshot?.generationPending === true || !snapshot?.headNodeId || !snapshot?.headStateHash || !enabled;
    }
    function requestState() {
        if (!activeChatId) {
            snapshot = null;
            stateRequestInFlight = false;
            render();
            return;
        }
        if (!panelOpen)
            return;
        if (stateRequestInFlight) {
            stateRequestStale = true;
            return;
        }
        stateRequestInFlight = true;
        stateRequestStale = false;
        stateRequestedAt = Date.now();
        ctx.sendToBackend({ type: 'ffmvu_gui_get_state', chatId: activeChatId });
    }
    function requestStatus() {
        statusRequestedAt = Date.now();
        ctx.sendToBackend({ type: 'ffmvu_get_status' });
    }
    /** Once a second: follow the host's chat and repeat whatever got lost on the way. */
    function watchConnection() {
        syncActiveChat();
        const now = Date.now();
        if (!statusKnown && now - statusRequestedAt > STATE_RETRY_MS)
            requestStatus();
        if (stateRequestInFlight && now - stateRequestedAt > stateRetryMs) {
            stateRetryMs = Math.min(stateRetryMs * 2, STATE_RETRY_MAX_MS);
            stateRequestInFlight = false;
            requestState();
            if (!snapshot)
                render();
        }
    }
    /** The socket is back: replies to anything sent before are never coming. */
    function onReconnected() {
        const interrupted = busy || rebaseBusy || snapshotExportBusy;
        busy = false;
        rebaseBusy = false;
        diagnosticsBusy = false;
        snapshotExportBusy = false;
        snapshotExportRequestId = null;
        snapshotExportAction = null;
        stateRequestInFlight = false;
        stateRetryMs = STATE_RETRY_MS;
        syncActiveChat();
        requestStatus();
        requestState();
        if (interrupted)
            flash('Связь с Lumiverse прерывалась. Проверь, применилось ли последнее действие.', 'error');
    }
    async function copyJson(value) {
        const text = JSON.stringify(value, null, 2);
        try {
            await navigator.clipboard.writeText(text);
            return true;
        }
        catch {
            const area = document.createElement('textarea');
            area.value = text;
            area.readOnly = true;
            area.style.position = 'fixed';
            area.style.left = '-10000px';
            area.style.top = '0';
            document.body.appendChild(area);
            area.focus();
            area.select();
            try {
                return document.execCommand('copy');
            }
            catch {
                return false;
            }
            finally {
                area.remove();
            }
        }
    }
    function downloadPortableSnapshot(value) {
        const json = JSON.stringify(value, null, 2);
        const blobUrl = URL.createObjectURL(new Blob([json], { type: 'application/json' }));
        const link = document.createElement('a');
        link.href = blobUrl;
        link.download = snapshotFileName(value);
        document.body.appendChild(link);
        link.click();
        link.remove();
        setTimeout(() => URL.revokeObjectURL(blobUrl), 0);
    }
    function requestPortableSnapshot(action) {
        if (!activeChatId ||
            !snapshot?.ok ||
            !snapshot.initialized ||
            !snapshot.headNodeId ||
            !snapshot.headStateHash ||
            snapshot.generationPending ||
            snapshotExportBusy)
            return;
        const id = requestId('snapshot');
        snapshotExportBusy = true;
        snapshotExportRequestId = id;
        snapshotExportAction = action;
        snapshotExportNotice = '';
        flash(action === 'copy' ? 'Готовлю снапшот…' : 'Готовлю файл снапшота…', 'busy');
        ctx.sendToBackend({
            type: 'ffmvu_export_snapshot',
            chatId: activeChatId,
            expectedHeadNodeId: snapshot.headNodeId,
            expectedHeadStateHash: snapshot.headStateHash,
            requestId: id,
        });
    }
    function requestSnapshotRestoreText(text) {
        if (!activeChatId ||
            busy ||
            !snapshot?.ok ||
            !snapshot.initialized ||
            !snapshot.headNodeId ||
            !snapshot.headStateHash ||
            snapshot.generationPending)
            return;
        const parsed = parseSnapshotText(text);
        if (!parsed.ok) {
            flash(parsed.reason, 'error');
            return;
        }
        const portable = parsed.snapshot;
        const confirmed = window.confirm('Заменить текущее состояние этим снапшотом?\n\n' + describeSnapshot(portable) + '\n\n' +
            'Сообщения и свайпы чата не меняются. Дальше игра пойдёт от состояния из снапшота. ' +
            'Текущее состояние лучше сначала выгрузить («Download JSON»), если оно ещё нужно.');
        if (!confirmed)
            return;
        busy = true;
        flash('Проверяю снапшот и привязываю его к переписке…', 'busy');
        ctx.sendToBackend({
            type: 'ffmvu_import_snapshot',
            mode: 'replace-current',
            chatId: activeChatId,
            expectedHeadNodeId: snapshot.headNodeId,
            expectedHeadStateHash: snapshot.headStateHash,
            requestId: requestId('snapshot_restore'),
            snapshot: portable,
        });
    }
    /** Start a fresh chat from a snapshot (the chat has no FFMVU state yet). */
    function importSnapshotIntoNewChat(text) {
        if (!activeChatId || busy)
            return;
        if (!enabled) {
            flash('Мост выключен. Включи его (Arm), чтобы загрузить снапшот.', 'error');
            return;
        }
        const parsed = parseSnapshotText(text);
        if (!parsed.ok) {
            flash(parsed.reason, 'error');
            render();
            return;
        }
        if (!window.confirm('Начать этот чат со снапшота?\n\n' + describeSnapshot(parsed.snapshot)))
            return;
        busy = true;
        flash('Проверяю и загружаю снапшот…', 'busy');
        ctx.sendToBackend({
            type: 'ffmvu_import_snapshot',
            chatId: activeChatId,
            requestId: requestId('snapshot_import'),
            snapshot: parsed.snapshot,
        });
    }
    /** One entry point for files dropped on the panel. */
    function importSnapshotFromAnywhere(text) {
        if (snapshot?.ok && snapshot.initialized)
            requestSnapshotRestoreText(text);
        else if (snapshot?.ok && snapshot.initialized === false)
            importSnapshotIntoNewChat(text);
        else
            flash('Сначала восстанови состояние чата (кнопка на экране FFMVU), потом загружай снапшот.', 'error');
    }
    // The panel lives inside the host's input area, which uploads any dropped
    // file to the chat databank. A snapshot must never end up there.
    app.addEventListener('dragenter', event => event.stopPropagation());
    app.addEventListener('dragover', event => {
        if (!event.dataTransfer || !Array.from(event.dataTransfer.types).includes('Files'))
            return;
        event.preventDefault();
        event.stopPropagation();
        event.dataTransfer.dropEffect = 'copy';
        app.classList.add('ffsm-dropping');
    });
    app.addEventListener('dragleave', event => {
        if (event.target === app || !app.contains(event.relatedTarget))
            app.classList.remove('ffsm-dropping');
    });
    app.addEventListener('drop', event => {
        app.classList.remove('ffsm-dropping');
        const file = event.dataTransfer?.files?.[0];
        if (!file)
            return;
        event.preventDefault();
        event.stopPropagation();
        if (!/\.json$/i.test(file.name) && file.type !== 'application/json') {
            flash('Перетащи файл снапшота .json.', 'error');
            return;
        }
        void file.text().then(importSnapshotFromAnywhere).catch(error => flash('Не удалось прочитать файл: ' + String(error), 'error'));
    });
    function sendIntent(intent) {
        if (!activeChatId || !snapshot?.headNodeId || !snapshot.headStateHash || mutationDisabled())
            return;
        busy = true;
        flash((INTENT_LABELS[intent.type] ?? 'Применяю изменение') + '…', 'busy');
        ctx.sendToBackend({
            type: 'ffmvu_gui_intent',
            chatId: activeChatId,
            expectedHeadNodeId: snapshot.headNodeId,
            expectedHeadStateHash: snapshot.headStateHash,
            requestId: requestId('gui'),
            intent,
        });
    }
    function card(title) {
        const node = make('div', 'ffsm-card');
        node.appendChild(make('div', 'ffsm-card-title', title));
        return node;
    }
    function renderHeader(shell) {
        const head = make('div', 'ffsm-head');
        const copy = make('div');
        copy.append(make('div', 'ffsm-head-title', 'FF + MVU · Native StatusMenu'), make('div', 'ffsm-head-sub', activeChatId ? 'Active chat: ' + activeChatId : 'No active chat'));
        const actions = make('div', 'ffsm-head-actions');
        const arm = make('button', 'ffsm-btn', enabled ? 'Disarm' : 'Arm');
        arm.addEventListener('click', () => {
            arm.disabled = true;
            ctx.sendToBackend({ type: 'ffmvu_set_enabled', enabled: !enabled });
        });
        const refresh = make('button', 'ffsm-btn', 'Refresh');
        refresh.disabled = !activeChatId;
        refresh.addEventListener('click', requestState);
        actions.append(arm, refresh);
        head.append(copy, actions);
        shell.appendChild(head);
        const status = make('div', 'ffsm-statusline');
        const bridge = make('span', enabled ? 'ok' : 'warn', enabled ? 'Bridge armed' : 'Bridge disarmed');
        const healthText = snapshot?.ok === false ? (snapshot.headHealth ?? 'unresolved') : snapshot?.initialized ? 'Head ready' : 'State not initialized';
        const health = make('span', snapshot?.ok === false ? 'bad' : snapshot?.initialized ? 'ok' : 'warn', healthText);
        const pending = make('span', snapshot?.generationPending ? 'warn' : '', snapshot?.generationPending ? 'Generation in flight' : 'No generation in flight');
        status.append(bridge, health, pending);
        if (snapshot?.variantId)
            status.appendChild(make('span', '', 'Variant ' + snapshot.variantId));
        shell.appendChild(status);
        if (notice)
            shell.appendChild(noticeElement());
    }
    function field(label, input) {
        const wrap = make('div', 'ffsm-field');
        wrap.append(make('label', '', label), input);
        return wrap;
    }
    function textInput(value, type = 'text') {
        const input = make('input', 'ffsm-input');
        input.type = type;
        input.value = value;
        return input;
    }
    function renderNewGame() {
        const content = make('div', 'ffsm-newgame');
        const intro = card('New Game · GameStart v1.4');
        intro.appendChild(make('div', 'ffsm-head-sub', 'Core attributes: STR/AGI/CON/INT/WIS start at 5 and share up to 50 distributable points. Charisma is separate: 80–100.'));
        content.appendChild(intro);
        const portableCard = card('Continue from Portable Snapshot');
        portableCard.appendChild(make('div', 'ffsm-head-sub', 'Native FFMVU fork import. Paste or choose an FFMVU-Portable-Snapshot-v1 JSON exported from another chat. State hash, snapshot hash, and exact next MODEL_STATE projection are verified before initialization. Messages already present in this fresh chat are kept visible but excluded from model history after the import boundary.'));
        const portableToggle = make('button', 'ffsm-btn', portableImportOpen ? 'Hide Portable Import' : 'Import Portable Snapshot');
        portableToggle.type = 'button';
        portableToggle.style.marginTop = '8px';
        portableToggle.disabled = busy;
        portableToggle.addEventListener('click', () => {
            portableImportOpen = !portableImportOpen;
            if (portableImportOpen)
                legacyImportOpen = false;
            render();
        });
        portableCard.appendChild(portableToggle);
        if (portableImportOpen) {
            const fileInput = make('input', 'ffsm-input');
            fileInput.type = 'file';
            fileInput.accept = '.json,application/json';
            fileInput.style.marginTop = '8px';
            fileInput.disabled = busy;
            fileInput.addEventListener('change', () => {
                const file = fileInput.files?.[0];
                if (!file)
                    return;
                void file.text().then(value => {
                    portableImportText = value;
                    importSnapshotIntoNewChat(value);
                }).catch(error => flash('Не удалось прочитать файл: ' + String(error), 'error'));
            });
            const portableText = make('textarea', 'ffsm-textarea');
            portableText.placeholder = '{ "format": "FFMVU-Portable-Snapshot-v1", ... }';
            portableText.value = portableImportText;
            portableText.style.minHeight = '150px';
            portableText.style.marginTop = '8px';
            portableText.addEventListener('input', () => { portableImportText = portableText.value; });
            const importPortableButton = make('button', 'ffsm-btn', 'Import Portable Snapshot');
            importPortableButton.type = 'button';
            importPortableButton.style.width = '100%';
            importPortableButton.style.marginTop = '8px';
            importPortableButton.disabled = !enabled || busy;
            importPortableButton.addEventListener('click', () => {
                if (!activeChatId || busy || !enabled)
                    return;
                portableImportText = portableText.value;
                importSnapshotIntoNewChat(portableText.value);
            });
            portableCard.append(fileInput, portableText, importPortableButton);
        }
        content.appendChild(portableCard);
        const importCard = card('Continue Existing FF+MVU Save');
        importCard.appendChild(make('div', 'ffsm-head-sub', 'Tier-1 legacy import. Paste the wrapper containing stat_data and, when available, ff_mvu_prompt_view + ff_mvu_snapshot_meta. The current Lumiverse transcript through its last message is treated as already represented by this snapshot.'));
        const importToggle = make('button', 'ffsm-btn', legacyImportOpen ? 'Hide Legacy Import' : 'Import Legacy Save');
        importToggle.type = 'button';
        importToggle.style.marginTop = '8px';
        importToggle.disabled = busy;
        importToggle.addEventListener('click', () => {
            legacyImportOpen = !legacyImportOpen;
            if (legacyImportOpen)
                portableImportOpen = false;
            render();
        });
        importCard.appendChild(importToggle);
        if (legacyImportOpen) {
            const legacyText = make('textarea', 'ffsm-textarea');
            legacyText.placeholder = '{ "stat_data": { ... }, "ff_mvu_prompt_view": { ... }, "ff_mvu_snapshot_meta": { ... } }';
            legacyText.value = legacyImportText;
            legacyText.style.minHeight = '150px';
            legacyText.addEventListener('input', () => { legacyImportText = legacyText.value; });
            const importButton = make('button', 'ffsm-btn', 'Import as Legacy Base');
            importButton.type = 'button';
            importButton.style.width = '100%';
            importButton.style.marginTop = '8px';
            importButton.disabled = !enabled || busy;
            importButton.addEventListener('click', () => {
                if (!activeChatId || busy || !enabled)
                    return;
                let legacy;
                try {
                    legacy = JSON.parse(legacyText.value);
                }
                catch (error) {
                    notice = 'Legacy JSON parse failed: ' + String(error);
                    render();
                    return;
                }
                legacyImportText = legacyText.value;
                busy = true;
                notice = 'Importing authoritative legacy state…';
                render();
                ctx.sendToBackend({
                    type: 'ffmvu_import_legacy',
                    chatId: activeChatId,
                    requestId: requestId('legacy'),
                    legacy,
                });
            });
            importCard.append(legacyText, importButton);
        }
        content.appendChild(importCard);
        const form = document.createElement('form');
        form.className = 'ffsm-card';
        const grid = make('div', 'ffsm-formgrid');
        const date = textInput('304 год после падения Империи, 23 июня');
        const weekday = document.createElement('select');
        weekday.className = 'ffsm-input';
        for (const [index, day] of ['понедельник', 'вторник', 'среда', 'четверг', 'пятница', 'суббота', 'воскресенье'].entries()) {
            const option = document.createElement('option');
            option.value = String(index);
            option.textContent = day;
            weekday.appendChild(option);
        }
        const time = textInput('08:00');
        const weather = textInput('Clear');
        const location = textInput('Unspecified');
        const name = textInput('{{user}}');
        const age = textInput('18');
        const gender = textInput('Male');
        const race = textInput('Human');
        const occupation = textInput('Adventurer');
        const level = textInput('1', 'number');
        level.min = '1';
        level.max = '140';
        const exp = textInput('0', 'number');
        exp.min = '0';
        const core = textInput('0', 'number');
        core.min = '0';
        const charisma = textInput('85', 'number');
        charisma.min = '80';
        charisma.max = '100';
        grid.append(field('Date', date), field('Weekday', weekday), field('Time', time), field('Weather', weather), field('Location', location), field('Name', name), field('Age', age), field('Gender', gender), field('Race', race), field('Occupation', occupation), field('Level', level), field('EXP', exp), field('Core points', core), field('Charisma (80–100)', charisma));
        form.appendChild(grid);
        const statsCard = make('div', 'ffsm-card');
        statsCard.style.marginTop = '9px';
        statsCard.appendChild(make('div', 'ffsm-card-title', 'Core Attributes'));
        const statsGrid = make('div', 'ffsm-formgrid');
        const statInputs = {};
        for (const [key, label] of [['str', 'Strength'], ['agi', 'Agility'], ['con', 'Constitution'], ['int', 'Intelligence'], ['wis', 'Wisdom']]) {
            const input = textInput('5', 'number');
            input.min = '5';
            input.step = '1';
            statInputs[key] = input;
            statsGrid.appendChild(field(label, input));
        }
        const budget = make('div', 'ffsm-budget');
        const refreshBudget = () => {
            const values = {
                str: Number(statInputs.str.value), agi: Number(statInputs.agi.value), con: Number(statInputs.con.value),
                int: Number(statInputs.int.value), wis: Number(statInputs.wis.value),
            };
            const result = statusCoreBudget(values);
            budget.textContent = 'Spent: ' + result.spent + ' / 50 · Remaining: ' + result.remaining;
            budget.style.color = result.valid ? '' : '#ff8a80';
        };
        for (const input of Object.values(statInputs))
            input.addEventListener('input', refreshBudget);
        refreshBudget();
        statsCard.append(statsGrid, budget);
        form.appendChild(statsCard);
        const weapon = make('textarea', 'ffsm-textarea');
        weapon.placeholder = 'Optional starting weapon preference…';
        const weaponField = field('Optional Starting Weapon', weapon);
        weaponField.style.marginTop = '9px';
        form.appendChild(weaponField);
        const submit = make('button', 'ffsm-btn', 'Confirm & Start Journey');
        submit.type = 'submit';
        submit.style.width = '100%';
        submit.style.marginTop = '10px';
        submit.disabled = !enabled || busy;
        form.appendChild(submit);
        form.addEventListener('submit', event => {
            event.preventDefault();
            if (!activeChatId || busy || !enabled)
                return;
            const statValues = {
                str: Number(statInputs.str.value), agi: Number(statInputs.agi.value), con: Number(statInputs.con.value),
                int: Number(statInputs.int.value), wis: Number(statInputs.wis.value),
            };
            const budgetResult = statusCoreBudget(statValues);
            if (!budgetResult.valid) {
                notice = 'Core attribute budget is invalid.';
                render();
                return;
            }
            busy = true;
            notice = 'Creating authoritative GameStart state…';
            render();
            ctx.sendToBackend({
                type: 'ffmvu_start_new_game',
                chatId: activeChatId,
                requestId: requestId('newgame'),
                gameStart: {
                    date: date.value.trim() || 'Day 1',
                    weekday: Number(weekday.value) || 0,
                    time: time.value.trim() || '08:00',
                    weather: weather.value.trim() || 'Clear',
                    location: location.value.trim() || 'Unspecified',
                    name: name.value.trim() || '{{user}}',
                    age: age.value.trim() || '18',
                    gender: gender.value.trim() || 'Male',
                    race: race.value.trim() || 'Human',
                    occupation: occupation.value.trim() || 'Adventurer',
                    charisma: Number(charisma.value),
                    level: Number(level.value),
                    exp: Number(exp.value),
                    core: Number(core.value),
                    weaponRequest: weapon.value.trim(),
                    stats: statValues,
                },
            });
        });
        content.appendChild(form);
        return content;
    }
    const HEAD_HEALTH_TEXT = {
        diverged_history: 'Запись о состоянии последнего ответа повреждена: она не сходится сама с собой.',
        unreconciled: 'Последний ответ не смог записать своё состояние: запись прервалась или модель выдала противоречивый патч.',
        stopped_uncommitted: 'Последний ответ остановили до того, как состояние успело записаться. Перегенерируй или удали его — либо восстанови состояние ниже.',
        failed_patch: 'Последний ход не смог обновить состояние.',
        store_error: 'Не удалось прочитать сохранённое состояние.',
    };
    let rebaseArmed = false;
    let rebaseBusy = false;
    function renderRecovery(current) {
        const box = make('div', 'ffsm-content');
        const panel = card('У последнего ответа нет целого состояния');
        const health = String(current.headHealth ?? '');
        panel.appendChild(make('p', 'ffsm-recovery-text', HEAD_HEALTH_TEXT[health] ?? 'FFMVU не может определить актуальное состояние для текущей переписки.'));
        panel.appendChild(make('p', 'ffsm-recovery-text ffsm-recovery-muted', 'Пока это не исправлено, FFMVU не даёт генерировать ответы, чтобы не испортить данные. Восстановление возьмёт состояние последнего ответа, для которого оно известно, и привяжет его к переписке как есть. Сообщения не меняются, старые записи остаются в хранилище.'));
        const actions = make('div', 'ffsm-recovery-actions');
        const rebase = make('button', 'ffsm-btn ffsm-btn-primary', rebaseBusy ? 'Восстанавливаю…' : rebaseArmed ? 'Точно? Нажми ещё раз' : 'Продолжить с последнего известного состояния');
        rebase.disabled = rebaseBusy || !enabled || current.generationPending === true;
        if (!enabled)
            rebase.title = 'Сначала включи мост (Arm).';
        rebase.addEventListener('click', () => {
            if (!rebaseArmed) {
                rebaseArmed = true;
                render();
                setTimeout(() => { if (rebaseArmed && !rebaseBusy) {
                    rebaseArmed = false;
                    render();
                } }, 5000);
                return;
            }
            rebaseArmed = false;
            rebaseBusy = true;
            render();
            ctx.sendToBackend({ type: 'ffmvu_rebase_to_transcript', chatId: activeChatId ?? '' });
        });
        const retry = make('button', 'ffsm-btn', 'Обновить');
        retry.addEventListener('click', requestState);
        actions.append(rebase, retry);
        panel.appendChild(actions);
        if (current.reason) {
            const details = make('details', 'ffsm-recovery-details');
            details.appendChild(make('summary', '', 'Технические детали'));
            details.appendChild(make('pre', '', String(current.reason)));
            panel.appendChild(details);
        }
        box.appendChild(panel);
        return box;
    }
    function renderBody(shell) {
        if (!activeChatId) {
            shell.appendChild(make('div', 'ffsm-empty', 'Open a chat to use FFMVU StatusMenu.'));
            return;
        }
        if (!snapshot) {
            shell.appendChild(make('div', 'ffsm-empty', stateRetryMs > STATE_RETRY_MS ? 'Расширение не отвечает. Повторяю запрос…' : 'Loading branch state…'));
            return;
        }
        if (snapshot.ok === false) {
            shell.appendChild(renderRecovery(snapshot));
            return;
        }
        if (snapshot.initialized === false) {
            shell.appendChild(renderNewGame());
            return;
        }
        const state = activeState();
        if (!state) {
            shell.appendChild(make('div', 'ffsm-empty', 'State payload missing.'));
            return;
        }
    }
    function renderDiagnostics(shell) {
        const details = make('details', 'ffsm-diag');
        details.appendChild(make('summary', '', 'Diagnostics · ' + String(runtimeStatus.phase ?? 'idle')));
        const pre = make('pre');
        pre.textContent = JSON.stringify(runtimeStatus, null, 2);
        details.appendChild(pre);
        shell.appendChild(details);
    }
    function renderDiagnosticOverlay() {
        const overlay = make('div', 'ffsm-diagnostic-overlay');
        const panel = make('div', 'ffsm-diagnostic-panel');
        const head = make('div', 'ffsm-diagnostic-head');
        const title = make('div', 'ffsm-diagnostic-title', 'FFMVU · Diagnostic Snapshot');
        const actions = make('div', 'ffsm-diagnostic-actions');
        const refresh = make('button', 'ffsm-btn', diagnosticsBusy ? 'Collecting…' : 'Snapshot');
        refresh.disabled = diagnosticsBusy;
        refresh.addEventListener('click', requestDiagnostics);
        const clear = make('button', 'ffsm-btn', 'Clear Trace');
        clear.disabled = diagnosticsBusy;
        clear.title = 'Clears only the in-memory diagnostic event trace. It does not touch FFMVU state.';
        clear.addEventListener('click', clearDiagnosticTrace);
        const copy = make('button', 'ffsm-btn', 'Copy');
        copy.disabled = diagnosticsBusy || !diagnosticReport;
        const close = make('button', 'ffsm-btn', 'Close');
        close.addEventListener('click', () => {
            diagnosticsOpen = false;
            syncPanelVisibility();
            render();
        });
        const text = make('textarea', 'ffsm-diagnostic-text');
        text.readOnly = true;
        text.spellcheck = false;
        text.value = diagnosticReport
            ? JSON.stringify(diagnosticReport, null, 2)
            : diagnosticsBusy ? 'Collecting diagnostic snapshot…' : 'No snapshot collected yet.';
        copy.addEventListener('click', async () => {
            if (!diagnosticReport)
                return;
            const value = JSON.stringify(diagnosticReport, null, 2);
            try {
                await navigator.clipboard.writeText(value);
                diagnosticNotice = 'Diagnostic report copied to clipboard.';
            }
            catch {
                text.focus();
                text.select();
                try {
                    document.execCommand('copy');
                    diagnosticNotice = 'Diagnostic report copied to clipboard.';
                }
                catch {
                    diagnosticNotice = 'Clipboard API failed. Select the report manually and copy it.';
                }
            }
            render();
        });
        actions.append(refresh, clear, copy, close);
        head.append(title, actions);
        panel.appendChild(head);
        panel.appendChild(make('div', 'ffsm-diagnostic-note', diagnosticNotice || 'Read-only snapshot: lifecycle trace, transcript hashes, semantic/store heads, active variant/attempt lineage, projection binding, and Scene.HPH shape. No state values are edited.'));
        panel.appendChild(text);
        overlay.appendChild(panel);
        return overlay;
    }
    // The StatusMenu is rebuilt from scratch on every state refresh. Remember
    // what the user had expanded/collapsed and where each tab was scrolled, so a
    // save or a background refresh never throws them back to the top.
    const viewMemory = {
        open: new Map(),
        listHidden: new Map(),
        scroll: new Map(),
    };
    function legacyShadow() {
        return app.querySelector('.ffsm-legacy-host')?.shadowRoot ?? null;
    }
    function captureView() {
        const shadow = legacyShadow();
        if (!shadow)
            return;
        shadow.querySelectorAll('details[data-ui-key]').forEach(details => {
            const key = details.dataset.uiKey;
            // Search force-opens matches; never let that leak into remembered state.
            if (key.startsWith('ve:') && variablesSearch.trim())
                return;
            viewMemory.open.set(key, details.open);
        });
        shadow.querySelectorAll('.list-collapse-header').forEach((header, index) => {
            const body = header.nextElementSibling;
            if (body)
                viewMemory.listHidden.set(String(index), body.style.display === 'none');
        });
        shadow.querySelectorAll('.tab-content[id], [data-scroll-key]').forEach(element => {
            viewMemory.scroll.set(element.dataset.scrollKey ?? element.id, element.scrollTop);
        });
    }
    function restoreView() {
        const shadow = legacyShadow();
        if (!shadow)
            return;
        shadow.querySelectorAll('details[data-ui-key]').forEach(details => {
            const key = details.dataset.uiKey;
            if (key.startsWith('ve:') && variablesSearch.trim())
                return;
            const remembered = viewMemory.open.get(key);
            if (remembered !== undefined)
                details.open = remembered;
        });
        shadow.querySelectorAll('.list-collapse-header').forEach((header, index) => {
            const hidden = viewMemory.listHidden.get(String(index));
            const body = header.nextElementSibling;
            if (hidden === undefined || !body)
                return;
            body.style.display = hidden ? 'none' : '';
            const arrow = header.querySelector('.list-collapse-arrow');
            if (arrow)
                arrow.textContent = hidden ? '▶' : '▼';
        });
        const applyScroll = () => shadow.querySelectorAll('.tab-content[id], [data-scroll-key]').forEach(element => {
            const top = viewMemory.scroll.get(element.dataset.scrollKey ?? element.id);
            if (top)
                element.scrollTop = top;
        });
        applyScroll();
        requestAnimationFrame(applyScroll);
    }
    /**
     * Once a chat is initialized the legacy StatusMenu replaced the whole shell,
     * so there was no way to see whether a generation is running, refresh, or
     * arm/disarm the bridge (a disarmed chat could not be re-armed from the UI).
     * Put those controls at the right end of the tab row.
     */
    function decorateTabRow() {
        const nav = legacyShadow()?.querySelector('.tab-nav');
        if (!nav)
            return;
        const bar = document.createElement('div');
        bar.className = 'ffsm-tabbar-controls';
        bar.style.cssText = 'margin-left:auto;display:flex;align-items:center;gap:6px;padding:0 10px;flex:0 0 auto;font-size:12px;';
        const chip = (text, title, tone) => {
            const element = document.createElement('button');
            element.type = 'button';
            element.textContent = text;
            element.title = title;
            const colors = {
                ok: 'border-color:rgba(80,220,150,.45);color:#9ff0c6;',
                warn: 'border-color:rgba(255,190,90,.5);color:#ffd59a;',
                busy: 'border-color:rgba(0,229,255,.5);color:#9be9ff;',
                plain: 'border-color:rgba(0,229,255,.28);color:#81d4fa;',
            }[tone];
            element.style.cssText = 'background:rgba(0,0,0,.18);border:1px solid;border-radius:999px;padding:3px 10px;cursor:pointer;font:inherit;line-height:1.2;white-space:nowrap;' + colors;
            return element;
        };
        if (snapshot?.generationPending) {
            const pending = chip('● Генерация…', 'Модель пишет ответ. Правки состояния станут доступны после него.', 'busy');
            pending.style.cursor = 'default';
            pending.disabled = true;
            bar.appendChild(pending);
        }
        const untracked = snapshot?.generationPending ? 0 : snapshot?.untrackedReplies ?? 0;
        if (untracked) {
            const gap = chip('Без стейта: ' + untracked, 'Последние ответы (' + untracked + ') написаны без FFMVU и своего состояния не имеют. Показано состояние последнего ответа, у которого оно есть; следующий ход продолжит с него.', 'warn');
            gap.style.cursor = 'default';
            bar.appendChild(gap);
        }
        const bridge = chip(enabled ? 'FFMVU вкл' : 'FFMVU выкл', enabled ? 'Мост включён: ходы обновляют состояние. Нажми, чтобы выключить.' : 'Мост выключен: ходы не меняют состояние, правки недоступны. Нажми, чтобы включить.', enabled ? 'ok' : 'warn');
        bridge.addEventListener('click', () => {
            bridge.disabled = true;
            ctx.sendToBackend({ type: 'ffmvu_set_enabled', enabled: !enabled });
        });
        const refresh = chip('⟳', 'Обновить состояние', 'plain');
        refresh.addEventListener('click', () => { requestState(); });
        bar.append(bridge, refresh);
        nav.appendChild(bar);
    }
    function resetViewMemory() {
        viewMemory.open.clear();
        viewMemory.listHidden.clear();
        viewMemory.scroll.clear();
    }
    /** An open overlay (details, an edit being typed, the wearer picker) survives a refresh; the panel catches up when it closes. */
    let renderPending = false;
    const layerClosedUnsub = onLayerClosed(() => { if (renderPending)
        render(); });
    function render(force = false) {
        if (!force && layerIsOpen(legacyShadow())) {
            renderPending = true;
            return;
        }
        renderPending = false;
        captureView();
        app.replaceChildren();
        const frame = make('div', 'ffsm-panel-frame');
        const content = make('div', 'ffsm-panel-content');
        frame.append(resizeGrip(), content);
        const state = activeState();
        if (state && snapshot?.ok && snapshot.initialized) {
            if (notice)
                content.appendChild(noticeElement());
            content.appendChild(renderLegacyStatusMenu({
                state,
                currentState: activeState,
                chatId: activeChatId,
                activeTab,
                selectedOwnerId,
                mutationDisabled: mutationDisabled(),
                onTab: tab => { activeTab = tab; },
                onOwner: ownerId => { selectedOwnerId = ownerId; },
                variablesSearch,
                onVariablesSearch: value => { variablesSearch = value; },
                snapshotExportDisabled: busy || snapshotExportBusy || snapshot.generationPending === true || !snapshot.headNodeId || !snapshot.headStateHash,
                snapshotExportBusy,
                snapshotExportNotice,
                onSnapshotExport: requestPortableSnapshot,
                snapshotRestoreDisabled: busy || snapshot.generationPending === true || !snapshot.headNodeId || !snapshot.headStateHash,
                snapshotRestoreBusy: busy && snapshotExportNotice.startsWith('Verifying snapshot'),
                onSnapshotRestoreText: requestSnapshotRestoreText,
                onIntent: sendIntent,
                onUnsupported: message => flash(message, 'error'),
            }));
        }
        else {
            const shell = make('div', 'ffsm-shell');
            renderHeader(shell);
            renderBody(shell);
            renderDiagnostics(shell);
            content.appendChild(shell);
        }
        app.appendChild(frame);
        decorateTabRow();
        if (diagnosticsOpen)
            app.appendChild(renderDiagnosticOverlay());
        applyPanelHeight();
        syncPanelVisibility();
        restoreView();
    }
    const backendUnsub = ctx.onBackendMessage((payload) => {
        if (payload?.type === 'ffmvu_status') {
            statusKnown = true;
            runtimeStatus = payload.status ?? {};
            if (typeof payload.status?.enabled === 'boolean')
                enabled = payload.status.enabled;
            const phase = String(payload.status?.phase ?? '');
            // Asking for the status replays the last event; react to each event once.
            const at = String(payload.status?.at ?? '');
            const replayed = at !== '' && at === lastStatusAt;
            lastStatusAt = at || lastStatusAt;
            const forActiveChat = !replayed && payload.status?.chatId === activeChatId;
            if (forActiveChat && [
                'commit_complete', 'swipe_navigated', 'gui_commit_complete', 'new_game_complete', 'legacy_import_complete',
                'schema_auto_migrated', 'continue_commit_complete', 'no_patch', 'stopped_durable',
                'failed_patch', 'model_commit_conflict', 'unreconciled', 'transcript_changed',
                'fork_state_adopted', 'fork_state_unavailable', 'rebase_complete', 'snapshot_restore_complete',
                // A frozen attempt means a generation is running: refresh so edits lock and the chip shows.
                'frozen', 'generation_error', 'commit_error', 'stopped', 'stopped_unreconciled',
                'swipe_navigation_unreconciled', 'gui_committed_unbound',
            ].includes(phase))
                requestState();
            const message = forActiveChat ? statusMessage(payload.status ?? {}) : null;
            if (message)
                flash(message.text, message.kind);
            else
                render();
            return;
        }
        if (payload?.type === 'ffmvu_diagnostic_snapshot_result') {
            if (payload.chatId && payload.chatId !== activeChatId)
                return;
            diagnosticsBusy = false;
            if (payload.ok) {
                diagnosticReport = payload.report ?? {};
                diagnosticNotice = 'Snapshot collected. Reproduce the failure after Clear Trace, then press Snapshot again for the cleanest report.';
            }
            else {
                diagnosticReport = {
                    format: 'FFMVU-Diagnostic-Snapshot-Error',
                    reason: String(payload.reason ?? 'Diagnostic snapshot failed'),
                    detail: payload.detail ?? null,
                };
                diagnosticNotice = 'Diagnostic collection itself failed; the error report is shown below.';
            }
            diagnosticsOpen = true;
            panelOpen = true;
            render();
            return;
        }
        if (payload?.type === 'ffmvu_rebase_result') {
            if (payload.chatId && payload.chatId !== activeChatId)
                return;
            rebaseBusy = false;
            rebaseArmed = false;
            if (!payload.ok)
                flash(humanReason(payload.reason), 'error');
            requestState();
            return;
        }
        if (payload?.type === 'ffmvu_diagnostic_trace_cleared') {
            if (payload.chatId && payload.chatId !== activeChatId)
                return;
            diagnosticsBusy = false;
            diagnosticReport = null;
            diagnosticNotice = 'Trace cleared. Reproduce the problem now, then press Snapshot.';
            diagnosticsOpen = true;
            panelOpen = true;
            render();
            return;
        }
        if (payload?.type === 'ffmvu_snapshot_export_result') {
            if (payload.chatId && payload.chatId !== activeChatId)
                return;
            if (snapshotExportRequestId && payload.requestId !== snapshotExportRequestId)
                return;
            const action = snapshotExportAction;
            snapshotExportBusy = false;
            snapshotExportRequestId = null;
            snapshotExportAction = null;
            snapshotExportNotice = '';
            if (!payload.ok || !payload.snapshot) {
                flash(humanReason(payload.reason ?? 'Не удалось выгрузить снапшот.'), 'error');
                requestState();
                return;
            }
            const portable = payload.snapshot;
            if (action === 'download') {
                downloadPortableSnapshot(portable);
                flash('Снапшот сохранён: ' + snapshotFileName(portable), 'ok');
                return;
            }
            void copyJson(portable).then(ok => {
                if (ok)
                    flash('Снапшот скопирован в буфер обмена · ход ' + String(portable.source?.turn ?? '—') + '.', 'ok');
                else
                    flash('Не удалось скопировать в буфер обмена. Используй «Download JSON».', 'error');
            });
            return;
        }
        if (payload?.type === 'ffmvu_gui_state') {
            if (payload.chatId !== activeChatId)
                return;
            stateRequestInFlight = false;
            stateRetryMs = STATE_RETRY_MS;
            snapshot = payload;
            busy = false;
            render();
            if (stateRequestStale)
                requestState();
            return;
        }
        if (payload?.type === 'ffmvu_gui_result') {
            if (payload.chatId !== activeChatId)
                return;
            busy = false;
            if (payload.ok) {
                snapshot = {
                    ok: true,
                    initialized: true,
                    chatId: payload.chatId,
                    headNodeId: payload.headNodeId,
                    headStateHash: payload.headStateHash,
                    variantId: payload.variantId ?? null,
                    generationPending: false,
                    state: payload.state,
                };
                flash('Сохранено', 'ok');
            }
            else {
                const reason = String(payload.reason ?? '');
                if (reason.startsWith('GUI_INTENT_NO_CHANGE')) {
                    notice = '';
                    render();
                }
                else
                    flash(humanReason(reason), 'error');
                requestState();
            }
            return;
        }
        if (payload?.type === 'ffmvu_new_game_result') {
            if (payload.chatId !== activeChatId)
                return;
            busy = false;
            if (payload.ok) {
                snapshot = {
                    ok: true,
                    initialized: true,
                    chatId: payload.chatId,
                    headNodeId: payload.headNodeId,
                    headStateHash: payload.headStateHash,
                    variantId: null,
                    generationPending: false,
                    state: payload.state,
                };
                notice = '';
                activeTab = 'overview';
                render();
            }
            else {
                const errors = Array.isArray(payload.validationErrors) ? ': ' + payload.validationErrors.join('; ') : '';
                notice = String(payload.reason ?? 'New Game failed') + errors;
                render();
            }
            return;
        }
        if (payload?.type === 'ffmvu_snapshot_import_result') {
            if (payload.chatId !== activeChatId)
                return;
            busy = false;
            if (payload.ok) {
                snapshot = {
                    ok: true,
                    initialized: true,
                    chatId: payload.chatId,
                    headNodeId: payload.headNodeId,
                    headStateHash: payload.headStateHash,
                    variantId: null,
                    generationPending: false,
                    state: payload.state,
                };
                portableImportOpen = false;
                portableImportText = '';
                legacyImportOpen = false;
                legacyImportText = '';
                if (payload.mode === 'replace-current') {
                    flash('Снапшот применён · ход ' + String(payload.state?.Narrative?.Turn ?? '—') + '. Сообщения чата не менялись.', 'ok');
                    snapshotExportNotice = '';
                }
                else {
                    flash('Снапшот загружен · ход ' + String(payload.state?.Narrative?.Turn ?? '—') + '.', 'ok');
                    snapshotExportNotice = '';
                    activeTab = 'overview';
                }
                render();
            }
            else {
                flash(humanReason(payload.reason ?? 'Не удалось загрузить снапшот.'), 'error');
                if (snapshot?.initialized)
                    requestState();
            }
            return;
        }
        if (payload?.type === 'ffmvu_legacy_import_result') {
            if (payload.chatId !== activeChatId)
                return;
            busy = false;
            if (payload.ok) {
                snapshot = {
                    ok: true,
                    initialized: true,
                    chatId: payload.chatId,
                    headNodeId: payload.headNodeId,
                    headStateHash: payload.headStateHash,
                    variantId: null,
                    generationPending: false,
                    state: payload.state,
                };
                legacyImportOpen = false;
                legacyImportText = '';
                notice = 'Legacy FF+MVU state imported.';
                activeTab = 'overview';
                render();
            }
            else {
                notice = String(payload.reason ?? 'Legacy import failed');
                render();
            }
        }
    });
    function applyActiveChat(next) {
        if (next === activeChatId)
            return;
        activeChatId = next;
        resetViewMemory();
        snapshot = null;
        stateRequestInFlight = false;
        stateRetryMs = STATE_RETRY_MS;
        busy = false;
        notice = '';
        activeTab = 'overview';
        selectedOwnerId = 'player';
        variablesSearch = '';
        diagnosticsBusy = false;
        diagnosticReport = null;
        diagnosticNotice = diagnosticsOpen ? 'Chat changed. Collect a new snapshot for this chat.' : '';
        snapshotExportBusy = false;
        snapshotExportRequestId = null;
        snapshotExportAction = null;
        snapshotExportNotice = '';
        portableImportOpen = false;
        portableImportText = '';
        legacyImportOpen = false;
        legacyImportText = '';
        render(true);
        requestState();
    }
    /**
     * The host's own store is the authority on the open chat. CHAT_SWITCHED only
     * hints that it changed: the event is lost while the socket reconnects, and it
     * also announces chats opened in other tabs.
     */
    function syncActiveChat() {
        applyActiveChat(ctx.getActiveChat().chatId ?? null);
    }
    const chatSwitchUnsub = ctx.events.on('CHAT_SWITCHED', syncActiveChat);
    const reconnectUnsub = ctx.events.on('CONNECTED', onReconnected);
    const watchdog = setInterval(() => {
        // The host refuses calls once this instance is unloaded.
        try {
            watchConnection();
        }
        catch {
            clearInterval(watchdog);
        }
    }, 1_000);
    activeChatId = ctx.getActiveChat().chatId ?? null;
    syncPanelVisibility();
    render();
    requestStatus();
    requestState();
    return () => {
        clearInterval(watchdog);
        backendUnsub();
        chatSwitchUnsub();
        reconnectUnsub();
        layerClosedUnsub();
        window.removeEventListener('resize', viewportResize);
        toggle.remove();
        diagnosticsToggle.remove();
        app.remove();
        removeStyle();
        ctx.dom.cleanup();
    };
}
