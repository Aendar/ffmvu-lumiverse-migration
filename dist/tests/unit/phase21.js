import { StateService } from '../../src/service/state-service.js';
import { MemoryJsonStorage } from '../../src/persistence/storage-port.js';
import { EventStore } from '../../src/persistence/event-store.js';
import { createProjectionRegistry } from '../../src/shared/projection-registry.js';
import { createReducerRegistry } from '../../src/shared/reducer-registry.js';
import { createDefaultState } from '../../src/shared/state-defaults.js';
import { normalizeState } from '../../src/shared/state-normalize.js';
import { validateState } from '../../src/shared/state-validate.js';
import { buildPromptView } from '../../src/shared/projection.js';
import { buildModelPatchAuthorizationView } from '../../src/shared/patch-policy.js';
import { applyGameStartPayload } from '../../src/shared/domain/gamestart.js';
import { dateFromDayNumber, dayNumber, formatDate, normalizeCalendar, parseDate } from '../../src/shared/domain/calendar.js';
import { translateRetiredOperations } from '../../src/shared/domain/schema19.js';
import { canonicalStringify } from '../../src/shared/hashing.js';
let passed = 0;
function assert(value, message) {
    if (!value)
        throw new Error('ASSERT: ' + message);
    passed += 1;
}
const any = (value) => value;
async function finalize(state, scope, parent, patch, id) {
    const frozen = await state.getProjectionForNode(scope, parent.nodeId);
    return state.finalizeModelAttempt(scope, {
        expectedParentNodeId: parent.nodeId, expectedParentStateHash: parent.stateHash, patch,
        authorization: buildModelPatchAuthorizationView(frozen.view),
        projectionVersion: frozen.projectionVersion, promptProtocolVersion: frozen.promptProtocolVersion,
        anchor: { messageId: id + '-m', variantId: id + '-v', generationId: id + '-g', attemptId: id + '-a', messageRole: 'assistant', lineageAnchorId: id + '-v' },
        requestId: id,
    });
}
/** A chat as the 1.8 preset leaves it: every retired field filled in. */
function oldSave() {
    const state = createDefaultState();
    state.World.Date = ['304 год после падения Империи, 23 июня', 'Date'];
    state.World.Time = ['19:53', 'Time'];
    state.World.Location = ['Каэрфорд, баня у реки', 'Location'];
    delete state.World.Calendar;
    state.Narrative.NPCs = {
        npc_0001: { ID: 'npc_0001', DisplayName: 'Остап', Knowledge: [{ Fact: 'видел пожар', ObservedAt: { Date: '20 июня', Time: '10:00' } }] },
        npc_0002: { ID: 'npc_0002', DisplayName: 'Эйлис' },
    };
    state.Narrative.NextNpcId = 3;
    state.Narrative.Scene = {
        Focus: 'Остап у стойки, Эйлис у двери',
        LastBeat: 'Остап записывает имена',
        OpenLoops: ['оплата'],
        PresentNPCs: ['npc_0001'],
        LocationKey: 'banya',
        RelevantWorldKeys: ['banya'],
        Changed: true,
    };
    state.Narrative.Relationships = { npc_0001__player: { A: 'npc_0001', B: 'player', Bond: 10, LastShift: 'сердится', Dynamic: 'ровно' } };
    state.Narrative.GM_Notes = { Active: { debt: { Subject: 'долг', Source: 'кузнец', NextPressure: 'придёт за деньгами', Status: 'active' } }, Archive: {} };
    state.Narrative.WorldSim = {
        Threads: { bandits: { Actors: ['бандиты'], Source: 'голод', Effect: 'грабят обозы', NextPressure: 'нападут у брода', DueAt: { Date: '25 июня', Time: '06:00' }, Status: 'active' } },
        Pressures: { debt: { Effect: 'цены растут', Status: 'active' } },
        Archive: { 'thread:old': { ID: 'old', Status: 'resolved', Summary: 'старое', ResolvedTurn: 3 } },
        LastShift: 'дождь',
    };
    state.World_Calc.Ruins = { tower: { Summary: 'старая башня' } };
    state.World_Calc.Events = { fire: { Summary: 'пожар', BelievedOccurredAt: { Date: '19 июня', Time: '22:00' } } };
    state.Mainchar.Talents = { iron: { Desc: 'железное здоровье' } };
    state.Mainchar.Ailments = { cold: { Name: 'простуда', Effect: 'кашель' } };
    state.Mainchar.Buffs = { vyn: { Name: 'Выносливость', Desc: 'ST +10' } };
    state.Familiar.npc_0002 = { ID: 'npc_0002', DisplayName: 'Эйлис', Affection: [85, 'Affection'], Is_present: [true, 'Is_present'], Level: [3, 'Level'] };
    state.MVUStatMenu_DB_Ver = 'FFMVU-1.8.0';
    return state;
}
async function main() {
    /* ------------------------------ calendar ------------------------------ */
    const calendar = normalizeCalendar({});
    const june23 = parseDate(calendar, '304 год после падения Империи, 23 июня');
    assert(june23.Year === 304 && june23.Month === 6 && june23.Day === 23, 'date with era and month in genitive is read');
    calendar.Anchor = { ...june23, Weekday: 0 };
    assert(formatDate({ ...calendar, Era: 'год после падения Империи' }, june23) === '304 год после падения Империи, 23 июня, понедельник', 'date is written with its weekday');
    const july1 = dateFromDayNumber(calendar, dayNumber(calendar, june23) + 8);
    assert(july1.Month === 7 && july1.Day === 1 && formatDate(calendar, july1).endsWith('вторник'), 'days roll over months and weekdays');
    const newYear = parseDate(calendar, '2 января', { Year: 304, Month: 12, Day: 30 });
    assert(newYear.Year === 305, 'a date without a year after the end of the year is the next year');
    const lore = normalizeCalendar({ Era: 'лет Короны', Months: [{ Name: 'Жоугел', Of: 'жоугела', Days: 40 }, { Name: 'Тремм', Of: 'тремма', Days: 30 }], Weekdays: ['первень', 'вторень', 'третень'] });
    const loreDate = parseDate(lore, '12 жоугела 88 лет Короны');
    assert(loreDate.Month === 1 && loreDate.Day === 12 && loreDate.Year === 88, 'a setting calendar from the lore is read the same way');
    assert(dateFromDayNumber(lore, dayNumber(lore, loreDate) + 30).Month === 2, 'its own month lengths are counted');
    /* ------------------------------ migration ----------------------------- */
    const migrated = normalizeState(oldSave());
    assert(validateState(migrated).length === 0, 'an old save upgrades to a valid 1.9 state: ' + validateState(migrated).join('; '));
    const scene = migrated.Narrative.Scene;
    assert(canonicalStringify(Object.keys(scene)) === canonicalStringify(['Focus']), 'retired scene fields are gone');
    assert(scene.Focus['сцена'] === 'Остап у стойки, Эйлис у двери' && scene.Focus.npc_0001 === '', 'old Focus text and present NPCs fold into the Focus record');
    assert(!('LastShift' in migrated.Narrative.Relationships.npc_0001__player), 'relationship LastShift is gone');
    assert(migrated.Narrative.WorldSim === undefined, 'WorldSim is gone');
    const notes = migrated.Narrative.GM_Notes.Active;
    assert(notes.bandits.Kind === 'Process' && notes.bandits.Cause === 'голод' && notes.bandits.State === 'грабят обозы' && notes.bandits.Next === 'нападут у брода', 'a process becomes a hidden note with one name per field');
    assert(notes.debt.Cause === 'кузнец' && notes.debt_процесс.Kind === 'Process', 'a colliding pressure gets its own key; old note fields are renamed too');
    assert(Boolean(migrated.Narrative.GM_Notes.Archive['thread:old']), 'the process archive joins the note archive');
    assert(migrated.World_Calc.Ruins === undefined && migrated.World_Calc.Locations.tower.Ruin === true, 'a ruin becomes a location with Ruin: true');
    assert(migrated.World_Calc.Events.fire.OccurredAt.Date === '19 июня' && migrated.World_Calc.Events.fire.Approximate === true, 'an uncertain date becomes OccurredAt marked approximate');
    assert(migrated.Narrative.NPCs.npc_0001.Knowledge[0].LearnedAt.Date === '20 июня' && migrated.Narrative.NPCs.npc_0001.Knowledge[0].ObservedAt === undefined, 'ObservedAt becomes LearnedAt');
    assert(migrated.Mainchar.Talents === undefined && migrated.Mainchar.Skills.iron.Passive === true, 'a talent becomes a passive skill');
    assert(migrated.Mainchar.Ailments === undefined && migrated.Mainchar.Conditions.cold.State === 'простуда' && migrated.Mainchar.Conditions.cold.Cause === 'кашель', 'an ailment becomes a condition');
    assert(migrated.Familiar.npc_0002.Affection === undefined && migrated.Narrative.Relationships.npc_0002__player.Bond === 85, 'familiar Affection becomes Bond towards the player');
    assert(migrated.Familiar.npc_0002.Is_present[0] === false, 'Is_present follows Focus: the familiar had no Focus line');
    assert(migrated.World.Date[0] === '304 год после падения Империи, 23 июня, понедельник' && migrated.World.Calendar.Today.Day === 23, 'the date gets its calendar, numbers and weekday');
    assert(canonicalStringify(normalizeState(migrated)) === canonicalStringify(migrated), 'the upgrade is idempotent');
    const eraInTime = createDefaultState();
    eraInTime.World.Date = ['23 июня', 'Date'];
    eraInTime.World.Time = ['19:53, 304 год после падения Империи', 'Time'];
    delete eraInTime.World.Calendar;
    const fromTime = normalizeState(eraInTime);
    assert(fromTime.World.Time[0] === '19:53' && fromTime.World.Date[0] === '304 год после падения Империи, 23 июня, понедельник', 'an era kept after the time moves into the date');
    /* ------------------------- old preset operations ----------------------- */
    const translated = translateRetiredOperations(migrated, [
        { op: 'replace', path: '/Narrative/Turn', value: 1 },
        { op: 'replace', path: '/Narrative/NextNpcId', value: 3 },
        { op: 'replace', path: '/Narrative/Scene/LastBeat', value: 'x' },
        { op: 'replace', path: '/Narrative/Scene/OpenLoops', value: ['x'] },
        { op: 'replace', path: '/Narrative/Scene/PresentNPCs', value: ['npc_0001', 'npc_0002'] },
        { op: 'replace', path: '/Narrative/Scene/Focus', value: 'все у стойки' },
        { op: 'add', path: '/Narrative/WorldSim/Threads/wolves', value: { Effect: 'воют', NextPressure: 'придут' } },
        { op: 'replace', path: '/Narrative/WorldSim/Threads/bandits/NextPressure', value: 'отступят' },
        { op: 'replace', path: '/Narrative/WorldSim/LastShift', value: 'x' },
        { op: 'add', path: '/World_Calc/Ruins/well', value: { Summary: 'колодец' } },
        { op: 'add', path: '/Mainchar/Talents/keen', value: { Desc: 'зоркость' } },
        { op: 'add', path: '/Mainchar/Ailments/cut', value: { Name: 'порез' } },
        { op: 'replace', path: '/Familiar/npc_0002/Affection/0', value: 90 },
        { op: 'replace', path: '/Narrative/Relationships/npc_0001__player/LastShift', value: 'x' },
        { op: 'replace', path: '/Mainchar/Physiology/LastPhysAt', value: { Date: 'x', Time: 'y' } },
    ]);
    const paths = translated.map(operation => operation.path);
    assert(!paths.some(path => /Turn$|NextNpcId|LastBeat|OpenLoops|PresentNPCs|LastShift|LastPhysAt|WorldSim|Ruins|Talents|Ailments|Affection/.test(path)), 'no write to a retired field survives: ' + paths.join(', '));
    assert(paths.includes('/Narrative/GM_Notes/Active/wolves') && paths.includes('/Narrative/GM_Notes/Active/bandits/Next'), 'process writes land in the hidden notes');
    assert(paths.includes('/World_Calc/Locations/well') && paths.includes('/Mainchar/Skills/keen') && paths.includes('/Mainchar/Conditions/cut'), 'ruins, talents and ailments land in their 1.9 owners');
    const bond = translated.find(operation => operation.path === '/Narrative/Relationships/npc_0002__player/Bond');
    assert(bond && any(bond).value === 90, 'Affection lands on Bond');
    const focus = translated.find(operation => operation.path === '/Narrative/Scene/Focus');
    assert(focus && any(focus).value['сцена'] === 'все у стойки' && 'npc_0002' in any(focus).value && 'npc_0001' in any(focus).value, 'old Focus text and PresentNPCs become one Focus record');
    /* ----------------------------- turns, end to end ----------------------- */
    const storage = new MemoryJsonStorage();
    const service = new StateService(storage, createReducerRegistry(), createProjectionRegistry());
    const scope = { userId: 'u', chatId: 'turns' };
    const seed = applyGameStartPayload(createDefaultState(), {
        date: '304 год после падения Империи, 23 июня', weekday: 0, time: '23:00', weather: 'ясно', location: 'Каэрфорд',
        name: 'Андар', age: '34', gender: 'м', race: 'человек', occupation: 'наёмник', charisma: 85, level: 1, exp: 2300, core: 0,
        weaponRequest: '', stats: { str: 15, agi: 15, con: 15, int: 10, wis: 10 },
    });
    seed.Mainchar.Physiology = { ...seed.Mainchar.Physiology, Hunger: 2, Thirst: 2, Bladder: 2, Reproductive: { SemenMl: 100, SemenCapacityMl: 400 } };
    seed.Mainchar.Sta_curr[0] = 10;
    seed.Mainchar.Mp_curr[0] = 1;
    seed.Narrative.NPCs = { npc_0001: { ID: 'npc_0001', DisplayName: 'Остап' } };
    seed.Narrative.NextNpcId = 2;
    seed.Narrative.Scene.Focus = { player: 'у стойки', npc_0001: 'за стойкой' };
    seed.Mainchar.Conditions = { bruise: { State: 'синяк', Severity: 'low', Status: 'active' } };
    const genesis = await service.createGenesis(scope, { state: seed });
    assert(genesis.state.World.Date[0] === '304 год после падения Империи, 23 июня, понедельник', 'a new game fixes the calendar from its start date and weekday');
    const quiet = await finalize(service, scope, genesis, [], 'quiet');
    assert(quiet.state.World.Time[0] === '23:01' && quiet.state.Narrative.Turn === 1, 'an empty patch is still a turn: one minute, the next turn number');
    const levelled = quiet.state;
    assert(levelled.Mainchar.Level[0] === 3 && levelled.Mainchar.Exp[0] === 300 && levelled.Mainchar['Core-points'][0] === 10, 'experience over 1000 becomes levels and core points');
    assert(levelled.Mainchar.Sta_curr[0] === levelled.Mainchar.Sta_max[0] && levelled.Mainchar.Hp_max[0] > genesis.state.Mainchar.Hp_max[0], 'a level up restores everything and raises the maxima');
    assert(levelled.Narrative.NPCs.npc_0001.Location === 'Каэрфорд', 'someone in Focus is where the player is');
    // A night: the model writes only the morning time and that the player slept 8 hours.
    const night = await finalize(service, scope, quiet, [
        { op: 'replace', path: '/World/Time/0', value: '07:01' },
        { op: 'add', path: '/Mainchar/Physiology/Slept', value: 8 },
        { op: 'replace', path: '/Mainchar/Sta_curr/0', value: 5 },
        { op: 'replace', path: '/Mainchar/Conditions/bruise/Severity', value: 'moderate' },
        { op: 'remove', path: '/Narrative/Scene/Focus/npc_0001' },
    ], 'night');
    const morning = night.state;
    assert(morning.World.Date[0] === '304 год после падения Империи, 24 июня, вторник' && morning.World.Time[0] === '07:01', '07:00 after 23:00 without a new date is the next morning');
    const evening = quiet.state.Mainchar.Physiology;
    assert(Math.abs(morning.Mainchar.Physiology.Hunger - (evening.Hunger + 0.12 * 8)) < 0.001 && Math.abs(morning.Mainchar.Physiology.Bladder - (evening.Bladder + 0.575 * 8)) < 0.001, 'needs grow at sleep rates through the night');
    assert(morning.Mainchar.Physiology.Slept === undefined && morning.Mainchar.Physiology.LastPhysAt.Time === '07:01', 'the sleep mark is consumed and the recount time moves');
    assert(morning.Mainchar.Sta_curr[0] === 5, 'a value the model wrote wins over recovery');
    assert(morning.Mainchar.Mp_curr[0] === morning.Mainchar.Mp_max[0], 'six hours of sleep restore MP');
    const refill = 100 + (400 / 24) * (1 / 60 + 8);
    assert(Math.abs(morning.Mainchar.Physiology.Reproductive.SemenMl - refill) < 0.05, 'without a card rate the reserve refills in a day: ' + morning.Mainchar.Physiology.Reproductive.SemenMl);
    assert(morning.Narrative.NPCs.npc_0001.LastSeenAt.Time === '07:01', 'leaving Focus stamps when the NPC was last seen');
    assert(morning.Mainchar.Conditions.bruise.LastTouchedTurn === 2, 'a touched condition gets the turn stamped by the system');
    // Eating and a dated buff with Mods.
    const meal = await finalize(service, scope, night, [
        { op: 'replace', path: '/World/Time/0', value: '09:01' },
        { op: 'replace', path: '/Mainchar/Physiology/Hunger', value: 0 },
        { op: 'add', path: '/Mainchar/Buffs/kremnevka', value: { Name: 'Кремнёвка', Mods: { Sta_max: 10, Thirst: 'x2' }, Until: { Date: '24 июня', Time: '12:00' } } },
    ], 'meal');
    const fed = meal.state;
    assert(fed.Mainchar.Physiology.Hunger === 0, 'the model says he ate: the automatic growth does not override it');
    assert(Math.abs(fed.Mainchar.Physiology.Thirst - (morning.Mainchar.Physiology.Thirst + 0.45 * 2 * 2)) < 0.01, 'a buff multiplier changes the rate');
    assert(fed.Mainchar.Sta_max[0] === morning.Mainchar.Sta_max[0] + 10, 'a buff Mods bonus is counted in the maximum');
    const later = await finalize(service, scope, meal, [{ op: 'replace', path: '/World/Time/0', value: '13:00' }], 'later');
    assert(!('kremnevka' in later.state.Mainchar.Buffs) && any(later.state.Mainchar).Sta_max[0] === morning.Mainchar.Sta_max[0], 'a dated buff ends by itself and its bonus goes with it');
    const store = new EventStore(storage);
    const commits = [];
    for (const id of night.committedNodeIds)
        commits.push(await store.readCommit(scope, id));
    assert(commits.some(commit => String(commit.note).includes('turn-reconciliation-v1') && commit.kind === 'system'), 'the automation is an explicit system commit of the turn');
    const replayed = await new StateService(storage, createReducerRegistry(), createProjectionRegistry()).materializer.materialize(scope, later.nodeId);
    assert(replayed.stateHash === later.stateHash, 'the turns replay to the same state after a restart');
    /* ------------------------------ model view ----------------------------- */
    const view = buildPromptView(later.state).view;
    assert(!('Version' in view) && !('ProjectionMeta' in view) && !('Turn' in view.Narrative) && !('Archive' in view.Narrative.GM_Notes), 'the model sees no versions, counters, turn number or archives');
    assert(typeof view.Mainchar.Hp_max === 'number' && !('Image' in view.Mainchar) && !('Calendar' in view.World), 'values without labels, no portrait, no calendar machinery');
    assert(Number.isInteger(view.Mainchar.Physiology.Hunger * 10) && !('LastPhysAt' in view.Mainchar.Physiology), 'needs rounded to a tenth, no recount time');
    const dueState = structuredClone(later.state);
    dueState.Narrative.GM_Notes.Active.trap = { Subject: 'засада', DueAt: { Date: '24 июня', Time: '10:00' }, Status: 'active' };
    dueState.Narrative.GM_Notes.Active.later = { Subject: 'ярмарка', DueAt: { Date: '30 июня', Time: '10:00' }, Status: 'active' };
    const dueView = buildPromptView(dueState).view;
    assert(dueView.Narrative.GM_Notes.Active.trap.Due === true && dueView.Narrative.GM_Notes.Active.later.Due === undefined, 'a record whose time has come is marked Due for the model');
    // The live preset of 1.8 still commits on 1.9: retired writes are translated, nothing sinks the turn.
    const legacyTurn = await finalize(service, scope, later, [
        { op: 'replace', path: '/Narrative/Turn', value: 5 },
        { op: 'replace', path: '/Narrative/Scene/Focus', value: 'Андар у окна' },
        { op: 'replace', path: '/Narrative/Scene/PresentNPCs', value: ['npc_0001'] },
        { op: 'replace', path: '/Narrative/Scene/LastBeat', value: 'смотрит в окно' },
        { op: 'replace', path: '/Narrative/Scene/LocationKey', value: 'okno' },
    ], 'legacy');
    const legacyFocus = legacyTurn.state.Narrative.Scene.Focus;
    assert(legacyTurn.status === 'committed' && legacyFocus['сцена'] === 'Андар у окна' && 'npc_0001' in legacyFocus, 'an old-preset turn commits on 1.9');
    console.log(`phase21 schema 1.9 checks passed: ${passed}`);
}
main();
//# sourceMappingURL=phase21.js.map