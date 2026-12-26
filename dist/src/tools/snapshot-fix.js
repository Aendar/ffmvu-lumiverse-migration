/**
 * Snapshot repair for files edited by hand or by an agent.
 *
 * The engine refuses a portable snapshot whose hashes do not match or whose
 * state does not pass its validation. This module does what the engine would
 * have done had it written the file itself: reads the JSON leniently, picks the
 * reducer of the snapshot's own schema, normalizes, repairs what has one
 * obvious answer, rebuilds the model's view from the state, recomputes every
 * hash, and finally loads the result into an in-memory StateService, the same
 * code the panel runs. Whatever cannot be decided without a human is reported,
 * and then nothing is written.
 */
import { canonicalHash } from '../shared/hashing.js';
import { createProjectionRegistry } from '../shared/projection-registry.js';
import { createReducerRegistry } from '../shared/reducer-registry.js';
import { CURRENT_REDUCER_VERSION, LEGACY_REDUCER_VERSION } from '../shared/state-schema.js';
import { createDefaultState } from '../shared/state-defaults.js';
import { asArray, asRecord, isRecord, lower, text } from '../shared/domain/value-utils.js';
import { StateService } from '../service/state-service.js';
import { MemoryJsonStorage } from '../persistence/storage-port.js';
import { PORTABLE_SNAPSHOT_FORMAT } from '../persistence/types.js';
// ---------------------------------------------------------------- JSON
export class SnapshotParseError extends Error {
}
/** Offset of the first thing that is not JSON; the engine's message does not always say. */
function firstFault(source) {
    let i = 0;
    const space = () => { while (i < source.length && /\s/.test(source[i]))
        i += 1; };
    const fail = () => { throw i; };
    const string = () => {
        i += 1;
        while (i < source.length && source[i] !== '"') {
            if (source[i] === '\\')
                i += 1;
            else if (source[i] < ' ')
                fail();
            i += 1;
        }
        if (i >= source.length)
            fail();
        i += 1;
    };
    const value = () => {
        space();
        const char = source[i];
        if (char === '{') {
            i += 1;
            space();
            if (source[i] === '}') {
                i += 1;
                return;
            }
            for (;;) {
                space();
                if (source[i] !== '"')
                    fail();
                string();
                space();
                if (source[i] !== ':')
                    fail();
                i += 1;
                value();
                space();
                if (source[i] === ',') {
                    i += 1;
                    continue;
                }
                if (source[i] === '}') {
                    i += 1;
                    return;
                }
                fail();
            }
        }
        if (char === '[') {
            i += 1;
            space();
            if (source[i] === ']') {
                i += 1;
                return;
            }
            for (;;) {
                value();
                space();
                if (source[i] === ',') {
                    i += 1;
                    continue;
                }
                if (source[i] === ']') {
                    i += 1;
                    return;
                }
                fail();
            }
        }
        if (char === '"')
            return string();
        const literal = /^(?:true|false|null|-?\d+(?:\.\d+)?(?:[eE][+-]?\d+)?)/.exec(source.slice(i, i + 40));
        if (!literal)
            fail();
        i += literal[0].length;
    };
    try {
        value();
        space();
        return i < source.length ? i : -1;
    }
    catch (offset) {
        return Number(offset);
    }
}
function where(source, error) {
    const message = String(error instanceof Error ? error.message : error);
    let position = Number((/position (\d+)/.exec(message) ?? [])[1]);
    if (!Number.isFinite(position))
        position = firstFault(source);
    if (position < 0)
        return message;
    const before = source.slice(0, position);
    const line = before.split('\n').length;
    const column = position - before.lastIndexOf('\n');
    const shown = (source.split('\n')[line - 1] ?? '').trim().slice(0, 120);
    return 'строка ' + line + ', символ ' + column + ': ' + shown;
}
/**
 * Comments, trailing commas and raw line breaks inside strings are what a
 * model or a hand edit usually leaves behind; everything else must be JSON.
 */
function relaxJson(source, fixes) {
    let out = '';
    let inString = false;
    let comments = 0, commas = 0, breaks = 0;
    for (let i = 0; i < source.length; i += 1) {
        const char = source[i];
        if (inString) {
            if (char === '\\') {
                out += char + (source[i + 1] ?? '');
                i += 1;
                continue;
            }
            if (char === '"')
                inString = false;
            if (char === '\n') {
                out += '\\n';
                breaks += 1;
                continue;
            }
            if (char === '\r')
                continue;
            if (char === '\t') {
                out += '\\t';
                continue;
            }
            out += char;
            continue;
        }
        if (char === '"') {
            inString = true;
            out += char;
            continue;
        }
        if (char === '/' && source[i + 1] === '/') {
            const end = source.indexOf('\n', i);
            i = end < 0 ? source.length : end - 1;
            comments += 1;
            continue;
        }
        if (char === '/' && source[i + 1] === '*') {
            const end = source.indexOf('*/', i + 2);
            i = end < 0 ? source.length : end + 1;
            comments += 1;
            continue;
        }
        if (char === ',') {
            let j = i + 1;
            while (j < source.length && /\s/.test(source[j]))
                j += 1;
            if (source[j] === '}' || source[j] === ']') {
                commas += 1;
                continue;
            }
        }
        out += char;
    }
    if (comments)
        fixes.push('JSON: убраны комментарии (' + comments + ')');
    if (commas)
        fixes.push('JSON: убраны лишние запятые перед } или ] (' + commas + ')');
    if (breaks)
        fixes.push('JSON: переносы строк внутри текста записаны как \\n (' + breaks + ')');
    return out;
}
export function parseSnapshotJson(raw) {
    const fixes = [];
    let source = raw.replace(/^\uFEFF/, '').trim();
    if (!source)
        throw new SnapshotParseError('файл пустой');
    try {
        return { value: JSON.parse(source), fixes };
    }
    catch { /* try harder below */ }
    const fence = /```[a-zA-Z]*\s*\n([\s\S]*?)\n?```/.exec(source);
    if (fence) {
        source = fence[1].trim();
        fixes.push('JSON: убрана обёртка ```json');
    }
    const first = source.indexOf('{');
    const last = source.lastIndexOf('}');
    if (first > 0 || (last >= 0 && last < source.length - 1)) {
        if (first < 0 || last < first)
            throw new SnapshotParseError('в файле нет JSON-объекта { … }');
        source = source.slice(first, last + 1);
        fixes.push('JSON: убран текст до и после { … }');
    }
    try {
        return { value: JSON.parse(source), fixes };
    }
    catch { /* relax */ }
    const relaxed = relaxJson(source, fixes);
    try {
        return { value: JSON.parse(relaxed), fixes };
    }
    catch (error) {
        throw new SnapshotParseError('JSON сломан, ' + where(relaxed, error));
    }
}
// ---------------------------------------------------------------- paths
/** Find the record that holds the last part of a dotted path; keys may contain dots. */
function locate(node, parts) {
    if (!isRecord(node) || !parts.length)
        return null;
    const whole = parts.join('.');
    if (whole in node)
        return { parent: node, key: whole };
    for (let j = parts.length - 1; j >= 1; j -= 1) {
        const found = locate(node[parts.slice(0, j).join('.')], parts.slice(j));
        if (found)
            return found;
    }
    return parts.length === 1 ? { parent: node, key: whole } : null;
}
const at = (state, path) => locate(state, path.split('.'));
function preview(value) {
    const shown = typeof value === 'string' ? value : JSON.stringify(value);
    return shown.length > 60 ? shown.slice(0, 57) + '…' : shown;
}
function tupleLabel(path) {
    const parts = path.split('.');
    const fallback = parts[parts.length - 1];
    const found = locate(createDefaultState(), parts);
    const value = found ? found.parent[found.key] : undefined;
    return Array.isArray(value) && typeof value[1] === 'string' ? value[1] : fallback;
}
function worldNow(state) {
    const world = asRecord(state.World);
    const first = (value) => text(Array.isArray(value) ? value[0] : value).trim();
    return { Date: first(world.Date), Time: first(world.Time) };
}
const SEVERITY = [
    [/^(low|mild|minor|light|weak|слаб|лёгк|легк|низк|незнач)/, 'low'],
    [/^(moderate|medium|mid|average|средн|умерен)/, 'moderate'],
    [/^(high|severe|major|strong|serious|critical|сильн|тяжел|тяжёл|высок|серьёзн|серьезн|критич)/, 'high'],
];
const REPAIRS = [
    [/^NextNpcId was not advanced atomically$/, state => {
            const narrative = asRecord(state.Narrative);
            const highest = Math.max(0, ...Object.keys(asRecord(narrative.NPCs)).map(id => Number(id.slice(4))).filter(Number.isFinite));
            const before = narrative.NextNpcId;
            narrative.NextNpcId = highest + 1;
            return 'Narrative.NextNpcId: ' + preview(before) + ' → ' + (highest + 1) + ' (следующий номер после npc_' + String(highest).padStart(4, '0') + ')';
        }],
    [/^NPC ID mismatch: (.+)$/, (state, m) => {
            const npc = asRecord(asRecord(asRecord(state.Narrative).NPCs)[m[1]]);
            const before = npc.ID;
            npc.ID = m[1];
            return 'Narrative.NPCs.' + m[1] + '.ID: ' + preview(before) + ' → ' + m[1];
        }],
    [/^PresentNPCs references a missing actor: (.*)$/, (state, m) => {
            const scene = asRecord(asRecord(state.Narrative).Scene);
            scene.PresentNPCs = asArray(scene.PresentNPCs).filter(id => text(id) !== m[1]);
            return 'Narrative.Scene.PresentNPCs: убран ' + m[1] + ' (такого персонажа нет)';
        }],
    [/^(.+)\.Status must be active$/, (state, m) => {
            const found = at(state, m[1]);
            if (!found || !isRecord(found.parent[found.key]))
                return null;
            const entry = found.parent[found.key];
            const status = lower(entry.Status);
            if (/актив|^active|^current|^ongoing|^on$|^yes$/.test(status) && !/inactive|неактив/.test(status)) {
                entry.Status = 'active';
                return m[1] + '.Status: «' + text(entry.Status) + '» → active';
            }
            delete found.parent[found.key];
            return m[1] + ': убрано, статус «' + text(entry.Status) + '» значит, что это закончилось (движок держит только активное)';
        }],
    [/^(.+)\.Severity is invalid$/, (state, m) => {
            const found = at(state, m[1]);
            const entry = found ? asRecord(found.parent[found.key]) : null;
            if (!entry)
                return null;
            const before = lower(entry.Severity).trim();
            const mapped = SEVERITY.find(([pattern]) => pattern.test(before))?.[1];
            if (!mapped)
                return null;
            entry.Severity = mapped;
            return m[1] + '.Severity: «' + before + '» → ' + mapped;
        }],
    [/^(.+) must be a finite 0–(\d+) number$/, (state, m) => {
            const found = at(state, m[1]);
            if (!found)
                return null;
            const number = Number(String(found.parent[found.key] ?? '').replace(',', '.'));
            if (!Number.isFinite(number))
                return null;
            const fixed = Math.min(Number(m[2]), Math.max(0, number));
            const before = found.parent[found.key];
            found.parent[found.key] = fixed;
            return m[1] + ': ' + preview(before) + ' → ' + fixed + ' (шкала 0–' + m[2] + ')';
        }],
    [/^(.+)\.LastPhysAt must contain Date and Time$/, (state, m) => {
            const found = at(state, m[1]);
            const physiology = found ? asRecord(found.parent[found.key]) : null;
            const now = worldNow(state);
            if (!physiology || !now.Date || !now.Time)
                return null;
            const last = isRecord(physiology.LastPhysAt) ? physiology.LastPhysAt : {};
            physiology.LastPhysAt = { ...last, Date: text(last.Date).trim() || now.Date, Time: text(last.Time).trim() || now.Time };
            return m[1] + '.LastPhysAt: взято текущее время мира (' + now.Date + ', ' + now.Time + ')';
        }],
    [/^(.+)\.Reproductive\.SemenMl cannot exceed SemenCapacityMl$/, (state, m) => {
            const found = at(state, m[1] + '.Reproductive');
            const reproductive = found ? asRecord(found.parent[found.key]) : null;
            if (!reproductive)
                return null;
            const before = reproductive.SemenMl;
            reproductive.SemenMl = Number(reproductive.SemenCapacityMl);
            return m[1] + '.Reproductive.SemenMl: ' + preview(before) + ' → ' + reproductive.SemenMl + ' (не больше SemenCapacityMl)';
        }],
    [/^(.+) must be null or a non-negative number$/, (state, m) => {
            const found = at(state, m[1]);
            if (!found)
                return null;
            const before = found.parent[found.key];
            const number = Number(String(before ?? '').replace(',', '.'));
            found.parent[found.key] = before === undefined || before === '' || !Number.isFinite(number) ? null : Math.max(0, number);
            return m[1] + ': ' + preview(before) + ' → ' + preview(found.parent[found.key]);
        }],
    [/^(.+)\.Worn must be true or false$/, (state, m) => {
            const found = at(state, m[1]);
            const item = found ? asRecord(found.parent[found.key]) : null;
            if (!item)
                return null;
            const value = lower(item.Worn).trim();
            const worn = /^(true|yes|1|да|надет|надето|надета|on)$/.test(value) ? true : /^(false|no|0|нет|снят|снято|снята|off|)$/.test(value) ? false : null;
            if (worn === null)
                return null;
            item.Worn = worn;
            return m[1] + '.Worn: «' + value + '» → ' + worn;
        }],
    [/^(.+) is not a labeled tuple$/, (state, m) => {
            const found = at(state, m[1]);
            if (!found)
                return null;
            const value = found.parent[found.key];
            const label = tupleLabel(m[1]);
            let fixed = null;
            if (typeof value === 'string' || typeof value === 'number' || typeof value === 'boolean')
                fixed = [value, label];
            else if (Array.isArray(value) && value.length >= 1)
                fixed = [value[0], label];
            if (!fixed)
                return null;
            found.parent[found.key] = fixed;
            return m[1] + ': ' + preview(value) + ' → [' + preview(fixed[0]) + ', "' + label + '"]';
        }],
    [/^(.+?) (?:is retired(?:[:;].*)?|is not a supported persistent field|is deprecated; use .+)$/, (state, m) => {
            const found = at(state, m[1]);
            if (!found || !(found.key in found.parent))
                return null;
            const value = found.parent[found.key];
            delete found.parent[found.key];
            return m[1] + ': поле убрано, движок его больше не хранит (было ' + preview(value) + ')';
        }],
    [/^Narrative\.Scene\.Focus must be a record of who is here$/, state => {
            const scene = asRecord(asRecord(state.Narrative).Scene);
            const before = scene.Focus;
            scene.Focus = Object.fromEntries(asArray(before).filter(item => typeof item === 'string' && item.trim()).map(name => [name, '']));
            return 'Narrative.Scene.Focus: ' + preview(before ?? 'нет') + ' → ' + preview(scene.Focus);
        }],
    [/^Narrative\.Scene\.Focus\.(.+) must be text$/, (state, m) => {
            const focus = asRecord(asRecord(asRecord(state.Narrative).Scene).Focus);
            const value = focus[m[1]];
            focus[m[1]] = Array.isArray(value) ? value.map(text).join('; ') : isRecord(value) ? JSON.stringify(value) : text(value);
            return 'Narrative.Scene.Focus.' + m[1] + ': записано текстом';
        }],
];
function tryRepair(state, error) {
    for (const [pattern, repair] of REPAIRS) {
        const match = pattern.exec(error);
        if (match)
            return repair(state, match);
    }
    return null;
}
/** What is left for a human, in words the owner reads. */
export function explainProblem(error) {
    const rules = [
        [/^Invalid NPC ID: (.+)$/, m => 'Narrative.NPCs.' + m[1] + ': ключ NPC должен быть вида npc_0001'],
        [/^(.+)\.State is empty$/, m => m[1] + ': пустое описание (State) — допиши или удали запись'],
        [/^(.+) exceeds its active-entry limit of (\d+)$/, m => m[1] + ': активных записей больше ' + m[2] + ', лишние надо убрать'],
        [/^(.+) has no subject or tension$/, m => m[1] + ': нет ни Subject, ни Tension'],
        [/^(.+) has no actionable field$/, m => m[1] + ': в повестке пусто — нужно хоть одно из CurrentGoal, NextAction, Deadline, Location, Pressure'],
        [/^Relationship (.+) has an empty (A|B)$/, m => 'Narrative.Relationships.' + m[1] + ': не указано, с кем отношения (' + m[2] + ')'],
        [/^Relationship is not an object: (.+)$/, m => 'Narrative.Relationships.' + m[1] + ': должен быть объект { A, B, … }'],
        [/^World\.Calendar needs months and weekdays$/, () => 'World.Calendar: нет месяцев или дней недели'],
        [/^(.+)\.Name is empty$/, m => m[1] + ': у вещи нет названия (Name)'],
        [/^(.+)\.Worn must be true or false$/, m => m[1] + '.Worn: должно быть true или false'],
        [/^(.+) is not a labeled tuple$/, m => m[1] + ': должно быть [значение, "подпись"]'],
        [/^(.+)\.Severity is invalid$/, m => m[1] + '.Severity: должно быть low, moderate или high'],
        [/^(.+) must be a finite 0–(\d+) number$/, m => m[1] + ': нужно число от 0 до ' + m[2]],
        [/^(.+)\.LastPhysAt must contain Date and Time$/, m => m[1] + '.LastPhysAt: нужны Date и Time'],
        [/^(.+) is not an object$/, m => m[1] + ': должен быть объект { … }'],
        [/^Narrative is missing$/, () => 'Narrative: раздела нет совсем'],
        [/^stat_data is not an object$/, () => 'стейт — не объект { … }'],
    ];
    for (const [pattern, say] of rules) {
        const match = pattern.exec(error);
        if (match)
            return say(match);
    }
    return error;
}
// ---------------------------------------------------------------- diff
const scalar = (value) => value === null || ['string', 'number', 'boolean'].includes(typeof value);
const empty = (value) => value === undefined || value === null || (Array.isArray(value) && !value.length) || (isRecord(value) && !Object.keys(value).length);
/**
 * Where the engine's state differs from the edited one: paths it does not keep
 * and plain values it set otherwise. New defaults are not listed.
 */
function compare(before, after, path, lost, changed) {
    if (!isRecord(before))
        return;
    for (const [key, value] of Object.entries(before)) {
        const child = path ? path + '.' + key : key;
        if (!isRecord(after) || !(key in after)) {
            if (!empty(value))
                lost.push(child + ' (было ' + preview(value) + ')');
            continue;
        }
        const next = after[key];
        if (scalar(value) && scalar(next) && String(value) !== String(next))
            changed.push(child + ': ' + preview(value) + ' → ' + preview(next));
        else
            compare(value, next, child, lost, changed);
    }
}
// ---------------------------------------------------------------- engine check
function engineReason(error) {
    return String(error instanceof Error ? error.message : error).replace(/^Error:\s*/, '');
}
/**
 * Load the snapshot the way the panel does: into a new chat, and over the
 * state of an existing one (which also upgrades an older schema). Returns
 * what failed; empty means the engine takes it.
 */
export async function engineRejects(snapshot) {
    const service = new StateService(new MemoryJsonStorage(), createReducerRegistry(), createProjectionRegistry());
    const failures = [];
    try {
        const scope = { userId: 'snapshot-fix', chatId: 'new-chat' };
        const node = await service.importPortableSnapshot(scope, structuredClone(snapshot));
        await service.getProjectionForNode(scope, node.nodeId);
    }
    catch (error) {
        failures.push('загрузка в новый чат: ' + engineReason(error));
    }
    try {
        const scope = { userId: 'snapshot-fix', chatId: 'running-chat' };
        await service.createGenesis(scope);
        const node = await service.stagePortableSnapshotCheckpoint(scope, structuredClone(snapshot));
        await service.getProjectionForNode(scope, node.nodeId);
    }
    catch (error) {
        failures.push('замена состояния в идущем чате: ' + engineReason(error));
    }
    return failures;
}
// ---------------------------------------------------------------- the fix
const looksLikeState = (value) => isRecord(value) && ['Mainchar', 'World', 'Narrative'].filter(key => isRecord(value[key])).length >= 2;
export async function fixSnapshot(input, jsonFixes = []) {
    const report = { ok: false, changed: jsonFixes.length > 0, fixes: [...jsonFixes], dropped: [], problems: [] };
    const reducers = createReducerRegistry();
    const projections = createProjectionRegistry();
    let shell;
    let rawState;
    if (isRecord(input) && looksLikeState(input.state)) {
        shell = input;
        rawState = input.state;
    }
    else if (isRecord(input) && looksLikeState(input.stat_data)) {
        report.problems.push('это сохранение старого FF+MVU из SillyTavern (stat_data), а не снапшот: его загружают через «Import Legacy Save» на экране новой игры');
        return report;
    }
    else if (looksLikeState(input)) {
        shell = {};
        rawState = input;
        report.fixes.push('в файле один стейт без обёртки снапшота: обёртка собрана заново');
    }
    else {
        report.problems.push('это не снапшот FFMVU: нет раздела state с Mainchar, World и Narrative');
        return report;
    }
    if (!jsonFixes.length && shell.format === PORTABLE_SNAPSHOT_FORMAT && !(await engineRejects(shell)).length) {
        report.ok = true;
        report.reducerVersion = text(shell.reducerVersion);
        report.snapshot = shell;
        return report;
    }
    let reducerVersion = text(shell.reducerVersion);
    let reducer;
    try {
        reducer = reducers.get(reducerVersion);
    }
    catch {
        const newer = /^FFMVU-(\d+)\.(\d+)/.exec(reducerVersion);
        const current = /^FFMVU-(\d+)\.(\d+)/.exec(CURRENT_REDUCER_VERSION);
        if (newer && (Number(newer[1]) > Number(current[1]) || (newer[1] === current[1] && Number(newer[2]) > Number(current[2])))) {
            report.problems.push('снапшот схемы ' + reducerVersion + ', а этот скрипт знает схемы до ' + CURRENT_REDUCER_VERSION + ': возьми скрипт из свежей версии расширения');
            return report;
        }
        report.fixes.push('версия схемы ' + (reducerVersion ? '«' + reducerVersion + '» неизвестна' : 'не указана') + ': беру текущую ' + CURRENT_REDUCER_VERSION);
        reducerVersion = CURRENT_REDUCER_VERSION;
        reducer = reducers.get(reducerVersion);
    }
    report.reducerVersion = reducerVersion;
    let state;
    try {
        state = reducer.normalize(structuredClone(rawState));
    }
    catch (error) {
        report.problems.push('движок не может прочитать стейт: ' + engineReason(error));
        return report;
    }
    const lost = [];
    const adjusted = [];
    compare(rawState, state, '', lost, adjusted);
    report.fixes.push(...adjusted.map(line => 'движок поправил сам: ' + line));
    const seen = new Set();
    for (let round = 0; round < 6; round += 1) {
        const errors = reducer.validate(state);
        if (!errors.length)
            break;
        let progressed = false;
        for (const error of errors) {
            const note = tryRepair(state, error);
            if (note && !seen.has(note)) {
                seen.add(note);
                report.fixes.push(note);
                progressed = true;
            }
        }
        if (!progressed)
            break;
        try {
            state = reducer.normalize(state);
        }
        catch (error) {
            report.problems.push('после исправлений движок не может прочитать стейт: ' + engineReason(error));
            return report;
        }
    }
    const left = reducer.validate(state);
    if (left.length) {
        report.problems.push(...left.map(explainProblem));
        return report;
    }
    report.dropped = lost;
    const engineState = reducer.normalize(structuredClone(state));
    const stateHash = await canonicalHash(engineState);
    const seed = asRecord(shell.projectionSeed);
    let projectionVersion = text(seed.projectionVersion);
    try {
        projections.get(projectionVersion);
    }
    catch {
        if (projectionVersion)
            report.fixes.push('версия вида для модели «' + projectionVersion + '» неизвестна: беру ' + reducerVersion);
        projectionVersion = reducerVersion;
    }
    const seedIntact = isRecord(seed.projection) && text(seed.projectionVersion) === projectionVersion
        && await canonicalHash(seed.projection) === text(seed.promptViewHash);
    let projectionSeed = seed;
    if (!(seedIntact && stateHash === text(shell.stateHash))) {
        const projection = projections.get(projectionVersion).build(engineState);
        projectionSeed = {
            projectionVersion,
            promptProtocolVersion: text(seed.promptProtocolVersion) || 'ffmvu-model-state-v1',
            projection,
            promptViewHash: await canonicalHash(projection),
            provenance: reducerVersion === LEGACY_REDUCER_VERSION && seed.provenance === 'legacy-exact' ? 'legacy-exact' : 'fork-exact',
        };
        report.fixes.push('то, что видит модель, пересобрано из стейта');
    }
    const source = asRecord(shell.source);
    const now = worldNow(engineState);
    const payload = {
        format: PORTABLE_SNAPSHOT_FORMAT,
        createdAt: text(shell.createdAt) || new Date().toISOString(),
        source: {
            chatId: text(source.chatId) || 'snapshot-fix',
            nodeId: text(source.nodeId) || 'snapshot-fix',
            stateHash: text(source.stateHash) || stateHash,
            turn: Number(asRecord(engineState.Narrative).Turn) || 0,
            gameDate: now.Date,
            gameTime: now.Time,
        },
        stateSchemaVersion: reducerVersion,
        reducerVersion,
        state: state,
        stateHash,
        projectionSeed,
    };
    if (shell.format !== PORTABLE_SNAPSHOT_FORMAT && shell !== input)
        report.fixes.push('формат снапшота: ' + PORTABLE_SNAPSHOT_FORMAT);
    if (stateHash !== text(shell.stateHash))
        report.fixes.push('контрольная сумма стейта пересчитана');
    const snapshot = { ...payload, snapshotHash: await canonicalHash(payload) };
    if (snapshot.snapshotHash !== text(shell.snapshotHash))
        report.fixes.push('контрольная сумма файла пересчитана');
    const failures = await engineRejects(snapshot);
    if (failures.length) {
        report.problems.push(...failures);
        return report;
    }
    report.ok = true;
    report.changed = true;
    report.snapshot = snapshot;
    return report;
}
/** Whole path from file text to report. */
export async function fixSnapshotText(raw) {
    let parsed;
    try {
        parsed = parseSnapshotJson(raw);
    }
    catch (error) {
        return { ok: false, changed: false, fixes: [], dropped: [], problems: [engineReason(error)] };
    }
    return fixSnapshot(parsed.value, parsed.fixes);
}
//# sourceMappingURL=snapshot-fix.js.map