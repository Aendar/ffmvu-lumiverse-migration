import { asRecord, isRecord } from '../shared/domain/value-utils.js';
import { statusGarments, statusOwnerById, statusOwners, statusText } from './statusmenu-model.js';
import { LEGACY_STATUS_BODY_HTML, LEGACY_STATUS_CSS } from './statusmenu-legacy-template.js';
import { closeLayer, layerOf, openLayer, presentOverlay } from './overlay-layer.js';
import { renderVariablesEditor, VARIABLES_EDITOR_CSS } from './variables-editor.js';
import { OVERVIEW_CSS, ovDefs, renderOverview } from './statusmenu-overview.js';
import { TABKIT_CSS } from './statusmenu-tabkit.js';
import { ATTRIBUTES_CSS, renderAttributesTab } from './statusmenu-attributes.js';
import { ITEMS_CSS, renderItemsTab } from './statusmenu-items.js';
import { FAMILIARS_CSS, renderFamiliarsTab } from './statusmenu-familiars.js';
import { renderPeopleTab, renderWorldTab, WORLD_CSS } from './statusmenu-world.js';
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
  :host { container-type:inline-size; }
  .tab-nav { flex:0 0 auto; }
  .tab-btn { padding:10px 17px; white-space:nowrap; }
  .tab-content { flex:1 1 auto; height:auto; min-height:0; scrollbar-gutter:stable; }
`;
function hideDetailModal(modal) {
    if (!modal)
        return;
    modal.style.display = 'none';
    closeLayer(modal);
}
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
        + '.ve-snapshot-note{flex:1;min-width:0;color:var(--text-secondary);font-size:.76em;overflow:hidden;text-overflow:ellipsis;white-space:nowrap;}'
        + '.ve-snapshot-layout>.ve-shell{flex:1 1 auto;height:auto;min-height:0;}'
        + STATUS_LAYOUT_CSS
        + OVERVIEW_CSS
        + TABKIT_CSS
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
function formatDetail(container, value, depth = 0) {
    const raw = legacyTupleValue(value);
    if (!isRecord(raw) && !Array.isArray(raw)) {
        container.appendChild(document.createTextNode(raw === null || raw === undefined ? 'null' : String(raw)));
        return;
    }
    const entries = Array.isArray(raw) ? raw.map((child, index) => [String(index), child]) : Object.entries(raw);
    for (const [key, child] of entries) {
        if (['$meta', '$key', 'template'].includes(key))
            continue;
        const row = document.createElement('div');
        row.className = 'detail-row';
        row.style.paddingLeft = Math.min(depth * 8, 24) + 'px';
        const keyElement = document.createElement('span');
        keyElement.className = 'detail-key';
        keyElement.textContent = (DETAIL_LABELS[key] ?? key) + ':';
        const valueElement = document.createElement('span');
        valueElement.className = 'detail-val';
        if (isRecord(legacyTupleValue(child)) || Array.isArray(legacyTupleValue(child))) {
            formatDetail(valueElement, child, depth + 1);
        }
        else {
            valueElement.textContent = statusText(child, 'null');
        }
        row.append(keyElement, valueElement);
        container.appendChild(row);
    }
}
/** Field names the player sees most; everything else is shown as it is stored. */
const DETAIL_LABELS = {
    Name: 'Название', Desc: 'Описание', Appearance: 'Внешний вид', Look: 'Внешний вид', Type: 'Тип', Slot: 'Место', Rarity: 'Редкость',
    Level: 'Уровень', Qty: 'Количество', Cost: 'Стоимость', State: 'Состояние', Severity: 'Сила', Cause: 'Причина', ClearWhen: 'Пройдёт, когда',
    Status: 'Статус', Subject: 'О чём', Stance: 'Решает', Tension: 'Мешает', WeaponDamage: 'Урон', WeaponMagDamage: 'Маг. урон',
    ArmorPDefBonus: 'P.DEF', ArmorMDefBonus: 'M.DEF', MaxHPBonus: 'HP', MaxMPBonus: 'MP', ReputationTier: 'Отношение', Reward: 'Награда', Difficulty: 'Сложность',
};
const LEGACY_DETAIL_HIDDEN_FIELDS = new Set(['$meta', '$key', 'template', 'name']);
function legacyEditValue(raw) {
    if (raw === 'true')
        return true;
    if (raw === 'false')
        return false;
    if (raw !== '' && raw.trim() !== '' && !Number.isNaN(Number(raw)))
        return Number(raw);
    try {
        const parsed = JSON.parse(raw);
        if (parsed !== null && typeof parsed === 'object')
            return parsed;
        if (parsed === null)
            return null;
    }
    catch { }
    return raw;
}
function showDetail(root, title, value, edit) {
    const modal = root.getElementById('detail-modal');
    const titleElement = root.getElementById('detail-title');
    const body = root.getElementById('detail-body');
    if (!modal || !titleElement || !body)
        return;
    titleElement.textContent = title;
    const editableRecord = isRecord(legacyTupleValue(value)) ? legacyTupleValue(value) : null;
    const renderReadOnly = () => {
        body.replaceChildren();
        formatDetail(body, value);
        if (!edit || !editableRecord)
            return;
        const actions = document.createElement('div');
        actions.style.cssText = 'margin-top:15px;display:flex;justify-content:flex-end;gap:8px;';
        if (edit.onRemove) {
            const remove = document.createElement('button');
            remove.textContent = 'Удалить';
            remove.disabled = edit.mutationDisabled;
            remove.style.cssText = 'margin-right:auto;background:rgba(255,100,100,.15);border:1px solid rgba(255,100,100,.4);color:#ff6b6b;padding:6px 16px;border-radius:4px;cursor:pointer;font-size:.9em;';
            remove.addEventListener('click', () => { hideDetailModal(modal); edit.onRemove?.(); });
            actions.appendChild(remove);
        }
        const button = document.createElement('button');
        button.textContent = '✏ Правка';
        button.disabled = edit.mutationDisabled;
        button.style.cssText = 'background:rgba(0,229,255,.15);border:1px solid rgba(0,229,255,.4);color:#00e5ff;padding:6px 16px;border-radius:4px;cursor:pointer;font-size:.9em;';
        button.addEventListener('click', () => {
            body.replaceChildren();
            const form = document.createElement('div');
            form.style.cssText = 'padding-left:10px;border-left:2px solid var(--accent-primary);';
            for (const [key, child] of Object.entries(editableRecord)) {
                if (LEGACY_DETAIL_HIDDEN_FIELDS.has(key))
                    continue;
                const row = document.createElement('div');
                row.style.cssText = 'padding:4px 0;border-bottom:1px dotted rgba(255,255,255,.1);display:flex;align-items:flex-start;gap:8px;';
                const label = document.createElement('span');
                label.textContent = (DETAIL_LABELS[key] ?? key) + ':';
                label.style.cssText = 'color:var(--accent-primary);font-weight:bold;min-width:80px;padding-top:6px;flex-shrink:0;';
                const input = document.createElement('textarea');
                input.dataset.field = key;
                input.style.cssText = 'flex:1;background:rgba(255,255,255,.08);border:1px solid var(--border-color);color:var(--text-primary);padding:4px 8px;border-radius:4px;font-size:.9em;font-family:inherit;resize:vertical;box-sizing:border-box;';
                const shown = child !== null && typeof child === 'object' ? JSON.stringify(child, null, 2) : child === null || child === undefined ? '' : String(child);
                input.defaultValue = shown;
                const lineCount = shown.split('\n').length;
                input.rows = Math.min(12, Math.max(2, lineCount, Math.ceil(shown.length / 40)));
                row.append(label, input);
                form.appendChild(row);
            }
            body.appendChild(form);
            const editActions = document.createElement('div');
            editActions.style.cssText = 'margin-top:15px;display:flex;justify-content:flex-end;gap:8px;';
            const cancel = document.createElement('button');
            cancel.textContent = 'Отмена';
            cancel.style.cssText = 'background:rgba(255,100,100,.15);border:1px solid rgba(255,100,100,.4);color:#ff6b6b;padding:6px 16px;border-radius:4px;cursor:pointer;font-size:.9em;';
            cancel.addEventListener('click', renderReadOnly);
            const save = document.createElement('button');
            save.textContent = '💾 Сохранить';
            save.disabled = edit.mutationDisabled;
            save.style.cssText = 'background:rgba(0,200,100,.2);border:1px solid rgba(0,200,100,.5);color:#00c864;padding:6px 16px;border-radius:4px;cursor:pointer;font-size:.9em;';
            save.addEventListener('click', () => {
                const fields = {};
                form.querySelectorAll('textarea[data-field]').forEach(input => {
                    const field = input.dataset.field;
                    if (field && input.value !== input.defaultValue)
                        fields[field] = legacyEditValue(input.value);
                });
                edit.onSave(fields);
                hideDetailModal(modal);
            });
            editActions.append(cancel, save);
            body.appendChild(editActions);
        });
        actions.appendChild(button);
        body.appendChild(actions);
    };
    renderReadOnly();
    modal.style.display = 'flex';
    openLayer(modal, () => hideDetailModal(modal));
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
    urlInput.placeholder = local ? '(Local image currently set) Enter URL to replace...' : 'https://...';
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
                for (const [textValue, className] of [[item.look, 'outfit-item-detail'], [item.state, 'outfit-item-detail outfit-item-state']]) {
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
            onSave: fields => {
                if (!Object.keys(fields).length)
                    return;
                // A turn may have finished while the form was open: only the edited fields go on top of what is there now.
                const now = path.reduce((node, key) => isRecord(node) ? node[key] : undefined, options.currentState?.() ?? options.state);
                options.onIntent({ type: 'variable.set', path, value: { ...(isRecord(now) ? now : isRecord(value) ? value : {}), ...fields } });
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
    close?.addEventListener('click', () => hideDetailModal(modal));
    modal?.addEventListener('click', event => { if (event.target === modal)
        hideDetailModal(modal); });
    return host;
}
//# sourceMappingURL=statusmenu-legacy-view.js.map