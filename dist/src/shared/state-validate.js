import { REQUIRED_MAINCHAR_TUPLES, REQUIRED_WORLD_TUPLES } from './state-schema.js';
import { validateOutfit } from './domain/outfit.js';
import { asArray, asRecord, isLabeledTuple, isRecord, lower, text } from './domain/value-utils.js';
const SEVERITIES = new Set(['low', 'moderate', 'high']);
function validateCommonState(state) {
    const errors = [];
    if (!isRecord(state))
        return ['stat_data is not an object'];
    const world = asRecord(state.World);
    for (const key of REQUIRED_WORLD_TUPLES) {
        if (!isLabeledTuple(world[key]))
            errors.push('World.' + key + ' is not a labeled tuple');
    }
    const mc = asRecord(state.Mainchar);
    for (const key of REQUIRED_MAINCHAR_TUPLES) {
        if (!isLabeledTuple(mc[key]))
            errors.push('Mainchar.' + key + ' is not a labeled tuple');
    }
    const narrative = state.Narrative;
    if (!isRecord(narrative))
        return [...new Set([...errors, 'Narrative is missing'])];
    const npcs = asRecord(narrative.NPCs);
    const familiarIds = new Set(Object.keys(asRecord(state.Familiar)));
    let highest = 0;
    for (const id of Object.keys(npcs)) {
        if (!/^npc_\d{4,}$/.test(id))
            errors.push('Invalid NPC ID: ' + id);
        const number = Number(id.slice(4));
        if (Number.isFinite(number))
            highest = Math.max(highest, number);
        if (isRecord(npcs[id]) && npcs[id].ID !== id)
            errors.push('NPC ID mismatch: ' + id);
    }
    if (!Number.isInteger(narrative.NextNpcId) || Number(narrative.NextNpcId) <= highest) {
        errors.push('NextNpcId was not advanced atomically');
    }
    for (const idRaw of asArray(asRecord(narrative.Scene).PresentNPCs)) {
        const id = text(idRaw);
        if (!npcs[id] && !familiarIds.has(id))
            errors.push('PresentNPCs references a missing actor: ' + id);
    }
    for (const [id, relation] of Object.entries(asRecord(narrative.Relationships))) {
        if (!isRecord(relation)) {
            errors.push('Relationship is not an object: ' + id);
            continue;
        }
        for (const side of ['A', 'B']) {
            if (!text(relation[side]))
                errors.push('Relationship ' + id + ' has an empty ' + side);
        }
    }
    return errors;
}
function validateConditionCollection(value, path, limit, errors) {
    if (!isRecord(value)) {
        errors.push(path + ' is not an object');
        return;
    }
    const entries = Object.entries(value);
    if (entries.length > limit)
        errors.push(path + ' exceeds its active-entry limit of ' + limit);
    for (const [id, raw] of entries) {
        if (!isRecord(raw)) {
            errors.push(path + '.' + id + ' is not an object');
            continue;
        }
        if (!text(raw.State).trim())
            errors.push(path + '.' + id + '.State is empty');
        if (!SEVERITIES.has(lower(raw.Severity)))
            errors.push(path + '.' + id + '.Severity is invalid');
        if (lower(raw.Status) !== 'active')
            errors.push(path + '.' + id + '.Status must be active');
    }
}
function validateInnerThreadCollection(value, path, limit, errors) {
    if (!isRecord(value)) {
        errors.push(path + ' is not an object');
        return;
    }
    const entries = Object.entries(value);
    if (entries.length > limit)
        errors.push(path + ' exceeds its active-entry limit of ' + limit);
    for (const [id, raw] of entries) {
        if (!isRecord(raw)) {
            errors.push(path + '.' + id + ' is not an object');
            continue;
        }
        if (!text(raw.Subject).trim() && !text(raw.Tension).trim())
            errors.push(path + '.' + id + ' has no subject or tension');
        if (lower(raw.Status) !== 'active')
            errors.push(path + '.' + id + '.Status must be active');
    }
}
function validateAgenda(value, path, errors) {
    if (value === undefined)
        return;
    if (!isRecord(value)) {
        errors.push(path + ' is not an object');
        return;
    }
    if (lower(value.Status) !== 'active')
        errors.push(path + '.Status must be active');
    if (!['CurrentGoal', 'NextAction', 'Deadline', 'Location', 'Pressure'].some(key => text(value[key]).trim())) {
        errors.push(path + ' has no actionable field');
    }
}
/** Exact legacy structural validation used when replaying 1.5.8 commits. */
export function validateStateV158(state) {
    return [...new Set(validateCommonState(state))];
}
/** Frozen 1.6 validation, retained exactly for historic replay. */
export function validateStateV160(state) {
    const errors = validateCommonState(state);
    if (!isRecord(state))
        return [...new Set(errors)];
    const mainchar = asRecord(state.Mainchar);
    if (mainchar.Mental_state !== undefined)
        errors.push('Mainchar.Mental_state is deprecated; use Mainchar.Conditions');
    validateConditionCollection(mainchar.Conditions, 'Mainchar.Conditions', 8, errors);
    const narrative = asRecord(state.Narrative);
    if (narrative.Chekhov !== undefined)
        errors.push('Narrative.Chekhov is retired');
    const npcs = asRecord(narrative.NPCs);
    for (const [id, raw] of Object.entries(npcs)) {
        if (!isRecord(raw))
            continue;
        for (const field of ['CurrentThought', 'Mental_state', 'InternalThoughts', 'Thoughts']) {
            if (raw[field] !== undefined)
                errors.push('Narrative.NPCs.' + id + '.' + field + ' is not a supported persistent field');
        }
        validateAgenda(raw.Agenda, 'Narrative.NPCs.' + id + '.Agenda', errors);
    }
    for (const [id, raw] of Object.entries(asRecord(state.Familiar))) {
        if (!isRecord(raw)) {
            errors.push('Familiar.' + id + ' is not an object');
            continue;
        }
        for (const field of ['CurrentThought', 'Mental_state', 'InternalThoughts', 'Thoughts']) {
            if (raw[field] !== undefined)
                errors.push('Familiar.' + id + '.' + field + ' is not a supported persistent field');
        }
        validateConditionCollection(raw.Conditions, 'Familiar.' + id + '.Conditions', 8, errors);
        validateConditionCollection(raw.MentalStates, 'Familiar.' + id + '.MentalStates', 2, errors);
        validateInnerThreadCollection(raw.InnerThreads, 'Familiar.' + id + '.InnerThreads', 2, errors);
        validateAgenda(raw.Agenda, 'Familiar.' + id + '.Agenda', errors);
    }
    return [...new Set(errors)];
}
function validatePhysiology(value, path, errors) {
    if (!isRecord(value)) {
        errors.push(path + ' is not an object');
        return;
    }
    for (const field of ['Hunger', 'Thirst', 'Bladder', 'Arousal']) {
        const number = Number(value[field]);
        const upper = field === 'Arousal' ? 9 : 10;
        if (!Number.isFinite(number) || number < 0 || number > upper)
            errors.push(path + '.' + field + ' must be a finite 0–' + upper + ' number');
    }
    const last = asRecord(value.LastPhysAt);
    if (!text(last.Date).trim() || !text(last.Time).trim())
        errors.push(path + '.LastPhysAt must contain Date and Time');
    if (value.Reproductive !== undefined) {
        const reproductive = asRecord(value.Reproductive);
        for (const field of ['SemenMl', 'SemenCapacityMl']) {
            if (reproductive[field] !== null && (!Number.isFinite(Number(reproductive[field])) || Number(reproductive[field]) < 0)) {
                errors.push(path + '.Reproductive.' + field + ' must be null or a non-negative number');
            }
        }
        const semen = reproductive.SemenMl;
        const capacity = reproductive.SemenCapacityMl;
        if (semen !== null && capacity !== null && Number(semen) > Number(capacity)) {
            errors.push(path + '.Reproductive.SemenMl cannot exceed SemenCapacityMl');
        }
    }
}
function validateHphGeometry(value, path, errors) {
    if (value === undefined)
        return;
    if (!isRecord(value)) {
        errors.push(path + ' is not an object');
        return;
    }
    for (const [ownerId, owner] of Object.entries(value)) {
        if (!isRecord(owner)) {
            errors.push(path + '.' + ownerId + ' is not an object');
            continue;
        }
        for (const field of ['Physiology', 'ErectionCapacity', 'ErectionLevel']) {
            if (owner[field] !== undefined)
                errors.push(path + '.' + ownerId + '.' + field + ' is retired; HPH stores geometry only');
        }
    }
}
/** Frozen 1.7 validation, retained exactly for historic replay. */
export function validateStateV170(state) {
    const errors = validateStateV160(state);
    if (!isRecord(state))
        return [...new Set(errors)];
    const mainchar = asRecord(state.Mainchar);
    validatePhysiology(mainchar.Physiology, 'Mainchar.Physiology', errors);
    for (const [id, raw] of Object.entries(asRecord(state.Familiar))) {
        if (!isRecord(raw))
            continue;
        validatePhysiology(raw.Physiology, 'Familiar.' + id + '.Physiology', errors);
        if (raw.CurrentHairstyle !== undefined && !isLabeledTuple(raw.CurrentHairstyle)) {
            errors.push('Familiar.' + id + '.CurrentHairstyle is not a labeled tuple');
        }
        for (const field of ['Hair_Style', 'Personality', 'Physical_Features', 'ExSkill', 'Bio', 'Biography']) {
            if (raw[field] !== undefined)
                errors.push('Familiar.' + id + '.' + field + ' is retired; use character sources or CurrentHairstyle');
        }
    }
    validateHphGeometry(asRecord(state.Narrative).Scene && asRecord(asRecord(state.Narrative).Scene).HPH, 'Narrative.Scene.HPH', errors);
    return [...new Set(errors)];
}
/** Frozen 1.8 validation, retained exactly for historic replay. */
export function validateStateV180(state) {
    const errors = validateStateV170(state);
    if (!isRecord(state))
        return errors;
    validateOutfit(asRecord(state.Mainchar).Outfit, 'Mainchar.Outfit', errors);
    for (const [id, raw] of Object.entries(asRecord(state.Familiar))) {
        if (isRecord(raw))
            validateOutfit(raw.Outfit, 'Familiar.' + id + '.Outfit', errors);
    }
    return [...new Set(errors)];
}
const RETIRED_V190 = [
    [['Narrative', 'WorldSim'], 'processes live in GM_Notes.Active'],
    [['World_Calc', 'Ruins'], 'ruins are locations with Ruin: true'],
    [['Mainchar', 'Talents'], 'talents are skills with Passive: true'],
    [['Mainchar', 'Ailments'], 'ailments are conditions'],
];
/** Current 1.9 validation. Normalization folds retired state before validation. */
export function validateState(state) {
    const errors = validateStateV180(state);
    if (!isRecord(state))
        return errors;
    for (const [path, owner] of RETIRED_V190) {
        let value = state;
        for (const part of path)
            value = asRecord(value)[part];
        if (value !== undefined)
            errors.push(path.join('.') + ' is retired: ' + owner);
    }
    const scene = asRecord(asRecord(state.Narrative).Scene);
    if (!isRecord(scene.Focus))
        errors.push('Narrative.Scene.Focus must be a record of who is here');
    else
        for (const [key, value] of Object.entries(scene.Focus))
            if (typeof value !== 'string')
                errors.push('Narrative.Scene.Focus.' + key + ' must be text');
    for (const field of ['LastBeat', 'OpenLoops', 'PresentNPCs', 'LocationKey', 'RelevantWorldKeys']) {
        if (scene[field] !== undefined)
            errors.push('Narrative.Scene.' + field + ' is retired');
    }
    for (const [id, raw] of Object.entries(asRecord(state.Familiar))) {
        if (!isRecord(raw))
            continue;
        for (const field of ['Talents', 'Ailments', 'Affection'])
            if (raw[field] !== undefined)
                errors.push('Familiar.' + id + '.' + field + ' is retired');
    }
    for (const [id, raw] of Object.entries(asRecord(asRecord(state.Narrative).Relationships))) {
        if (isRecord(raw) && raw.LastShift !== undefined)
            errors.push('Narrative.Relationships.' + id + '.LastShift is retired');
    }
    const calendar = asRecord(asRecord(state.World).Calendar);
    if (!asArray(calendar.Months).length || !asArray(calendar.Weekdays).length)
        errors.push('World.Calendar needs months and weekdays');
    return [...new Set(errors)];
}
export function assertValidState(state) {
    const errors = validateState(state);
    if (errors.length)
        throw new Error(errors.join('; '));
}
export function assertValidStateV158(state) {
    const errors = validateStateV158(state);
    if (errors.length)
        throw new Error(errors.join('; '));
}
//# sourceMappingURL=state-validate.js.map