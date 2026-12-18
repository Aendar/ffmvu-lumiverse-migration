import { asRecord, isRecord } from '../shared/domain/value-utils.js';
import { statusCompactObject, statusCoreBudget, statusHphOverview, statusItems, statusNumber, statusOwnerById, statusOwners, statusText, } from './statusmenu-model.js';
import { renderLegacyStatusMenu } from './statusmenu-legacy-view.js';
const PORTABLE_SNAPSHOT_FORMAT_UI = 'FFMVU-Portable-Snapshot-v1';
const TAB_DEFS = [
    ['overview', 'Overview'],
    ['attributes', 'Attributes'],
    ['familiars', 'Familiars'],
    ['wardrobe', 'Wardrobe'],
    ['equipment', 'Equipments'],
    ['items', 'Items'],
    ['others', 'Others'],
    ['ffstate', 'FF State'],
];
const CORE_STATS = [
    ['Strength', 'STR'], ['Agility', 'AGI'], ['Constitution', 'CON'],
    ['Intelligence', 'INT'], ['Wisdom', 'WIS'], ['Charisma', 'CHA'],
];
const COMBAT_STATS = [
    ['Physical_attack', 'P_ATK'], ['Physical_defense', 'P_DEF'],
    ['Magic_attack', 'M_ATK'], ['Magic_defense', 'M_DEF'], ['Magic_assist', 'M_AST'],
];
function make(tag, className = '', text) {
    const node = document.createElement(tag);
    if (className)
        node.className = className;
    if (text !== undefined)
        node.textContent = text;
    return node;
}
function requestId(prefix) {
    try {
        if (globalThis.crypto?.randomUUID)
            return prefix + '_' + globalThis.crypto.randomUUID();
    }
    catch { }
    return prefix + '_' + Date.now() + '_' + Math.random().toString(36).slice(2);
}
function ownerLabel(owner) {
    return owner.ref.kind === 'player' ? 'Player · ' + owner.label : owner.label;
}
function percent(current, max) {
    if (current === null || max === null || max <= 0)
        return 0;
    return Math.max(0, Math.min(100, (current / max) * 100));
}
function valueRecord(value) {
    return isRecord(value) ? value : {};
}
function htmlDetails(record) {
    const parts = [];
    for (const key of ['Type', 'Slot', 'Layer', 'Placement', 'Color', 'Material', 'Condition', 'Arrangement', 'Desc']) {
        const value = record[key];
        if (value === undefined || value === null || value === '')
            continue;
        parts.push(key + ': ' + statusText(value));
    }
    return parts.join(' · ');
}
const INTENT_LABELS = {
    'outfit.move': 'Переодеваю',
    'equipment.equip': 'Экипирую',
    'equipment.unequip': 'Снимаю экипировку',
    'inventory.delete': 'Удаляю предмет',
    'variable.set': 'Сохраняю значение',
    'variable.rename': 'Переименовываю',
    'variable.delete': 'Удаляю запись',
    'variable.add': 'Добавляю запись',
};
/** Turn backend reason codes into something a player can act on. */
export function humanReason(raw) {
    const text = String(raw ?? '').trim();
    const code = (text.match(/^(?:Error:\s*)?([A-Z][A-Z0-9_]{3,})/) ?? [])[1] ?? '';
    const detail = text.replace(/^(?:Error:\s*)?[A-Z][A-Z0-9_]{3,}:?\s*/, '');
    if (code === 'GUI_INTENT_NO_CHANGE')
        return 'Ничего не изменилось.';
    if (/^PORTABLE_SNAPSHOT_(HASH_MISMATCH|STATE_HASH_MISMATCH|PROJECTION_HASH_MISMATCH)$/.test(code))
        return 'Файл снапшота повреждён или изменён вручную: не сходится контрольная сумма. Используй исходный файл экспорта.';
    if (code === 'PORTABLE_SNAPSHOT_FORMAT')
        return 'Это не снапшот FFMVU или файл из несовместимой версии.';
    if (/^PORTABLE_SNAPSHOT_(INVALID_STATE|MIGRATION_INVALID)$/.test(code))
        return 'Состояние в снапшоте не проходит проверку (возможно, файл из слишком старой версии).';
    if (/^SNAPSHOT(_IMPORT)?_STALE_HEAD$/.test(code))
        return 'Состояние чата изменилось, пока шла загрузка. Данные обновлены — попробуй ещё раз.';
    if (/^SNAPSHOT(_IMPORT)?_BLOCKED_DURING_GENERATION$/.test(code))
        return 'Идёт генерация. Загрузить или выгрузить снапшот можно после неё.';
    if (code === 'SNAPSHOT_IMPORT_BRIDGE_DISABLED')
        return 'Мост выключен. Включи его, чтобы загрузить снапшот.';
    if (code === 'REBASE_NOT_NEEDED')
        return 'Состояние уже в порядке, восстанавливать нечего.';
    if (code === 'REBASE_BLOCKED_DURING_GENERATION')
        return 'Идёт генерация. Восстановить состояние можно после неё.';
    if (/^CHECKPOINT_(TRANSCRIPT_CHANGED|STALE_SEMANTIC_HEAD|BOUNDARY_MESSAGE_MISSING|EMPTY_BOUNDARY_CHANGED)$/.test(code))
        return 'Переписка изменилась во время восстановления. Попробуй ещё раз.';
    if (code === 'GUI_VARIABLE_KEY_EXISTS')
        return 'Запись с таким именем здесь уже есть.';
    if (code === 'GUI_VARIABLE_COUPLED_DOMAIN')
        return 'Это поле связано с другими (гардероб, экипировка, инвентарь) — меняй его через соответствующую вкладку.';
    if (code === 'GUI_VARIABLE_VALUE_NOT_JSON')
        return 'Значение должно быть текстом, числом, да/нет или структурой.';
    if (/^GUI_VARIABLE_(PROTECTED_ROOT|ROOT_MUTATION_FORBIDDEN)$/.test(code))
        return 'Корневые разделы состояния нельзя переименовать или удалить.';
    if (code === 'GUI_VARIABLE_RENAME_ARRAY_UNSUPPORTED')
        return 'Элементы списка нельзя переименовать.';
    if (code === 'GUI_WORLDCALC_ITEM_NOT_EDITABLE')
        return 'Эта запись мира не редактируется вручную.';
    if (/^(GUI_ROOT_TIP_CHANGED|GUI_LINEAGE_TIP_CHANGED|GUI_COMMITTED_UNBOUND_BRANCH_CHANGED)$/.test(code))
        return 'Пока ты редактировал, чат изменился (свайп, удаление или новый ход). Данные обновлены — повтори действие.';
    if (/BLOCKED_DURING_GENERATION$/.test(code))
        return 'Идёт генерация. Изменения можно внести, когда модель ответит.';
    if (/STALE|COMMIT_CONFLICT|BRANCH_CHANGED/.test(code))
        return 'Состояние успело измениться (новый ход, свайп или правка). Данные обновлены — повтори действие.';
    if (/BRIDGE_DISABLED$/.test(code))
        return 'Мост выключен. Включи его кнопкой Arm.';
    if (/ALREADY_INITIALIZED$/.test(code))
        return 'В этом чате уже есть состояние FFMVU.';
    if (code === 'GUI_STATE_NOT_INITIALIZED')
        return 'В этом чате ещё нет состояния FFMVU.';
    if (code === 'GUI_IMAGE_URL_INVALID')
        return 'Ссылка на картинку должна начинаться с http:// или https://.';
    if (code === 'GUI_ACCESSORY_LIMIT_REACHED')
        return 'Слоты аксессуаров заняты.';
    if (/NOT_FOUND$/.test(code))
        return 'Запись не найдена — возможно, её уже изменила модель. Данные обновлены.';
    if (/^Invalid (GUI intent|commit) result/i.test(text))
        return 'Такое значение не проходит проверку схемы: ' + text.replace(/^Invalid [^:]*:\s*/i, '');
    if (/STRUCTURAL|PROTECTED/.test(code))
        return 'Это служебное поле, его нельзя переименовать или удалить.';
    if (code)
        return 'Не получилось (' + code + ')' + (detail ? ': ' + detail : '.');
    return text || 'Не получилось.';
}
const PATCH_FAILURE_TEXT = {
    model_state_not_injected: 'модель не получила текущее состояние, поэтому её патч отброшен',
    malformed_json: 'модель выдала битый JSON в патче',
    missing_replace_path: 'патч пытался заменить поле, которого нет',
    missing_remove_path: 'патч пытался удалить поле, которого нет',
    authorization: 'патч трогал поля, которые модели менять нельзя',
    forbidden_operation: 'патч использовал запрещённую операцию',
    schema_validation: 'после патча состояние не прошло проверку схемы',
    resource_limit: 'патч слишком большой',
};
/** Player-facing line for backend lifecycle events worth interrupting for. */
export function statusMessage(status) {
    const phase = String(status.phase ?? '');
    if (phase === 'failed_patch') {
        const why = PATCH_FAILURE_TEXT[String(status.failureClass ?? '')] ?? 'патч не применился';
        return { text: 'Ответ сохранён, но состояние за этот ход не изменилось: ' + why + '. Можно перегенерировать ответ или поправить переменные вручную.', kind: 'error' };
    }
    if (phase === 'model_commit_conflict' || phase === 'unreconciled') {
        return { text: 'Состояние за этот ход не записано: пока модель писала, состояние изменилось. Перегенерируй ответ или открой FFMVU, чтобы восстановить.', kind: 'error' };
    }
    if (phase === 'blocked') {
        const reason = String(status.reason ?? '');
        if (/permission/i.test(reason))
            return { text: 'FFMVU остановил генерацию: не выдано разрешение chat_mutation в настройках расширения.', kind: 'error' };
        if (reason === 'pending_generation_exists')
            return { text: 'FFMVU остановил генерацию: предыдущая ещё не завершилась.', kind: 'error' };
        if (/^(diverged_history|unreconciled|stopped_uncommitted|store_error)/.test(reason)) {
            return { text: 'FFMVU остановил генерацию: у последнего ответа нет целого состояния. Открой меню FFMVU — там есть кнопка восстановления.', kind: 'error' };
        }
        if (reason === 'context_handler_aborted_by_host')
            return { text: 'Lumiverse прервал подготовку состояния (таймаут). Попробуй отправить ещё раз.', kind: 'error' };
        return reason ? { text: 'FFMVU остановил генерацию: ' + reason, kind: 'error' } : null;
    }
    if (phase === 'commit_error')
        return { text: 'Не удалось записать состояние хода: ' + String(status.error ?? 'внутренняя ошибка') + '. Открой FFMVU — если чат заблокирован, там есть кнопка восстановления.', kind: 'error' };
    if (phase === 'swipe_navigation_unreconciled')
        return { text: 'Для этого свайпа нет записи о состоянии. Перегенерируй его или восстанови состояние в меню FFMVU.', kind: 'error' };
    if (phase === 'fork_state_adopted')
        return { text: 'Ветка получила состояние из исходного чата.', kind: 'ok' };
    if (phase === 'fork_state_unavailable')
        return { text: 'У этой ветки нет состояния FFMVU: в исходном чате на точке ветвления оно не определено. Можно загрузить снапшот.', kind: 'error' };
    if (phase === 'rebase_complete')
        return { text: 'Состояние восстановлено и привязано к текущей переписке.', kind: 'ok' };
    return null;
}
function tupleText(value) {
    return String(Array.isArray(value) ? value[0] ?? '' : value ?? '').trim();
}
/** Short human summary of a portable snapshot, for the confirmation step. */
export function describeSnapshot(value) {
    const state = value.state ?? {};
    const lines = [
        'Персонаж: ' + (tupleText(state.Mainchar?.Name) || '—'),
        'Ход: ' + (Number(value.source?.turn ?? state.Narrative?.Turn) || 0),
        'Дата в мире: ' + (tupleText(state.World?.Date) || String(value.source?.gameDate ?? '') || '—'),
        'Локация: ' + (tupleText(state.World?.Location) || '—'),
    ];
    if (value.createdAt)
        lines.push('Снят: ' + new Date(String(value.createdAt)).toLocaleString('ru-RU'));
    return lines.join('\n');
}
/** Parse pasted/dropped text into a portable snapshot, or explain why not. */
export function parseSnapshotText(text) {
    const trimmed = text.trim().replace(/^\uFEFF/, '');
    if (!trimmed)
        return { ok: false, reason: 'Пусто: в буфере обмена или файле нет текста.' };
    let parsed;
    try {
        parsed = JSON.parse(trimmed);
    }
    catch {
        return { ok: false, reason: 'Это не JSON. Нужен файл снапшота FFMVU (.ffmvu.json или .json).' };
    }
    const record = parsed;
    if (record && typeof record === 'object' && record.format === PORTABLE_SNAPSHOT_FORMAT_UI)
        return { ok: true, snapshot: record };
    if (record && typeof record === 'object' && ('stat_data' in record || 'ff_mvu_prompt_view' in record)) {
        return { ok: false, reason: 'Это сохранение старого FF+MVU (stat_data). Его загружают через «Import Legacy Save» на экране новой игры.' };
    }
    return { ok: false, reason: 'Формат не распознан: это не снапшот FFMVU (' + PORTABLE_SNAPSHOT_FORMAT_UI + ').' };
}
function safeFilePart(value) {
    return String(value ?? '')
        .replace(/[\\/:*?"<>|\u0000-\u001f]+/g, ' ')
        .replace(/[,.;]+/g, ' ')
        .trim()
        .replace(/\s+/g, '_')
        .slice(0, 40);
}
/** e.g. Андар_Айнзем_ход-7_30_мая.ffmvu.json */
export function snapshotFileName(value) {
    const state = value.state ?? {};
    const name = safeFilePart(Array.isArray(state.Mainchar?.Name) ? state.Mainchar.Name[0] : state.Mainchar?.Name) || 'FFMVU';
    const turn = Number(value.source?.turn) || 0;
    const date = safeFilePart(String(value.source?.gameDate ?? '').split(',')[0]);
    return [name, 'ход-' + turn, date].filter(Boolean).join('_') + '.ffmvu.json';
}
/** The host drops messages while its socket reconnects, so a request without a reply is repeated. */
const STATE_RETRY_MS = 5_000;
const STATE_RETRY_MAX_MS = 30_000;
export function setup(ctx) {
    const removeStyle = ctx.dom.addStyle(`
    .ffsm-app {
      --ffsm-accent:#00e5ff;
      --ffsm-accent-soft:#81d4fa;
      --ffsm-pink:#ff7ac8;
      --ffsm-border:rgba(0,229,255,.28);
      color:var(--lumiverse-text);
      position:absolute;
      left:0;
      right:0;
      bottom:calc(100% + 6px);
      z-index:30;
      width:auto;
      box-sizing:border-box;
      padding:0;
      display:none;
      min-height:0;
      pointer-events:none;
    }
    .ffsm-app.open {
      display:block;
      height:550px;
      min-height:0;
      pointer-events:auto;
    }
    .ffsm-panel-frame {
      width:100%;
      height:100%;
      min-height:0;
      display:flex;
      flex-direction:column;
      box-sizing:border-box;
    }
    .ffsm-resize-grip {
      flex:0 0 10px;
      height:10px;
      cursor:ns-resize;
      touch-action:none;
      display:flex;
      align-items:center;
      justify-content:center;
      user-select:none;
    }
    .ffsm-resize-grip::before {
      content:'';
      display:block;
      width:64px;
      height:3px;
      border-radius:99px;
      background:rgba(0,229,255,.38);
      box-shadow:0 0 8px rgba(0,229,255,.12);
    }
    .ffsm-resize-grip:hover::before,
    .ffsm-resize-grip.dragging::before {
      background:rgba(0,229,255,.72);
    }
    .ffsm-panel-content {
      position:relative;
      flex:1 1 auto;
      min-height:0;
      width:100%;
      overflow:hidden;
      box-sizing:border-box;
    }
    .ffsm-shell {
      height:100%;
      box-sizing:border-box;
      border:1px solid var(--ffsm-border);
      border-radius:10px;
      overflow:auto;
      overscroll-behavior:contain;
      background:linear-gradient(150deg,rgba(0,31,63,.98),rgba(0,62,72,.97));
      box-shadow:0 12px 34px rgba(0,0,0,.2);
    }
    .ffsm-head {
      display:flex;align-items:flex-start;justify-content:space-between;gap:10px;
      padding:12px;border-bottom:1px solid var(--ffsm-border);
      background:rgba(0,0,0,.18);
    }
    .ffsm-head-title { color:var(--ffsm-accent);font-weight:800;font-size:15px; }
    .ffsm-head-sub { color:var(--lumiverse-text-muted);font-size:11px;line-height:1.35;margin-top:3px; }
    .ffsm-head-actions { display:flex;gap:6px;flex-wrap:wrap;justify-content:flex-end; }
    .ffsm-btn {
      appearance:none;border:1px solid var(--ffsm-border);border-radius:6px;
      background:rgba(0,229,255,.08);color:var(--ffsm-accent);padding:6px 9px;
      cursor:pointer;font:inherit;font-size:11px;
    }
    .ffsm-btn:hover:not(:disabled) { background:rgba(0,229,255,.18); }
    .ffsm-btn:disabled { opacity:.4;cursor:not-allowed; }
    .ffsm-btn-danger { color:#ff9a9a;border-color:rgba(255,100,100,.35);background:rgba(255,90,90,.08); }
    .ffsm-btn-pink { color:#ffd9ef;border-color:rgba(255,122,200,.4);background:rgba(255,122,200,.1); }
    .ffsm-toolbar-btn {
      display:flex;align-items:center;justify-content:center;width:30px;height:26px;
      border:0;border-radius:var(--lcs-radius-xs,6px);background:transparent;
      color:var(--lumiverse-text-dim,rgba(230,230,240,.4));cursor:pointer;padding:0;
      transition:color 120ms ease,background 120ms ease;
    }
    .ffsm-toolbar-btn:hover,.ffsm-toolbar-btn.active {
      color:var(--lumiverse-text,rgba(230,230,240,.92));
      background:var(--lumiverse-fill,rgba(255,255,255,.06));
    }
    .ffsm-toolbar-btn.active {
      color:var(--ffsm-accent);
      background:rgba(0,229,255,.1);
    }
    .ffsm-toolbar-btn svg { width:14px;height:14px;display:block; }
    .ffsm-statusline {
      padding:7px 12px;border-bottom:1px solid rgba(255,255,255,.07);
      color:var(--lumiverse-text-muted);font-size:10px;display:flex;gap:8px;flex-wrap:wrap;
    }
    .ffsm-statusline .ok { color:#69f0ae; }
    .ffsm-statusline .warn { color:#ffd36a; }
    .ffsm-statusline .bad { color:#ff8a80; }
    .ffsm-nav {
      display:flex;overflow-x:auto;background:rgba(0,0,0,.24);border-bottom:1px solid var(--ffsm-border);
      scrollbar-width:thin;
    }
    .ffsm-tab {
      appearance:none;border:0;border-bottom:2px solid transparent;background:transparent;
      color:var(--ffsm-accent-soft);padding:10px 12px;cursor:pointer;white-space:nowrap;font:inherit;font-size:11px;
    }
    .ffsm-tab.active { color:var(--ffsm-accent);border-bottom-color:var(--ffsm-accent); }
    .ffsm-tab[data-tab="wardrobe"] { color:#f3a6da; }
    .ffsm-tab[data-tab="wardrobe"].active { color:var(--ffsm-pink);border-bottom-color:var(--ffsm-pink); }
    .ffsm-content { padding:10px;display:grid;gap:10px; }
    .ffsm-grid2 { display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:9px; }
    .ffsm-grid3 { display:grid;grid-template-columns:repeat(3,minmax(0,1fr));gap:7px; }
    .ffsm-card {
      min-width:0;background:rgba(0,20,40,.62);border:1px solid var(--ffsm-border);
      border-radius:7px;padding:9px;overflow:hidden;
    }
    .ffsm-card-title {
      color:var(--ffsm-accent);font-weight:800;font-size:12px;
      padding-bottom:5px;margin-bottom:6px;border-bottom:1px solid var(--ffsm-border);
    }
    .ffsm-row {
      display:grid;grid-template-columns:minmax(82px,34%) minmax(0,1fr);gap:8px;
      padding:5px 0;border-bottom:1px dashed rgba(255,255,255,.08);font-size:11px;line-height:1.3;
    }
    .ffsm-row:last-child { border-bottom:0; }
    .ffsm-label { color:var(--ffsm-accent-soft);overflow-wrap:anywhere; }
    .ffsm-value { color:var(--lumiverse-text);text-align:right;overflow-wrap:anywhere;white-space:pre-wrap; }
    .ffsm-statbox { display:grid;gap:4px; }
    .ffsm-stathead { display:flex;justify-content:space-between;font-size:10px;color:var(--ffsm-accent-soft); }
    .ffsm-track { height:7px;border-radius:99px;background:rgba(0,0,0,.48);overflow:hidden; }
    .ffsm-fill { height:100%;border-radius:99px;background:linear-gradient(90deg,#00b8d4,#69f0ae); }
    .ffsm-fill.hp { background:linear-gradient(90deg,#ff5252,#ff8a80); }
    .ffsm-fill.mp { background:linear-gradient(90deg,#4272f5,#82b1ff); }
    .ffsm-fill.st { background:linear-gradient(90deg,#50c878,#69f0ae); }
    .ffsm-ownerbar { display:flex;gap:6px;align-items:center;flex-wrap:wrap; }
    .ffsm-select,.ffsm-input,.ffsm-textarea {
      min-width:0;border:1px solid var(--ffsm-border);border-radius:5px;background:rgba(0,0,0,.28);
      color:var(--lumiverse-text);padding:6px 8px;font:inherit;font-size:11px;
    }
    .ffsm-select { max-width:100%; }
    .ffsm-input { width:100%;box-sizing:border-box; }
    .ffsm-textarea { width:100%;min-height:62px;resize:vertical;box-sizing:border-box; }
    .ffsm-item-list { display:grid;gap:6px; }
    .ffsm-item {
      display:grid;grid-template-columns:minmax(0,1fr) auto;gap:4px 7px;
      border:1px solid rgba(0,229,255,.18);border-radius:6px;padding:7px;background:rgba(255,255,255,.025);
    }
    .ffsm-item-name { font-weight:700;font-size:11px;color:var(--lumiverse-text);overflow-wrap:anywhere; }
    .ffsm-item-detail { grid-column:1/-1;color:var(--lumiverse-text-muted);font-size:9px;line-height:1.35;overflow-wrap:anywhere; }
    .ffsm-item-actions { display:flex;gap:4px;align-items:start; }
    .ffsm-badges { display:flex;flex-wrap:wrap;gap:3px;margin-top:3px; }
    .ffsm-badge { border:1px solid rgba(129,212,250,.24);border-radius:999px;padding:1px 5px;font-size:8px;color:var(--ffsm-accent-soft); }
    .ffsm-empty { padding:14px;text-align:center;color:var(--lumiverse-text-muted);font-size:11px; }
    .ffsm-familiar { display:grid;gap:5px; }
    .ffsm-familiar-name { color:var(--ffsm-accent);font-weight:800;font-size:13px; }
    .ffsm-kvmini { display:flex;justify-content:space-between;gap:8px;font-size:10px;border-bottom:1px dashed rgba(255,255,255,.06);padding:3px 0; }
    .ffsm-kvmini span:first-child { color:var(--ffsm-accent-soft); }
    .ffsm-avatar { display:block;max-width:100%;max-height:280px;margin:0 auto;border-radius:6px;border:1px solid var(--ffsm-border);object-fit:contain; }
    .ffsm-hph { display:grid;grid-template-columns:repeat(3,minmax(0,1fr));gap:5px; }
    .ffsm-metric { border:1px solid rgba(0,229,255,.2);border-radius:7px;padding:7px;text-align:center;background:rgba(0,0,0,.18); }
    .ffsm-metric-label { color:var(--ffsm-accent-soft);font-size:8px;font-weight:700; }
    .ffsm-metric-value { color:var(--lumiverse-text);font-size:13px;font-weight:800;margin-top:3px; }
    .ffsm-newgame { display:grid;gap:10px;padding:10px; }
    .ffsm-formgrid { display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:8px; }
    .ffsm-field { display:grid;gap:3px;min-width:0; }
    .ffsm-field label { color:var(--ffsm-accent-soft);font-size:9px; }
    .ffsm-budget { font-size:10px;color:var(--ffsm-accent-soft); }
    .ffsm-recovery-text { margin:6px 0 10px;line-height:1.5;font-size:13px; }
    .ffsm-recovery-muted { color:var(--lumiverse-text-muted, #9bb6c4);font-size:12px; }
    .ffsm-recovery-actions { display:flex;gap:8px;flex-wrap:wrap;margin:6px 0 4px; }
    .ffsm-btn-primary { background:rgba(0,229,255,.18)!important;border-color:rgba(0,229,255,.6)!important;color:#c9f6ff!important;font-weight:600; }
    .ffsm-recovery-details { margin-top:10px;font-size:12px;opacity:.8; }
    .ffsm-recovery-details pre { white-space:pre-wrap;word-break:break-word;margin:6px 0 0; }
    .ffsm-app.ffsm-dropping .ffsm-panel-content { outline:2px dashed rgba(0,229,255,.75);outline-offset:-4px;border-radius:10px; }
    .ffsm-app.ffsm-dropping .ffsm-panel-content::after { content:'Отпусти файл снапшота, чтобы загрузить его';position:absolute;inset:0;display:flex;align-items:center;justify-content:center;background:rgba(0,20,35,.72);color:#c9f6ff;font-size:15px;font-weight:600;z-index:40;pointer-events:none;border-radius:10px; }
    .ffsm-toast { position:absolute;bottom:14px;left:50%;transform:translateX(-50%);z-index:30;max-width:min(560px,80%);display:flex;align-items:flex-start;gap:8px;padding:8px 10px;border-radius:8px;font-size:12px;line-height:1.4;box-shadow:0 6px 20px rgba(0,0,0,.45);backdrop-filter:blur(4px); }
    .ffsm-toast-info { background:rgba(8,40,52,.95);border:1px solid rgba(0,229,255,.35);color:#c9f4ff; }
    .ffsm-toast-busy { background:rgba(8,40,52,.95);border:1px solid rgba(0,229,255,.35);color:#c9f4ff; }
    .ffsm-toast-ok { background:rgba(10,52,36,.95);border:1px solid rgba(80,220,150,.45);color:#b8f5d4; }
    .ffsm-toast-error { background:rgba(60,18,22,.96);border:1px solid rgba(255,110,110,.5);color:#ffd0d0; }
    .ffsm-toast-text { flex:1;min-width:0;overflow-wrap:anywhere; }
    .ffsm-toast-close { flex:0 0 auto;background:none;border:0;color:inherit;opacity:.7;cursor:pointer;font-size:15px;line-height:1;padding:0 2px; }
    .ffsm-toast-close:hover { opacity:1; }
    .ffsm-spinner { flex:0 0 auto;width:12px;height:12px;margin-top:1px;border:2px solid rgba(0,229,255,.25);border-top-color:#00e5ff;border-radius:50%;animation:ffsm-spin .8s linear infinite; }
    @keyframes ffsm-spin { to { transform:rotate(360deg); } }
    .ffsm-notice { padding:8px;border-radius:6px;background:rgba(255,211,106,.08);border:1px solid rgba(255,211,106,.25);color:#ffd36a;font-size:10px;line-height:1.4; }
    .ffsm-tree-search { position:sticky;top:0;z-index:2;background:#002b4c;padding-bottom:6px; }
    .ffsm-tree { max-height:70vh;overflow:auto;padding-right:3px; }
    .ffsm-tree details { margin:3px 0 0 6px;border-left:1px solid rgba(129,212,250,.15);padding-left:5px; }
    .ffsm-tree summary { cursor:pointer;color:var(--ffsm-accent-soft);font-size:10px;overflow-wrap:anywhere; }
    .ffsm-tree-leaf { display:grid;grid-template-columns:minmax(80px,32%) minmax(0,1fr);gap:6px;padding:3px 2px;border-top:1px dashed rgba(255,255,255,.06);font-size:9px; }
    .ffsm-tree-key { color:var(--ffsm-accent-soft);overflow-wrap:anywhere; }
    .ffsm-tree-val { color:var(--lumiverse-text);white-space:pre-wrap;overflow-wrap:anywhere; }
    .ffsm-diag { margin:0 10px 10px;border:1px solid rgba(255,255,255,.08);border-radius:6px;background:rgba(0,0,0,.12); }
    .ffsm-diag summary { cursor:pointer;padding:7px;color:var(--lumiverse-text-muted);font-size:9px; }
    .ffsm-diag pre { margin:0;padding:8px;max-height:220px;overflow:auto;font-size:8px;white-space:pre-wrap;word-break:break-word; }
    .ffsm-diagnostic-overlay {
      position:absolute;inset:10px;z-index:60;display:flex;align-items:stretch;justify-content:center;
      background:rgba(0,10,20,.78);backdrop-filter:blur(3px);border:1px solid var(--ffsm-border);
      border-radius:10px;padding:10px;box-sizing:border-box;pointer-events:auto;
    }
    .ffsm-diagnostic-panel {
      width:min(100%,980px);height:100%;min-height:0;display:flex;flex-direction:column;gap:8px;
      background:#001f36;border:1px solid rgba(0,229,255,.32);border-radius:8px;padding:10px;box-sizing:border-box;
      box-shadow:0 14px 40px rgba(0,0,0,.45);
    }
    .ffsm-diagnostic-head { display:flex;align-items:center;justify-content:space-between;gap:8px;flex-wrap:wrap; }
    .ffsm-diagnostic-title { color:var(--ffsm-accent);font-weight:800;font-size:13px; }
    .ffsm-diagnostic-actions { display:flex;gap:6px;flex-wrap:wrap; }
    .ffsm-diagnostic-text {
      flex:1 1 auto;min-height:0;width:100%;box-sizing:border-box;resize:none;
      border:1px solid rgba(129,212,250,.25);border-radius:6px;background:rgba(0,0,0,.32);
      color:var(--lumiverse-text);padding:9px;font:9px/1.35 ui-monospace,SFMono-Regular,Menlo,Consolas,monospace;
      white-space:pre;overflow:auto;
    }
    .ffsm-diagnostic-note { color:var(--lumiverse-text-muted);font-size:9px;line-height:1.35; }
    @media (max-width:560px) {
      .ffsm-app.open { height:46vh;min-height:0;max-height:550px; }
      .ffsm-grid2,.ffsm-grid3,.ffsm-formgrid { grid-template-columns:1fr; }
      .ffsm-head { flex-direction:column; }
      .ffsm-head-actions { justify-content:flex-start; }
      .ffsm-hph { grid-template-columns:repeat(2,minmax(0,1fr)); }
    }
  `);
    const actionMount = ctx.ui.mount('chat_actions');
    const panelMount = ctx.ui.mount('chat_composer_above');
    actionMount.style.display = 'contents';
    panelMount.style.display = 'contents';
    const inputArea = actionMount.closest('[data-component="InputArea"]');
    const previousInputOverflow = inputArea?.style.overflow ?? '';
    if (inputArea)
        inputArea.style.overflow = 'visible';
    const toggle = make('button', 'ffsm-toolbar-btn');
    toggle.type = 'button';
    toggle.title = 'FF + MVU StatusMenu';
    toggle.setAttribute('aria-label', 'FF + MVU StatusMenu');
    toggle.setAttribute('aria-pressed', 'false');
    toggle.innerHTML = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><ellipse cx="12" cy="5" rx="7" ry="3"/><path d="M5 5v6c0 1.7 3.1 3 7 3s7-1.3 7-3V5"/><path d="M5 11v6c0 1.7 3.1 3 7 3s7-1.3 7-3v-6"/></svg>';
    actionMount.appendChild(toggle);
    const diagnosticsToggle = make('button', 'ffsm-toolbar-btn');
    diagnosticsToggle.type = 'button';
    diagnosticsToggle.title = 'FFMVU Diagnostic Snapshot';
    diagnosticsToggle.setAttribute('aria-label', 'FFMVU Diagnostic Snapshot');
    diagnosticsToggle.setAttribute('aria-pressed', 'false');
    diagnosticsToggle.innerHTML = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M8 2h8"/><path d="M9 2v3"/><path d="M15 2v3"/><rect x="5" y="5" width="14" height="15" rx="3"/><path d="M9 10h6"/><path d="M9 14h6"/></svg>';
    actionMount.appendChild(diagnosticsToggle);
    const app = make('div', 'ffsm-app');
    panelMount.appendChild(app);
    let activeChatId = null;
    let snapshot = null;
    let runtimeStatus = {};
    let enabled = false;
    let busy = false;
    let activeTab = 'overview';
    let selectedOwnerId = 'player';
    let equipTargetOwnerId = 'player';
    let ffSearch = '';
    let variablesSearch = '';
    let notice = '';
    let noticeKind = 'info';
    let noticeTimer = null;
    /** Show a status line; success/info fade on their own, errors stay until dismissed. */
    function flash(text, kind = 'info') {
        notice = text;
        noticeKind = kind;
        if (noticeTimer)
            clearTimeout(noticeTimer);
        noticeTimer = null;
        if (kind === 'ok' || kind === 'info') {
            noticeTimer = setTimeout(() => {
                if (notice === text) {
                    notice = '';
                    render();
                }
            }, kind === 'ok' ? 2500 : 5000);
        }
        render();
    }
    function noticeElement() {
        const node = make('div', 'ffsm-toast ffsm-toast-' + noticeKind);
        if (noticeKind === 'busy')
            node.appendChild(make('span', 'ffsm-spinner'));
        node.appendChild(make('span', 'ffsm-toast-text', notice));
        if (noticeKind !== 'busy') {
            const close = make('button', 'ffsm-toast-close', '×');
            close.type = 'button';
            close.title = 'Скрыть';
            close.addEventListener('click', () => { notice = ''; render(); });
            node.appendChild(close);
        }
        return node;
    }
    let panelOpen = false;
    let stateRequestInFlight = false;
    /** Something changed while a request was running: ask once more after the reply. */
    let stateRequestStale = false;
    let stateRequestedAt = 0;
    let stateRetryMs = STATE_RETRY_MS;
    let statusRequestedAt = 0;
    let statusKnown = false;
    let lastStatusAt = '';
    let portableImportOpen = false;
    let portableImportText = '';
    let legacyImportOpen = false;
    let legacyImportText = '';
    let diagnosticsOpen = false;
    let diagnosticsBusy = false;
    let diagnosticReport = null;
    let diagnosticNotice = '';
    let snapshotExportBusy = false;
    let snapshotExportRequestId = null;
    let snapshotExportAction = null;
    let snapshotExportNotice = '';
    const PANEL_HEIGHT_KEY = 'ffmvu.statusmenu.panelHeight.v1';
    const DEFAULT_PANEL_HEIGHT = 550;
    let panelHeight = (() => {
        try {
            const stored = Number(window.localStorage.getItem(PANEL_HEIGHT_KEY));
            return Number.isFinite(stored) && stored > 0 ? stored : DEFAULT_PANEL_HEIGHT;
        }
        catch {
            return DEFAULT_PANEL_HEIGHT;
        }
    })();
    function clampPanelHeight(value) {
        const minimum = 280;
        // The panel grows upward from the composer; use its actual anchor.
        const anchorBottom = Number.parseFloat(window.getComputedStyle(app).bottom);
        const anchor = app.offsetParent instanceof HTMLElement
            ? app.offsetParent.getBoundingClientRect().top + app.offsetParent.clientHeight - (Number.isFinite(anchorBottom) ? anchorBottom : 0)
            : window.innerHeight - 110;
        const maximum = Math.max(1, Math.min(window.innerHeight - 16, anchor - 16));
        return Math.round(Math.min(maximum, Math.max(Math.min(minimum, maximum), value)));
    }
    function applyPanelHeight() {
        panelHeight = clampPanelHeight(panelHeight);
        app.style.height = panelHeight + 'px';
    }
    function persistPanelHeight() {
        try {
            window.localStorage.setItem(PANEL_HEIGHT_KEY, String(panelHeight));
        }
        catch { }
    }
    function resizeGrip() {
        const grip = make('div', 'ffsm-resize-grip');
        grip.title = 'Drag to resize FFMVU StatusMenu';
        grip.setAttribute('role', 'separator');
        grip.setAttribute('aria-orientation', 'horizontal');
        let dragging = false;
        let startY = 0;
        let startHeight = 0;
        const finish = () => {
            if (!dragging)
                return;
            dragging = false;
            grip.classList.remove('dragging');
            persistPanelHeight();
        };
        grip.addEventListener('pointerdown', event => {
            if (event.button !== 0)
                return;
            event.preventDefault();
            dragging = true;
            startY = event.clientY;
            startHeight = app.getBoundingClientRect().height || panelHeight;
            grip.classList.add('dragging');
            grip.setPointerCapture(event.pointerId);
        });
        grip.addEventListener('pointermove', event => {
            if (!dragging)
                return;
            panelHeight = clampPanelHeight(startHeight + (startY - event.clientY));
            applyPanelHeight();
        });
        grip.addEventListener('pointerup', finish);
        grip.addEventListener('pointercancel', finish);
        return grip;
    }
    const viewportResize = () => {
        if (panelOpen)
            applyPanelHeight();
    };
    window.addEventListener('resize', viewportResize);
    function syncPanelVisibility() {
        app.classList.toggle('open', panelOpen);
        toggle.classList.toggle('active', panelOpen);
        toggle.setAttribute('aria-pressed', String(panelOpen));
        diagnosticsToggle.classList.toggle('active', diagnosticsOpen);
        diagnosticsToggle.setAttribute('aria-pressed', String(diagnosticsOpen));
        if (panelOpen)
            applyPanelHeight();
    }
    toggle.addEventListener('click', () => {
        panelOpen = !panelOpen;
        syncPanelVisibility();
        if (panelOpen) {
            syncActiveChat();
            requestStatus();
            requestState();
        }
    });
    function requestDiagnostics() {
        diagnosticsBusy = true;
        diagnosticNotice = 'Collecting read-only runtime snapshot…';
        render();
        ctx.sendToBackend({ type: 'ffmvu_diagnostic_snapshot', chatId: activeChatId ?? '' });
    }
    function clearDiagnosticTrace() {
        diagnosticsBusy = true;
        diagnosticNotice = 'Clearing diagnostic trace…';
        render();
        ctx.sendToBackend({ type: 'ffmvu_diagnostic_clear_trace', chatId: activeChatId ?? '' });
    }
    diagnosticsToggle.addEventListener('click', () => {
        diagnosticsOpen = !diagnosticsOpen;
        if (diagnosticsOpen) {
            panelOpen = true;
            syncPanelVisibility();
            requestState();
            requestDiagnostics();
        }
        else {
            syncPanelVisibility();
            render();
        }
    });
    function activeState() {
        return snapshot?.ok && snapshot.initialized && snapshot.state ? snapshot.state : null;
    }
    function mutationDisabled() {
        return busy || snapshot?.generationPending === true || !snapshot?.headNodeId || !snapshot?.headStateHash || !enabled;
    }
    function requestState() {
        if (!activeChatId) {
            snapshot = null;
            stateRequestInFlight = false;
            render();
            return;
        }
        if (!panelOpen)
            return;
        if (stateRequestInFlight) {
            stateRequestStale = true;
            return;
        }
        stateRequestInFlight = true;
        stateRequestStale = false;
        stateRequestedAt = Date.now();
        ctx.sendToBackend({ type: 'ffmvu_gui_get_state', chatId: activeChatId });
    }
    function requestStatus() {
        statusRequestedAt = Date.now();
        ctx.sendToBackend({ type: 'ffmvu_get_status' });
    }
    /** Once a second: follow the host's chat and repeat whatever got lost on the way. */
    function watchConnection() {
        syncActiveChat();
        const now = Date.now();
        if (!statusKnown && now - statusRequestedAt > STATE_RETRY_MS)
            requestStatus();
        if (stateRequestInFlight && now - stateRequestedAt > stateRetryMs) {
            stateRetryMs = Math.min(stateRetryMs * 2, STATE_RETRY_MAX_MS);
            stateRequestInFlight = false;
            requestState();
            if (!snapshot)
                render();
        }
    }
    /** The socket is back: replies to anything sent before are never coming. */
    function onReconnected() {
        const interrupted = busy || rebaseBusy || snapshotExportBusy;
        busy = false;
        rebaseBusy = false;
        diagnosticsBusy = false;
        snapshotExportBusy = false;
        snapshotExportRequestId = null;
        snapshotExportAction = null;
        stateRequestInFlight = false;
        stateRetryMs = STATE_RETRY_MS;
        syncActiveChat();
        requestStatus();
        requestState();
        if (interrupted)
            flash('Связь с Lumiverse прерывалась. Проверь, применилось ли последнее действие.', 'error');
    }
    async function copyJson(value) {
        const text = JSON.stringify(value, null, 2);
        try {
            await navigator.clipboard.writeText(text);
            return true;
        }
        catch {
            const area = document.createElement('textarea');
            area.value = text;
            area.readOnly = true;
            area.style.position = 'fixed';
            area.style.left = '-10000px';
            area.style.top = '0';
            document.body.appendChild(area);
            area.focus();
            area.select();
            try {
                return document.execCommand('copy');
            }
            catch {
                return false;
            }
            finally {
                area.remove();
            }
        }
    }
    function downloadPortableSnapshot(value) {
        const json = JSON.stringify(value, null, 2);
        const blobUrl = URL.createObjectURL(new Blob([json], { type: 'application/json' }));
        const link = document.createElement('a');
        link.href = blobUrl;
        link.download = snapshotFileName(value);
        document.body.appendChild(link);
        link.click();
        link.remove();
        setTimeout(() => URL.revokeObjectURL(blobUrl), 0);
    }
    function requestPortableSnapshot(action) {
        if (!activeChatId ||
            !snapshot?.ok ||
            !snapshot.initialized ||
            !snapshot.headNodeId ||
            !snapshot.headStateHash ||
            snapshot.generationPending ||
            snapshotExportBusy)
            return;
        const id = requestId('snapshot');
        snapshotExportBusy = true;
        snapshotExportRequestId = id;
        snapshotExportAction = action;
        snapshotExportNotice = '';
        flash(action === 'copy' ? 'Готовлю снапшот…' : 'Готовлю файл снапшота…', 'busy');
        ctx.sendToBackend({
            type: 'ffmvu_export_snapshot',
            chatId: activeChatId,
            expectedHeadNodeId: snapshot.headNodeId,
            expectedHeadStateHash: snapshot.headStateHash,
            requestId: id,
        });
    }
    function requestSnapshotRestoreText(text) {
        if (!activeChatId ||
            busy ||
            !snapshot?.ok ||
            !snapshot.initialized ||
            !snapshot.headNodeId ||
            !snapshot.headStateHash ||
            snapshot.generationPending)
            return;
        const parsed = parseSnapshotText(text);
        if (!parsed.ok) {
            flash(parsed.reason, 'error');
            return;
        }
        const portable = parsed.snapshot;
        const confirmed = window.confirm('Заменить текущее состояние этим снапшотом?\n\n' + describeSnapshot(portable) + '\n\n' +
            'Сообщения и свайпы чата не меняются. Дальше игра пойдёт от состояния из снапшота. ' +
            'Текущее состояние лучше сначала выгрузить («Download JSON»), если оно ещё нужно.');
        if (!confirmed)
            return;
        busy = true;
        flash('Проверяю снапшот и привязываю его к переписке…', 'busy');
        ctx.sendToBackend({
            type: 'ffmvu_import_snapshot',
            mode: 'replace-current',
            chatId: activeChatId,
            expectedHeadNodeId: snapshot.headNodeId,
            expectedHeadStateHash: snapshot.headStateHash,
            requestId: requestId('snapshot_restore'),
            snapshot: portable,
        });
    }
    /** Start a fresh chat from a snapshot (the chat has no FFMVU state yet). */
    function importSnapshotIntoNewChat(text) {
        if (!activeChatId || busy)
            return;
        if (!enabled) {
            flash('Мост выключен. Включи его (Arm), чтобы загрузить снапшот.', 'error');
            return;
        }
        const parsed = parseSnapshotText(text);
        if (!parsed.ok) {
            flash(parsed.reason, 'error');
            render();
            return;
        }
        if (!window.confirm('Начать этот чат со снапшота?\n\n' + describeSnapshot(parsed.snapshot)))
            return;
        busy = true;
        flash('Проверяю и загружаю снапшот…', 'busy');
        ctx.sendToBackend({
            type: 'ffmvu_import_snapshot',
            chatId: activeChatId,
            requestId: requestId('snapshot_import'),
            snapshot: parsed.snapshot,
        });
    }
    /** One entry point for files dropped on the panel. */
    function importSnapshotFromAnywhere(text) {
        if (snapshot?.ok && snapshot.initialized)
            requestSnapshotRestoreText(text);
        else if (snapshot?.ok && snapshot.initialized === false)
            importSnapshotIntoNewChat(text);
        else
            flash('Сначала восстанови состояние чата (кнопка на экране FFMVU), потом загружай снапшот.', 'error');
    }
    // The panel lives inside the host's input area, which uploads any dropped
    // file to the chat databank. A snapshot must never end up there.
    app.addEventListener('dragenter', event => event.stopPropagation());
    app.addEventListener('dragover', event => {
        if (!event.dataTransfer || !Array.from(event.dataTransfer.types).includes('Files'))
            return;
        event.preventDefault();
        event.stopPropagation();
        event.dataTransfer.dropEffect = 'copy';
        app.classList.add('ffsm-dropping');
    });
    app.addEventListener('dragleave', event => {
        if (event.target === app || !app.contains(event.relatedTarget))
            app.classList.remove('ffsm-dropping');
    });
    app.addEventListener('drop', event => {
        app.classList.remove('ffsm-dropping');
        const file = event.dataTransfer?.files?.[0];
        if (!file)
            return;
        event.preventDefault();
        event.stopPropagation();
        if (!/\.json$/i.test(file.name) && file.type !== 'application/json') {
            flash('Перетащи файл снапшота .json.', 'error');
            return;
        }
        void file.text().then(importSnapshotFromAnywhere).catch(error => flash('Не удалось прочитать файл: ' + String(error), 'error'));
    });
    function sendIntent(intent) {
        if (!activeChatId || !snapshot?.headNodeId || !snapshot.headStateHash || mutationDisabled())
            return;
        busy = true;
        flash((INTENT_LABELS[intent.type] ?? 'Применяю изменение') + '…', 'busy');
        ctx.sendToBackend({
            type: 'ffmvu_gui_intent',
            chatId: activeChatId,
            expectedHeadNodeId: snapshot.headNodeId,
            expectedHeadStateHash: snapshot.headStateHash,
            requestId: requestId('gui'),
            intent,
        });
    }
    function ownerSelect(state, selected, onChange) {
        const select = make('select', 'ffsm-select');
        for (const owner of statusOwners(state)) {
            const option = document.createElement('option');
            option.value = owner.id;
            option.textContent = ownerLabel(owner);
            option.selected = owner.id === selected;
            select.appendChild(option);
        }
        select.addEventListener('change', () => onChange(select.value));
        return select;
    }
    function card(title) {
        const node = make('div', 'ffsm-card');
        node.appendChild(make('div', 'ffsm-card-title', title));
        return node;
    }
    function addRow(parent, label, value) {
        const row = make('div', 'ffsm-row');
        row.append(make('div', 'ffsm-label', label), make('div', 'ffsm-value', statusText(value)));
        parent.appendChild(row);
    }
    function statBar(label, currentRaw, maxRaw, kind) {
        const current = statusNumber(currentRaw);
        const max = statusNumber(maxRaw);
        const box = make('div', 'ffsm-statbox');
        const head = make('div', 'ffsm-stathead');
        head.append(make('span', '', label), make('span', '', (current ?? '—') + ' / ' + (max ?? '—')));
        const track = make('div', 'ffsm-track');
        const fill = make('div', 'ffsm-fill ' + kind);
        fill.style.width = percent(current, max) + '%';
        track.appendChild(fill);
        box.append(head, track);
        return box;
    }
    function renderHeader(shell) {
        const head = make('div', 'ffsm-head');
        const copy = make('div');
        copy.append(make('div', 'ffsm-head-title', 'FF + MVU · Native StatusMenu'), make('div', 'ffsm-head-sub', activeChatId ? 'Active chat: ' + activeChatId : 'No active chat'));
        const actions = make('div', 'ffsm-head-actions');
        const arm = make('button', 'ffsm-btn', enabled ? 'Disarm' : 'Arm');
        arm.addEventListener('click', () => {
            arm.disabled = true;
            ctx.sendToBackend({ type: 'ffmvu_set_enabled', enabled: !enabled });
        });
        const refresh = make('button', 'ffsm-btn', 'Refresh');
        refresh.disabled = !activeChatId;
        refresh.addEventListener('click', requestState);
        actions.append(arm, refresh);
        head.append(copy, actions);
        shell.appendChild(head);
        const status = make('div', 'ffsm-statusline');
        const bridge = make('span', enabled ? 'ok' : 'warn', enabled ? 'Bridge armed' : 'Bridge disarmed');
        const healthText = snapshot?.ok === false ? (snapshot.headHealth ?? 'unresolved') : snapshot?.initialized ? 'Head ready' : 'State not initialized';
        const health = make('span', snapshot?.ok === false ? 'bad' : snapshot?.initialized ? 'ok' : 'warn', healthText);
        const pending = make('span', snapshot?.generationPending ? 'warn' : '', snapshot?.generationPending ? 'Generation in flight' : 'No generation in flight');
        status.append(bridge, health, pending);
        if (snapshot?.variantId)
            status.appendChild(make('span', '', 'Variant ' + snapshot.variantId));
        shell.appendChild(status);
        if (notice)
            shell.appendChild(noticeElement());
    }
    function renderNav(shell) {
        const nav = make('div', 'ffsm-nav');
        for (const [id, title] of TAB_DEFS) {
            const button = make('button', 'ffsm-tab' + (activeTab === id ? ' active' : ''), title);
            button.dataset.tab = id;
            button.addEventListener('click', () => {
                activeTab = id;
                render();
            });
            nav.appendChild(button);
        }
        shell.appendChild(nav);
    }
    function renderOverview(state) {
        const content = make('div', 'ffsm-content');
        const top = make('div', 'ffsm-grid2');
        const stats = card('Main Stats');
        stats.append(statBar('HP', state.Mainchar.Hp_curr, state.Mainchar.Hp_max, 'hp'), statBar('MP', state.Mainchar.Mp_curr, state.Mainchar.Mp_max, 'mp'), statBar('ST', state.Mainchar.Sta_curr, state.Mainchar.Sta_max, 'st'));
        const world = card('World Info');
        addRow(world, 'Date', state.World.Date);
        addRow(world, 'Time', state.World.Time);
        addRow(world, 'Location', state.World.Location);
        addRow(world, 'Weather', state.World.Weather);
        const character = card('Character Status');
        for (const [key, label] of [
            ['Name', 'Name'], ['Age', 'Age'], ['Gender', 'Gender'], ['Occupation', 'Occupation'],
            ['Race', 'Race'], ['Level', 'Level'], ['Exp', 'Exp'], ['Core-points', 'Core Point'],
        ])
            addRow(character, label, state.Mainchar[key]);
        addRow(character, 'Conditions', Object.values(valueRecord(state.Mainchar.Conditions)).map(item => statusText(valueRecord(item).State, '')).filter(Boolean).join(' · ') || '—');
        const avatar = card('Avatar');
        const image = statusText(state.Mainchar.Image, '');
        if (image && image !== '—') {
            const img = make('img', 'ffsm-avatar');
            img.src = image;
            img.alt = 'Avatar';
            img.addEventListener('error', () => {
                img.replaceWith(make('div', 'ffsm-empty', 'Image could not be loaded.'));
            });
            avatar.appendChild(img);
        }
        else
            avatar.appendChild(make('div', 'ffsm-empty', 'No avatar set.'));
        top.append(stats, world, character, avatar);
        content.appendChild(top);
        const hph = statusHphOverview(state);
        if (hph) {
            const hphCard = card('Genitalia Info');
            const metrics = make('div', 'ffsm-hph');
            const values = [
                ['BLADDER', hph.bladder, '/ 10'],
                ['AROUSAL', hph.arousal, '/ 10'],
                ['ERECTION', hph.erection, '/ 10'],
                ['SEMEN', hph.semenMl, hph.semenCapacityMl === null ? 'ml' : '/ ' + hph.semenCapacityMl + ' ml'],
                ['LENGTH', hph.lengthCm, 'cm'],
                ['GIRTH', hph.girthCm, 'cm'],
            ];
            for (const [label, value, suffix] of values) {
                const metric = make('div', 'ffsm-metric');
                metric.append(make('div', 'ffsm-metric-label', label), make('div', 'ffsm-metric-value', (value ?? '—') + ' ' + suffix));
                metrics.appendChild(metric);
            }
            hphCard.appendChild(metrics);
            content.appendChild(hphCard);
        }
        const quests = card('Current Quests');
        const questRows = statusCompactObject(state.Mainchar.Quests, 8);
        if (!questRows.length)
            quests.appendChild(make('div', 'ffsm-empty', 'No active quests.'));
        else
            for (const [key, value] of questRows)
                addRow(quests, key, value);
        content.appendChild(quests);
        return content;
    }
    function renderAttributes(state) {
        const content = make('div', 'ffsm-content');
        const grid = make('div', 'ffsm-grid2');
        const core = card('Base Attributes');
        for (const [key, label] of CORE_STATS)
            addRow(core, label, state.Mainchar[key]);
        const combat = card('Combat Stats');
        for (const [key, label] of COMBAT_STATS)
            addRow(combat, label, state.Mainchar[key]);
        grid.append(core, combat);
        content.appendChild(grid);
        const skills = card('Skill List');
        const rows = statusCompactObject(state.Mainchar.Skills, 100);
        if (!rows.length)
            skills.appendChild(make('div', 'ffsm-empty', 'No skills learned.'));
        else
            for (const [key, value] of rows)
                addRow(skills, key, value);
        content.appendChild(skills);
        return content;
    }
    function renderFamiliars(state) {
        const content = make('div', 'ffsm-content');
        const familiarEntries = statusOwners(state).filter(owner => owner.ref.kind === 'familiar');
        if (!familiarEntries.length) {
            content.appendChild(make('div', 'ffsm-empty', 'No familiars yet.'));
            return content;
        }
        for (const owner of familiarEntries) {
            const box = card(owner.label);
            box.classList.add('ffsm-familiar');
            const raw = owner.record;
            const name = make('div', 'ffsm-familiar-name', owner.label);
            box.appendChild(name);
            for (const [key, label] of [
                ['Race', 'Race'], ['Occupation', 'Job'], ['Level', 'Lv'], ['Exp', 'Exp'],
                ['Location', 'Loc'], ['Affection', 'Affection'], ['Familiar_Status', 'Familiar'],
                ['Gender', 'Gender'], ['Age', 'Age'], ['Height', 'Height'],
            ]) {
                if (raw[key] === undefined)
                    continue;
                const row = make('div', 'ffsm-kvmini');
                row.append(make('span', '', label), make('span', '', statusText(raw[key])));
                box.appendChild(row);
            }
            const counts = make('div', 'ffsm-kvmini');
            counts.append(make('span', '', 'Inventory / Equipment'), make('span', '', Object.keys(asRecord(raw.Inventory)).length + ' / ' + Object.keys(asRecord(raw.Equipment)).length));
            box.appendChild(counts);
            const actions = make('div', 'ffsm-ownerbar');
            const wardrobe = make('button', 'ffsm-btn ffsm-btn-pink', 'Wardrobe');
            wardrobe.addEventListener('click', () => {
                selectedOwnerId = owner.id;
                activeTab = 'wardrobe';
                render();
            });
            const gear = make('button', 'ffsm-btn', 'Equipment');
            gear.addEventListener('click', () => {
                selectedOwnerId = owner.id;
                activeTab = 'equipment';
                render();
            });
            actions.append(wardrobe, gear);
            box.appendChild(actions);
            content.appendChild(box);
        }
        return content;
    }
    function outfitItem(owner, side, key, raw) {
        const record = valueRecord(raw);
        const item = make('div', 'ffsm-item');
        const main = make('div');
        main.appendChild(make('div', 'ffsm-item-name', statusText(record.Name, key)));
        const badges = make('div', 'ffsm-badges');
        for (const badgeKey of ['Slot', 'Layer'])
            if (record[badgeKey])
                badges.appendChild(make('span', 'ffsm-badge', statusText(record[badgeKey])));
        main.appendChild(badges);
        const actions = make('div', 'ffsm-item-actions');
        const action = make('button', 'ffsm-btn ffsm-btn-pink', side === 'Worn' ? 'Remove' : 'Wear');
        action.disabled = mutationDisabled();
        action.addEventListener('click', () => sendIntent({ type: 'outfit.move', owner: owner.ref, from: side, itemKey: key }));
        actions.appendChild(action);
        item.append(main, actions);
        const details = htmlDetails(record);
        if (details)
            item.appendChild(make('div', 'ffsm-item-detail', details));
        return item;
    }
    function renderWardrobe(state) {
        const content = make('div', 'ffsm-content');
        const owners = statusOwners(state);
        if (!owners.some(owner => owner.id === selectedOwnerId))
            selectedOwnerId = 'player';
        const owner = statusOwnerById(state, selectedOwnerId);
        const ownerBar = make('div', 'ffsm-ownerbar');
        ownerBar.append(make('span', 'ffsm-label', 'Owner'), ownerSelect(state, selectedOwnerId, id => {
            selectedOwnerId = id;
            render();
        }));
        content.appendChild(ownerBar);
        const outfit = asRecord(owner.record.Outfit);
        const worn = asRecord(outfit.Worn);
        const wardrobe = asRecord(outfit.Wardrobe);
        const grid = make('div', 'ffsm-grid2');
        const wornCard = card('Worn · ' + Object.keys(worn).length);
        const wornList = make('div', 'ffsm-item-list');
        if (!Object.keys(worn).length)
            wornList.appendChild(make('div', 'ffsm-empty', 'Nothing worn.'));
        else
            for (const [key, raw] of Object.entries(worn))
                wornList.appendChild(outfitItem(owner, 'Worn', key, raw));
        wornCard.appendChild(wornList);
        const wardrobeCard = card('Wardrobe · ' + Object.keys(wardrobe).length);
        const wardrobeList = make('div', 'ffsm-item-list');
        if (!Object.keys(wardrobe).length)
            wardrobeList.appendChild(make('div', 'ffsm-empty', 'Wardrobe is empty.'));
        else
            for (const [key, raw] of Object.entries(wardrobe))
                wardrobeList.appendChild(outfitItem(owner, 'Wardrobe', key, raw));
        wardrobeCard.appendChild(wardrobeList);
        grid.append(wornCard, wardrobeCard);
        content.appendChild(grid);
        return content;
    }
    function itemNode(state, sourceOwner, item, mode) {
        const node = make('div', 'ffsm-item');
        const main = make('div');
        main.appendChild(make('div', 'ffsm-item-name', item.name + (item.qty !== null ? ' ×' + item.qty : '')));
        const badges = make('div', 'ffsm-badges');
        for (const badgeKey of ['Type', 'Slot'])
            if (item.record[badgeKey])
                badges.appendChild(make('span', 'ffsm-badge', statusText(item.record[badgeKey])));
        main.appendChild(badges);
        const actions = make('div', 'ffsm-item-actions');
        if (mode === 'equipment') {
            const unequip = make('button', 'ffsm-btn', 'Unequip');
            unequip.disabled = mutationDisabled();
            unequip.addEventListener('click', () => sendIntent({
                type: 'equipment.unequip',
                owner: sourceOwner.ref,
                equipmentKey: item.key,
            }));
            actions.appendChild(unequip);
        }
        else {
            if (item.equippable) {
                const target = statusOwnerById(state, equipTargetOwnerId);
                const equip = make('button', 'ffsm-btn', 'Equip');
                equip.title = 'Equip to ' + ownerLabel(target);
                equip.disabled = mutationDisabled();
                equip.addEventListener('click', () => sendIntent({
                    type: 'equipment.equip',
                    sourceOwner: sourceOwner.ref,
                    targetOwner: target.ref,
                    itemKey: item.key,
                }));
                actions.appendChild(equip);
            }
            const del = make('button', 'ffsm-btn ffsm-btn-danger', 'Delete');
            del.disabled = mutationDisabled();
            del.addEventListener('click', () => {
                if (!window.confirm('Удалить «' + item.name + '»?'))
                    return;
                sendIntent({ type: 'inventory.delete', owner: sourceOwner.ref, itemKey: item.key });
            });
            actions.appendChild(del);
        }
        node.append(main, actions);
        const details = htmlDetails(item.record);
        if (details)
            node.appendChild(make('div', 'ffsm-item-detail', details));
        return node;
    }
    function renderEquipment(state) {
        const content = make('div', 'ffsm-content');
        const owners = statusOwners(state);
        if (!owners.some(owner => owner.id === selectedOwnerId))
            selectedOwnerId = 'player';
        if (!owners.some(owner => owner.id === equipTargetOwnerId))
            equipTargetOwnerId = selectedOwnerId;
        const owner = statusOwnerById(state, selectedOwnerId);
        const bar = make('div', 'ffsm-ownerbar');
        bar.append(make('span', 'ffsm-label', 'Inventory owner'), ownerSelect(state, selectedOwnerId, id => {
            selectedOwnerId = id;
            if (!statusOwners(state).some(candidate => candidate.id === equipTargetOwnerId))
                equipTargetOwnerId = id;
            render();
        }), make('span', 'ffsm-label', 'Equip target'), ownerSelect(state, equipTargetOwnerId, id => {
            equipTargetOwnerId = id;
            render();
        }));
        content.appendChild(bar);
        const grid = make('div', 'ffsm-grid2');
        const equippedCard = card('Equipped');
        const equippedList = make('div', 'ffsm-item-list');
        const equipped = statusItems(owner.record.Equipment);
        if (!equipped.length)
            equippedList.appendChild(make('div', 'ffsm-empty', 'Nothing equipped.'));
        else
            for (const item of equipped)
                equippedList.appendChild(itemNode(state, owner, item, 'equipment'));
        equippedCard.appendChild(equippedList);
        const availableCard = card('Equippable Inventory');
        const availableList = make('div', 'ffsm-item-list');
        const available = statusItems(owner.record.Inventory).filter(item => item.equippable);
        if (!available.length)
            availableList.appendChild(make('div', 'ffsm-empty', 'No equippable items.'));
        else
            for (const item of available)
                availableList.appendChild(itemNode(state, owner, item, 'inventory'));
        availableCard.appendChild(availableList);
        grid.append(equippedCard, availableCard);
        content.appendChild(grid);
        return content;
    }
    function renderItems(state) {
        const content = make('div', 'ffsm-content');
        const owners = statusOwners(state);
        if (!owners.some(owner => owner.id === selectedOwnerId))
            selectedOwnerId = 'player';
        if (!owners.some(owner => owner.id === equipTargetOwnerId))
            equipTargetOwnerId = selectedOwnerId;
        const owner = statusOwnerById(state, selectedOwnerId);
        const bar = make('div', 'ffsm-ownerbar');
        bar.append(make('span', 'ffsm-label', 'Inventory owner'), ownerSelect(state, selectedOwnerId, id => { selectedOwnerId = id; render(); }), make('span', 'ffsm-label', 'Equip target'), ownerSelect(state, equipTargetOwnerId, id => { equipTargetOwnerId = id; render(); }));
        content.appendChild(bar);
        const inventoryCard = card('Inventory · ' + statusItems(owner.record.Inventory).length);
        const list = make('div', 'ffsm-item-list');
        const items = statusItems(owner.record.Inventory);
        if (!items.length)
            list.appendChild(make('div', 'ffsm-empty', 'Empty inventory.'));
        else
            for (const item of items)
                list.appendChild(itemNode(state, owner, item, 'inventory'));
        inventoryCard.appendChild(list);
        content.appendChild(inventoryCard);
        return content;
    }
    function renderCollectionCard(title, value) {
        const box = card(title);
        const rows = statusCompactObject(value, 100);
        if (!rows.length)
            box.appendChild(make('div', 'ffsm-empty', 'None.'));
        else
            for (const [key, shown] of rows)
                addRow(box, key, shown);
        return box;
    }
    function renderOthers(state) {
        const content = make('div', 'ffsm-content');
        const grid = make('div', 'ffsm-grid2');
        grid.append(renderCollectionCard('Talents', state.Mainchar.Talents), renderCollectionCard('Buffs', state.Mainchar.Buffs), renderCollectionCard('Ailments', state.Mainchar.Ailments), renderCollectionCard('Real Estate', state.Mainchar.Real_estate), renderCollectionCard('World · Factions', state.World_Calc.Factions), renderCollectionCard('World · Locations', state.World_Calc.Locations), renderCollectionCard('World · Ruins', state.World_Calc.Ruins), renderCollectionCard('World · Events', state.World_Calc.Events));
        content.appendChild(grid);
        return content;
    }
    function treeContains(value, path, query) {
        if (!query)
            return true;
        if ((path + ' ' + statusText(value, '')).toLowerCase().includes(query))
            return true;
        if (Array.isArray(value))
            return value.some((child, index) => treeContains(child, path + '.' + index, query));
        if (isRecord(value))
            return Object.entries(value).some(([key, child]) => treeContains(child, path ? path + '.' + key : key, query));
        return false;
    }
    function treeNode(key, value, path, depth, query) {
        if (!treeContains(value, path, query))
            return null;
        if (isRecord(value) || Array.isArray(value)) {
            const details = make('details');
            if (depth < 1 || query)
                details.open = true;
            const count = Array.isArray(value) ? value.length : Object.keys(value).length;
            details.appendChild(make('summary', '', key + ' (' + count + ')'));
            const entries = Array.isArray(value) ? value.map((child, index) => [String(index), child]) : Object.entries(value);
            for (const [childKey, child] of entries) {
                const childPath = path ? path + '.' + childKey : childKey;
                const built = treeNode(childKey, child, childPath, depth + 1, query);
                if (built)
                    details.appendChild(built);
            }
            return details;
        }
        const row = make('div', 'ffsm-tree-leaf');
        row.append(make('div', 'ffsm-tree-key', key), make('div', 'ffsm-tree-val', statusText(value, 'null')));
        return row;
    }
    function renderFfState(state) {
        const content = make('div', 'ffsm-content');
        const searchWrap = make('div', 'ffsm-tree-search');
        const search = make('input', 'ffsm-input');
        search.type = 'search';
        search.placeholder = 'Search FF state…';
        search.value = ffSearch;
        search.addEventListener('input', () => {
            ffSearch = search.value.trim().toLowerCase();
            const cursor = search.selectionStart;
            activeTab = 'ffstate';
            render();
            const next = app.querySelector('.ffsm-tree-search input');
            if (next) {
                next.focus();
                if (cursor !== null)
                    next.setSelectionRange(cursor, cursor);
            }
        });
        searchWrap.appendChild(search);
        const tree = make('div', 'ffsm-tree');
        const root = treeNode('stat_data', state, '', 0, ffSearch);
        if (root)
            tree.appendChild(root);
        else
            tree.appendChild(make('div', 'ffsm-empty', 'No matching state paths.'));
        content.append(searchWrap, tree);
        return content;
    }
    function field(label, input) {
        const wrap = make('div', 'ffsm-field');
        wrap.append(make('label', '', label), input);
        return wrap;
    }
    function textInput(value, type = 'text') {
        const input = make('input', 'ffsm-input');
        input.type = type;
        input.value = value;
        return input;
    }
    function renderNewGame() {
        const content = make('div', 'ffsm-newgame');
        const intro = card('New Game · GameStart v1.4');
        intro.appendChild(make('div', 'ffsm-head-sub', 'Core attributes: STR/AGI/CON/INT/WIS start at 5 and share up to 50 distributable points. Charisma is separate: 80–100.'));
        content.appendChild(intro);
        const portableCard = card('Continue from Portable Snapshot');
        portableCard.appendChild(make('div', 'ffsm-head-sub', 'Native FFMVU fork import. Paste or choose an FFMVU-Portable-Snapshot-v1 JSON exported from another chat. State hash, snapshot hash, and exact next MODEL_STATE projection are verified before initialization. Messages already present in this fresh chat are kept visible but excluded from model history after the import boundary.'));
        const portableToggle = make('button', 'ffsm-btn', portableImportOpen ? 'Hide Portable Import' : 'Import Portable Snapshot');
        portableToggle.type = 'button';
        portableToggle.style.marginTop = '8px';
        portableToggle.disabled = busy;
        portableToggle.addEventListener('click', () => {
            portableImportOpen = !portableImportOpen;
            if (portableImportOpen)
                legacyImportOpen = false;
            render();
        });
        portableCard.appendChild(portableToggle);
        if (portableImportOpen) {
            const fileInput = make('input', 'ffsm-input');
            fileInput.type = 'file';
            fileInput.accept = '.json,application/json';
            fileInput.style.marginTop = '8px';
            fileInput.disabled = busy;
            fileInput.addEventListener('change', () => {
                const file = fileInput.files?.[0];
                if (!file)
                    return;
                void file.text().then(value => {
                    portableImportText = value;
                    importSnapshotIntoNewChat(value);
                }).catch(error => flash('Не удалось прочитать файл: ' + String(error), 'error'));
            });
            const portableText = make('textarea', 'ffsm-textarea');
            portableText.placeholder = '{ "format": "FFMVU-Portable-Snapshot-v1", ... }';
            portableText.value = portableImportText;
            portableText.style.minHeight = '150px';
            portableText.style.marginTop = '8px';
            portableText.addEventListener('input', () => { portableImportText = portableText.value; });
            const importPortableButton = make('button', 'ffsm-btn', 'Import Portable Snapshot');
            importPortableButton.type = 'button';
            importPortableButton.style.width = '100%';
            importPortableButton.style.marginTop = '8px';
            importPortableButton.disabled = !enabled || busy;
            importPortableButton.addEventListener('click', () => {
                if (!activeChatId || busy || !enabled)
                    return;
                portableImportText = portableText.value;
                importSnapshotIntoNewChat(portableText.value);
            });
            portableCard.append(fileInput, portableText, importPortableButton);
        }
        content.appendChild(portableCard);
        const importCard = card('Continue Existing FF+MVU Save');
        importCard.appendChild(make('div', 'ffsm-head-sub', 'Tier-1 legacy import. Paste the wrapper containing stat_data and, when available, ff_mvu_prompt_view + ff_mvu_snapshot_meta. The current Lumiverse transcript through its last message is treated as already represented by this snapshot.'));
        const importToggle = make('button', 'ffsm-btn', legacyImportOpen ? 'Hide Legacy Import' : 'Import Legacy Save');
        importToggle.type = 'button';
        importToggle.style.marginTop = '8px';
        importToggle.disabled = busy;
        importToggle.addEventListener('click', () => {
            legacyImportOpen = !legacyImportOpen;
            if (legacyImportOpen)
                portableImportOpen = false;
            render();
        });
        importCard.appendChild(importToggle);
        if (legacyImportOpen) {
            const legacyText = make('textarea', 'ffsm-textarea');
            legacyText.placeholder = '{ "stat_data": { ... }, "ff_mvu_prompt_view": { ... }, "ff_mvu_snapshot_meta": { ... } }';
            legacyText.value = legacyImportText;
            legacyText.style.minHeight = '150px';
            legacyText.addEventListener('input', () => { legacyImportText = legacyText.value; });
            const importButton = make('button', 'ffsm-btn', 'Import as Legacy Base');
            importButton.type = 'button';
            importButton.style.width = '100%';
            importButton.style.marginTop = '8px';
            importButton.disabled = !enabled || busy;
            importButton.addEventListener('click', () => {
                if (!activeChatId || busy || !enabled)
                    return;
                let legacy;
                try {
                    legacy = JSON.parse(legacyText.value);
                }
                catch (error) {
                    notice = 'Legacy JSON parse failed: ' + String(error);
                    render();
                    return;
                }
                legacyImportText = legacyText.value;
                busy = true;
                notice = 'Importing authoritative legacy state…';
                render();
                ctx.sendToBackend({
                    type: 'ffmvu_import_legacy',
                    chatId: activeChatId,
                    requestId: requestId('legacy'),
                    legacy,
                });
            });
            importCard.append(legacyText, importButton);
        }
        content.appendChild(importCard);
        const form = document.createElement('form');
        form.className = 'ffsm-card';
        const grid = make('div', 'ffsm-formgrid');
        const date = textInput('Day 1');
        const time = textInput('08:00');
        const weather = textInput('Clear');
        const location = textInput('Unspecified');
        const name = textInput('{{user}}');
        const age = textInput('18');
        const gender = textInput('Male');
        const race = textInput('Human');
        const occupation = textInput('Adventurer');
        const level = textInput('1', 'number');
        level.min = '1';
        level.max = '140';
        const exp = textInput('0', 'number');
        exp.min = '0';
        const core = textInput('0', 'number');
        core.min = '0';
        const charisma = textInput('85', 'number');
        charisma.min = '80';
        charisma.max = '100';
        grid.append(field('Date', date), field('Time', time), field('Weather', weather), field('Location', location), field('Name', name), field('Age', age), field('Gender', gender), field('Race', race), field('Occupation', occupation), field('Level', level), field('EXP', exp), field('Core points', core), field('Charisma (80–100)', charisma));
        form.appendChild(grid);
        const statsCard = make('div', 'ffsm-card');
        statsCard.style.marginTop = '9px';
        statsCard.appendChild(make('div', 'ffsm-card-title', 'Core Attributes'));
        const statsGrid = make('div', 'ffsm-formgrid');
        const statInputs = {};
        for (const [key, label] of [['str', 'Strength'], ['agi', 'Agility'], ['con', 'Constitution'], ['int', 'Intelligence'], ['wis', 'Wisdom']]) {
            const input = textInput('5', 'number');
            input.min = '5';
            input.step = '1';
            statInputs[key] = input;
            statsGrid.appendChild(field(label, input));
        }
        const budget = make('div', 'ffsm-budget');
        const refreshBudget = () => {
            const values = {
                str: Number(statInputs.str.value), agi: Number(statInputs.agi.value), con: Number(statInputs.con.value),
                int: Number(statInputs.int.value), wis: Number(statInputs.wis.value),
            };
            const result = statusCoreBudget(values);
            budget.textContent = 'Spent: ' + result.spent + ' / 50 · Remaining: ' + result.remaining;
            budget.style.color = result.valid ? '' : '#ff8a80';
        };
        for (const input of Object.values(statInputs))
            input.addEventListener('input', refreshBudget);
        refreshBudget();
        statsCard.append(statsGrid, budget);
        form.appendChild(statsCard);
        const weapon = make('textarea', 'ffsm-textarea');
        weapon.placeholder = 'Optional starting weapon preference…';
        const weaponField = field('Optional Starting Weapon', weapon);
        weaponField.style.marginTop = '9px';
        form.appendChild(weaponField);
        const submit = make('button', 'ffsm-btn', 'Confirm & Start Journey');
        submit.type = 'submit';
        submit.style.width = '100%';
        submit.style.marginTop = '10px';
        submit.disabled = !enabled || busy;
        form.appendChild(submit);
        form.addEventListener('submit', event => {
            event.preventDefault();
            if (!activeChatId || busy || !enabled)
                return;
            const statValues = {
                str: Number(statInputs.str.value), agi: Number(statInputs.agi.value), con: Number(statInputs.con.value),
                int: Number(statInputs.int.value), wis: Number(statInputs.wis.value),
            };
            const budgetResult = statusCoreBudget(statValues);
            if (!budgetResult.valid) {
                notice = 'Core attribute budget is invalid.';
                render();
                return;
            }
            busy = true;
            notice = 'Creating authoritative GameStart state…';
            render();
            ctx.sendToBackend({
                type: 'ffmvu_start_new_game',
                chatId: activeChatId,
                requestId: requestId('newgame'),
                gameStart: {
                    date: date.value.trim() || 'Day 1',
                    time: time.value.trim() || '08:00',
                    weather: weather.value.trim() || 'Clear',
                    location: location.value.trim() || 'Unspecified',
                    name: name.value.trim() || '{{user}}',
                    age: age.value.trim() || '18',
                    gender: gender.value.trim() || 'Male',
                    race: race.value.trim() || 'Human',
                    occupation: occupation.value.trim() || 'Adventurer',
                    charisma: Number(charisma.value),
                    level: Number(level.value),
                    exp: Number(exp.value),
                    core: Number(core.value),
                    weaponRequest: weapon.value.trim(),
                    stats: statValues,
                },
            });
        });
        content.appendChild(form);
        return content;
    }
    const HEAD_HEALTH_TEXT = {
        diverged_history: 'Запись о состоянии последнего ответа повреждена: она не сходится сама с собой.',
        unreconciled: 'Последний ответ не смог записать своё состояние: запись прервалась или модель выдала противоречивый патч.',
        stopped_uncommitted: 'Последний ответ остановили до того, как состояние успело записаться. Перегенерируй или удали его — либо восстанови состояние ниже.',
        failed_patch: 'Последний ход не смог обновить состояние.',
        store_error: 'Не удалось прочитать сохранённое состояние.',
    };
    let rebaseArmed = false;
    let rebaseBusy = false;
    function renderRecovery(current) {
        const box = make('div', 'ffsm-content');
        const panel = card('У последнего ответа нет целого состояния');
        const health = String(current.headHealth ?? '');
        panel.appendChild(make('p', 'ffsm-recovery-text', HEAD_HEALTH_TEXT[health] ?? 'FFMVU не может определить актуальное состояние для текущей переписки.'));
        panel.appendChild(make('p', 'ffsm-recovery-text ffsm-recovery-muted', 'Пока это не исправлено, FFMVU не даёт генерировать ответы, чтобы не испортить данные. Восстановление возьмёт состояние последнего ответа, для которого оно известно, и привяжет его к переписке как есть. Сообщения не меняются, старые записи остаются в хранилище.'));
        const actions = make('div', 'ffsm-recovery-actions');
        const rebase = make('button', 'ffsm-btn ffsm-btn-primary', rebaseBusy ? 'Восстанавливаю…' : rebaseArmed ? 'Точно? Нажми ещё раз' : 'Продолжить с последнего известного состояния');
        rebase.disabled = rebaseBusy || !enabled || current.generationPending === true;
        if (!enabled)
            rebase.title = 'Сначала включи мост (Arm).';
        rebase.addEventListener('click', () => {
            if (!rebaseArmed) {
                rebaseArmed = true;
                render();
                setTimeout(() => { if (rebaseArmed && !rebaseBusy) {
                    rebaseArmed = false;
                    render();
                } }, 5000);
                return;
            }
            rebaseArmed = false;
            rebaseBusy = true;
            render();
            ctx.sendToBackend({ type: 'ffmvu_rebase_to_transcript', chatId: activeChatId ?? '' });
        });
        const retry = make('button', 'ffsm-btn', 'Обновить');
        retry.addEventListener('click', requestState);
        actions.append(rebase, retry);
        panel.appendChild(actions);
        if (current.reason) {
            const details = make('details', 'ffsm-recovery-details');
            details.appendChild(make('summary', '', 'Технические детали'));
            details.appendChild(make('pre', '', String(current.reason)));
            panel.appendChild(details);
        }
        box.appendChild(panel);
        return box;
    }
    function renderBody(shell) {
        if (!activeChatId) {
            shell.appendChild(make('div', 'ffsm-empty', 'Open a chat to use FFMVU StatusMenu.'));
            return;
        }
        if (!snapshot) {
            shell.appendChild(make('div', 'ffsm-empty', stateRetryMs > STATE_RETRY_MS ? 'Расширение не отвечает. Повторяю запрос…' : 'Loading branch state…'));
            return;
        }
        if (snapshot.ok === false) {
            shell.appendChild(renderRecovery(snapshot));
            return;
        }
        if (snapshot.initialized === false) {
            shell.appendChild(renderNewGame());
            return;
        }
        const state = activeState();
        if (!state) {
            shell.appendChild(make('div', 'ffsm-empty', 'State payload missing.'));
            return;
        }
        renderNav(shell);
        const body = activeTab === 'overview' ? renderOverview(state) :
            activeTab === 'attributes' ? renderAttributes(state) :
                activeTab === 'familiars' ? renderFamiliars(state) :
                    activeTab === 'wardrobe' ? renderWardrobe(state) :
                        activeTab === 'equipment' ? renderEquipment(state) :
                            activeTab === 'items' ? renderItems(state) :
                                activeTab === 'others' ? renderOthers(state) :
                                    renderFfState(state);
        shell.appendChild(body);
    }
    function renderDiagnostics(shell) {
        const details = make('details', 'ffsm-diag');
        details.appendChild(make('summary', '', 'Diagnostics · ' + String(runtimeStatus.phase ?? 'idle')));
        const pre = make('pre');
        pre.textContent = JSON.stringify(runtimeStatus, null, 2);
        details.appendChild(pre);
        shell.appendChild(details);
    }
    function renderDiagnosticOverlay() {
        const overlay = make('div', 'ffsm-diagnostic-overlay');
        const panel = make('div', 'ffsm-diagnostic-panel');
        const head = make('div', 'ffsm-diagnostic-head');
        const title = make('div', 'ffsm-diagnostic-title', 'FFMVU · Diagnostic Snapshot');
        const actions = make('div', 'ffsm-diagnostic-actions');
        const refresh = make('button', 'ffsm-btn', diagnosticsBusy ? 'Collecting…' : 'Snapshot');
        refresh.disabled = diagnosticsBusy;
        refresh.addEventListener('click', requestDiagnostics);
        const clear = make('button', 'ffsm-btn', 'Clear Trace');
        clear.disabled = diagnosticsBusy;
        clear.title = 'Clears only the in-memory diagnostic event trace. It does not touch FFMVU state.';
        clear.addEventListener('click', clearDiagnosticTrace);
        const copy = make('button', 'ffsm-btn', 'Copy');
        copy.disabled = diagnosticsBusy || !diagnosticReport;
        const close = make('button', 'ffsm-btn', 'Close');
        close.addEventListener('click', () => {
            diagnosticsOpen = false;
            syncPanelVisibility();
            render();
        });
        const text = make('textarea', 'ffsm-diagnostic-text');
        text.readOnly = true;
        text.spellcheck = false;
        text.value = diagnosticReport
            ? JSON.stringify(diagnosticReport, null, 2)
            : diagnosticsBusy ? 'Collecting diagnostic snapshot…' : 'No snapshot collected yet.';
        copy.addEventListener('click', async () => {
            if (!diagnosticReport)
                return;
            const value = JSON.stringify(diagnosticReport, null, 2);
            try {
                await navigator.clipboard.writeText(value);
                diagnosticNotice = 'Diagnostic report copied to clipboard.';
            }
            catch {
                text.focus();
                text.select();
                try {
                    document.execCommand('copy');
                    diagnosticNotice = 'Diagnostic report copied to clipboard.';
                }
                catch {
                    diagnosticNotice = 'Clipboard API failed. Select the report manually and copy it.';
                }
            }
            render();
        });
        actions.append(refresh, clear, copy, close);
        head.append(title, actions);
        panel.appendChild(head);
        panel.appendChild(make('div', 'ffsm-diagnostic-note', diagnosticNotice || 'Read-only snapshot: lifecycle trace, transcript hashes, semantic/store heads, active variant/attempt lineage, projection binding, and Scene.HPH shape. No state values are edited.'));
        panel.appendChild(text);
        overlay.appendChild(panel);
        return overlay;
    }
    // The StatusMenu is rebuilt from scratch on every state refresh. Remember
    // what the user had expanded/collapsed and where each tab was scrolled, so a
    // save or a background refresh never throws them back to the top.
    const viewMemory = {
        open: new Map(),
        listHidden: new Map(),
        scroll: new Map(),
    };
    function legacyShadow() {
        return app.querySelector('.ffsm-legacy-host')?.shadowRoot ?? null;
    }
    function captureView() {
        const shadow = legacyShadow();
        if (!shadow)
            return;
        shadow.querySelectorAll('details[data-ui-key]').forEach(details => {
            const key = details.dataset.uiKey;
            // Search force-opens matches; never let that leak into remembered state.
            if (key.startsWith('ve:') && variablesSearch.trim())
                return;
            viewMemory.open.set(key, details.open);
        });
        shadow.querySelectorAll('.list-collapse-header').forEach((header, index) => {
            const body = header.nextElementSibling;
            if (body)
                viewMemory.listHidden.set(String(index), body.style.display === 'none');
        });
        shadow.querySelectorAll('.tab-content[id]').forEach(tab => {
            viewMemory.scroll.set(tab.id, tab.scrollTop);
        });
    }
    function restoreView() {
        const shadow = legacyShadow();
        if (!shadow)
            return;
        shadow.querySelectorAll('details[data-ui-key]').forEach(details => {
            const key = details.dataset.uiKey;
            if (key.startsWith('ve:') && variablesSearch.trim())
                return;
            const remembered = viewMemory.open.get(key);
            if (remembered !== undefined)
                details.open = remembered;
        });
        shadow.querySelectorAll('.list-collapse-header').forEach((header, index) => {
            const hidden = viewMemory.listHidden.get(String(index));
            const body = header.nextElementSibling;
            if (hidden === undefined || !body)
                return;
            body.style.display = hidden ? 'none' : '';
            const arrow = header.querySelector('.list-collapse-arrow');
            if (arrow)
                arrow.textContent = hidden ? '▶' : '▼';
        });
        const applyScroll = () => shadow.querySelectorAll('.tab-content[id]').forEach(tab => {
            const top = viewMemory.scroll.get(tab.id);
            if (top)
                tab.scrollTop = top;
        });
        applyScroll();
        requestAnimationFrame(applyScroll);
    }
    /**
     * Once a chat is initialized the legacy StatusMenu replaced the whole shell,
     * so there was no way to see whether a generation is running, refresh, or
     * arm/disarm the bridge (a disarmed chat could not be re-armed from the UI).
     * Put those controls at the right end of the tab row.
     */
    function decorateTabRow() {
        const nav = legacyShadow()?.querySelector('.tab-nav');
        if (!nav)
            return;
        const bar = document.createElement('div');
        bar.className = 'ffsm-tabbar-controls';
        bar.style.cssText = 'margin-left:auto;display:flex;align-items:center;gap:6px;padding:0 10px;flex:0 0 auto;font-size:12px;';
        const chip = (text, title, tone) => {
            const element = document.createElement('button');
            element.type = 'button';
            element.textContent = text;
            element.title = title;
            const colors = {
                ok: 'border-color:rgba(80,220,150,.45);color:#9ff0c6;',
                warn: 'border-color:rgba(255,190,90,.5);color:#ffd59a;',
                busy: 'border-color:rgba(0,229,255,.5);color:#9be9ff;',
                plain: 'border-color:rgba(0,229,255,.28);color:#81d4fa;',
            }[tone];
            element.style.cssText = 'background:rgba(0,0,0,.18);border:1px solid;border-radius:999px;padding:3px 10px;cursor:pointer;font:inherit;line-height:1.2;white-space:nowrap;' + colors;
            return element;
        };
        if (snapshot?.generationPending) {
            const pending = chip('● Генерация…', 'Модель пишет ответ. Правки состояния станут доступны после него.', 'busy');
            pending.style.cursor = 'default';
            pending.disabled = true;
            bar.appendChild(pending);
        }
        const untracked = snapshot?.generationPending ? 0 : snapshot?.untrackedReplies ?? 0;
        if (untracked) {
            const gap = chip('Без стейта: ' + untracked, 'Последние ответы (' + untracked + ') написаны без FFMVU и своего состояния не имеют. Показано состояние последнего ответа, у которого оно есть; следующий ход продолжит с него.', 'warn');
            gap.style.cursor = 'default';
            bar.appendChild(gap);
        }
        const bridge = chip(enabled ? 'FFMVU вкл' : 'FFMVU выкл', enabled ? 'Мост включён: ходы обновляют состояние. Нажми, чтобы выключить.' : 'Мост выключен: ходы не меняют состояние, правки недоступны. Нажми, чтобы включить.', enabled ? 'ok' : 'warn');
        bridge.addEventListener('click', () => {
            bridge.disabled = true;
            ctx.sendToBackend({ type: 'ffmvu_set_enabled', enabled: !enabled });
        });
        const refresh = chip('⟳', 'Обновить состояние', 'plain');
        refresh.addEventListener('click', () => { requestState(); });
        bar.append(bridge, refresh);
        nav.appendChild(bar);
    }
    function resetViewMemory() {
        viewMemory.open.clear();
        viewMemory.listHidden.clear();
        viewMemory.scroll.clear();
    }
    function render() {
        captureView();
        app.replaceChildren();
        const frame = make('div', 'ffsm-panel-frame');
        const content = make('div', 'ffsm-panel-content');
        frame.append(resizeGrip(), content);
        const state = activeState();
        if (state && snapshot?.ok && snapshot.initialized) {
            if (notice)
                content.appendChild(noticeElement());
            content.appendChild(renderLegacyStatusMenu({
                state,
                chatId: activeChatId,
                activeTab,
                selectedOwnerId,
                mutationDisabled: mutationDisabled(),
                onTab: tab => { activeTab = tab; },
                onOwner: ownerId => { selectedOwnerId = ownerId; },
                variablesSearch,
                onVariablesSearch: value => { variablesSearch = value; },
                snapshotExportDisabled: busy || snapshotExportBusy || snapshot.generationPending === true || !snapshot.headNodeId || !snapshot.headStateHash,
                snapshotExportBusy,
                snapshotExportNotice,
                onSnapshotExport: requestPortableSnapshot,
                snapshotRestoreDisabled: busy || snapshot.generationPending === true || !snapshot.headNodeId || !snapshot.headStateHash,
                snapshotRestoreBusy: busy && snapshotExportNotice.startsWith('Verifying snapshot'),
                onSnapshotRestoreText: requestSnapshotRestoreText,
                onIntent: sendIntent,
                onUnsupported: message => flash(message, 'error'),
            }));
        }
        else {
            const shell = make('div', 'ffsm-shell');
            renderHeader(shell);
            renderBody(shell);
            renderDiagnostics(shell);
            content.appendChild(shell);
        }
        app.appendChild(frame);
        decorateTabRow();
        if (diagnosticsOpen)
            app.appendChild(renderDiagnosticOverlay());
        applyPanelHeight();
        syncPanelVisibility();
        restoreView();
    }
    const backendUnsub = ctx.onBackendMessage((payload) => {
        if (payload?.type === 'ffmvu_status') {
            statusKnown = true;
            runtimeStatus = payload.status ?? {};
            if (typeof payload.status?.enabled === 'boolean')
                enabled = payload.status.enabled;
            const phase = String(payload.status?.phase ?? '');
            // Asking for the status replays the last event; react to each event once.
            const at = String(payload.status?.at ?? '');
            const replayed = at !== '' && at === lastStatusAt;
            lastStatusAt = at || lastStatusAt;
            const forActiveChat = !replayed && payload.status?.chatId === activeChatId;
            if (forActiveChat && [
                'commit_complete', 'swipe_navigated', 'gui_commit_complete', 'new_game_complete', 'legacy_import_complete',
                'schema_auto_migrated', 'continue_commit_complete', 'no_patch', 'stopped_durable',
                'failed_patch', 'model_commit_conflict', 'unreconciled', 'transcript_changed',
                'fork_state_adopted', 'fork_state_unavailable', 'rebase_complete', 'snapshot_restore_complete',
                // A frozen attempt means a generation is running: refresh so edits lock and the chip shows.
                'frozen', 'generation_error', 'commit_error', 'stopped', 'stopped_unreconciled',
                'swipe_navigation_unreconciled', 'gui_committed_unbound',
            ].includes(phase))
                requestState();
            const message = forActiveChat ? statusMessage(payload.status ?? {}) : null;
            if (message)
                flash(message.text, message.kind);
            else
                render();
            return;
        }
        if (payload?.type === 'ffmvu_diagnostic_snapshot_result') {
            if (payload.chatId && payload.chatId !== activeChatId)
                return;
            diagnosticsBusy = false;
            if (payload.ok) {
                diagnosticReport = payload.report ?? {};
                diagnosticNotice = 'Snapshot collected. Reproduce the failure after Clear Trace, then press Snapshot again for the cleanest report.';
            }
            else {
                diagnosticReport = {
                    format: 'FFMVU-Diagnostic-Snapshot-Error',
                    reason: String(payload.reason ?? 'Diagnostic snapshot failed'),
                    detail: payload.detail ?? null,
                };
                diagnosticNotice = 'Diagnostic collection itself failed; the error report is shown below.';
            }
            diagnosticsOpen = true;
            panelOpen = true;
            render();
            return;
        }
        if (payload?.type === 'ffmvu_rebase_result') {
            if (payload.chatId && payload.chatId !== activeChatId)
                return;
            rebaseBusy = false;
            rebaseArmed = false;
            if (!payload.ok)
                flash(humanReason(payload.reason), 'error');
            requestState();
            return;
        }
        if (payload?.type === 'ffmvu_diagnostic_trace_cleared') {
            if (payload.chatId && payload.chatId !== activeChatId)
                return;
            diagnosticsBusy = false;
            diagnosticReport = null;
            diagnosticNotice = 'Trace cleared. Reproduce the problem now, then press Snapshot.';
            diagnosticsOpen = true;
            panelOpen = true;
            render();
            return;
        }
        if (payload?.type === 'ffmvu_snapshot_export_result') {
            if (payload.chatId && payload.chatId !== activeChatId)
                return;
            if (snapshotExportRequestId && payload.requestId !== snapshotExportRequestId)
                return;
            const action = snapshotExportAction;
            snapshotExportBusy = false;
            snapshotExportRequestId = null;
            snapshotExportAction = null;
            snapshotExportNotice = '';
            if (!payload.ok || !payload.snapshot) {
                flash(humanReason(payload.reason ?? 'Не удалось выгрузить снапшот.'), 'error');
                requestState();
                return;
            }
            const portable = payload.snapshot;
            if (action === 'download') {
                downloadPortableSnapshot(portable);
                flash('Снапшот сохранён: ' + snapshotFileName(portable), 'ok');
                return;
            }
            void copyJson(portable).then(ok => {
                if (ok)
                    flash('Снапшот скопирован в буфер обмена · ход ' + String(portable.source?.turn ?? '—') + '.', 'ok');
                else
                    flash('Не удалось скопировать в буфер обмена. Используй «Download JSON».', 'error');
            });
            return;
        }
        if (payload?.type === 'ffmvu_gui_state') {
            if (payload.chatId !== activeChatId)
                return;
            stateRequestInFlight = false;
            stateRetryMs = STATE_RETRY_MS;
            snapshot = payload;
            busy = false;
            render();
            if (stateRequestStale)
                requestState();
            return;
        }
        if (payload?.type === 'ffmvu_gui_result') {
            if (payload.chatId !== activeChatId)
                return;
            busy = false;
            if (payload.ok) {
                snapshot = {
                    ok: true,
                    initialized: true,
                    chatId: payload.chatId,
                    headNodeId: payload.headNodeId,
                    headStateHash: payload.headStateHash,
                    variantId: payload.variantId ?? null,
                    generationPending: false,
                    state: payload.state,
                };
                flash('Сохранено', 'ok');
            }
            else {
                const reason = String(payload.reason ?? '');
                if (reason.startsWith('GUI_INTENT_NO_CHANGE')) {
                    notice = '';
                    render();
                }
                else
                    flash(humanReason(reason), 'error');
                requestState();
            }
            return;
        }
        if (payload?.type === 'ffmvu_new_game_result') {
            if (payload.chatId !== activeChatId)
                return;
            busy = false;
            if (payload.ok) {
                snapshot = {
                    ok: true,
                    initialized: true,
                    chatId: payload.chatId,
                    headNodeId: payload.headNodeId,
                    headStateHash: payload.headStateHash,
                    variantId: null,
                    generationPending: false,
                    state: payload.state,
                };
                notice = '';
                activeTab = 'overview';
                render();
            }
            else {
                const errors = Array.isArray(payload.validationErrors) ? ': ' + payload.validationErrors.join('; ') : '';
                notice = String(payload.reason ?? 'New Game failed') + errors;
                render();
            }
            return;
        }
        if (payload?.type === 'ffmvu_snapshot_import_result') {
            if (payload.chatId !== activeChatId)
                return;
            busy = false;
            if (payload.ok) {
                snapshot = {
                    ok: true,
                    initialized: true,
                    chatId: payload.chatId,
                    headNodeId: payload.headNodeId,
                    headStateHash: payload.headStateHash,
                    variantId: null,
                    generationPending: false,
                    state: payload.state,
                };
                portableImportOpen = false;
                portableImportText = '';
                legacyImportOpen = false;
                legacyImportText = '';
                if (payload.mode === 'replace-current') {
                    flash('Снапшот применён · ход ' + String(payload.state?.Narrative?.Turn ?? '—') + '. Сообщения чата не менялись.', 'ok');
                    snapshotExportNotice = '';
                }
                else {
                    flash('Снапшот загружен · ход ' + String(payload.state?.Narrative?.Turn ?? '—') + '.', 'ok');
                    snapshotExportNotice = '';
                    activeTab = 'overview';
                }
                render();
            }
            else {
                flash(humanReason(payload.reason ?? 'Не удалось загрузить снапшот.'), 'error');
                if (snapshot?.initialized)
                    requestState();
            }
            return;
        }
        if (payload?.type === 'ffmvu_legacy_import_result') {
            if (payload.chatId !== activeChatId)
                return;
            busy = false;
            if (payload.ok) {
                snapshot = {
                    ok: true,
                    initialized: true,
                    chatId: payload.chatId,
                    headNodeId: payload.headNodeId,
                    headStateHash: payload.headStateHash,
                    variantId: null,
                    generationPending: false,
                    state: payload.state,
                };
                legacyImportOpen = false;
                legacyImportText = '';
                notice = 'Legacy FF+MVU state imported.';
                activeTab = 'overview';
                render();
            }
            else {
                notice = String(payload.reason ?? 'Legacy import failed');
                render();
            }
        }
    });
    function applyActiveChat(next) {
        if (next === activeChatId)
            return;
        activeChatId = next;
        resetViewMemory();
        snapshot = null;
        stateRequestInFlight = false;
        stateRetryMs = STATE_RETRY_MS;
        busy = false;
        notice = '';
        activeTab = 'overview';
        selectedOwnerId = 'player';
        equipTargetOwnerId = 'player';
        ffSearch = '';
        variablesSearch = '';
        diagnosticsBusy = false;
        diagnosticReport = null;
        diagnosticNotice = diagnosticsOpen ? 'Chat changed. Collect a new snapshot for this chat.' : '';
        snapshotExportBusy = false;
        snapshotExportRequestId = null;
        snapshotExportAction = null;
        snapshotExportNotice = '';
        portableImportOpen = false;
        portableImportText = '';
        legacyImportOpen = false;
        legacyImportText = '';
        render();
        requestState();
    }
    /**
     * The host's own store is the authority on the open chat. CHAT_SWITCHED only
     * hints that it changed: the event is lost while the socket reconnects, and it
     * also announces chats opened in other tabs.
     */
    function syncActiveChat() {
        applyActiveChat(ctx.getActiveChat().chatId ?? null);
    }
    const chatSwitchUnsub = ctx.events.on('CHAT_SWITCHED', syncActiveChat);
    const reconnectUnsub = ctx.events.on('CONNECTED', onReconnected);
    const watchdog = setInterval(() => {
        // The host refuses calls once this instance is unloaded.
        try {
            watchConnection();
        }
        catch {
            clearInterval(watchdog);
        }
    }, 1_000);
    activeChatId = ctx.getActiveChat().chatId ?? null;
    syncPanelVisibility();
    render();
    requestStatus();
    requestState();
    return () => {
        clearInterval(watchdog);
        backendUnsub();
        chatSwitchUnsub();
        reconnectUnsub();
        window.removeEventListener('resize', viewportResize);
        toggle.remove();
        diagnosticsToggle.remove();
        app.remove();
        if (inputArea) {
            if (previousInputOverflow)
                inputArea.style.overflow = previousInputOverflow;
            else
                inputArea.style.removeProperty('overflow');
        }
        removeStyle();
        ctx.dom.cleanup();
    };
}
//# sourceMappingURL=frontend.js.map