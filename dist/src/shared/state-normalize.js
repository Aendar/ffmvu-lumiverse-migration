import { LEGACY_REDUCER_VERSION, STATE_SCHEMA_VERSION, V160_REDUCER_VERSION, V170_REDUCER_VERSION, V180_REDUCER_VERSION } from './state-schema.js';
import { createLegacyDefaultState, DEFAULT_STATE_V160, LEGACY_DEFAULT_STATE } from './state-defaults.js';
import { flattenOutfit } from './domain/outfit.js';
import { migrateToV190 } from './domain/schema19.js';
import { asArray, asRecord, clamp, clone, isRecord, lower, text, tupleValue, uniqueStrings } from './domain/value-utils.js';
const CLOTHING_SLOTS = new Set(['Head', 'Torso', 'Legs', 'Feet', 'Extra']);
const CLOTHING_LAYERS = new Set(['Underwear', 'Base', 'Outerwear']);
const CLOTHING_STAT_FIELDS = [
    'WeaponDamage', 'WeaponMagDamage', 'ArmorPDefBonus', 'ArmorMDefBonus',
    'StrBonus', 'AgiBonus', 'ConBonus', 'IntBonus', 'WisBonus', 'ChaBonus',
    'MaxHPBonus', 'MaxMPBonus', 'Effects', 'SpecialAbility', 'EquipmentLevel', 'Rarity', 'Qty',
];
const RESOLVED_STATUSES = new Set([
    'resolved', 'closed', 'paid', 'paid off', 'paid_off', 'invalid', 'expired',
    'cancelled', 'canceled', 'complete', 'completed', 'fulfilled', 'dead',
]);
function mergeDefaults(target, source) {
    for (const [key, value] of Object.entries(source)) {
        if (target[key] === undefined || target[key] === null)
            target[key] = clone(value);
        else if (isRecord(target[key]) && isRecord(value))
            mergeDefaults(target[key], value);
    }
    return target;
}
function normalizeClothingItem(key, value) {
    const item = isRecord(value) ? clone(value) : {};
    const originalSlot = text(item.Slot).trim();
    item.Name = text(item.Name).trim() || key;
    item.Type = 'Clothing';
    item.Slot = CLOTHING_SLOTS.has(originalSlot) ? originalSlot : 'Extra';
    const layer = text(item.Layer).trim();
    item.Layer = CLOTHING_LAYERS.has(layer) ? layer : 'Base';
    if (item.Slot === 'Extra' && !text(item.Placement).trim())
        item.Placement = originalSlot || key;
    for (const field of ['Color', 'Material', 'Appearance', 'Condition', 'Arrangement']) {
        item[field] = item[field] === undefined || item[field] === null ? '' : text(item[field]);
    }
    for (const field of CLOTHING_STAT_FIELDS)
        delete item[field];
    return item;
}
function isClothingTombstone(key, value) {
    if (!isRecord(value) || Object.keys(value).length === 0)
        return true;
    const allowed = new Set([
        'Name', 'Type', 'Slot', 'Layer', 'Placement',
        'Color', 'Material', 'Appearance', 'Condition', 'Arrangement',
    ]);
    if (Object.keys(value).some(field => !allowed.has(field)))
        return false;
    return text(value.Name).trim() === key &&
        lower(value.Type) === 'clothing' &&
        text(value.Slot).trim() === 'Extra' &&
        text(value.Layer).trim() === 'Base' &&
        text(value.Placement).trim() === key &&
        ['Color', 'Material', 'Appearance', 'Condition', 'Arrangement']
            .every(field => !text(value[field]).trim());
}
function normalizeOutfit(owner) {
    if (!isRecord(owner.Outfit))
        owner.Outfit = { Initialized: false, Worn: {}, Wardrobe: {} };
    const outfit = asRecord(owner.Outfit);
    outfit.Initialized = Boolean(outfit.Initialized);
    outfit.Worn = asRecord(outfit.Worn);
    outfit.Wardrobe = asRecord(outfit.Wardrobe);
    for (const bucket of ['Worn', 'Wardrobe']) {
        const current = asRecord(outfit[bucket]);
        const opposite = asRecord(bucket === 'Worn' ? outfit.Wardrobe : outfit.Worn);
        for (const [key, item] of Object.entries(current)) {
            const itemRecord = asRecord(item);
            const identityKey = text(itemRecord.Name).trim() || key;
            const candidates = [opposite[key], opposite[identityKey], current[identityKey]];
            const realTwin = candidates.find(candidate => candidate !== item && isRecord(candidate) && !isClothingTombstone(identityKey, candidate));
            if (isClothingTombstone(identityKey, item) &&
                (!isRecord(item) || Object.keys(item).length === 0 || Boolean(realTwin))) {
                delete current[key];
                continue;
            }
            current[key] = normalizeClothingItem(key, item);
        }
    }
}
function migrateProjectionPaths(state) {
    const narrative = asRecord(state.Narrative);
    const npcs = asRecord(narrative.NPCs);
    for (const bucket of ['Hot', 'Warm']) {
        for (const [id, npc] of Object.entries(asRecord(npcs[bucket]))) {
            if (/^npc_\d{4,}$/.test(id) && !npcs[id])
                npcs[id] = npc;
        }
        delete npcs[bucket];
    }
    delete npcs.ColdCount;
    narrative.NPCs = npcs;
    const familiar = asRecord(state.Familiar);
    for (const [id, member] of Object.entries(asRecord(familiar.Hot))) {
        if (!familiar[id])
            familiar[id] = member;
    }
    delete familiar.Hot;
    delete familiar.ColdCount;
    state.Familiar = familiar;
    const gmNotes = asRecord(narrative.GM_Notes);
    gmNotes.Active = asRecord(gmNotes.Active);
    for (const [id, note] of Object.entries(asRecord(gmNotes.Candidates))) {
        if (!asRecord(gmNotes.Active)[id])
            asRecord(gmNotes.Active)[id] = note;
    }
    delete gmNotes.Candidates;
    delete gmNotes.ActiveCount;
    narrative.GM_Notes = gmNotes;
    const chekhov = asRecord(narrative.Chekhov);
    chekhov.Active = asRecord(chekhov.Active);
    for (const [id, seed] of Object.entries(asRecord(chekhov.Candidates))) {
        if (!asRecord(chekhov.Active)[id])
            asRecord(chekhov.Active)[id] = seed;
    }
    delete chekhov.Candidates;
    delete chekhov.ActiveCount;
    delete chekhov.ArchiveCount;
    delete chekhov.AuditDue;
    narrative.Chekhov = chekhov;
    const worldSim = asRecord(narrative.WorldSim);
    delete worldSim.ColdCount;
    narrative.WorldSim = worldSim;
    state.Narrative = narrative;
    delete state.ColdIndex;
    delete state.ProjectionMeta;
    return state;
}
function recordTurn(record) {
    if (!isRecord(record))
        return 0;
    return Number(record.ResolvedTurn ?? record.LastTouchedTurn ?? record.LastShiftTurn ?? record.Turn ?? 0) || 0;
}
function trimRecord(record, limit) {
    const entries = Object.entries(asRecord(record));
    entries.sort((a, b) => recordTurn(b[1]) - recordTurn(a[1]));
    return Object.fromEntries(entries.slice(0, limit));
}
function compactArchive(id, record, turn) {
    const source = asRecord(record);
    return {
        ID: source.ID || id,
        Status: source.Status || 'resolved',
        Summary: source.Outcome || source.Summary || source.Payoff || source.Setup || source.Subject || source.Title || '',
        ResolvedTurn: Number(source.ResolvedTurn ?? turn) || turn,
        LastTouchedTurn: Number(source.LastTouchedTurn ?? turn) || turn,
    };
}
function archiveResolved(activeRaw, archiveRaw, turn, prefix) {
    const active = asRecord(activeRaw);
    const nextArchive = asRecord(archiveRaw);
    for (const [id, value] of Object.entries(active)) {
        if (!isRecord(value) || !RESOLVED_STATUSES.has(lower(value.Status)))
            continue;
        nextArchive[prefix ? prefix + id : id] = compactArchive(id, value, turn);
        delete active[id];
    }
    return nextArchive;
}
function inferRelationshipRefs(key, relation) {
    const existingA = text(relation.A).trim();
    const existingB = text(relation.B).trim();
    if (existingA && existingB)
        return relation;
    const normalizedKey = text(key).trim();
    let inferredA = existingA;
    let inferredB = existingB;
    const playerWords = '(?:player|user|pc|mainchar)';
    let match = normalizedKey.match(new RegExp('^' + playerWords + '_(npc_\\d{4,})$', 'i'));
    if (match) {
        inferredA ||= 'player';
        inferredB ||= match[1] ?? '';
    }
    match ||= normalizedKey.match(new RegExp('^(npc_\\d{4,})_' + playerWords + '$', 'i'));
    if (match && !inferredB) {
        inferredA ||= match[1] ?? '';
        inferredB ||= 'player';
    }
    if (!inferredA || !inferredB) {
        const pair = normalizedKey.match(/^(npc_\d{4,})_(npc_\d{4,})$/i);
        if (pair) {
            inferredA ||= pair[1] ?? '';
            inferredB ||= pair[2] ?? '';
        }
    }
    if (inferredA)
        relation.A = ['user', 'pc', 'mainchar'].includes(lower(inferredA)) ? 'player' : inferredA;
    if (inferredB)
        relation.B = ['user', 'pc', 'mainchar'].includes(lower(inferredB)) ? 'player' : inferredB;
    return relation;
}
function actorAliasMap(state) {
    const aliases = new Map();
    const add = (alias, canonical) => {
        const key = lower(tupleValue(alias));
        if (key && !aliases.has(key))
            aliases.set(key, canonical);
    };
    for (const alias of ['player', 'user', '{{user}}', 'pc', 'mainchar'])
        add(alias, 'player');
    add(state.Mainchar.Name, 'player');
    for (const [id, npcRaw] of Object.entries(asRecord(state.Narrative.NPCs))) {
        const npc = asRecord(npcRaw);
        add(id, id);
        add(npc.ID, id);
        add(npc.DisplayName, id);
        add(npc.Name, id);
        for (const alias of asArray(npc.Aliases))
            add(alias, id);
    }
    for (const [id, memberRaw] of Object.entries(asRecord(state.Familiar))) {
        const member = asRecord(memberRaw);
        add(id, id);
        add(member.ID, id);
        add(member.Name, id);
        add(member.DisplayName, id);
        for (const alias of asArray(member.Aliases))
            add(alias, id);
    }
    return aliases;
}
function canonicalActorRef(value, aliases) {
    const raw = text(value).trim();
    return aliases.get(lower(raw)) || raw;
}
export function normalizeStateV158(input) {
    const raw = isRecord(input) ? clone(input) : createLegacyDefaultState();
    migrateProjectionPaths(raw);
    mergeDefaults(raw, clone(LEGACY_DEFAULT_STATE));
    const state = raw;
    // Omit<> preserves the legacy index signature, so explicitly restore the
    // structural narrative type here instead of letting known fields widen to
    // `unknown` under strict compilation.
    const narrative = state.Narrative;
    normalizeOutfit(state.Mainchar);
    for (const member of Object.values(asRecord(state.Familiar))) {
        if (isRecord(member))
            normalizeOutfit(member);
    }
    const turn = Math.max(0, Math.trunc(Number(narrative.Turn) || 0));
    narrative.Turn = turn;
    narrative.NextNpcId = Math.max(1, Math.trunc(Number(narrative.NextNpcId) || 1));
    narrative.Scene.OpenLoops = uniqueStrings(narrative.Scene.OpenLoops).slice(-12);
    narrative.Scene.PresentNPCs = uniqueStrings(narrative.Scene.PresentNPCs).slice(0, 24);
    narrative.Scene.RelevantWorldKeys = uniqueStrings(narrative.Scene.RelevantWorldKeys).slice(0, 24);
    let highestNpcId = 0;
    for (const [id, npcRaw] of Object.entries(asRecord(narrative.NPCs))) {
        if (!isRecord(npcRaw))
            continue;
        const numericId = /^npc_\d{4,}$/.test(id) ? Number(id.slice(4)) : 0;
        if (Number.isFinite(numericId))
            highestNpcId = Math.max(highestNpcId, numericId);
        npcRaw.ID = id;
        npcRaw.Aliases = uniqueStrings(npcRaw.Aliases).slice(0, 8);
        if (!text(npcRaw.DisplayName).trim()) {
            const aliases = asArray(npcRaw.Aliases);
            const fallbackName = text(npcRaw.Name).trim() || text(aliases[0]).trim();
            if (fallbackName)
                npcRaw.DisplayName = fallbackName;
        }
        if (Array.isArray(npcRaw.CurrentThought))
            npcRaw.CurrentThought = npcRaw.CurrentThought.at(-1) || '';
        if (Array.isArray(npcRaw.Knowledge))
            npcRaw.Knowledge = npcRaw.Knowledge.slice(-20);
        else if (isRecord(npcRaw.Knowledge))
            npcRaw.Knowledge = trimRecord(npcRaw.Knowledge, 20);
        if (isRecord(npcRaw.Agenda)) {
            delete npcRaw.Agenda.History;
            delete npcRaw.Agenda.Log;
            delete npcRaw.Agenda.Diary;
            delete npcRaw.Agenda.Past;
        }
    }
    narrative.NextNpcId = Math.max(narrative.NextNpcId, highestNpcId + 1);
    const actorAliases = actorAliasMap(state);
    narrative.Scene.PresentNPCs = uniqueStrings(narrative.Scene.PresentNPCs.map(value => canonicalActorRef(value, actorAliases))).slice(0, 24);
    for (const [relationId, relationRaw] of Object.entries(asRecord(narrative.Relationships))) {
        if (!isRecord(relationRaw))
            continue;
        const relation = inferRelationshipRefs(relationId, relationRaw);
        relation.A = canonicalActorRef(relation.A, actorAliases);
        relation.B = canonicalActorRef(relation.B, actorAliases);
        relation.Bond = clamp(relation.Bond, -100, 100);
        relation.Sparks = clamp(relation.Sparks, 0, 100);
        relation.Grudge = clamp(relation.Grudge, 0, 100);
        delete relation.History;
        delete relation.Log;
    }
    narrative.GM_Notes.Archive = archiveResolved(narrative.GM_Notes.Active, narrative.GM_Notes.Archive, turn, '');
    narrative.GM_Notes.Archive = trimRecord(narrative.GM_Notes.Archive, 30);
    narrative.Chekhov.Archive = archiveResolved(narrative.Chekhov.Active, narrative.Chekhov.Archive, turn, '');
    narrative.Chekhov.Archive = trimRecord(narrative.Chekhov.Archive, 50);
    narrative.Chekhov.AuditEvery = Math.max(4, Math.min(30, Math.trunc(Number(narrative.Chekhov.AuditEvery) || 8)));
    narrative.Chekhov.LastAuditTurn = Math.max(0, Math.trunc(Number(narrative.Chekhov.LastAuditTurn) || 0));
    narrative.WorldSim.Archive = archiveResolved(narrative.WorldSim.Threads, narrative.WorldSim.Archive, turn, 'thread:');
    narrative.WorldSim.Archive = archiveResolved(narrative.WorldSim.Pressures, narrative.WorldSim.Archive, turn, 'pressure:');
    narrative.WorldSim.Archive = trimRecord(narrative.WorldSim.Archive, 30);
    state.MVUStatMenu_DB_Ver = LEGACY_REDUCER_VERSION;
    state.GameStarted = Boolean(state.GameStarted);
    return state;
}
const CONDITION_SEVERITIES = new Set(['low', 'moderate', 'high']);
function compactStateText(value, limit = 320) {
    return text(value).trim().slice(0, limit);
}
function currentStatus(value) {
    return RESOLVED_STATUSES.has(lower(value)) ? 'resolved' : 'active';
}
function optionalTurn(value) {
    const turn = Math.trunc(Number(value));
    return Number.isFinite(turn) && turn >= 0 ? turn : undefined;
}
function normalizeConditions(value, limit) {
    const result = {};
    for (const [id, raw] of Object.entries(asRecord(value))) {
        if (Object.keys(result).length >= limit || !isRecord(raw))
            break;
        if (currentStatus(raw.Status) === 'resolved')
            continue;
        const state = compactStateText(raw.State || raw.Name || raw.Label);
        if (!state)
            continue;
        const severityRaw = lower(raw.Severity);
        const entry = {
            State: state,
            Severity: CONDITION_SEVERITIES.has(severityRaw) ? severityRaw : 'moderate',
            Status: 'active',
        };
        const cause = compactStateText(raw.Cause);
        const clearWhen = compactStateText(raw.ClearWhen);
        const lastTouchedTurn = optionalTurn(raw.LastTouchedTurn);
        if (cause)
            entry.Cause = cause;
        if (clearWhen)
            entry.ClearWhen = clearWhen;
        if (lastTouchedTurn !== undefined)
            entry.LastTouchedTurn = lastTouchedTurn;
        result[id] = entry;
    }
    return result;
}
function normalizeInnerThreads(value, limit) {
    const result = {};
    for (const [id, raw] of Object.entries(asRecord(value))) {
        if (Object.keys(result).length >= limit || !isRecord(raw))
            break;
        if (currentStatus(raw.Status) === 'resolved')
            continue;
        const subject = compactStateText(raw.Subject);
        const stance = compactStateText(raw.Stance);
        const tension = compactStateText(raw.Tension);
        if (!subject && !tension)
            continue;
        const entry = { Subject: subject, Stance: stance, Tension: tension, Status: 'active' };
        const lastTouchedTurn = optionalTurn(raw.LastTouchedTurn);
        if (lastTouchedTurn !== undefined)
            entry.LastTouchedTurn = lastTouchedTurn;
        result[id] = entry;
    }
    return result;
}
function normalizeAgenda(value) {
    if (!isRecord(value) || currentStatus(value.Status) === 'resolved')
        return undefined;
    const agenda = { Status: 'active' };
    for (const key of ['CurrentGoal', 'NextAction', 'Deadline', 'Location', 'Pressure']) {
        const current = compactStateText(value[key]);
        if (current)
            agenda[key] = current;
    }
    return Object.keys(agenda).length > 1 ? agenda : undefined;
}
/** Frozen 1.6 normalization, retained exactly for historic replay. */
export function normalizeStateV160(input) {
    const legacy = normalizeStateV158(input);
    const raw = clone(legacy);
    mergeDefaults(raw, clone(DEFAULT_STATE_V160));
    const mainchar = asRecord(raw.Mainchar);
    const narrative = asRecord(raw.Narrative);
    delete mainchar.Mental_state;
    mainchar.Conditions = normalizeConditions(mainchar.Conditions, 8);
    delete narrative.Chekhov;
    const scene = asRecord(narrative.Scene);
    scene.OpenLoops = uniqueStrings(scene.OpenLoops).slice(-2);
    narrative.Scene = scene;
    const npcs = asRecord(narrative.NPCs);
    for (const npcRaw of Object.values(npcs)) {
        if (!isRecord(npcRaw))
            continue;
        delete npcRaw.CurrentThought;
        delete npcRaw.Mental_state;
        delete npcRaw.InternalThoughts;
        delete npcRaw.Thoughts;
        const agenda = normalizeAgenda(npcRaw.Agenda);
        if (agenda)
            npcRaw.Agenda = agenda;
        else
            delete npcRaw.Agenda;
    }
    narrative.NPCs = npcs;
    const familiar = asRecord(raw.Familiar);
    for (const memberRaw of Object.values(familiar)) {
        if (!isRecord(memberRaw))
            continue;
        delete memberRaw.Mental_state;
        delete memberRaw.CurrentThought;
        memberRaw.Conditions = normalizeConditions(memberRaw.Conditions, 8);
        memberRaw.MentalStates = normalizeConditions(memberRaw.MentalStates, 2);
        memberRaw.InnerThreads = normalizeInnerThreads(memberRaw.InnerThreads, 2);
        const agenda = normalizeAgenda(memberRaw.Agenda);
        if (agenda)
            memberRaw.Agenda = agenda;
        else
            delete memberRaw.Agenda;
    }
    raw.Familiar = familiar;
    raw.Narrative = narrative;
    raw.MVUStatMenu_DB_Ver = V160_REDUCER_VERSION;
    return raw;
}
const LEGACY_FAMILIAR_BIOGRAPHY_FIELDS = [
    'Hair_Style', 'Personality', 'Physical_Features', 'ExSkill', 'Bio', 'Biography',
];
function normalizePhysiology(value, date, time, legacyValue) {
    const source = asRecord(value);
    const legacy = asRecord(legacyValue);
    const read = (field) => source[field] !== undefined ? source[field] : legacy[field];
    const bounded = (field) => clamp(read(field), 0, 10);
    const last = asRecord(source.LastPhysAt ?? legacy.LastPhysAt);
    const result = {
        Hunger: bounded('Hunger'),
        Thirst: bounded('Thirst'),
        Bladder: bounded('Bladder'),
        // Ten denotes the orgasm event itself; a persisted value is always its
        // post-event/ongoing state, capped at the pre-event handoff threshold.
        Arousal: Math.min(9, bounded('Arousal')),
        LastPhysAt: {
            Date: text(last.Date).trim() || text(date).trim(),
            Time: text(last.Time).trim() || text(time).trim(),
        },
    };
    const reproductive = asRecord(source.Reproductive);
    const legacyReproductive = asRecord(legacy.Reproductive);
    const semenMl = source.SemenMl ?? reproductive.SemenMl ?? legacy.SemenMl ?? legacyReproductive.SemenMl;
    const capacityMl = source.SemenCapacityMl ?? reproductive.SemenCapacityMl ?? legacy.SemenCapacityMl ?? legacyReproductive.SemenCapacityMl;
    if (semenMl !== undefined || capacityMl !== undefined) {
        const capacity = Number(capacityMl);
        const normalizedCapacity = Number.isFinite(capacity) && capacity >= 0 ? capacity : null;
        const semen = Number(semenMl);
        const normalizedSemen = Number.isFinite(semen) && semen >= 0
            ? (normalizedCapacity === null ? semen : Math.min(semen, normalizedCapacity))
            : null;
        result.Reproductive = { SemenMl: normalizedSemen, SemenCapacityMl: normalizedCapacity };
    }
    return result;
}
function stripRetiredErectionTracking(value) {
    if (Array.isArray(value))
        return value.map(stripRetiredErectionTracking);
    if (!isRecord(value))
        return value;
    return Object.fromEntries(Object.entries(value)
        .filter(([key]) => key !== 'ErectionCapacity' && key !== 'ErectionLevel')
        .map(([key, child]) => [key, stripRetiredErectionTracking(child)]));
}
function legacyHphPhysiology(value, actorId, player = false) {
    const hph = asRecord(value);
    const aliases = player
        ? ['player', 'mainchar', 'user', '{{user}}']
        : [actorId, 'familiar:' + actorId];
    for (const alias of aliases) {
        const physiology = asRecord(asRecord(hph[alias]).Physiology);
        if (Object.keys(physiology).length)
            return physiology;
    }
    return {};
}
function normalizeHph(value) {
    const normalized = {};
    for (const [ownerId, ownerRaw] of Object.entries(asRecord(value))) {
        const owner = asRecord(ownerRaw);
        const next = {};
        for (const field of ['Penis', 'Scrotum', 'Sex']) {
            if (owner[field] !== undefined)
                next[field] = stripRetiredErectionTracking(owner[field]);
        }
        if (Object.keys(next).length)
            normalized[ownerId] = next;
    }
    return Object.keys(normalized).length ? normalized : undefined;
}
/** Frozen 1.7 normalization: general physiology is persistent; HPH is geometry only. */
export function normalizeStateV170(input) {
    const v160 = normalizeStateV160(input);
    const raw = clone(v160);
    const world = asRecord(raw.World);
    const date = tupleValue(world.Date);
    const time = tupleValue(world.Time);
    const narrative = asRecord(raw.Narrative);
    const scene = asRecord(narrative.Scene);
    const mainchar = asRecord(raw.Mainchar);
    mainchar.Physiology = normalizePhysiology(mainchar.Physiology, date, time, legacyHphPhysiology(scene.HPH, 'player', true));
    const familiar = asRecord(raw.Familiar);
    for (const [familiarId, memberRaw] of Object.entries(familiar)) {
        if (!isRecord(memberRaw))
            continue;
        for (const field of LEGACY_FAMILIAR_BIOGRAPHY_FIELDS)
            delete memberRaw[field];
        if (memberRaw.CurrentHairstyle !== undefined) {
            const current = text(tupleValue(memberRaw.CurrentHairstyle)).trim();
            if (current)
                memberRaw.CurrentHairstyle = [current, 'Current Hairstyle'];
            else
                delete memberRaw.CurrentHairstyle;
        }
        memberRaw.Physiology = normalizePhysiology(memberRaw.Physiology, date, time, legacyHphPhysiology(scene.HPH, familiarId));
    }
    raw.Familiar = familiar;
    const hph = normalizeHph(scene.HPH);
    if (hph)
        scene.HPH = hph;
    else
        delete scene.HPH;
    narrative.Scene = scene;
    raw.Narrative = narrative;
    raw.MVUStatMenu_DB_Ver = V170_REDUCER_VERSION;
    return raw;
}
/** Frozen 1.8 normalization: clothes are one flat record per actor, see domain/outfit.ts. */
export function normalizeStateV180(input) {
    const state = normalizeStateV170(input);
    for (const actor of [state.Mainchar, ...Object.values(asRecord(state.Familiar))]) {
        if (isRecord(actor))
            actor.Outfit = flattenOutfit(actor.Outfit);
    }
    state.MVUStatMenu_DB_Ver = V180_REDUCER_VERSION;
    return state;
}
function keepV190Fields(input) {
    const kept = [];
    const root = asRecord(input);
    const visit = (owner, actor) => {
        for (const container of ['Conditions', 'MentalStates']) {
            for (const [key, raw] of Object.entries(asRecord(asRecord(owner)[container]))) {
                if (isRecord(raw) && raw.Mods !== undefined)
                    kept.push({ actor, container, key, field: 'Mods', value: clone(raw.Mods) });
            }
        }
        const physiology = asRecord(asRecord(owner).Physiology);
        for (const field of ['Rates', 'Slept']) {
            if (physiology[field] !== undefined)
                kept.push({ actor, container: 'Physiology', field, value: clone(physiology[field]) });
        }
    };
    visit(root.Mainchar, ['Mainchar']);
    for (const [id, member] of Object.entries(asRecord(root.Familiar)))
        visit(member, ['Familiar', id]);
    return kept;
}
/** Current 1.9 normalization: the 1.8 state with retired fields folded into their owners, see domain/schema19.ts. */
export function normalizeState(input) {
    const kept = keepV190Fields(input);
    const state = normalizeStateV180(input);
    for (const { actor, container, key, field, value } of kept) {
        const owner = actor[0] === 'Mainchar' ? state.Mainchar : asRecord(asRecord(state.Familiar)[actor[1]]);
        const holder = asRecord(owner[container]);
        const target = key === undefined ? holder : asRecord(holder[key]);
        if (owner[container] !== undefined && (key === undefined || isRecord(holder[key])))
            target[field] = value;
    }
    migrateToV190(state);
    state.MVUStatMenu_DB_Ver = STATE_SCHEMA_VERSION;
    return state;
}
//# sourceMappingURL=state-normalize.js.map