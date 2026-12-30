/**
 * Applying a model patch without letting one bad operation sink the turn.
 *
 * A model patch used to be all or nothing: one `replace` of a field that is
 * not there, one write the model may not make, and every other change of the
 * reply was thrown away. The state then lagged behind the story, the model's
 * next patch leaned on what it believed had happened, failed as well, and
 * the chat stopped updating for good.
 *
 * Now each operation stands on its own. What cannot be applied, is not
 * allowed, or leaves the state invalid is skipped and reported; everything
 * else is committed. Two harmless slips are corrected instead of skipped:
 * `replace` of a missing field becomes `add` when its parent exists, and
 * `remove` of a missing field is a no-op.
 */
import { applyJsonPatch, canonicalizeIncomingModelOperation } from './json-patch.js';
import { pointerGet, pointerParts } from './json-pointer.js';
import { assertModelPatchAuthorization } from './patch-policy.js';
const REASONS = [
    [/^Missing (?:object|replace|remove|array)? ?path/i, 'такого поля нет'],
    [/^AMBIGUOUS_TUPLE_SHAPE/, 'непонятно, менять значение или подпись'],
    [/^Invalid array index|index out of/i, 'нет такого номера в списке'],
];
/** The engine's error in words for the player; the original stays in brackets when it says more. */
const message = (error) => {
    const raw = String(error instanceof Error ? error.message : error).replace(/^Error:\s*/, '');
    return REASONS.find(([pattern]) => pattern.test(raw))?.[1] ?? raw;
};
function exists(state, path) {
    try {
        pointerGet(state, path);
        return true;
    }
    catch {
        return false;
    }
}
function parentPath(path) {
    const parts = pointerParts(path);
    return parts.length <= 1 ? '' : '/' + parts.slice(0, -1).map(part => part.replace(/~/g, '~0').replace(/\//g, '~1')).join('/');
}
/** The forgiving reading of one operation against the current state, or why there is nothing to do. */
function lenient(state, operation) {
    if (operation.op === 'remove' && !exists(state, operation.path))
        return { noop: 'удалять нечего: поля уже нет' };
    if (operation.op === 'replace' && !exists(state, operation.path)) {
        const parent = parentPath(operation.path);
        if (parent === '' || exists(state, parent))
            return { op: 'add', path: operation.path, value: operation.value };
    }
    return operation;
}
function run(base, patch, excluded) {
    let working = structuredClone(base);
    const canonical = [];
    const owners = [];
    const used = [];
    const structural = [];
    patch.forEach((raw, index) => {
        if (excluded.has(index))
            return;
        const operation = lenient(working, raw);
        if ('noop' in operation) {
            structural.push({ index, op: raw.op, path: raw.path, kind: 'noop', reason: operation.noop });
            return;
        }
        if (!['add', 'replace', 'remove'].includes(operation.op)) {
            structural.push({ index, op: raw.op, path: raw.path, kind: 'error', reason: 'операция ' + raw.op + ' модели запрещена' });
            return;
        }
        try {
            const pieces = canonicalizeIncomingModelOperation(working, operation);
            let next = working;
            for (const piece of pieces)
                next = applyJsonPatch(next, [piece]);
            working = next;
            for (const piece of pieces) {
                canonical.push(structuredClone(piece));
                owners.push(index);
            }
            used.push(index);
        }
        catch (error) {
            structural.push({ index, op: raw.op, path: raw.path, kind: 'error', reason: message(error) });
        }
    });
    return { canonical, owners, used, state: working, structural };
}
/** Index of the canonical operation whose addition first breaks authorization, or -1. */
function authorizationFault(base, canonical, authorization) {
    try {
        assertModelPatchAuthorization(base, canonical, authorization);
        return null;
    }
    catch { /* find which */ }
    for (let length = 1; length <= canonical.length; length += 1) {
        try {
            assertModelPatchAuthorization(base, canonical.slice(0, length), authorization);
        }
        catch (error) {
            return { at: length - 1, reason: message(error) };
        }
    }
    return null;
}
function errorsOf(reducer, state) {
    try {
        return reducer.validate(reducer.normalize(state));
    }
    catch (error) {
        return [message(error)];
    }
}
export function salvageModelPatch(base, patch, authorization, reducer) {
    const excluded = new Map();
    for (let round = 0; round <= patch.length + 1; round += 1) {
        const attempt = run(base, patch, excluded);
        const fault = authorizationFault(base, attempt.canonical, authorization);
        if (fault) {
            const index = attempt.owners[fault.at];
            excluded.set(index, { index, op: patch[index].op, path: patch[index].path, kind: 'error', reason: 'модели нельзя: ' + fault.reason });
            continue;
        }
        const errors = errorsOf(reducer, attempt.state);
        if (!errors.length) {
            const skipped = [...excluded.values(), ...attempt.structural].sort((a, b) => a.index - b.index);
            return { canonicalPatch: attempt.canonical, state: reducer.normalize(attempt.state), skipped };
        }
        // The state is invalid: leave out the one operation whose absence helps most, latest first on a tie.
        let best = null;
        for (const index of [...attempt.used].reverse()) {
            const without = new Map(excluded).set(index, { index, op: '', path: '', kind: 'error', reason: '' });
            const trial = run(base, patch, without);
            if (authorizationFault(base, trial.canonical, authorization))
                continue;
            const count = errorsOf(reducer, trial.state).length;
            if (count < errors.length && (!best || count < best.count))
                best = { index, count };
            if (count === 0)
                break;
        }
        if (!best)
            throw new Error('Invalid model commit result: ' + errors.join('; '));
        excluded.set(best.index, { index: best.index, op: patch[best.index].op, path: patch[best.index].path, kind: 'error', reason: 'после неё состояние не проходит проверку: ' + errors.join('; ') });
    }
    throw new Error('Invalid model commit result: patch could not be reduced to a valid one');
}
//# sourceMappingURL=patch-salvage.js.map