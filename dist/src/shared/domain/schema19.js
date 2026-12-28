import { RETIRED_GARMENT_FIELDS, withoutGarmentStates } from './outfit.js';
import { pointerParts } from '../json-pointer.js';
import { calendarRecord, findEra, formatClock, formatDate, normalizeCalendar, parseClock, parseDate } from './calendar.js';
import { normalizeMods } from './effects.js';
import { asArray, asRecord, clamp, clone, isRecord, lower, text, tupleValue } from './value-utils.js';
/**
 * Schema 1.9: one fact, one place, and the system keeps what follows from time.
 * See docs/design/STATE_1.9.md for every field: what it was, what it is, why.
 */
/** Hourly need rates of the preset, awake and asleep. Rates.<Need> overrides awake, Rates.<Need>Sleep asleep. */
export const DEFAULT_RATES = {
    Hunger: 0.25, HungerSleep: 0.12,
    Thirst: 0.45, ThirstSleep: 0.2,
    Bladder: 0.85, BladderSleep: 0.575,
    /** Share of maximum SP restored per hour of rest. */
    Stamina: 0.15,
};
export const RATE_FIELDS = ['Hunger', 'HungerSleep', 'Thirst', 'ThirstSleep', 'Bladder', 'BladderSleep', 'Stamina', 'SemenMl'];
/** Old free-text key for the whole scene from schemas before 1.9. */
export const SCENE_FOCUS_KEY = 'сцена';
const PLAYER = 'player';
const RETIRED_SCENE_FIELDS = ['LastBeat', 'OpenLoops', 'PresentNPCs', 'LocationKey', 'RelevantWorldKeys', 'Changed'];
const RENAMED_NOTE_FIELDS = [['Source', 'Cause'], ['Effect', 'State'], ['NextPressure', 'Next'], ['next_pressure', 'Next']];
const pointer = (parts) => parts.map(part => '/' + part.replace(/~/g, '~0').replace(/\//g, '~1')).join('');
function freeKey(collection, key, suffix) {
    if (!(key in collection))
        return key;
    let candidate = key + suffix;
    let index = 2;
    while (candidate in collection)
        candidate = key + suffix + index++;
    return candidate;
}
function actors(state) {
    return [state.Mainchar, ...Object.values(asRecord(state.Familiar)).filter(isRecord)];
}
/** Ids of NPCs and familiars: the keys of Scene.Focus that mean "this person is here". */
export function actorIds(state) {
    return new Set([...Object.keys(asRecord(state.Narrative.NPCs)), ...Object.keys(asRecord(state.Familiar))]);
}
export function presentIds(state) {
    const ids = actorIds(state);
    return Object.keys(asRecord(state.Narrative.Scene.Focus)).filter(key => ids.has(key));
}
function normalizeFocus(scene) {
    const result = {};
    if (isRecord(scene.Focus)) {
        for (const [key, value] of Object.entries(scene.Focus)) {
            const name = key.trim();
            if (name)
                result[name] = text(tupleValue(value)).trim();
        }
    }
    else {
        const legacy = text(scene.Focus).trim();
        if (legacy)
            result[SCENE_FOCUS_KEY] = legacy;
    }
    for (const id of asArray(scene.PresentNPCs)) {
        const key = text(id).trim();
        if (key && !(key in result))
            result[key] = '';
    }
    return Object.fromEntries(Object.entries(result).slice(0, 24));
}
export function normalizeRates(value) {
    const source = asRecord(value);
    const result = {};
    for (const field of RATE_FIELDS) {
        const number = Number(source[field]);
        if (source[field] !== undefined && source[field] !== null && Number.isFinite(number) && number >= 0)
            result[field] = number;
    }
    return Object.keys(result).length ? result : undefined;
}
function normalizeTimeFields(record) {
    if (record.ObservedAt !== undefined) {
        if (record.LearnedAt === undefined)
            record.LearnedAt = record.ObservedAt;
        delete record.ObservedAt;
    }
    if (record.BelievedOccurredAt !== undefined) {
        if (record.OccurredAt === undefined) {
            record.OccurredAt = record.BelievedOccurredAt;
            record.Approximate = true;
        }
        delete record.BelievedOccurredAt;
    }
}
function eachKnowledge(npc, visit) {
    const knowledge = npc.Knowledge;
    for (const entry of Array.isArray(knowledge) ? knowledge : Object.values(asRecord(knowledge)))
        if (isRecord(entry))
            visit(entry);
}
function normalizeNote(note) {
    for (const [from, to] of RENAMED_NOTE_FIELDS) {
        if (note[from] === undefined)
            continue;
        // The newer write wins: an old preset writes the old name over a migrated record.
        note[to] = note[from];
        delete note[from];
    }
}
function asCondition(key, raw) {
    const item = isRecord(raw) ? raw : { Name: text(raw) };
    const state = text(item.State || item.Name || item.Label || key).trim().slice(0, 320);
    if (!state)
        return null;
    const severity = lower(item.Severity);
    const entry = { State: state, Severity: ['low', 'moderate', 'high'].includes(severity) ? severity : 'moderate', Status: 'active' };
    const cause = text(item.Cause || item.Effect || item.Description || item.Desc).trim().slice(0, 320);
    if (cause)
        entry.Cause = cause;
    const mods = normalizeMods(item.Mods);
    if (mods)
        entry.Mods = mods;
    return entry;
}
function migrateActorCollections(actor) {
    if (actor.Talents !== undefined) {
        const skills = asRecord(actor.Skills);
        for (const [key, raw] of Object.entries(asRecord(actor.Talents))) {
            const talent = isRecord(raw) ? clone(raw) : { Description: text(raw) };
            skills[freeKey(skills, key, '_талант')] = { ...talent, Passive: true };
        }
        actor.Skills = skills;
        delete actor.Talents;
    }
    if (actor.Ailments !== undefined) {
        const conditions = asRecord(actor.Conditions);
        for (const [key, raw] of Object.entries(asRecord(actor.Ailments))) {
            if (Object.keys(conditions).length >= 8)
                break;
            const entry = asCondition(key, raw);
            if (entry)
                conditions[freeKey(conditions, key, '_недуг')] = entry;
        }
        actor.Conditions = conditions;
        delete actor.Ailments;
    }
    for (const container of ['Buffs', 'Conditions', 'MentalStates']) {
        for (const value of Object.values(asRecord(actor[container]))) {
            if (!isRecord(value) || value.Mods === undefined)
                continue;
            const mods = normalizeMods(value.Mods);
            if (mods)
                value.Mods = mods;
            else
                delete value.Mods;
        }
    }
}
function migratePhysiology(actor) {
    const physiology = asRecord(actor.Physiology);
    if (!Object.keys(physiology).length)
        return;
    const rates = normalizeRates(physiology.Rates);
    if (rates)
        physiology.Rates = rates;
    else
        delete physiology.Rates;
    const slept = Number(physiology.Slept);
    if (physiology.Slept !== undefined && Number.isFinite(slept) && slept > 0)
        physiology.Slept = Math.min(slept, 72);
    else
        delete physiology.Slept;
}
function relationWithPlayer(relationships, id) {
    for (const [key, raw] of Object.entries(relationships)) {
        const relation = asRecord(raw);
        if (text(relation.A) === id && text(relation.B) === PLAYER)
            return key;
    }
    return null;
}
/** Affection of schemas before 1.9 is the familiar's Bond towards the player. */
function migrateAffection(state) {
    const relationships = asRecord(state.Narrative.Relationships);
    for (const [id, raw] of Object.entries(asRecord(state.Familiar))) {
        if (!isRecord(raw) || raw.Affection === undefined)
            continue;
        const value = Number(tupleValue(raw.Affection));
        delete raw.Affection;
        if (!Number.isFinite(value))
            continue;
        const key = relationWithPlayer(relationships, id) ?? freeKey(relationships, id + '__' + PLAYER, '_');
        const relation = asRecord(relationships[key]);
        // Sparks and Grudge as the relationship normalizer of older schemas fills them, so a second pass changes nothing.
        relationships[key] = { Sparks: 0, Grudge: 0, ...relation, A: id, B: PLAYER, Bond: clamp(value, -100, 100) };
    }
    state.Narrative.Relationships = relationships;
}
function migrateWorldSim(narrative) {
    const gm = asRecord(narrative.GM_Notes);
    const active = asRecord(gm.Active);
    const archive = asRecord(gm.Archive);
    const worldSim = asRecord(narrative.WorldSim);
    for (const bucket of ['Threads', 'Pressures']) {
        for (const [key, raw] of Object.entries(asRecord(worldSim[bucket]))) {
            if (!isRecord(raw))
                continue;
            active[freeKey(active, key, '_процесс')] = { Kind: 'Process', ...clone(raw) };
        }
    }
    for (const [key, raw] of Object.entries(asRecord(worldSim.Archive)))
        archive[freeKey(archive, key, '_')] = raw;
    for (const note of Object.values(active))
        if (isRecord(note))
            normalizeNote(note);
    const archived = Object.entries(archive).sort((a, b) => (Number(asRecord(b[1]).ResolvedTurn) || 0) - (Number(asRecord(a[1]).ResolvedTurn) || 0));
    gm.Active = active;
    gm.Archive = Object.fromEntries(archived.slice(0, 30));
    narrative.GM_Notes = gm;
    delete narrative.WorldSim;
}
/** World.Date as the calendar's display text, and the numbers it stands for. */
export function syncCalendar(state) {
    const world = state.World;
    const dateRaw = text(tupleValue(world.Date));
    const timeRaw = text(tupleValue(world.Time));
    const hadCalendar = isRecord(world.Calendar);
    const calendar = normalizeCalendar(world.Calendar);
    // Before 1.9 some chats kept the era (and its year) after the time: "19:53, 304 год после падения Империи".
    const timeTail = timeRaw.includes(',') ? timeRaw.slice(timeRaw.indexOf(',') + 1).trim() : '';
    if (!hadCalendar) {
        const era = findEra(calendar, dateRaw, timeTail);
        if (era)
            calendar.Era = era;
    }
    const parsed = parseDate(calendar, !hadCalendar && timeTail ? dateRaw + ', ' + timeTail : dateRaw, calendar.Today);
    if (parsed)
        calendar.Today = parsed;
    if (calendar.Today && !calendar.Anchor)
        calendar.Anchor = { ...calendar.Today, Weekday: 0 };
    world.Calendar = calendarRecord(calendar);
    if (calendar.Today)
        setTuple(world, 'Date', formatDate(calendar, calendar.Today), 'Date');
    const clock = parseClock(timeRaw);
    if (clock !== null)
        setTuple(world, 'Time', formatClock(clock), 'Time');
}
function setTuple(owner, key, value, label) {
    const current = owner[key];
    owner[key] = Array.isArray(current) && current.length >= 2 ? [value, current[1]] : [value, label];
}
/**
 * Brings any normalized 1.8 state to 1.9. Idempotent: the chain before it
 * re-adds defaults of older schemas on every call, and this removes them again.
 */
export function migrateToV190(state) {
    const narrative = state.Narrative;
    const scene = asRecord(narrative.Scene);
    scene.Focus = normalizeFocus(scene);
    for (const field of RETIRED_SCENE_FIELDS)
        delete scene[field];
    narrative.Scene = scene;
    migrateWorldSim(narrative);
    for (const note of Object.values(asRecord(asRecord(narrative.GM_Notes).Active)))
        if (isRecord(note))
            normalizeNote(note);
    for (const raw of Object.values(asRecord(narrative.Relationships))) {
        if (!isRecord(raw))
            continue;
        delete raw.LastShift;
        delete raw.LastShiftTurn;
    }
    migrateAffection(state);
    const worldCalc = state.World_Calc;
    if (worldCalc.Ruins !== undefined) {
        const locations = asRecord(worldCalc.Locations);
        for (const [key, raw] of Object.entries(asRecord(worldCalc.Ruins))) {
            locations[freeKey(locations, key, '_руина')] = { ...(isRecord(raw) ? clone(raw) : { Summary: text(raw) }), Ruin: true };
        }
        worldCalc.Locations = locations;
        delete worldCalc.Ruins;
    }
    for (const event of Object.values(asRecord(worldCalc.Events)))
        if (isRecord(event))
            normalizeTimeFields(event);
    for (const npc of Object.values(asRecord(narrative.NPCs)))
        if (isRecord(npc))
            eachKnowledge(npc, normalizeTimeFields);
    for (const actor of actors(state)) {
        migrateActorCollections(actor);
        migratePhysiology(actor);
    }
    const present = new Set(presentIds(state));
    for (const [id, raw] of Object.entries(asRecord(state.Familiar))) {
        if (!isRecord(raw))
            continue;
        // Presence is derived from Scene.Focus; keep the field's own shape (tuple or plain boolean).
        if (Array.isArray(raw.Is_present))
            setTuple(raw, 'Is_present', present.has(id), 'Is_present');
        else
            raw.Is_present = present.has(id);
    }
    syncCalendar(state);
}
/* ------------------------------------------------------------------------ *
 * Presets written for 1.8 and earlier keep working: their writes to retired
 * fields are expressed on the 1.9 fields or dropped, so one old line never
 * sinks a whole turn. Runs before canonicalization and authorization.
 * ------------------------------------------------------------------------ */
const DROPPED_SCENE = new Set(['LastBeat', 'OpenLoops', 'LocationKey', 'RelevantWorldKeys', 'Changed']);
export function translateRetiredOperations(state, patch) {
    const result = [];
    const focus = new Map(Object.entries(asRecord(state.Narrative.Scene.Focus)).map(([key, value]) => [key, text(value)]));
    let focusFolded = false;
    const presentList = () => [...focus.keys()].filter(key => actorIds(state).has(key));
    const gmActive = asRecord(state.Narrative.GM_Notes.Active);
    const locations = asRecord(state.World_Calc.Locations);
    const relationships = asRecord(state.Narrative.Relationships);
    const setPresence = (ids) => {
        const wanted = new Set(ids);
        for (const id of presentList())
            if (!wanted.has(id))
                focus.delete(id);
        for (const id of ids)
            if (!focus.has(id))
                focus.set(id, '');
        focusFolded = true;
    };
    for (const operation of patch) {
        const parts = pointerParts(operation.path);
        const value = 'value' in operation ? operation.value : undefined;
        const [root, second, third] = parts;
        if (root === 'Narrative' && (second === 'Turn' || second === 'NextNpcId') && parts.length === 2)
            continue;
        if (root === 'Narrative' && second === 'Scene') {
            if (third && DROPPED_SCENE.has(third))
                continue;
            if (third === 'PresentNPCs') {
                if (parts.length === 3)
                    setPresence(operation.op === 'remove' ? [] : asArray(value).map(text));
                else if (parts[3] === '-' && operation.op !== 'remove')
                    setPresence([...presentList(), text(value)]);
                continue;
            }
            if (third === 'Focus' && parts.length === 3 && operation.op !== 'remove' && !isRecord(value)) {
                for (const key of [...focus.keys()])
                    if (!actorIds(state).has(key))
                        focus.delete(key);
                const legacy = text(value).trim();
                if (legacy)
                    focus.set(SCENE_FOCUS_KEY, legacy);
                focusFolded = true;
                continue;
            }
            if (third === 'Focus' && focusFolded) {
                // A new-style write in a patch that already folded old ones: apply it to the same picture.
                if (parts.length === 3) {
                    focus.clear();
                    for (const [key, item] of Object.entries(asRecord(value)))
                        focus.set(key, text(item));
                }
                else if (parts.length === 4) {
                    if (operation.op === 'remove')
                        focus.delete(parts[3]);
                    else
                        focus.set(parts[3], text(value));
                }
                continue;
            }
        }
        if (root === 'Narrative' && second === 'WorldSim') {
            if (third !== 'Threads' && third !== 'Pressures')
                continue;
            const id = parts[3];
            if (!id)
                continue;
            const target = gmActive[id + '_процесс'] !== undefined ? id + '_процесс' : id;
            const rest = parts.slice(4).map(field => RENAMED_NOTE_FIELDS.find(([from]) => from === field)?.[1] ?? field);
            const next = rest.length === 0 && isRecord(value) ? { Kind: 'Process', ...value } : value;
            result.push({ ...operation, path: pointer(['Narrative', 'GM_Notes', 'Active', target, ...rest]), ...(next !== undefined ? { value: next } : {}) });
            continue;
        }
        if (root === 'Narrative' && second === 'Relationships' && ['LastShift', 'LastShiftTurn'].includes(parts[parts.length - 1]) && parts.length >= 4)
            continue;
        if (root === 'World_Calc' && second === 'Ruins') {
            const id = third;
            if (!id)
                continue;
            const target = locations[id + '_руина'] !== undefined ? id + '_руина' : id;
            const next = parts.length === 3 && isRecord(value) ? { ...value, Ruin: true } : value;
            result.push({ ...operation, path: pointer(['World_Calc', 'Locations', target, ...parts.slice(3)]), ...(next !== undefined ? { value: next } : {}) });
            continue;
        }
        if (root === 'World' && second === 'Calendar' && third === 'Today')
            continue;
        const depth = root === 'Mainchar' ? 1 : root === 'Familiar' ? 2 : -1;
        if (depth > 0 && parts[depth] === 'Outfit') {
            // A garment's State is retired: writes to it are dropped, whole garments come without it.
            const rest = parts.slice(depth + 1);
            if (rest.length >= 2 && RETIRED_GARMENT_FIELDS.has(rest[1]))
                continue;
            if (rest.length <= 1 && value !== undefined) {
                result.push({ ...operation, value: withoutGarmentStates(value, rest.length ? 'garment' : 'outfit') });
                continue;
            }
        }
        if (depth > 0 && parts.length > depth) {
            const field = parts[depth];
            const owner = depth === 1 ? state.Mainchar : asRecord(asRecord(state.Familiar)[parts[1]]);
            if (field === 'Physiology' && parts[depth + 1] === 'LastPhysAt')
                continue;
            if (field === 'Talents' || field === 'Ailments') {
                const into = field === 'Talents' ? 'Skills' : 'Conditions';
                const id = parts[depth + 1];
                if (!id)
                    continue;
                const existing = asRecord(owner[into]);
                const suffix = field === 'Talents' ? '_талант' : '_недуг';
                const target = existing[id + suffix] !== undefined ? id + suffix : id;
                const whole = parts.length === depth + 2;
                let next = value;
                if (whole && operation.op !== 'remove')
                    next = field === 'Talents' ? { ...(isRecord(value) ? value : { Description: text(value) }), Passive: true } : asCondition(id, value) ?? value;
                result.push({ ...operation, path: pointer([...parts.slice(0, depth), into, target, ...parts.slice(depth + 2)]), ...(next !== undefined ? { value: next } : {}) });
                continue;
            }
            if (depth === 2 && field === 'Affection') {
                if (operation.op === 'remove')
                    continue;
                const id = parts[1];
                const bond = clamp(tupleValue(value), -100, 100);
                const key = relationWithPlayer(relationships, id);
                if (key)
                    result.push({ op: 'replace', path: pointer(['Narrative', 'Relationships', key, 'Bond']), value: bond });
                else {
                    const created = id + '__' + PLAYER;
                    relationships[created] = { A: id, B: PLAYER, Bond: bond };
                    result.push({ op: 'add', path: pointer(['Narrative', 'Relationships', created]), value: { A: id, B: PLAYER, Bond: bond } });
                }
                continue;
            }
            if (depth === 2 && field === 'Is_present') {
                const on = operation.op !== 'remove' && tupleValue(value) === true;
                const id = parts[1];
                if (on && !focus.has(id))
                    focus.set(id, '');
                if (!on)
                    focus.delete(id);
                focusFolded = true;
                continue;
            }
        }
        result.push(operation);
    }
    if (focusFolded)
        result.push({ op: 'replace', path: '/Narrative/Scene/Focus', value: Object.fromEntries(focus) });
    return result;
}
//# sourceMappingURL=schema19.js.map