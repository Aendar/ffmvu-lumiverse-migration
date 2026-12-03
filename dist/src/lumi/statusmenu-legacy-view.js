import { asRecord, isRecord } from '../shared/domain/value-utils.js';
import { statusItems, statusLegacyDeletePath, statusNumber, statusOwnerById, statusOwners, statusText } from './statusmenu-model.js';
import { LEGACY_STATUS_BODY_HTML, LEGACY_STATUS_CSS } from './statusmenu-legacy-template.js';
import { closeLayer, layerOf, openLayer, presentOverlay } from './overlay-layer.js';
import { isStatePathHiddenFromUi, renderVariablesEditor, VARIABLES_EDITOR_CSS } from './variables-editor.js';
const TAB_IDS = {
    overview: 'tab-tab-1',
    attributes: 'tab-tab-1770046656361',
    familiars: 'tab-tab-1770138241595',
    wardrobe: 'tab-outfits',
    equipment: 'tab-tab-1770203490813',
    items: 'tab-tab-1770205420551',
    others: 'tab-tab-1770205502569',
    ffstate: 'tab-ff-state',
    variables: 'tab-variables',
};
const TAB_ORDER = [
    'overview', 'attributes', 'familiars', 'wardrobe',
    'equipment', 'items', 'others', 'ffstate', 'variables',
];
const EMPTY_TEXT = {
    simple: 'None',
    quest: 'No active quests',
    inventory: 'Empty inventory',
    'equipment-action': 'Nothing equipped',
};
const OUTFIT_SLOT_ORDER = { Head: 0, Torso: 1, Legs: 2, Feet: 3, Extra: 4 };
const OUTFIT_LAYER_ORDER = { Underwear: 0, Base: 1, Outerwear: 2 };
const PLACEHOLDER_IMAGE = "data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 300 200'%3E%3Crect fill='%23e0e0e0' width='300' height='200'/%3E%3Ctext x='50%25' y='50%25' text-anchor='middle' dy='0.3em' fill='%23999' font-size='16' font-family='sans-serif'%3ENo Image%3C/text%3E%3C/svg%3E";
const LOCAL_IMAGE_PREFIX = 'mzsb_img_';
function record(value) {
    return isRecord(value) ? value : {};
}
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
function numberAt(root, path) {
    const raw = getPath(root, path);
    if (raw === null || raw === undefined || raw === '' || raw === '???')
        return null;
    const value = Number(raw);
    return Number.isFinite(value) ? value : null;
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
function shownNumber(value) {
    if (value === null)
        return '—';
    return String(Number.isInteger(value) ? value : Math.round(value * 10) / 10);
}
function setSlot(fragment, name, value) {
    const element = fragment.querySelector('[data-slot="' + name + '"]');
    if (!element)
        return;
    element.textContent = value;
    if (value)
        element.style.display = '';
}
function describe(raw) {
    const value = legacyTupleValue(raw);
    if (value === null || value === undefined)
        return '';
    if (!isRecord(value))
        return String(value);
    for (const key of ['Desc', 'description', 'name', 'type']) {
        if (value[key] !== undefined)
            return statusText(value[key], '');
    }
    return '';
}
function ownerRefForId(state, ownerId) {
    return statusOwnerById(state, ownerId).ref;
}
// Runtime layout corrections; the frozen legacy export remains unchanged.
const STATUS_LAYOUT_CSS = `
  :host { container-type:inline-size; }
  .tab-nav { flex:0 0 auto; }
  .tab-btn { padding:10px 17px; white-space:nowrap; }
  .tab-content { flex:1 1 auto; height:auto; min-height:0; scrollbar-gutter:stable; }
  .ff25-grid { grid-template-columns:minmax(245px,29%) minmax(0,1fr); grid-template-areas:"left right" "quests quests"; }
  .ff25-left { grid-template-columns:minmax(0,1fr); grid-template-rows:auto 1fr; gap:10px; }
  .ff25-right { grid-template-rows:auto 1fr; gap:10px; }
  .ff25-lower { grid-template-columns:minmax(0,1fr) minmax(330px,1fr); gap:10px; }
  .ff25-card { padding:10px; }
  .ff25-title { padding-bottom:5px; margin-bottom:7px; }
  .ff25-stat-list { min-height:104px; }
  .ff25-world .ff25-row { padding:5px 0; }
  .ff25-character .ff25-rows { flex:0 0 auto; justify-content:flex-start; }
  .ff25-row { font-size:15px; line-height:1.35; padding:6px 0; }
  .ff25-avatar-shell { width:min(100%,270px); }
  .ff25-avatar-image,.ff25-avatar-placeholder { height:auto; aspect-ratio:3/4; max-height:none; object-fit:contain; }
  .ff25-phys-layout { width:100%; }
  .ff25-phys-orb { width:112px; height:112px; }
  .ff25-phys-meter,.ff25-phys-dims { width:76px; height:112px; }
  .ff25-phys-dim { flex-wrap:wrap; }
  .ff25-phys-dim strong { font-size:18px; }
  .ff25-phys-row { grid-template-columns:112px 76px 76px; justify-content:center; gap:14px; padding-left:0; }
  .ff25-phys-copy,.ff25-phys-meter-copy { text-shadow:0 1px 2px #00141d,0 0 4px #00141d; }
  .ff25-phys-copy strong,.ff25-phys-unit,.ff25-phys-meter-value { background:rgba(0,20,32,.72); border-radius:4px; padding:2px 4px; }
  .ffmvu-familiar-sheet { display:grid; grid-template-columns:minmax(0,1fr) minmax(0,3fr); gap:8px; width:100%; min-width:0; align-items:start; }
  .ffmvu-familiar-sheet>.prop-row-wrapper { width:auto!important; min-width:0; padding:0; }
  .ffmvu-familiar-full { grid-column:1/-1; }
  .ffmvu-familiar-portrait-col>.grid-group-card,.ffmvu-familiar-basic-col>.grid-group-card { height:auto; margin-top:0; }
  .ffmvu-familiar-portrait-col .img-wrapper { width:100%!important; height:auto; display:block!important; }
  .ffmvu-familiar-portrait-col .avatar-img { height:auto!important; max-height:none; aspect-ratio:3/4; object-fit:contain; }
  .ffmvu-familiar-portrait-col .grid-group-content { margin:0; }
  .ffmvu-familiar-portrait-col .prop-row-wrapper { padding:0; }
  .ffmvu-familiar-basic-col>.grid-group-card>.grid-group-content { display:grid; grid-template-columns:repeat(15,minmax(0,1fr)); gap:2px 12px; margin:0; }
  .ffmvu-familiar-basic-col .ffmvu-familiar-field { width:auto!important; min-width:0; padding:0; grid-column:span 5; }
  .ffmvu-familiar-basic-col .ffmvu-familiar-combat { grid-column:span 3; }
  .ffmvu-familiar-basic-col .ffmvu-familiar-section,.ffmvu-familiar-aux-wrap { grid-column:1/-1; min-width:0; padding:0!important; }
  .ffmvu-familiar-basic-col .prop-row { display:grid; grid-template-columns:auto minmax(0,1fr); gap:6px; font-size:14px; line-height:1.35; align-items:start; padding:3px 0; }
  .ffmvu-familiar-basic-col .prop-label { margin:0; padding:0; }
  .ffmvu-familiar-basic-col .prop-val { text-align:right; overflow-wrap:anywhere; }
  .ffmvu-familiar-basic-col .nested-section-header { margin:6px 0 3px; }
  .ffmvu-familiar-aux { margin:4px 0; }
  .ffmvu-familiar-mini-title { font-size:14px; }
  .ffmvu-familiar-fields { display:grid; grid-template-columns:repeat(2,minmax(0,1fr)); gap:0 8px; margin:0; }
  .ffmvu-familiar-fields>.prop-row-wrapper { width:auto!important; min-width:0; padding:0; grid-column:1/-1; }
  .ffmvu-familiar-fields>.prop-row-wrapper:nth-child(-n+2) { grid-column:span 1; }
  .ffmvu-familiar-phys-grid { gap:10px 12px; padding-top:4px; }
  .ffmvu-familiar-phys-head { font-size:14px; }
  .ffmvu-interior-row { grid-template-columns:125px minmax(0,1fr); gap:12px; }
  .ffmvu-interior-entry { display:grid; grid-template-columns:minmax(0,1fr) auto auto; gap:6px; padding:4px 0; }
  .ffmvu-interior-entry+.ffmvu-interior-entry { border-top:1px solid rgba(129,212,250,.16); }
  .ffmvu-interior-text { font-size:15px; line-height:1.45; }
  .ffmvu-interior-action { font-size:12px; min-height:26px; padding:3px 6px; align-self:start; }
  @container (max-width:1000px) {
    .ff25-grid { grid-template-columns:minmax(200px,27%) minmax(0,1fr); }
    .ff25-lower { grid-template-columns:minmax(0,1fr); }
    .ff25-phys-layout { width:min(100%,340px); }
    .ffmvu-familiar-sheet { grid-template-columns:minmax(0,1fr) minmax(0,3fr); }
    .ffmvu-familiar-basic-col>.grid-group-card>.grid-group-content { gap:2px 8px; }
    .ffmvu-familiar-basic-col .ffmvu-familiar-combat { grid-column:span 5; }
    .ffmvu-familiar-aux { grid-template-columns:1fr; }
  }
  @container (max-width:400px) {
    .ff25-phys-row { grid-template-columns:96px 64px 64px; gap:10px; }
    .ff25-phys-orb { width:96px; height:96px; }
    .ff25-phys-meter,.ff25-phys-dims { width:64px; height:96px; }
  }
  @container (max-width:650px) {
    .ff25-grid { grid-template-columns:1fr; grid-template-areas:"left" "right" "quests"; }
    .ff25-left { grid-template-columns:minmax(0,1fr); grid-template-rows:auto; }
    .ff25-right { grid-template-rows:auto; }
    .ff25-avatar-shell { width:min(75%,240px); }
    .ffmvu-familiar-sheet { grid-template-columns:minmax(0,1fr); }
    .ffmvu-familiar-sheet>.ffmvu-familiar-portrait-col { width:min(70%,240px)!important; justify-self:center; }
    .ffmvu-familiar-basic-col>.grid-group-card>.grid-group-content { grid-template-columns:repeat(2,minmax(0,1fr)); }
    .ffmvu-familiar-basic-col .ffmvu-familiar-field { grid-column:span 1; }
    .ffmvu-interior-row { grid-template-columns:minmax(0,1fr); gap:2px; }
    .ffmvu-interior-entry { grid-template-columns:minmax(0,1fr) auto; }
    .ffmvu-interior-text { grid-column:1/-1; }
    .ffmvu-interior-action { justify-self:start; }
  }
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
        + '.ff25-phys-layout{width:min(100%,357px);margin:0 auto;display:grid;grid-template-rows:1fr 1fr;gap:8px;min-height:272px;flex:0 0 auto;}'
        + '.ff25-phys-row{display:grid;grid-template-columns:112px 76px 76px;justify-content:start;align-items:center;gap:18px;padding-left:3px;}'
        + '.ff25-phys-orb{position:relative;isolation:isolate;width:112px;height:112px;overflow:hidden;display:grid;place-items:center;border:1px solid var(--accent-primary);border-radius:50%;background:#052938;}'
        + '.ff25-phys-orb-fill,.ff25-phys-meter-fill{position:absolute;z-index:-1;inset:auto 0 0;height:0;transition:height .3s ease;opacity:.82;}'
        + '.ff25-phys-bladder{background:linear-gradient(180deg,#f4d66e,#d9aa31);}.ff25-phys-semen{background:linear-gradient(180deg,#fff,#dce9ed);}'
        + '.ff25-phys-copy{display:grid;gap:3px;text-align:center;text-shadow:0 1px 2px #00141d;}.ff25-phys-label{color:var(--text-secondary);font-size:12px;font-weight:700;letter-spacing:0;}.ff25-phys-value{color:#f3fbff;font:700 20px/1.1 ui-monospace,SFMono-Regular,Consolas,monospace;}.ff25-phys-unit{color:#c4e7f0;font-size:11px;}'
        + '.ff25-phys-meter{position:relative;isolation:isolate;width:76px;height:112px;overflow:hidden;border:1px solid rgba(0,229,255,.65);border-radius:21px;background:#052938;}.ff25-phys-meter-copy{position:absolute;inset:0;z-index:1;display:flex;flex-direction:column;align-items:center;justify-content:space-between;padding:13px 3px;text-align:center;text-shadow:0 1px 2px #00141d;}.ff25-phys-meter-value{color:#f3fbff;font:700 22px/1 ui-monospace,SFMono-Regular,Consolas,monospace;}.ff25-phys-hunger{background:linear-gradient(180deg,#ffe082,#fab025);}.ff25-phys-thirst{background:linear-gradient(180deg,#82b1ff,#4272f5);}.ff25-phys-arousal{background:linear-gradient(180deg,#ff80ab,#fc8bd5);}'
        + '.ff25-phys-dims{width:76px;height:112px;overflow:hidden;border:1px solid rgba(0,229,255,.65);border-radius:21px;background:#052938;display:grid;grid-template-rows:1fr 1fr;}.ff25-phys-dim{display:flex;align-items:center;justify-content:center;gap:2px;text-align:center;}.ff25-phys-dim+.ff25-phys-dim{border-top:1px solid var(--border-color);}.ff25-phys-dim b{color:var(--accent-primary);font-size:14px;}.ff25-phys-dim strong{color:#f3fbff;font:700 20px/1 ui-monospace,SFMono-Regular,Consolas,monospace;}.ff25-phys-dim small{color:#c4e7f0;font-size:11px;}'
        + '.ffmvu-familiar-portrait-col>.grid-group-card,.ffmvu-familiar-basic-col>.grid-group-card{height:100%;}.ffmvu-familiar-portrait-col>.grid-group-card{display:flex;flex-direction:column;}.ffmvu-familiar-portrait-col>.grid-group-card>.grid-group-content{flex:1;align-items:stretch;}.ffmvu-familiar-portrait-col .img-wrapper{height:100%;}.ffmvu-familiar-portrait-col .avatar-img{height:100%!important;max-height:306px;object-fit:contain;}'
        + '.ffmvu-familiar-aux-wrap{padding-top:4px!important;padding-bottom:4px!important;}.ffmvu-familiar-aux{display:grid;grid-template-columns:1fr 1fr;gap:8px;width:100%;}.ffmvu-familiar-aux-box{min-width:0;padding:6px;border:1px solid rgba(0,229,255,.18);border-radius:4px;background:rgba(0,0,0,.16);}.ffmvu-familiar-mini-title{font-size:.82em;font-weight:700;color:var(--accent-primary);padding-bottom:3px;margin-bottom:4px;border-bottom:1px solid rgba(0,229,255,.2);}.ffmvu-familiar-fields{display:flex;flex-wrap:wrap;margin:0 -4px;}'
        + '.ffmvu-familiar-phys-grid{display:grid;grid-template-columns:1fr 1fr;gap:6px 8px;}.ffmvu-familiar-phys-item{min-width:0;}.ffmvu-familiar-phys-head{display:flex;justify-content:space-between;gap:5px;margin-bottom:3px;color:var(--text-secondary);font-size:.78em;}.ffmvu-familiar-phys-head strong{color:var(--text-primary);font-weight:600;}.ffmvu-familiar-phys-item .stat-bar-track{height:7px;}'
        + '.ffmvu-familiar-full{width:100%!important;flex:1 0 100%!important;padding-top:5px!important;}.ffmvu-familiar-interior{display:grid;}.ffmvu-interior-row{display:grid;grid-template-columns:135px minmax(0,1fr);gap:12px;padding:6px 4px;border-bottom:1px dashed rgba(255,255,255,.12);}.ffmvu-interior-row:last-child{border-bottom:0;}.ffmvu-interior-label{color:var(--text-secondary);font-weight:700;}.ffmvu-interior-stack{display:grid;gap:4px;min-width:0;}.ffmvu-interior-entry{display:flex;align-items:flex-start;gap:6px;min-width:0;}.ffmvu-interior-text{flex:1;min-width:0;color:var(--text-primary);overflow-wrap:anywhere;}.ffmvu-interior-action{flex:0 0 auto;background:transparent;border:1px solid rgba(0,229,255,.28);border-radius:3px;color:var(--text-secondary);padding:1px 5px;font:inherit;font-size:.7em;cursor:pointer;}.ffmvu-interior-action:disabled{opacity:.4;cursor:not-allowed;}.ffmvu-interior-lock{color:#9aaab2;font-style:italic;}'
        + '@media(max-width:720px){.ff25-phys-layout{min-height:auto;gap:8px;}.ff25-phys-row{grid-template-columns:104px 70px 70px;gap:14px;padding-left:2px;}.ff25-phys-orb{width:104px;height:104px;}.ff25-phys-meter,.ff25-phys-dims{width:70px;height:104px;}.ffmvu-familiar-aux{grid-template-columns:1fr;}.ffmvu-interior-row{grid-template-columns:110px minmax(0,1fr);}}'
        + STATUS_LAYOUT_CSS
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
function bindOverview(root, state) {
    const conditionsValue = root.querySelector('[data-ff25-conditions]');
    const conditionsRow = conditionsValue?.closest('.ff25-row');
    const conditions = Object.values(record(state.Mainchar.Conditions));
    if (conditionsValue) {
        conditionsValue.textContent = conditions.length
            ? conditions.map(value => statusText(record(value).State, '')).filter(Boolean).join(' · ')
            : '—';
    }
    const conditionsLabel = conditionsRow?.querySelector('.ff25-label');
    if (conditionsLabel)
        conditionsLabel.textContent = 'Conditions';
    root.querySelectorAll('[data-ff25-cur]').forEach(row => {
        const current = numberAt(state, row.getAttribute('data-ff25-cur') || '');
        const maximum = numberAt(state, row.getAttribute('data-ff25-max') || '');
        const currentElement = row.querySelector('.ff25-stat-current');
        const maximumElement = row.querySelector('.ff25-stat-max');
        const fill = row.querySelector('.ff25-stat-fill');
        if (currentElement)
            currentElement.textContent = shownNumber(current);
        if (maximumElement)
            maximumElement.textContent = shownNumber(maximum);
        if (fill) {
            const pct = current !== null && maximum !== null && maximum > 0 ? Math.max(0, Math.min(100, current / maximum * 100)) : 0;
            fill.style.height = pct + '%';
        }
    });
    const avatar = root.querySelector('.ff25-avatar-image');
    const placeholder = root.querySelector('.ff25-avatar-placeholder');
    if (placeholder)
        placeholder.style.display = avatar && avatar.style.display === 'block' ? 'none' : 'flex';
    const hphElement = root.getElementById('ff25-hph');
    const lower = root.getElementById('ff25-lower');
    const hphTitle = hphElement?.querySelector('.ff25-title');
    const layout = hphElement?.querySelector('.ff25-hph-layout');
    if (hphElement)
        hphElement.style.display = '';
    if (hphTitle)
        hphTitle.textContent = 'Physiology';
    if (lower)
        lower.classList.remove('ff25-no-hph');
    if (layout) {
        layout.className = 'ff25-hph-layout ff25-phys-layout';
        layout.innerHTML = [
            '<div class="ff25-phys-row">',
            '<div class="ff25-phys-orb"><div class="ff25-phys-orb-fill ff25-phys-bladder" id="ff25-bladder-fill"></div><div class="ff25-phys-copy"><span class="ff25-phys-label">BLADDER</span><strong class="ff25-phys-value" id="ff25-bladder-value">—</strong></div></div>',
            '<div class="ff25-phys-meter"><div class="ff25-phys-meter-fill ff25-phys-hunger" id="ff25-hunger-fill"></div><div class="ff25-phys-meter-copy"><span class="ff25-phys-label">HUNGER</span><strong class="ff25-phys-meter-value" id="ff25-hunger-value">—</strong></div></div>',
            '<div class="ff25-phys-meter"><div class="ff25-phys-meter-fill ff25-phys-thirst" id="ff25-thirst-fill"></div><div class="ff25-phys-meter-copy"><span class="ff25-phys-label">THIRST</span><strong class="ff25-phys-meter-value" id="ff25-thirst-value">—</strong></div></div>',
            '</div>',
            '<div class="ff25-phys-row">',
            '<div class="ff25-phys-orb"><div class="ff25-phys-orb-fill ff25-phys-semen" id="ff25-semen-fill"></div><div class="ff25-phys-copy"><span class="ff25-phys-label">SEMEN</span><strong class="ff25-phys-value" id="ff25-semen-value">—</strong><span class="ff25-phys-unit">ml</span></div></div>',
            '<div class="ff25-phys-meter"><div class="ff25-phys-meter-fill ff25-phys-arousal" id="ff25-arousal-fill"></div><div class="ff25-phys-meter-copy"><span class="ff25-phys-label">AROUSAL</span><strong class="ff25-phys-meter-value" id="ff25-arousal-value">—</strong></div></div>',
            '<div class="ff25-phys-dims" aria-label="Dimensions"><div class="ff25-phys-dim"><b>L:</b><strong id="ff25-length-value">—</strong><small>cm</small></div><div class="ff25-phys-dim"><b>G:</b><strong id="ff25-girth-value">—</strong><small>cm</small></div></div>',
            '</div>',
        ].join('');
    }
    const clamp10 = (value) => value === null ? 0 : Math.max(0, Math.min(10, value));
    const bladder = numberAt(state, 'Mainchar.Physiology.Bladder');
    const hunger = numberAt(state, 'Mainchar.Physiology.Hunger');
    const thirst = numberAt(state, 'Mainchar.Physiology.Thirst');
    const arousal = numberAt(state, 'Mainchar.Physiology.Arousal');
    const semen = numberAt(state, 'Mainchar.Physiology.Reproductive.SemenMl');
    const semenMax = numberAt(state, 'Mainchar.Physiology.Reproductive.SemenCapacityMl');
    const length = numberAt(state, 'Narrative.Scene.HPH.player.Penis.LengthCm');
    const girth = numberAt(state, 'Narrative.Scene.HPH.player.Penis.GirthCm');
    const write = (id, value) => {
        const element = root.getElementById(id);
        if (element)
            element.textContent = shownNumber(value);
    };
    const setHeight = (id, pct) => {
        const element = root.getElementById(id);
        if (element)
            element.style.height = Math.max(0, Math.min(100, pct)) + '%';
    };
    setHeight('ff25-bladder-fill', clamp10(bladder) * 10);
    setHeight('ff25-hunger-fill', clamp10(hunger) * 10);
    setHeight('ff25-thirst-fill', clamp10(thirst) * 10);
    setHeight('ff25-arousal-fill', clamp10(arousal) * 10);
    setHeight('ff25-semen-fill', semen !== null && semenMax !== null && semenMax > 0 ? semen / semenMax * 100 : 0);
    write('ff25-bladder-value', bladder);
    write('ff25-hunger-value', hunger);
    write('ff25-thirst-value', thirst);
    write('ff25-arousal-value', arousal);
    write('ff25-semen-value', semen);
    write('ff25-length-value', length);
    write('ff25-girth-value', girth);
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
        keyElement.textContent = key + ':';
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
        const button = document.createElement('button');
        button.textContent = '✏ Edit';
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
                label.textContent = key + ':';
                label.style.cssText = 'color:var(--accent-primary);font-weight:bold;min-width:80px;padding-top:6px;flex-shrink:0;';
                const input = document.createElement('textarea');
                input.dataset.field = key;
                input.style.cssText = 'flex:1;background:rgba(255,255,255,.08);border:1px solid var(--border-color);color:var(--text-primary);padding:4px 8px;border-radius:4px;font-size:.9em;font-family:inherit;resize:vertical;box-sizing:border-box;';
                const shown = child !== null && typeof child === 'object' ? JSON.stringify(child, null, 2) : child === null || child === undefined ? '' : String(child);
                input.value = shown;
                const lineCount = shown.split('\n').length;
                input.rows = Math.min(12, Math.max(2, lineCount, Math.ceil(shown.length / 40)));
                row.append(label, input);
                form.appendChild(row);
            }
            body.appendChild(form);
            const editActions = document.createElement('div');
            editActions.style.cssText = 'margin-top:15px;display:flex;justify-content:flex-end;gap:8px;';
            const cancel = document.createElement('button');
            cancel.textContent = 'Cancel';
            cancel.style.cssText = 'background:rgba(255,100,100,.15);border:1px solid rgba(255,100,100,.4);color:#ff6b6b;padding:6px 16px;border-radius:4px;cursor:pointer;font-size:.9em;';
            cancel.addEventListener('click', renderReadOnly);
            const save = document.createElement('button');
            save.textContent = '💾 Save';
            save.disabled = edit.mutationDisabled;
            save.style.cssText = 'background:rgba(0,200,100,.2);border:1px solid rgba(0,200,100,.5);color:#00c864;padding:6px 16px;border-radius:4px;cursor:pointer;font-size:.9em;';
            save.addEventListener('click', () => {
                const fields = {};
                form.querySelectorAll('textarea[data-field]').forEach(input => {
                    const field = input.dataset.field;
                    if (field)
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
    title.textContent = 'Equip to...';
    title.style.cssText = 'margin-top:0;color:#00e5ff;margin-bottom:15px;border-bottom:1px solid rgba(0,229,255,.3);padding-bottom:10px;';
    const list = document.createElement('div');
    list.style.cssText = 'display:flex;flex-direction:column;gap:8px;max-height:300px;overflow-y:auto;margin-bottom:15px;';
    for (const owner of owners) {
        const button = document.createElement('button');
        button.textContent = owner.ref.kind === 'player' ? 'Main Character' : owner.label + ' (Familiar)';
        button.style.cssText = 'padding:12px;background:rgba(0,229,255,.1);border:1px solid rgba(0,229,255,.3);color:#e0f7fa;border-radius:4px;cursor:pointer;text-align:left;font-size:1em;';
        button.addEventListener('click', () => {
            onIntent({ type: 'equipment.equip', sourceOwner, targetOwner: owner.ref, itemKey });
        });
        list.appendChild(button);
    }
    const cancel = document.createElement('button');
    cancel.textContent = 'Cancel';
    cancel.style.cssText = 'width:100%;padding:10px;background:rgba(255,100,100,.1);border:1px solid rgba(255,100,100,.4);color:#ff6b6b;border-radius:4px;cursor:pointer;font-weight:bold;';
    content.append(title, list, cancel);
    overlay.appendChild(content);
    const dismiss = presentOverlay(root, overlay);
    cancel.addEventListener('click', dismiss);
    overlay.addEventListener('click', event => { if (event.target === overlay)
        dismiss(); });
    list.querySelectorAll('button').forEach(button => button.addEventListener('click', dismiss));
}
function openImageEditor(root, state, target, onIntent, mutationDisabled) {
    const previous = root.getElementById('ffmvu-image-edit-overlay');
    (previous && layerOf(previous) ? layerOf(previous) : previous)?.remove();
    const overlay = document.createElement('div');
    overlay.id = 'ffmvu-image-edit-overlay';
    overlay.style.cssText = 'position:absolute;inset:0;z-index:60000;display:flex;justify-content:center;align-items:center;background:rgba(0,0,0,.85);padding:12px;box-sizing:border-box;backdrop-filter:blur(2px);';
    const content = document.createElement('div');
    content.style.cssText = 'background:#001f3f;border:1px solid #00e5ff;padding:20px;border-radius:8px;width:90%;max-width:400px;max-height:90%;overflow:auto;color:#e0f7fa;box-shadow:0 0 20px rgba(0,0,0,.5);box-sizing:border-box;';
    const title = document.createElement('h3');
    title.textContent = target.kind === 'world-map' ? 'Edit Map Image' : 'Edit Avatar';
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
    save.textContent = 'Save URL';
    save.disabled = mutationDisabled;
    save.style.cssText = 'margin-top:8px;width:100%;padding:10px;background:rgba(0,229,255,.2);border:1px solid #00e5ff;color:#00e5ff;border-radius:4px;cursor:pointer;font-weight:bold;';
    const divider = document.createElement('div');
    divider.textContent = '— or —';
    divider.style.cssText = 'text-align:center;color:#81d4fa;margin:14px 0;';
    const browse = document.createElement('button');
    browse.textContent = '📂 Browse Local File';
    browse.style.cssText = 'width:100%;padding:10px;background:rgba(0,229,255,.1);border:1px dashed rgba(0,229,255,.4);color:#81d4fa;border-radius:4px;cursor:pointer;font-weight:bold;';
    const hint = document.createElement('div');
    hint.textContent = 'Local files are compressed and stored only in this browser (max 1920px, ~1.5MB), matching the legacy StatusMenu behavior.';
    hint.style.cssText = 'font-size:.8em;color:rgba(129,212,250,.75);margin-top:6px;';
    const close = document.createElement('button');
    close.textContent = 'Cancel';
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
                browse.textContent = 'Processing...';
                browse.setAttribute('disabled', 'true');
                const encoded = await compressLocalImage(file);
                writeLocalImage(path, encoded);
                if (current)
                    onIntent({ type: 'image.set', target, value: '' });
                const editButton = root.querySelector('.img-edit-btn[data-save-root="' + (target.kind === 'world-map' ? 'World' : target.kind === 'player-avatar' ? 'Mainchar' : 'Familiar') + '"]' + (target.kind === 'familiar-avatar' ? '[data-ffmvu-familiar-id="' + CSS.escape(target.id) + '"]' : ''));
                const image = editButton?.closest('.img-wrapper')?.querySelector('img[data-bind-img]') ?? null;
                if (image) {
                    image.src = encoded;
                    image.style.display = 'block';
                    const placeholder = image.closest('.img-wrapper')?.querySelector('.ff25-avatar-placeholder');
                    if (placeholder)
                        placeholder.style.display = 'none';
                }
                dismiss();
            }
            catch (failure) {
                showError(String(failure).includes('LOCAL_IMAGE_STORAGE_FAILED')
                    ? 'Не хватило места в хранилище браузера. Используй ссылку или удали старые локальные картинки.'
                    : 'Не удалось обработать картинку: ' + String(failure));
                browse.textContent = '📂 Browse Local File';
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
function wireImages(root, state, onIntent, mutationDisabled, onUnsupported) {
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
            openImageEditor(root, state, target, onIntent, mutationDisabled);
        });
    });
}
function wireCheckboxes(root, onIntent, mutationDisabled) {
    root.querySelectorAll('.ar-checkbox-input').forEach(input => {
        const familiarId = input.dataset.ffmvuFamiliarId;
        const field = input.getAttribute('data-save-leaf');
        if (!familiarId || (field !== 'Is_present' && field !== 'Is_in_battle_team'))
            return;
        input.disabled = mutationDisabled;
        if (input.dataset.ffmvuCheckboxBound === '1')
            return;
        input.dataset.ffmvuCheckboxBound = '1';
        input.addEventListener('change', () => {
            onIntent({ type: 'familiar.flag.set', familiarId, field, value: input.checked });
        });
    });
}
function wireCollapsibles(root) {
    root.querySelectorAll('.list-collapse-header').forEach(header => {
        if (header.dataset.ffmvuBound === '1')
            return;
        header.dataset.ffmvuBound = '1';
        header.addEventListener('click', () => {
            const body = header.nextElementSibling;
            const arrow = header.querySelector('.list-collapse-arrow');
            if (!body)
                return;
            const hidden = body.style.display === 'none';
            body.style.display = hidden ? '' : 'none';
            if (arrow)
                arrow.textContent = hidden ? '▼' : '▶';
        });
    });
}
/** Prefer the record's display name; otherwise make the storage key readable. */
function humanTitle(item, key) {
    const named = statusText(item.Name ?? item.name ?? item.DisplayName ?? item.Title, '').trim();
    return named || key.replace(/_+/g, ' ').trim();
}
function renderList(shadow, container, rawData, owner, options) {
    const listType = container.getAttribute('data-list-type') || 'simple';
    const listFullPath = container.getAttribute('data-bind-list-fullpath') || '';
    const editableKind = container.getAttribute('data-allow-edit') === '1' && listFullPath === 'Mainchar.Skills' ? 'skill' :
        container.getAttribute('data-allow-edit') === '1' && listFullPath === 'Mainchar.Talents' ? 'talent' :
            null;
    const worldCalcSection = container.getAttribute('data-allow-edit') === '1' && listFullPath === 'World_Calc.Factions' ? 'Factions' :
        container.getAttribute('data-allow-edit') === '1' && listFullPath === 'World_Calc.Locations' ? 'Locations' :
            container.getAttribute('data-allow-edit') === '1' && listFullPath === 'World_Calc.Ruins' ? 'Ruins' :
                container.getAttribute('data-allow-edit') === '1' && listFullPath === 'World_Calc.Events' ? 'Events' :
                    null;
    const realEstateContainer = container.getAttribute('data-allow-edit') === '1' && listFullPath === 'Mainchar.Real_estate';
    const templateId = listType === 'inventory' ? 'tmpl-inventory' :
        listType === 'equipment-action' ? 'tmpl-equipment-action' :
            listType === 'quest' ? 'tmpl-quest' :
                listType === 'grid' ? 'tmpl-grid' :
                    'tmpl-simple';
    const template = shadow.getElementById(templateId);
    if (!template)
        return;
    const data = asRecord(legacyTupleValue(rawData));
    const entries = Object.entries(data).filter(([key]) => !['$meta', '$key', 'template'].includes(key));
    container.replaceChildren();
    container.className = listType === 'inventory' ? 'list-inventory-view' : listType === 'grid' ? 'list-grid-view' : '';
    if (!entries.length) {
        const empty = document.createElement('div');
        empty.textContent = EMPTY_TEXT[listType] || 'None';
        empty.style.cssText = listType === 'inventory' || listType === 'grid'
            ? 'grid-column:1/-1;text-align:center;color:var(--text-secondary);'
            : 'text-align:center;color:var(--text-secondary);padding:10px;';
        container.appendChild(empty);
        return;
    }
    const pageSize = 5;
    const paged = listType !== 'inventory' && listType !== 'grid' && entries.length > pageSize;
    let page = 0;
    const draw = () => {
        container.replaceChildren();
        const visible = paged ? entries.slice(page * pageSize, page * pageSize + pageSize) : entries;
        for (const [key, raw] of visible) {
            const realEstateSection = realEstateContainer && ['Estates', 'Buildings', 'Assets'].includes(key)
                ? key
                : null;
            const fragment = template.content.cloneNode(true);
            const itemRecord = record(legacyTupleValue(raw));
            const title = humanTitle(itemRecord, key);
            const desc = describe(raw);
            const qtyValue = itemRecord.Qty ?? itemRecord.qty;
            const qty = qtyValue !== undefined && Number(qtyValue) >= 1 ? 'x' + String(qtyValue) : '';
            setSlot(fragment, 'title', title);
            setSlot(fragment, 'name', title);
            if (listType === 'inventory') {
                const hiddenDesc = fragment.querySelector('[data-slot="desc"]');
                if (hiddenDesc) {
                    hiddenDesc.textContent = desc;
                    hiddenDesc.style.display = 'none';
                }
            }
            else {
                setSlot(fragment, 'desc', desc);
            }
            setSlot(fragment, 'qty', qty);
            setSlot(fragment, 'difficulty', statusText(itemRecord.Difficulty ?? itemRecord.difficulty, ''));
            setSlot(fragment, 'reward-text', statusText(itemRecord.Reward ?? itemRecord.reward, ''));
            setSlot(fragment, 'status', statusText(itemRecord.Status ?? itemRecord.status, ''));
            setSlot(fragment, 'LastUpdated', statusText(itemRecord.LastUpdated, ''));
            const rootElement = fragment.firstElementChild;
            if (rootElement) {
                rootElement.style.cursor = 'pointer';
                rootElement.addEventListener('click', () => {
                    if (editableKind === 'skill') {
                        showDetail(shadow, title, raw, {
                            mutationDisabled: options.mutationDisabled,
                            onSave: fields => options.onIntent({ type: 'skill.update', skillKey: key, fields }),
                        });
                    }
                    else if (editableKind === 'talent') {
                        showDetail(shadow, title, raw, {
                            mutationDisabled: options.mutationDisabled,
                            onSave: fields => options.onIntent({ type: 'talent.update', talentKey: key, fields }),
                        });
                    }
                    else if (worldCalcSection) {
                        showDetail(shadow, title, raw, {
                            mutationDisabled: options.mutationDisabled,
                            onSave: fields => options.onIntent({ type: 'worldcalc.update', section: worldCalcSection, itemKey: key, fields }),
                        });
                    }
                    else if (realEstateSection) {
                        showDetail(shadow, title, raw, {
                            mutationDisabled: options.mutationDisabled,
                            onSave: fields => options.onIntent({ type: 'realestate.update', section: realEstateSection, fields }),
                        });
                    }
                    else {
                        showDetail(shadow, title, raw);
                    }
                });
            }
            const allowDelete = container.getAttribute('data-allow-delete') === '1';
            const deleteButton = fragment.querySelector('.list-delete-btn:not(.action-delete-btn)');
            if (deleteButton) {
                if (!allowDelete)
                    deleteButton.style.display = 'none';
                else
                    deleteButton.addEventListener('click', event => {
                        event.stopPropagation();
                        if (options.mutationDisabled)
                            return;
                        if (editableKind === 'skill') {
                            if (window.confirm('Удалить «' + title + '»?'))
                                options.onIntent({ type: 'skill.delete', skillKey: key });
                            return;
                        }
                        if (editableKind === 'talent') {
                            if (window.confirm('Удалить «' + title + '»?'))
                                options.onIntent({ type: 'talent.delete', talentKey: key });
                            return;
                        }
                        if (worldCalcSection) {
                            if (window.confirm('Удалить «' + title + '»?'))
                                options.onIntent({ type: 'worldcalc.delete', section: worldCalcSection, itemKey: key });
                            return;
                        }
                        if (realEstateSection) {
                            if (window.confirm('Удалить «' + title + '»?'))
                                options.onIntent({ type: 'realestate.clear', section: realEstateSection });
                            return;
                        }
                        if (listType === 'inventory' && owner) {
                            if (window.confirm('Удалить «' + title + '»?'))
                                options.onIntent({ type: 'inventory.delete', owner, itemKey: key });
                            return;
                        }
                        const legacyDeletePath = statusLegacyDeletePath(owner, container.getAttribute('data-bind-list') || '', key);
                        if (legacyDeletePath) {
                            if (window.confirm('Удалить «' + title + '»?'))
                                options.onIntent({ type: 'variable.delete', path: legacyDeletePath });
                            return;
                        }
                        options.onUnsupported('Delete/edit for ' + listType + ' is still waiting for its typed StateService intent.');
                    });
            }
            const menuButton = fragment.querySelector('.item-menu-btn');
            const actionMenu = fragment.querySelector('.item-action-menu');
            const equipButton = fragment.querySelector('.action-equip-btn');
            const actionDelete = fragment.querySelector('.action-delete-btn');
            if (menuButton && actionMenu && owner) {
                const item = statusItems({ [key]: raw })[0];
                menuButton.textContent = item?.equippable ? '⚔' : '⋮';
                menuButton.title = item?.equippable ? 'Equip / Actions' : 'Actions';
                menuButton.addEventListener('click', event => {
                    event.stopPropagation();
                    const open = actionMenu.style.display !== 'block';
                    shadow.querySelectorAll('.item-action-menu').forEach(menu => { menu.style.display = 'none'; });
                    actionMenu.style.display = open ? 'block' : 'none';
                });
                actionMenu.addEventListener('click', event => event.stopPropagation());
                if (equipButton) {
                    equipButton.style.display = item?.equippable ? 'block' : 'none';
                    equipButton.disabled = options.mutationDisabled;
                    equipButton.addEventListener('click', event => {
                        event.stopPropagation();
                        actionMenu.style.display = 'none';
                        showEquipTarget(shadow, options.state, owner, key, options.onIntent);
                    });
                }
                if (actionDelete) {
                    actionDelete.style.display = allowDelete ? 'block' : 'none';
                    actionDelete.disabled = options.mutationDisabled;
                    actionDelete.addEventListener('click', event => {
                        event.stopPropagation();
                        actionMenu.style.display = 'none';
                        if (allowDelete && window.confirm('Удалить «' + title + '»?'))
                            options.onIntent({ type: 'inventory.delete', owner, itemKey: key });
                    });
                }
            }
            const unequip = fragment.querySelector('.unequip-btn');
            if (unequip && owner) {
                unequip.disabled = options.mutationDisabled;
                unequip.addEventListener('click', event => {
                    event.stopPropagation();
                    options.onIntent({ type: 'equipment.unequip', owner, equipmentKey: key });
                });
            }
            fragment.querySelectorAll('[data-slot="reward"]').forEach(element => {
                if (statusText(itemRecord.Reward ?? itemRecord.reward, ''))
                    element.style.display = 'block';
            });
            fragment.querySelectorAll('[data-slot="status-row"]').forEach(element => {
                if (statusText(itemRecord.Status ?? itemRecord.status, ''))
                    element.style.display = 'block';
            });
            fragment.querySelectorAll('[data-slot="last-updated-row"]').forEach(element => {
                if (statusText(itemRecord.LastUpdated, ''))
                    element.style.display = 'block';
            });
            container.appendChild(fragment);
        }
        if (paged) {
            const bar = document.createElement('div');
            bar.style.cssText = 'display:flex;justify-content:space-between;align-items:center;padding:8px 4px;margin-top:8px;border-top:1px solid rgba(255,255,255,.1);';
            const prev = document.createElement('button');
            const next = document.createElement('button');
            const info = document.createElement('span');
            prev.textContent = '<';
            next.textContent = '>';
            info.textContent = String(page + 1) + ' / ' + String(Math.ceil(entries.length / pageSize));
            info.style.cssText = 'color:var(--text-secondary);font-size:.85em;';
            for (const button of [prev, next])
                button.style.cssText = 'background:rgba(0,229,255,.1);border:1px solid rgba(0,229,255,.3);color:#00e5ff;padding:4px 12px;border-radius:4px;cursor:pointer;font-size:1em;min-width:36px;';
            prev.disabled = page === 0;
            next.disabled = page >= Math.ceil(entries.length / pageSize) - 1;
            prev.addEventListener('click', event => { event.stopPropagation(); if (page > 0) {
                page -= 1;
                draw();
            } });
            next.addEventListener('click', event => { event.stopPropagation(); if (!next.disabled) {
                page += 1;
                draw();
            } });
            bar.append(prev, info, next);
            container.appendChild(bar);
        }
    };
    draw();
}
function renderNestedLists(shadow, root, data, owner, options) {
    root.querySelectorAll('[data-bind-list]').forEach(container => {
        const path = container.getAttribute('data-bind-list');
        if (!path)
            return;
        renderList(shadow, container, getPath(data, path), owner, options);
    });
    wireCollapsibles(root);
}
function instantiateRecordBlock(shadow, containerId, data, owner, options) {
    const container = shadow.getElementById(containerId);
    if (!container)
        return;
    const templateId = container.getAttribute('data-template');
    const template = templateId ? shadow.getElementById(templateId) : null;
    if (!template)
        return;
    container.replaceChildren();
    const wrapper = document.createElement('div');
    wrapper.style.display = 'contents';
    wrapper.appendChild(template.content.cloneNode(true));
    container.appendChild(wrapper);
    bindValues(wrapper, data);
    renderNestedLists(shadow, wrapper, data, owner, options);
    wireCheckboxes(wrapper, options.onIntent, options.mutationDisabled);
}
function familiarIdentity(state, id, member) {
    const explicit = statusText(member.Identity, '');
    if (explicit)
        return explicit;
    const key = id.trim().toLowerCase();
    const name = statusText(member.Name, id).trim().toLowerCase();
    for (const [npcId, rawNpc] of Object.entries(asRecord(state.Narrative.NPCs))) {
        if (!isRecord(rawNpc))
            continue;
        const display = statusText(rawNpc.DisplayName ?? rawNpc.Name, '').trim().toLowerCase();
        const aliases = Array.isArray(rawNpc.Aliases) ? rawNpc.Aliases.map(value => String(value).trim().toLowerCase()) : [];
        if ((key && (display === key || aliases.includes(key))) || (name && (display === name || aliases.includes(name))))
            return npcId;
    }
    return '—';
}
function familiarGroupWrapper(root, title) {
    const target = title.trim().toLowerCase();
    for (const header of Array.from(root.querySelectorAll('.grid-group-header'))) {
        if ((header.textContent || '').trim().toLowerCase() !== target)
            continue;
        return header.closest('.prop-row-wrapper');
    }
    return null;
}
function removeLegacyFamiliarProfileRows(root) {
    for (const path of [
        'Familiar.Hair_Style', 'Familiar.Personality', 'Familiar.Physical_Features',
        'Familiar.ExSkill', 'Familiar.Bio', 'Familiar.Biography', 'Familiar.Secret',
    ]) {
        const bound = root.querySelector('[data-bind-fullpath="' + path + '"]');
        bound?.closest('.prop-row-wrapper')?.remove();
    }
    for (const header of Array.from(root.querySelectorAll('.nested-section-header'))) {
        if ((header.textContent || '').trim().toLowerCase() === 'biography') {
            header.closest('.prop-row-wrapper')?.remove();
        }
    }
}
function renderFamiliarPhysiology(member) {
    const box = document.createElement('section');
    box.className = 'ffmvu-familiar-aux-box';
    const title = document.createElement('div');
    title.className = 'ffmvu-familiar-mini-title';
    title.textContent = 'Physiology';
    const grid = document.createElement('div');
    grid.className = 'ffmvu-familiar-phys-grid';
    const specs = [
        ['Hunger', 'Physiology.Hunger', 'bar-orange'],
        ['Thirst', 'Physiology.Thirst', 'bar-blue'],
        ['Bladder', 'Physiology.Bladder', 'bar-yellow'],
        ['Arousal', 'Physiology.Arousal', 'bar-pink'],
    ];
    for (const [label, path, colorClass] of specs) {
        const value = numberAt(member, path);
        const item = document.createElement('div');
        item.className = 'ffmvu-familiar-phys-item';
        const head = document.createElement('div');
        head.className = 'ffmvu-familiar-phys-head';
        const key = document.createElement('span');
        key.textContent = label;
        const shown = document.createElement('strong');
        shown.textContent = shownNumber(value);
        head.append(key, shown);
        const track = document.createElement('div');
        track.className = 'stat-bar-track';
        const fill = document.createElement('div');
        fill.className = 'stat-bar-fill ' + colorClass;
        fill.style.width = Math.max(0, Math.min(100, (value ?? 0) * 10)) + '%';
        track.appendChild(fill);
        item.append(head, track);
        grid.appendChild(item);
    }
    box.append(title, grid);
    return box;
}
function prepareFamiliarLayout(root, member) {
    removeLegacyFamiliarProfileRows(root);
    const direct = Array.from(root.children);
    const portrait = direct[0];
    const basic = direct[1];
    root.classList.add('ffmvu-familiar-sheet');
    portrait?.classList.add('ffmvu-familiar-portrait-col');
    portrait?.querySelector('.grid-group-header')?.remove();
    basic?.classList.add('ffmvu-familiar-basic-col');
    const basicContent = basic?.querySelector(':scope > .grid-group-card > .grid-group-content');
    if (!basicContent)
        return;
    let section = '';
    for (const row of Array.from(basicContent.children)) {
        const heading = row.querySelector('.nested-section-header');
        if (heading && !row.querySelector('.grid-group-card')) {
            section = (heading.textContent || '').trim().toLowerCase();
            row.classList.add('ffmvu-familiar-section');
        }
        else if (row.querySelector(':scope > .prop-row,:scope > .stat-bar-box')) {
            row.classList.add('ffmvu-familiar-field');
            if (section === 'combat stats')
                row.classList.add('ffmvu-familiar-combat');
        }
    }
    const combatHeader = Array.from(basicContent.querySelectorAll('.nested-section-header'))
        .find(header => (header.textContent || '').trim().toLowerCase() === 'combat stats');
    const combatWrapper = combatHeader?.closest('.prop-row-wrapper') ?? null;
    const auxWrapper = document.createElement('div');
    auxWrapper.className = 'prop-row-wrapper ffmvu-familiar-aux-wrap';
    auxWrapper.style.width = '100%';
    const aux = document.createElement('div');
    aux.className = 'ffmvu-familiar-aux';
    const familiarBox = document.createElement('section');
    familiarBox.className = 'ffmvu-familiar-aux-box';
    const familiarTitle = document.createElement('div');
    familiarTitle.className = 'ffmvu-familiar-mini-title';
    familiarTitle.textContent = 'Familiar';
    const familiarFields = document.createElement('div');
    familiarFields.className = 'ffmvu-familiar-fields';
    const fieldPaths = [
        'Familiar.Is_present', 'Familiar.Is_in_battle_team', 'Familiar.Familiar_Status',
        'Familiar.Identity', 'Familiar.Location',
    ];
    fieldPaths.forEach((fieldPath, index) => {
        const row = basicContent.querySelector('[data-bind-fullpath="' + fieldPath + '"]')
            ?.closest('.prop-row-wrapper');
        if (!row)
            return;
        row.style.width = index < 2 ? '49%' : '100%';
        familiarFields.appendChild(row);
    });
    familiarBox.append(familiarTitle, familiarFields);
    aux.append(familiarBox, renderFamiliarPhysiology(member));
    auxWrapper.appendChild(aux);
    if (combatWrapper)
        basicContent.insertBefore(auxWrapper, combatWrapper);
    else
        basicContent.appendChild(auxWrapper);
}
function renderFamiliarInterior(member, familiarId, options) {
    const wrapper = document.createElement('div');
    wrapper.className = 'prop-row-wrapper ffmvu-familiar-full';
    wrapper.style.width = '100%';
    const card = document.createElement('div');
    card.className = 'grid-group-card';
    const heading = document.createElement('div');
    heading.className = 'grid-group-header';
    heading.textContent = 'Familiar Interior';
    const panel = document.createElement('div');
    panel.className = 'ffmvu-familiar-interior';
    const addRow = (labelText, content) => {
        const row = document.createElement('div');
        row.className = 'ffmvu-interior-row';
        const label = document.createElement('div');
        label.className = 'ffmvu-interior-label';
        label.textContent = labelText;
        row.append(label, content);
        panel.appendChild(row);
    };
    const collection = (title, domain) => {
        const stack = document.createElement('div');
        stack.className = 'ffmvu-interior-stack';
        const entries = Object.entries(record(member[domain]));
        if (!entries.length) {
            const empty = document.createElement('div');
            empty.className = 'ffmvu-interior-text';
            empty.textContent = '—';
            stack.appendChild(empty);
            addRow(title, stack);
            return;
        }
        for (const [key, raw] of entries) {
            const entry = record(raw);
            const line = document.createElement('div');
            line.className = 'ffmvu-interior-entry';
            const entryText = document.createElement('div');
            entryText.className = 'ffmvu-interior-text';
            entryText.textContent = domain === 'InnerThreads'
                ? [statusText(entry.Subject, ''), statusText(entry.Stance, ''), statusText(entry.Tension, '')].filter(Boolean).join(' · ') || key
                : [statusText(entry.State, key), statusText(entry.Severity, '')].filter(Boolean).join(' · ');
            const edit = document.createElement('button');
            edit.type = 'button';
            edit.className = 'ffmvu-interior-action';
            edit.textContent = 'Edit';
            edit.disabled = options.mutationDisabled;
            edit.addEventListener('click', () => {
                const next = window.prompt('Edit ' + title + ' entry as JSON:', JSON.stringify(entry, null, 2));
                if (next === null)
                    return;
                try {
                    options.onIntent({ type: 'variable.set', path: ['Familiar', familiarId, domain, key], value: JSON.parse(next) });
                }
                catch {
                    window.alert('Expected valid JSON.');
                }
            });
            const resolve = document.createElement('button');
            resolve.type = 'button';
            resolve.className = 'ffmvu-interior-action';
            resolve.textContent = 'Resolve';
            resolve.disabled = options.mutationDisabled;
            resolve.addEventListener('click', () => {
                if (window.confirm('Resolve ' + key + '?'))
                    options.onIntent({ type: 'variable.delete', path: ['Familiar', familiarId, domain, key] });
            });
            line.append(entryText, edit, resolve);
            stack.appendChild(line);
        }
        addRow(title, stack);
    };
    collection('Conditions', 'Conditions');
    collection('Mental states', 'MentalStates');
    collection('Inner threads', 'InnerThreads');
    const agenda = record(member.Agenda);
    const agendaStack = document.createElement('div');
    agendaStack.className = 'ffmvu-interior-stack';
    const agendaLine = document.createElement('div');
    agendaLine.className = 'ffmvu-interior-entry';
    const agendaText = document.createElement('div');
    agendaText.className = 'ffmvu-interior-text';
    agendaText.textContent = statusText(agenda.CurrentGoal ?? agenda.NextAction, '—');
    agendaLine.appendChild(agendaText);
    if (Object.keys(agenda).length) {
        const edit = document.createElement('button');
        edit.type = 'button';
        edit.className = 'ffmvu-interior-action';
        edit.textContent = 'Edit';
        edit.disabled = options.mutationDisabled;
        edit.addEventListener('click', () => {
            const next = window.prompt('Edit Agenda as JSON:', JSON.stringify(agenda, null, 2));
            if (next === null)
                return;
            try {
                options.onIntent({ type: 'variable.set', path: ['Familiar', familiarId, 'Agenda'], value: JSON.parse(next) });
            }
            catch {
                window.alert('Expected valid JSON.');
            }
        });
        const resolve = document.createElement('button');
        resolve.type = 'button';
        resolve.className = 'ffmvu-interior-action';
        resolve.textContent = 'Resolve';
        resolve.disabled = options.mutationDisabled;
        resolve.addEventListener('click', () => options.onIntent({ type: 'variable.set', path: ['Familiar', familiarId, 'Agenda'], value: { Status: 'resolved' } }));
        agendaLine.append(edit, resolve);
    }
    agendaStack.appendChild(agendaLine);
    addRow('Agenda', agendaStack);
    const secret = document.createElement('div');
    secret.className = (statusNumber(member.Affection) ?? 0) >= 90 ? 'ffmvu-interior-text' : 'ffmvu-interior-text ffmvu-interior-lock';
    secret.textContent = (statusNumber(member.Affection) ?? 0) >= 90 ? statusText(member.Secret, '—') : 'Requires 90% Affection';
    addRow('Secret', secret);
    card.append(heading, panel);
    wrapper.appendChild(card);
    return wrapper;
}
function renderFamiliars(shadow, options) {
    const container = shadow.getElementById('blk-blk-1770140160072');
    const template = shadow.getElementById('tpl-blk-blk-1770140160072');
    if (!container || !template)
        return;
    const entries = Object.entries(asRecord(options.state.Familiar)).filter(([, value]) => isRecord(value));
    container.replaceChildren();
    if (!entries.length) {
        const empty = document.createElement('div');
        empty.style.cssText = 'width:100%;text-align:center;padding:10px;color:#666;';
        empty.textContent = 'No Data';
        container.appendChild(empty);
        return;
    }
    let page = 0;
    const pageSize = 5;
    const pageCount = Math.max(1, Math.ceil(entries.length / pageSize));
    const draw = () => {
        container.replaceChildren();
        const addPager = (position) => {
            const bar = document.createElement('div');
            bar.style.cssText = 'display:flex;justify-content:space-between;align-items:center;padding:6px 4px;width:100%;flex-basis:100%;flex-shrink:0;box-sizing:border-box;'
                + (position === 'top' ? 'margin-bottom:8px;border-bottom:1px solid rgba(255,255,255,.1);' : 'margin-top:8px;border-top:1px solid rgba(255,255,255,.1);');
            const prev = document.createElement('button');
            const next = document.createElement('button');
            const select = document.createElement('select');
            const info = document.createElement('span');
            prev.textContent = '<';
            next.textContent = '>';
            prev.disabled = page === 0;
            next.disabled = page >= pageCount - 1;
            for (const button of [prev, next])
                button.style.cssText = 'background:transparent;border:1px solid rgba(0,229,255,.5);color:#00e5ff;width:30px;height:30px;border-radius:4px;cursor:pointer;font-weight:bold;';
            info.textContent = String(page + 1) + ' / ' + String(pageCount);
            info.style.cssText = 'font-size:.9em;color:#aaa;';
            prev.addEventListener('click', () => { if (page > 0) {
                page -= 1;
                draw();
            } });
            next.addEventListener('click', () => { if (page < pageCount - 1) {
                page += 1;
                draw();
            } });
            bar.appendChild(prev);
            if (position === 'top') {
                for (let index = 0; index < entries.length; index += 1) {
                    const [id, raw] = entries[index];
                    const option = document.createElement('option');
                    option.value = String(index);
                    option.textContent = statusText(raw.Name, id);
                    if (index === page * pageSize)
                        option.selected = true;
                    select.appendChild(option);
                }
                select.addEventListener('change', () => { page = Math.floor(Number(select.value) / pageSize); draw(); });
                bar.appendChild(select);
            }
            bar.append(info, next);
            container.appendChild(bar);
        };
        addPager('top');
        const start = page * pageSize;
        for (const [id, raw] of entries.slice(start, start + pageSize)) {
            const member = raw;
            const anchor = document.createElement('div');
            anchor.style.cssText = 'height:0;margin:0;padding:0;width:100%;flex-basis:100%;flex-shrink:0;';
            container.appendChild(anchor);
            const wrapper = document.createElement('div');
            wrapper.appendChild(template.content.cloneNode(true));
            container.appendChild(wrapper);
            bindValues(wrapper, member);
            const identity = wrapper.querySelector('[data-bind-val="Identity"]');
            if (identity)
                identity.textContent = familiarIdentity(options.state, id, member);
            const secret = wrapper.querySelector('[data-bind-val="Secret"]');
            if (secret)
                secret.textContent = (statusNumber(member.Affection) ?? 0) >= 90 ? statusText(member.Secret, '') : 'Require 90% Affection';
            const corePoints = wrapper.querySelector('[data-bind-val="Core-points"]');
            if (corePoints && (statusNumber(member['Core-points']) ?? 0) > 0) {
                corePoints.style.color = 'red';
                corePoints.style.fontWeight = 'bold';
            }
            prepareFamiliarLayout(wrapper, member);
            renderNestedLists(shadow, wrapper, member, { kind: 'familiar', id }, options);
            const inventory = familiarGroupWrapper(wrapper, 'Inventory');
            const equipment = familiarGroupWrapper(wrapper, 'Equipments');
            const interior = renderFamiliarInterior(member, id, options);
            wrapper.appendChild(interior);
            if (inventory) {
                inventory.classList.add('ffmvu-familiar-full');
                inventory.style.width = '100%';
                wrapper.appendChild(inventory);
            }
            if (equipment) {
                equipment.classList.add('ffmvu-familiar-full');
                equipment.style.width = '100%';
                wrapper.appendChild(equipment);
            }
            wrapper.querySelectorAll('.img-edit-btn[data-save-root="Familiar"]').forEach(button => { button.dataset.ffmvuFamiliarId = id; });
            wrapper.querySelectorAll('.ar-checkbox-input').forEach(input => { input.dataset.ffmvuFamiliarId = id; });
            wireCheckboxes(wrapper, options.onIntent, options.mutationDisabled);
        }
        if (pageCount > 1)
            addPager('bottom');
    };
    draw();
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
        const outfit = record(owner.record.Outfit);
        const worn = record(outfit.Worn);
        const wardrobe = record(outfit.Wardrobe);
        status.textContent = outfit.Initialized ? 'Наряд зафиксирован' : 'Будет создан моделью при следующем RP-ходе';
        if (wornCount)
            wornCount.textContent = String(Object.keys(worn).length);
        if (wardrobeCount)
            wardrobeCount.textContent = String(Object.keys(wardrobe).length);
        const sort = (source) => Object.entries(source).sort((left, right) => {
            const a = record(left[1]);
            const b = record(right[1]);
            return (OUTFIT_SLOT_ORDER[statusText(a.Slot, '')] ?? 99) - (OUTFIT_SLOT_ORDER[statusText(b.Slot, '')] ?? 99)
                || (OUTFIT_LAYER_ORDER[statusText(a.Layer, '')] ?? 99) - (OUTFIT_LAYER_ORDER[statusText(b.Layer, '')] ?? 99)
                || statusText(a.Name, left[0]).localeCompare(statusText(b.Name, right[0]), 'ru');
        });
        const bucket = (container, source, from) => {
            container.replaceChildren();
            const entries = sort(source);
            if (!entries.length) {
                const empty = document.createElement('div');
                empty.className = 'outfit-empty';
                empty.textContent = from === 'Worn' ? 'Одежда ещё не зафиксирована' : 'Нет запасной одежды';
                container.appendChild(empty);
                return;
            }
            for (const [key, raw] of entries) {
                const item = record(raw);
                const card = document.createElement('div');
                card.className = 'outfit-item';
                const main = document.createElement('div');
                main.className = 'outfit-item-main';
                const name = document.createElement('div');
                name.className = 'outfit-item-name';
                name.textContent = statusText(item.Name, key);
                const badges = document.createElement('div');
                badges.className = 'outfit-badges';
                for (const badgeValue of [item.Slot || 'Extra', item.Layer || 'Base', item.Slot === 'Extra' ? item.Placement : null]) {
                    if (!badgeValue)
                        continue;
                    const badge = document.createElement('span');
                    badge.className = 'outfit-badge';
                    badge.textContent = statusText(badgeValue);
                    badges.appendChild(badge);
                }
                main.append(name, badges);
                const action = document.createElement('button');
                action.type = 'button';
                action.className = 'outfit-action';
                action.textContent = from === 'Worn' ? 'Снять' : 'Надеть';
                action.disabled = options.mutationDisabled;
                action.addEventListener('click', event => {
                    event.stopPropagation();
                    options.onIntent({ type: 'outfit.move', owner: owner.ref, from, itemKey: key });
                });
                card.append(main, action);
                const identity = [item.Color, item.Material].filter(Boolean).map(value => statusText(value));
                const descriptions = [];
                if (identity.length)
                    descriptions.push(identity.join(' · '));
                if (item.Appearance)
                    descriptions.push(statusText(item.Appearance));
                if (descriptions.length) {
                    const detail = document.createElement('div');
                    detail.className = 'outfit-item-detail';
                    detail.textContent = descriptions.join(' — ');
                    card.appendChild(detail);
                }
                const stateParts = [item.Condition, from === 'Worn' ? item.Arrangement : undefined].filter(Boolean).map(value => statusText(value));
                if (stateParts.length) {
                    const detail = document.createElement('div');
                    detail.className = 'outfit-item-detail outfit-item-state';
                    detail.textContent = stateParts.join(' · ');
                    card.appendChild(detail);
                }
                container.appendChild(card);
            }
        };
        bucket(wornList, worn, 'Worn');
        bucket(wardrobeList, wardrobe, 'Wardrobe');
    };
    draw();
}
function renderFfState(shadow, state) {
    const root = shadow.getElementById('ffsm-root');
    const search = shadow.getElementById('ffsm-search');
    if (!root || !search)
        return;
    root.replaceChildren();
    const primitive = (value) => value === null || value === undefined || typeof value !== 'object';
    const label = (value) => {
        if (value === null)
            return 'null';
        if (value === undefined)
            return '—';
        if (typeof value === 'boolean')
            return value ? 'true' : 'false';
        if (Array.isArray(value) && value.length === 2 && typeof value[1] === 'string')
            return String(value[0]);
        if (Array.isArray(value))
            return value.every(primitive) ? value.map(label).join(', ') : '[' + value.length + ']';
        if (isRecord(value))
            return '{' + Object.keys(value).length + '}';
        return String(value);
    };
    const visibleEntries = (value, path) => {
        const entries = Array.isArray(value)
            ? value.map((child, index) => [String(index), child])
            : Object.entries(record(value));
        return entries.filter(([key]) => !isStatePathHiddenFromUi([...path, key]));
    };
    const count = (value, path = []) => visibleEntries(value, path).length;
    const rows = (container, value, depth, path) => {
        if (primitive(value)) {
            const element = document.createElement('div');
            element.className = 'ffsm-val';
            element.textContent = label(value);
            container.appendChild(element);
            return;
        }
        const entries = visibleEntries(value, path);
        if (!entries.length) {
            const empty = document.createElement('div');
            empty.className = 'ffsm-empty';
            empty.textContent = 'No data';
            container.appendChild(empty);
            return;
        }
        for (const [key, item] of entries) {
            const itemPath = [...path, key];
            if (primitive(item) || (Array.isArray(item) && item.every(primitive))) {
                const row = document.createElement('div');
                row.className = 'ffsm-row';
                const keyElement = document.createElement('div');
                keyElement.className = 'ffsm-key';
                keyElement.textContent = key;
                const valueElement = document.createElement('div');
                valueElement.className = 'ffsm-val';
                valueElement.textContent = label(item);
                const lower = key.toLowerCase();
                if (['bond', 'sparks', 'grudge'].includes(lower) && Number.isFinite(Number(item))) {
                    const bar = document.createElement('div');
                    bar.className = 'ffsm-relbar';
                    const fill = document.createElement('div');
                    fill.className = 'ffsm-relfill';
                    const n = Number(item);
                    fill.style.width = Math.max(0, Math.min(100, lower === 'bond' ? (n + 100) / 2 : n)) + '%';
                    bar.appendChild(fill);
                    valueElement.appendChild(bar);
                }
                row.append(keyElement, valueElement);
                container.appendChild(row);
                continue;
            }
            const details = document.createElement('details');
            details.className = 'ffsm-node';
            details.dataset.uiKey = 'ff:' + JSON.stringify(itemPath);
            details.open = depth < 1;
            const summary = document.createElement('summary');
            summary.textContent = key;
            const counter = document.createElement('span');
            counter.className = 'ffsm-count';
            counter.textContent = String(count(item, itemPath));
            summary.appendChild(counter);
            const body = document.createElement('div');
            body.className = 'ffsm-body';
            rows(body, item, depth + 1, itemPath);
            details.append(summary, body);
            container.appendChild(details);
        }
    };
    const section = (title, value, open, path = []) => {
        const details = document.createElement('details');
        details.className = 'ffsm-top';
        details.dataset.uiKey = 'ffs:' + title;
        details.open = open;
        const summary = document.createElement('summary');
        summary.textContent = title;
        const counter = document.createElement('span');
        counter.className = 'ffsm-count';
        counter.textContent = String(count(value, path));
        summary.appendChild(counter);
        const body = document.createElement('div');
        body.className = 'ffsm-body';
        rows(body, value, 0, path);
        details.append(summary, body);
        root.appendChild(details);
    };
    const narrative = state.Narrative;
    if (!isRecord(narrative)) {
        const empty = document.createElement('div');
        empty.className = 'ffsm-empty';
        empty.textContent = 'Narrative state is not initialized yet.';
        root.appendChild(empty);
    }
    else {
        section('Scene / Turn', { Version: narrative.Version, Turn: narrative.Turn, NextNpcId: narrative.NextNpcId, Scene: narrative.Scene || {} }, true);
        section('NPC Registry', narrative.NPCs || {}, true, ['Narrative', 'NPCs']);
        section('Relationships', narrative.Relationships || {}, true, ['Narrative', 'Relationships']);
        section('Player Conditions', state.Mainchar.Conditions || {}, false, ['Mainchar', 'Conditions']);
        section('GM Notes', narrative.GM_Notes || {}, false, ['Narrative', 'GM_Notes']);
        section('WorldSim', narrative.WorldSim || {}, false, ['Narrative', 'WorldSim']);
    }
    const filter = () => {
        const query = search.value.trim().toLocaleLowerCase('ru');
        root.querySelectorAll(':scope > .ffsm-top').forEach(sectionElement => {
            const matches = !query || (sectionElement.textContent || '').toLocaleLowerCase('ru').includes(query);
            sectionElement.hidden = !matches;
            if (query && matches && sectionElement instanceof HTMLDetailsElement)
                sectionElement.open = true;
        });
    };
    search.addEventListener('input', filter);
    const buttons = shadow.querySelectorAll('#tab-ff-state .ffsm-toolbar .ffsm-btn');
    buttons[0]?.removeAttribute('onclick');
    buttons[1]?.removeAttribute('onclick');
    buttons[0]?.addEventListener('click', () => root.querySelectorAll('details').forEach(details => { details.open = true; }));
    buttons[1]?.addEventListener('click', () => root.querySelectorAll('details').forEach(details => { details.open = false; }));
}
function installVariablesTab(shadow, options) {
    const nav = shadow.querySelector('.tab-nav');
    const container = shadow.querySelector('.status-container');
    if (!nav || !container)
        return;
    const button = document.createElement('div');
    button.className = 'tab-btn';
    button.textContent = 'Variables';
    nav.appendChild(button);
    const tab = document.createElement('div');
    tab.id = 'tab-variables';
    tab.className = 'tab-content';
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
    container.appendChild(tab);
}
function selectInitialTab(shadow, options) {
    const select = (tab, notify) => {
        shadow.querySelectorAll('.tab-content').forEach(element => element.classList.remove('active'));
        shadow.querySelectorAll('.tab-btn').forEach(element => element.classList.remove('active'));
        shadow.getElementById(TAB_IDS[tab])?.classList.add('active');
        const index = TAB_ORDER.indexOf(tab);
        const button = shadow.querySelectorAll('.tab-nav > .tab-btn')[index];
        button?.classList.add('active');
        if (notify)
            options.onTab(tab);
    };
    shadow.querySelectorAll('.tab-nav > .tab-btn').forEach((button, index) => {
        button.removeAttribute('onclick');
        const tab = TAB_ORDER[index];
        if (!tab)
            return;
        button.addEventListener('click', () => select(tab, true));
    });
    select(options.activeTab, false);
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
    body.innerHTML = LEGACY_STATUS_BODY_HTML.replace('Mental State</span><span class="ff25-value" data-bind-val="Mainchar.Mental_state">', 'Conditions</span><span class="ff25-value" data-ff25-conditions>');
    shadow.append(style, body);
    installVariablesTab(shadow, options);
    shadow.querySelectorAll('[onclick]').forEach(element => element.removeAttribute('onclick'));
    bindValues(shadow, options.state);
    const player = { kind: 'player' };
    instantiateRecordBlock(shadow, 'blk-blk-1770135834327', options.state.Mainchar, player, options);
    instantiateRecordBlock(shadow, 'blk-blk-1770046675226', options.state.Mainchar, player, options);
    instantiateRecordBlock(shadow, 'blk-blk-1770136606429', options.state.Mainchar, player, options);
    instantiateRecordBlock(shadow, 'blk-blk-1770136622937', options.state.Mainchar, player, options);
    instantiateRecordBlock(shadow, 'blk-blk-1770203491926', options.state.Mainchar, player, options);
    instantiateRecordBlock(shadow, 'blk-blk-1770205452062', options.state.Mainchar, player, options);
    instantiateRecordBlock(shadow, 'blk-blk-1770205519586', options.state.Mainchar, player, options);
    instantiateRecordBlock(shadow, 'blk-blk-1770205524852', options.state.Mainchar, player, options);
    instantiateRecordBlock(shadow, 'blk-blk-1770205528854', options.state.Mainchar, player, options);
    instantiateRecordBlock(shadow, 'blk-blk-1770205538619', options.state.World, null, options);
    instantiateRecordBlock(shadow, 'blk-blk-1776467005665', options.state.World_Calc, null, options);
    renderFamiliars(shadow, options);
    renderWardrobe(shadow, options);
    renderFfState(shadow, options.state);
    bindOverview(shadow, options.state);
    wireImages(shadow, options.state, options.onIntent, options.mutationDisabled, options.onUnsupported);
    wireCollapsibles(shadow);
    selectInitialTab(shadow, options);
    const close = shadow.getElementById('detail-close-btn');
    const modal = shadow.getElementById('detail-modal');
    close?.removeAttribute('onclick');
    close?.addEventListener('click', () => hideDetailModal(modal));
    modal?.addEventListener('click', event => { if (event.target === modal)
        hideDetailModal(modal); });
    return host;
}
//# sourceMappingURL=statusmenu-legacy-view.js.map