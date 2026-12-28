import { dropGarmentStates } from './outfit.js';
import { pointerParts } from '../json-pointer.js';
import { dateFromDayNumber, dayNumber, formatClock, formatDate, normalizeCalendar, parseClock, parseDate } from './calendar.js';
import { effectRateMods, effectStatBonus } from './effects.js';
import { recalculateEquipmentDerivedStats } from './equipment-rules.js';
import { actorIds, DEFAULT_RATES } from './schema19.js';
import { asRecord, clone, isRecord, text, tupleValue } from './value-utils.js';
export const TURN_RECONCILIATION_VERSION = 'turn-reconciliation-v1';
/**
 * What follows from one model turn without the model counting it (schema 1.9):
 * the clock, needs and recovery over the time that passed, dated effects,
 * level-ups, derived stats with effect bonuses, presence and the bookkeeping
 * of who was seen where and when. A value the model wrote in this turn wins
 * over the automatic one: that is how a scene says "he ate" or "she is thirsty now".
 */
const MAX_LEVEL = 140;
const NEEDS = ['Hunger', 'Thirst', 'Bladder'];
function touched(patch) {
    return { paths: patch.map(operation => operation.path) };
}
/** True when the model wrote this path, one of its parents, or (for a tuple) its value. */
function wrote(t, path) {
    return t.paths.some(written => written === path || written === path + '/0' || path.startsWith(written + '/'));
}
function num(owner, key) {
    const value = Number(tupleValue(owner[key]));
    return owner[key] === undefined || !Number.isFinite(value) ? null : value;
}
function setNum(owner, key, value) {
    if (Array.isArray(owner[key]))
        owner[key][0] = value;
    else
        owner[key] = value;
}
const round = (value, digits = 3) => Math.round(value * 10 ** digits) / 10 ** digits;
function readClock(state) {
    const world = state.World;
    const calendar = normalizeCalendar(world.Calendar);
    const time = parseClock(tupleValue(world.Time));
    if (!calendar.Today)
        return { calendar: null, minutes: time };
    return { calendar, minutes: time === null ? null : dayNumber(calendar, calendar.Today) * 1440 + time };
}
/** Moves the clock and returns the minutes that passed. */
function advanceClock(before, next, t) {
    const world = next.World;
    const start = readClock(before);
    const wroteDate = wrote(t, '/World/Date');
    const wroteTime = wrote(t, '/World/Time');
    const now = readClock(next);
    const startTime = parseClock(tupleValue(before.World.Time));
    const nowTime = parseClock(tupleValue(world.Time));
    if (!now.calendar || !start.calendar || start.minutes === null) {
        // No calendar to count days with: only the time of day moves.
        if (startTime === null)
            return 0;
        let elapsed = wroteTime && nowTime !== null ? nowTime - startTime : 1;
        if (elapsed < 0 && !wroteDate)
            elapsed += 1440;
        if (!wroteTime && nowTime !== null)
            setTime(world, formatClock(startTime + 1));
        return Math.max(0, elapsed);
    }
    let target;
    if (!wroteDate && !wroteTime)
        target = start.minutes + 1;
    else {
        const day = wroteDate ? dayNumber(now.calendar, now.calendar.Today) : Math.floor(start.minutes / 1440);
        const clock = wroteTime && nowTime !== null ? nowTime : start.minutes % 1440;
        target = day * 1440 + clock;
        // "07:00" after "23:00" without a new date: the night passed.
        if (!wroteDate && target < start.minutes)
            target += 1440;
    }
    const calendar = now.calendar;
    const today = dateFromDayNumber(calendar, Math.floor(target / 1440));
    const record = asRecord(world.Calendar);
    record.Today = { ...today };
    world.Calendar = record;
    setTuple(world, 'Date', formatDate(calendar, today));
    setTime(world, formatClock(target % 1440));
    return Math.max(0, target - start.minutes);
}
function setTuple(owner, key, value) {
    if (Array.isArray(owner[key]))
        owner[key][0] = value;
    else
        owner[key] = [value, key];
}
function setTime(world, value) { setTuple(world, 'Time', value); }
function nowStamp(state) {
    return { Date: text(tupleValue(state.World.Date)), Time: text(tupleValue(state.World.Time)) };
}
/** Dated buffs end by themselves. */
function expireEffects(owner, state) {
    const clock = readClock(state);
    if (!clock.calendar || clock.minutes === null)
        return;
    const buffs = asRecord(owner.Buffs);
    for (const [key, raw] of Object.entries(buffs)) {
        const until = asRecord(asRecord(raw).Until);
        if (!until.Date && !until.Time)
            continue;
        const date = until.Date ? parseDate(clock.calendar, text(until.Date), clock.calendar.Today) : clock.calendar.Today;
        const time = parseClock(until.Time) ?? 0;
        if (!date)
            continue;
        if (dayNumber(clock.calendar, date) * 1440 + time <= clock.minutes)
            delete buffs[key];
    }
}
function levelUp(owner, basePath, t) {
    const exp = num(owner, 'Exp');
    const level = num(owner, 'Level');
    if (exp === null || level === null || exp < 1000 || level >= MAX_LEVEL)
        return false;
    if (wrote(t, basePath + '/Level'))
        return false;
    const gained = Math.min(Math.floor(exp / 1000), MAX_LEVEL - level);
    setNum(owner, 'Level', level + gained);
    setNum(owner, 'Exp', exp - gained * 1000);
    const points = num(owner, 'Core-points');
    if (points !== null || basePath === '/Mainchar') {
        if (owner['Core-points'] === undefined)
            owner['Core-points'] = [0, 'Unassigned Points'];
        setNum(owner, 'Core-points', (points ?? 0) + gained * 5);
    }
    return true;
}
function rate(physiology, mods, field, base, key) {
    const own = Number(asRecord(physiology.Rates)[field]);
    const value = Number.isFinite(own) && asRecord(physiology.Rates)[field] !== undefined ? own : base;
    return Math.max(0, value * mods[key].times + mods[key].add);
}
function tickBody(owner, basePath, hours, t) {
    const physiology = asRecord(owner.Physiology);
    if (!Object.keys(physiology).length)
        return;
    const slept = Math.min(hours, Math.max(0, Number(physiology.Slept) || 0));
    const awake = Math.max(0, hours - slept);
    delete physiology.Slept;
    const mods = effectRateMods(owner);
    const at = basePath + '/Physiology/';
    for (const need of NEEDS) {
        if (wrote(t, at + need))
            continue;
        const awakeRate = rate(physiology, mods, need, DEFAULT_RATES[need], need);
        const sleepRate = rate(physiology, mods, (need + 'Sleep'), DEFAULT_RATES[(need + 'Sleep')], need);
        const current = Number(physiology[need]) || 0;
        physiology[need] = round(Math.min(10, Math.max(0, current + awakeRate * awake + sleepRate * slept)));
    }
    const reproductive = asRecord(physiology.Reproductive);
    const capacity = Number(reproductive.SemenCapacityMl);
    if (reproductive.SemenCapacityMl !== null && Number.isFinite(capacity) && capacity > 0 && !wrote(t, at + 'Reproductive/SemenMl')) {
        // Without a rate from the card, an empty reserve refills in a day.
        const perHour = rate(physiology, mods, 'SemenMl', capacity / 24, 'SemenMl');
        const current = Number(reproductive.SemenMl);
        reproductive.SemenMl = round(Math.min(capacity, (Number.isFinite(current) ? current : capacity) + perHour * hours), 2);
    }
    const staMax = num(owner, 'Sta_max');
    const staNow = num(owner, 'Sta_curr');
    if (staMax !== null && staNow !== null && !wrote(t, basePath + '/Sta_curr')) {
        const share = rate(physiology, mods, 'Stamina', DEFAULT_RATES.Stamina, 'Stamina');
        const next = slept >= 6 ? staMax : staNow + staMax * share * hours;
        setNum(owner, 'Sta_curr', Math.round(Math.min(staMax, next)));
    }
    const mpMax = num(owner, 'Mp_max');
    const mpNow = num(owner, 'Mp_curr');
    if (mpMax !== null && mpNow !== null && slept > 0 && !wrote(t, basePath + '/Mp_curr')) {
        setNum(owner, 'Mp_curr', Math.round(Math.min(mpMax, slept >= 6 ? mpMax : mpNow + mpMax * slept / 6)));
    }
    owner.Physiology = physiology;
}
function restoreFully(owner) {
    for (const [current, maximum] of [['Hp_curr', 'Hp_max'], ['Mp_curr', 'Mp_max'], ['Sta_curr', 'Sta_max']]) {
        const top = num(owner, maximum);
        if (top !== null && owner[current] !== undefined)
            setNum(owner, current, top);
    }
}
function stampTouched(next, patch, turn) {
    for (const operation of patch) {
        if (operation.op === 'remove')
            continue;
        const parts = pointerParts(operation.path);
        let record;
        if (parts[0] === 'Mainchar' && parts[1] === 'Conditions' && parts[2])
            record = asRecord(next.Mainchar.Conditions)[parts[2]];
        else if (parts[0] === 'Familiar' && ['Conditions', 'MentalStates', 'InnerThreads'].includes(parts[2]) && parts[3])
            record = asRecord(asRecord(asRecord(next.Familiar)[parts[1]])[parts[2]])[parts[3]];
        else if (parts[0] === 'Narrative' && parts[1] === 'GM_Notes' && parts[2] === 'Active' && parts[3])
            record = asRecord(next.Narrative.GM_Notes.Active)[parts[3]];
        if (isRecord(record))
            record.LastTouchedTurn = turn;
    }
}
/** Presence lives in Scene.Focus: who stays gets the current place, who left gets the time they were last seen. */
function syncPresence(before, next, t) {
    const ids = actorIds(next);
    const was = new Set(Object.keys(asRecord(before.Narrative.Scene.Focus)).filter(key => ids.has(key)));
    const now = new Set(Object.keys(asRecord(next.Narrative.Scene.Focus)).filter(key => ids.has(key)));
    const place = text(tupleValue(next.World.Location));
    const stamp = nowStamp(next);
    const npcs = asRecord(next.Narrative.NPCs);
    const familiar = asRecord(next.Familiar);
    for (const id of ids) {
        const npc = asRecord(npcs[id]);
        const member = asRecord(familiar[id]);
        const isFamiliar = isRecord(familiar[id]);
        const base = isFamiliar ? '/Familiar/' + id : '/Narrative/NPCs/' + id;
        if (now.has(id)) {
            if (place && !wrote(t, base + '/Location')) {
                if (isFamiliar)
                    setTuple(member, 'Location', place);
                if (isRecord(npcs[id]))
                    npc.Location = place;
            }
        }
        else if (was.has(id) && isRecord(npcs[id]) && !wrote(t, '/Narrative/NPCs/' + id + '/LastSeenAt')) {
            npc.LastSeenAt = { ...stamp };
        }
        if (isFamiliar) {
            if (Array.isArray(member.Is_present))
                setTuple(member, 'Is_present', now.has(id));
            else
                member.Is_present = now.has(id);
        }
    }
}
export function reconcileTurn(before, afterModel, patch) {
    const next = clone(afterModel);
    const t = touched(patch);
    const minutes = advanceClock(before, next, t);
    const hours = minutes / 60;
    const turn = (Number(before.Narrative.Turn) || 0) + 1;
    const owners = [[next.Mainchar, '/Mainchar', before.Mainchar]];
    for (const [id, member] of Object.entries(asRecord(next.Familiar)))
        if (isRecord(member))
            owners.push([member, '/Familiar/' + id, asRecord(asRecord(before.Familiar)[id])]);
    for (const [owner, basePath, previous] of owners) {
        dropGarmentStates(owner);
        expireEffects(owner, next);
        const levelled = levelUp(owner, basePath, t);
        // Derived stats move only when what they are made of moved (future-only, like equipment):
        // an unrelated turn never rewrites an old value.
        const effectsMoved = JSON.stringify(effectStatBonus(owner)) !== JSON.stringify(effectStatBonus(previous));
        if (levelled || effectsMoved)
            recalculateEquipmentDerivedStats(owner);
        if (levelled)
            restoreFully(owner);
        if (hours > 0)
            tickBody(owner, basePath, hours, t);
        else
            delete asRecord(owner.Physiology).Slept;
        const physiology = asRecord(owner.Physiology);
        if (Object.keys(physiology).length)
            physiology.LastPhysAt = nowStamp(next);
    }
    syncPresence(before, next, t);
    stampTouched(next, patch, turn);
    next.Narrative.Turn = turn;
    return next;
}
//# sourceMappingURL=turn-reconciliation.js.map