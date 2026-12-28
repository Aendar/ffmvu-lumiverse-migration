import { pointerParts } from '../json-pointer.js';
import { asRecord, clone, isRecord, lower, text } from './value-utils.js';
/**
 * Clothes, schema 1.8. `Outfit` is one flat record of garments:
 *
 *   "stockings": { Name: "Чулки до бедра (Тёмно-оливковые)", Slot: "Legs", Look: "…", State: "…", Worn: true }
 *
 * Name, Slot and Look are written once. Dressing and undressing is the single
 * field Worn. (State, the garment's condition, is retired: see RETIRED_GARMENT_FIELDS.)
 */
export const OUTFIT_SLOTS = ['Outerwear', 'Head', 'Torso', 'Legs', 'Feet', 'Underwear', 'Extra'];
const SLOT_BY_NAME = new Map(OUTFIT_SLOTS.map(slot => [slot.toLowerCase(), slot]));
/** Containers of the schema before 1.8; never garment keys. */
const RETIRED_KEYS = new Set(['Initialized', 'Worn', 'Wardrobe']);
/** Conditions that only say "nothing to report". */
const FINE_STATE = /^(?:intact|clean|good|fine|normal|ordinary|new|neat|tidy|dry|fresh|undamaged|worn normally|none|no|ok|-|—|нет|норма|обычн\S*|цел\S*|чист\S*|нов\S*|хорош\S*|аккуратн\S*|сух\S*|исправн\S*|свеж\S*|неповрежд[её]нн\S*|без повреждений|в порядке|(?:good|fine|хорошее|отличное) (?:condition|состояние))$/i;
function lastingState(value) {
    return text(value).split(/\s*[,;]\s*/).map(part => part.trim().replace(/\.$/, '')).filter(part => part && !FINE_STATE.test(part)).join(', ');
}
const foldLetters = (value) => value.toLowerCase().replace(/ё/g, 'е');
/** "Чулки до бедра" + "Тёмно-оливковые" → "Чулки до бедра (Тёмно-оливковые)", unless the name already says the colour. */
function nameWithColor(name, colorRaw) {
    const color = text(colorRaw).trim();
    if (!color)
        return name;
    const known = foldLetters(name);
    const stems = (foldLetters(color).match(/[\p{L}\p{N}]+/gu) ?? []).filter(word => word.length > 2).map(word => word.slice(0, Math.max(3, word.length - 2)));
    if (stems.length && stems.every(stem => known.includes(stem)))
        return name;
    return /\)$/.test(name) ? name.slice(0, -1) + ', ' + color + ')' : name + ' (' + color + ')';
}
function garmentSlot(item) {
    const layer = lower(item.Layer);
    if (layer === 'underwear')
        return 'Underwear';
    if (layer === 'outerwear')
        return 'Outerwear';
    return SLOT_BY_NAME.get(lower(item.Slot)) ?? 'Extra';
}
function garmentLook(key, item) {
    const look = text(item.Look).trim();
    if (look)
        return look;
    const placement = garmentSlot(item) === 'Extra' ? text(item.Placement).trim() : '';
    return [placement === key || placement === text(item.Name).trim() || lower(placement) === 'extra' ? '' : placement, text(item.Material).trim(), text(item.Appearance).trim()].filter(Boolean).join('; ');
}
function isOff(value) {
    return value === false || value === 0 || ['false', 'no', 'off', 'нет', 'снято'].includes(lower(value));
}
function normalizeGarment(key, raw, worn) {
    const item = isRecord(raw) ? raw : typeof raw === 'string' && raw.trim() ? { Name: raw } : undefined;
    if (!item || !Object.keys(item).length)
        return undefined;
    const state = item.State !== undefined ? lastingState(item.State) : lastingState(item.Condition);
    return {
        Name: nameWithColor(text(item.Name).trim() || key, item.Color),
        Slot: garmentSlot(item),
        Look: garmentLook(key, item),
        ...(state ? { State: state } : {}),
        Worn: worn ?? !isOff(item.Worn),
    };
}
/** Any known shape of Outfit, including Worn/Wardrobe of the schemas before 1.8, as the flat record. */
export function flattenOutfit(raw) {
    const source = asRecord(raw);
    const result = {};
    const put = (key, value, worn) => {
        const garment = normalizeGarment(key, value, worn);
        if (!garment)
            return;
        const twin = result[key];
        if (!twin) {
            result[key] = garment;
            return;
        }
        // The old two-bucket moves sometimes left one garment in both places: the worn one is real.
        if (twin.Name === garment.Name)
            return;
        let index = 2;
        while (result[key + '_' + index])
            index += 1;
        result[key + '_' + index] = garment;
    };
    for (const [key, value] of Object.entries(source))
        if (!RETIRED_KEYS.has(key))
            put(key, value);
    for (const [key, value] of Object.entries(asRecord(source.Worn)))
        put(key, value, true);
    for (const [key, value] of Object.entries(asRecord(source.Wardrobe)))
        put(key, value, false);
    return result;
}
/**
 * Since 28.12.2026 a garment has no State: the model rewrote it nearly every turn
 * for what is gone a moment later. Older states still carry it, and their
 * frozen readers keep it (their hashes depend on it); the next turn drops it.
 */
export const RETIRED_GARMENT_FIELDS = new Set(['State', 'Condition']);
/** Remove State from every garment of an owner; true when something went. */
export function dropGarmentStates(owner) {
    let dropped = false;
    for (const item of Object.values(asRecord(owner.Outfit))) {
        if (!isRecord(item))
            continue;
        for (const field of RETIRED_GARMENT_FIELDS)
            if (field in item) {
                delete item[field];
                dropped = true;
            }
    }
    return dropped;
}
/** A garment or a whole Outfit as written by the model, without State. */
export function withoutGarmentStates(value, depth) {
    if (!isRecord(value))
        return value;
    const strip = (item) => isRecord(item) ? Object.fromEntries(Object.entries(item).filter(([key]) => !RETIRED_GARMENT_FIELDS.has(key))) : item;
    return depth === 'garment' ? strip(value) : Object.fromEntries(Object.entries(value).map(([key, item]) => [key, strip(item)]));
}
/** What is on the body, from a state of any schema. */
export function wornGarments(outfit) {
    return Object.fromEntries(Object.entries(flattenOutfit(outfit)).filter(([, item]) => item.Worn === true));
}
export function validateOutfit(value, path, errors) {
    if (!isRecord(value)) {
        errors.push(path + ' is not an object');
        return;
    }
    for (const [key, item] of Object.entries(value)) {
        if (RETIRED_KEYS.has(key))
            errors.push(path + '.' + key + ' is retired; garments live directly in Outfit');
        else if (!isRecord(item))
            errors.push(path + '.' + key + ' is not an object');
        else {
            if (!text(item.Name).trim())
                errors.push(path + '.' + key + '.Name is empty');
            if (typeof item.Worn !== 'boolean')
                errors.push(path + '.' + key + '.Worn must be true or false');
        }
    }
}
const pointer = (parts) => parts.map(part => '/' + part.replace(/~/g, '~0').replace(/\//g, '~1')).join('');
/**
 * A preset written for the schemas before 1.8 moves complete garments between
 * Outfit/Worn and Outfit/Wardrobe. Express the same intent on the flat record,
 * so one clothing line can never sink the state of a whole turn.
 */
export function translateOutfitOperations(state, patch) {
    const known = new Map();
    const garmentsOf = (owner, outfit) => {
        const id = pointer(owner);
        let found = known.get(id);
        if (!found) {
            found = new Map(Object.entries(asRecord(outfit)).map(([key, item]) => [key, asRecord(item).Worn === true]));
            known.set(id, found);
        }
        return found;
    };
    const result = [];
    for (const operation of patch) {
        const parts = pointerParts(operation.path);
        const depth = parts[0] === 'Mainchar' ? 1 : parts[0] === 'Familiar' ? 2 : -1;
        if (depth < 0 || parts[depth] !== 'Outfit' || parts.length < depth + 2 || !['add', 'replace', 'remove'].includes(operation.op)) {
            result.push(operation);
            continue;
        }
        const outfitPath = parts.slice(0, depth + 1);
        const actor = depth === 1 ? state.Mainchar : asRecord(state.Familiar)[parts[1]];
        const garments = garmentsOf(outfitPath, asRecord(actor).Outfit);
        const [head, ...rest] = parts.slice(depth + 1);
        const value = 'value' in operation ? operation.value : undefined;
        if (head === 'Initialized')
            continue;
        if (head !== 'Worn' && head !== 'Wardrobe') {
            if (!rest.length) {
                if (operation.op === 'remove')
                    garments.delete(head);
                else
                    garments.set(head, !isOff(asRecord(value).Worn));
                result.push(operation);
            }
            else if (rest.length === 1 && rest[0] === 'State' && garments.has(head)) {
                // State is absent while the garment is fine, so both writing and clearing it must always work.
                result.push({ op: 'add', path: operation.path, value: operation.op === 'remove' ? '' : value });
            }
            else {
                if (rest[0] === 'Worn' && operation.op !== 'remove')
                    garments.set(head, !isOff(value));
                result.push(operation);
            }
            continue;
        }
        const worn = head === 'Worn';
        const add = (key, item) => {
            if (!isRecord(item) || !Object.keys(item).length)
                return;
            garments.set(key, worn);
            result.push({ op: 'add', path: pointer([...outfitPath, key]), value: { ...clone(item), Worn: worn } });
        };
        const remove = (key) => {
            // Already moved to the other bucket earlier in this patch, or never recorded.
            if (garments.get(key) !== worn)
                return;
            garments.delete(key);
            result.push({ op: 'remove', path: pointer([...outfitPath, key]) });
        };
        if (!rest.length) {
            const next = asRecord(value);
            for (const key of [...garments.keys()])
                if (!(key in next))
                    remove(key);
            for (const [key, item] of Object.entries(next))
                add(key, item);
        }
        else if (rest.length === 1) {
            if (operation.op === 'remove')
                remove(rest[0]);
            else
                add(rest[0], value);
        }
        else if (garments.has(rest[0])) {
            const field = { Condition: 'State', Appearance: 'Look', Name: 'Name', State: 'State', Look: 'Look' }[rest[1]];
            if (field && rest.length === 2)
                result.push({ op: 'add', path: pointer([...outfitPath, rest[0], field]), value: operation.op === 'remove' ? '' : value });
        }
    }
    return result;
}
//# sourceMappingURL=outfit.js.map