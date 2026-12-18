import type { JsonValue, MutableRecord } from '../shared/state-schema.js';
import { isRecord } from '../shared/domain/value-utils.js';
import { closeLayer, openLayer } from './overlay-layer.js';
import { ovEl } from './statusmenu-overview.js';

/**
 * The window behind every record: the whole text, and a form with a field for
 * each kind of value. A date is a date and a time, a list is a list, a level
 * out of three is a choice; nobody edits JSON by hand.
 */
export const DETAIL_CSS = `
  #detail-content { max-width:660px; padding:20px 22px; box-sizing:border-box; font-size:15px; line-height:1.4; scrollbar-width:thin; scrollbar-color:rgba(0,229,255,.35) transparent; outline:none; }
  #detail-title { margin:0 0 4px; padding-right:34px; font-size:20px; line-height:1.25; overflow-wrap:anywhere; }
  .dt-rows { display:flex; flex-direction:column; }
  .dt-row { display:grid; grid-template-columns:148px minmax(0,1fr); gap:4px 16px; padding:9px 0; border-top:1px dashed rgba(255,255,255,.12); }
  .dt-row:first-child { border-top:0; }
  .dt-label { color:var(--text-secondary); overflow-wrap:anywhere; }
  .dt-value { min-width:0; color:#f3fbff; white-space:pre-wrap; overflow-wrap:anywhere; }
  .dt-value ul { margin:0; padding-left:18px; }
  .dt-sub { grid-column:1/-1; padding-left:14px; border-left:2px solid rgba(0,229,255,.25); }
  .dt-empty { padding:10px 0; color:#90a4ae; }
  .dt-form .dt-row { align-items:start; border-top:0; padding:6px 0; }
  .dt-form .dt-label { padding-top:8px; }
  .dt-input { width:100%; min-width:0; box-sizing:border-box; padding:7px 10px; border:1px solid var(--border-color); border-radius:6px; background:rgba(0,0,0,.28); color:#f3fbff; font:inherit; outline:none; }
  .dt-input:focus { border-color:var(--accent-primary); box-shadow:0 0 0 1px rgba(0,229,255,.25); }
  .dt-input.dt-wrong { border-color:#ff8a80; }
  textarea.dt-input { display:block; resize:none; overflow:hidden; line-height:1.4; }
  select.dt-input { cursor:pointer; }
  select.dt-input option { background:#001f3f; color:#f3fbff; }
  .dt-number { max-width:150px; }
  .dt-when { display:grid; grid-template-columns:minmax(0,1fr) 104px; gap:8px; }
  .dt-check { display:inline-flex; align-items:center; gap:8px; padding-top:7px; cursor:pointer; }
  .dt-check input { width:18px; height:18px; margin:0; accent-color:#00e5ff; cursor:inherit; }
  .dt-list { display:flex; flex-direction:column; gap:6px; }
  .dt-item { display:grid; grid-template-columns:minmax(0,1fr) 30px; gap:6px; align-items:start; }
  .dt-mini { height:34px; padding:0; border:1px solid rgba(255,100,100,.4); border-radius:6px; background:rgba(255,100,100,.1); color:#ff8a8a; font:inherit; cursor:pointer; }
  .dt-add { justify-self:start; padding:5px 12px; border:1px dashed rgba(0,229,255,.45); border-radius:6px; background:transparent; color:#b3ecff; font:inherit; font-size:14px; cursor:pointer; }
  .dt-add:hover { border-color:var(--accent-primary); color:#f3fbff; }
  .dt-acts { position:sticky; bottom:-20px; display:flex; justify-content:flex-end; gap:8px; margin:8px -22px -20px; padding:12px 22px 16px; border-top:1px solid rgba(0,229,255,.2); background:#001f3f; }
  .dt-btn { padding:7px 18px; border:1px solid rgba(0,229,255,.45); border-radius:6px; background:rgba(0,229,255,.12); color:#b3f5ff; font:inherit; cursor:pointer; }
  .dt-btn:hover { border-color:var(--accent-primary); background:rgba(0,229,255,.24); color:#fff; }
  .dt-btn:disabled { opacity:.4; cursor:not-allowed; }
  .dt-btn.dt-main { border-color:rgba(105,240,174,.55); background:rgba(105,240,174,.16); color:#b9f6ca; }
  .dt-btn.dt-main:hover { background:rgba(105,240,174,.3); }
  .dt-btn.dt-danger { margin-right:auto; border-color:rgba(255,100,100,.4); background:rgba(255,100,100,.1); color:#ff8a8a; }
  .dt-error { margin-right:auto; align-self:center; color:#ffb4ab; font-size:14px; }
`;

/** Field names the player sees; anything not listed is shown as it is stored. */
const DT_LABELS: Record<string, string> = {
  Name: 'Название', DisplayName: 'Имя', Title: 'Название', Desc: 'Описание', Description: 'Описание', Summary: 'Что случилось', Notes: 'Заметки',
  Appearance: 'Внешний вид', Look: 'Внешний вид', Type: 'Тип', Kind: 'Вид', Slot: 'Место', Rarity: 'Редкость', Level: 'Уровень', Tier: 'Ранг', Qty: 'Количество',
  Cost: 'Стоимость', Price: 'Цена', Effects: 'Эффекты', Effect: 'Эффект', SpecialAbility: 'Особое', Duration: 'Длится', Worn: 'Надето',
  State: 'Состояние', Severity: 'Сила', Cause: 'Причина', ClearWhen: 'Пройдёт, когда', Status: 'Статус', Subject: 'О чём', Stance: 'Решает', Tension: 'Мешает',
  WeaponDamage: 'Урон', WeaponMagDamage: 'Маг. урон', ArmorPDefBonus: 'P.DEF', ArmorMDefBonus: 'M.DEF', MaxHPBonus: 'HP', MaxMPBonus: 'MP',
  StrBonus: 'STR', AgiBonus: 'AGI', ConBonus: 'CON', IntBonus: 'INT', WisBonus: 'WIS', ChaBonus: 'CHA',
  Reward: 'Награда', Difficulty: 'Сложность', Objective: 'Цель', Issuer: 'Заказчик', DueAt: 'Срок', Deadline: 'Срок', Proof: 'Доказательство', ContractTier: 'Разряд', Progress: 'Ход дела',
  SettlementKey: 'Поселение', LocationKey: 'Где', Location: 'Где', Region: 'Край', Population: 'Население', Leader: 'Во главе', Members: 'Участники', Participants: 'Участники',
  Goal: 'Цель', Goals: 'Цели', Danger: 'Опасность', Consequences: 'Последствия', Outcome: 'Итог', ReputationTier: 'Отношение', Reputation: 'Отношение', Role: 'Кто',
  OccurredAt: 'Произошло', ObservedAt: 'Увидели', LearnedAt: 'Узнали', BelievedOccurredAt: 'Предположительно', StartedAt: 'Началось', EndedAt: 'Закончилось', UpdatedAt: 'Обновлено', LastSeenAt: 'Виделись',
  Date: 'Дата', Time: 'Время',
};

const DT_CHOICES: Array<Record<string, string>> = [
  { low: 'слабо', moderate: 'заметно', high: 'сильно' },
  { hostile: 'враждебны', strained: 'натянуто', neutral: 'нейтрально', favorable: 'расположены', respected: 'уважают' },
  { active: 'активно', ready_to_turn_in: 'можно сдавать', resolved: 'завершено', failed: 'провалено', expired: 'срок вышел', cancelled: 'отменено' },
  { routine: 'обычный', demanding: 'трудный', hazardous: 'опасный', exceptional: 'исключительный' },
  { Outerwear: 'верхнее', Head: 'голова', Torso: 'верх', Legs: 'низ', Underwear: 'бельё', Feet: 'обувь', Extra: 'прочее' },
];
/** Which list a field chooses from; a value outside its list stays free text. */
const DT_CHOICE_FIELDS: Record<string, number> = { Severity: 0, ReputationTier: 1, Status: 2, ContractTier: 3, Slot: 4 };

/** Bookkeeping of the engine and the model. */
const DT_HIDDEN = new Set(['$meta', '$key', '$raw', 'template', 'name', 'LastTouchedTurn']);

export interface DetailEdit { path: string[]; value: JsonValue }

export interface DetailOptions {
  mutationDisabled: boolean;
  onSave(edits: DetailEdit[]): void;
  onRemove?(): void;
}

const dtLabel = (key: string): string => DT_LABELS[key] ?? key.replace(/_+/g, ' ');
const dtPlain = (text: string): string => text.toLowerCase().replace(/[\s_-]+/g, '');
/** `[value, "Label"]`, where the label repeats the field: a list of two names is not one. */
const dtIsTuple = (key: string, value: unknown): value is [unknown, string] => Array.isArray(value) && value.length === 2 && typeof value[1] === 'string' && dtPlain(value[1]) === dtPlain(key);
const dtIsWhen = (value: unknown): value is MutableRecord => isRecord(value) && 'Date' in value && Object.keys(value).every(key => key === 'Date' || key === 'Time');
const dtPrimitive = (value: unknown): boolean => value === null || typeof value !== 'object';

function dtChoice(key: string, value: unknown): Record<string, string> | null {
  const list = DT_CHOICES[DT_CHOICE_FIELDS[key] ?? -1];
  return list && typeof value === 'string' && value in list ? list : null;
}

/** Stable ids read as names; set by the view for the state on screen. */
let dtNameOf = (id: string): string => id;
export function detailNames(nameOf: (id: string) => string): void { dtNameOf = nameOf; }

function dtIsEmpty(value: unknown): boolean {
  if (value === null || value === undefined || value === '') return true;
  if (Array.isArray(value)) return !value.length;
  return isRecord(value) && Object.values(value).every(dtIsEmpty);
}

function dtShow(key: string, value: unknown): Node {
  if (dtIsTuple(key, value)) return dtShow(key, value[0]);
  if (dtIsWhen(value)) return document.createTextNode([value.Date, value.Time].filter(part => !dtIsEmpty(part)).join(', '));
  if (Array.isArray(value)) {
    const list = ovEl('ul');
    for (const item of value) {
      const line = ovEl('li');
      line.appendChild(isRecord(item) ? dtRows(item) : dtShow(key, item));
      list.appendChild(line);
    }
    return list;
  }
  if (typeof value === 'boolean') return document.createTextNode(value ? 'да' : 'нет');
  return document.createTextNode(dtChoice(key, value)?.[String(value)] ?? dtNameOf(String(value)));
}

function dtRows(record: MutableRecord): HTMLElement {
  const rows = ovEl('div', 'dt-rows');
  for (const [key, value] of Object.entries(record)) {
    if (DT_HIDDEN.has(key) || dtIsEmpty(value)) continue;
    const row = ovEl('div', 'dt-row');
    row.appendChild(ovEl('div', 'dt-label', dtLabel(key)));
    const nested = isRecord(value) && !dtIsWhen(value);
    const box = ovEl('div', nested ? 'dt-sub' : 'dt-value');
    box.appendChild(nested ? dtRows(value) : dtShow(key, value));
    row.appendChild(box);
    rows.appendChild(row);
  }
  return rows;
}

/** A text field as tall as its text. */
function dtText(value: string): HTMLTextAreaElement {
  const input = ovEl('textarea', 'dt-input');
  input.rows = 1;
  input.defaultValue = value;
  const grow = (): void => {
    if (!input.scrollHeight) return;
    input.style.height = 'auto';
    input.style.height = input.scrollHeight + 2 + 'px';
  };
  input.addEventListener('input', grow);
  if (typeof ResizeObserver === 'function') {
    let width = 0;
    new ResizeObserver(() => { if (input.clientWidth !== width) { width = input.clientWidth; grow(); } }).observe(input);
  }
  return input;
}

type DtRead = () => DetailEdit[];

/** One field: its control, and what the player changed in it. */
function dtField(key: string, value: unknown, path: string[]): { element: HTMLElement; read: DtRead; wide?: boolean } {
  if (dtIsTuple(key, value)) return dtField(key, value[0], [...path, '0']);

  const choice = dtChoice(key, value);
  if (choice) {
    const select = ovEl('select', 'dt-input');
    for (const [option, label] of Object.entries(choice)) {
      const element = ovEl('option', '', label);
      element.value = option;
      element.selected = option === value;
      select.appendChild(element);
    }
    return { element: select, read: () => select.value === value ? [] : [{ path, value: select.value }] };
  }

  if (typeof value === 'boolean') {
    const label = ovEl('label', 'dt-check');
    const input = ovEl('input');
    input.type = 'checkbox';
    input.checked = value;
    const word = ovEl('span', '', value ? 'да' : 'нет');
    input.addEventListener('change', () => { word.textContent = input.checked ? 'да' : 'нет'; });
    label.append(input, word);
    return { element: label, read: () => input.checked === value ? [] : [{ path, value: input.checked }] };
  }

  if (typeof value === 'number') {
    const input = ovEl('input', 'dt-input dt-number');
    input.inputMode = 'decimal';
    input.value = String(value);
    input.addEventListener('input', () => input.classList.remove('dt-wrong'));
    return {
      element: input,
      read: () => {
        const text = input.value.trim().replace(',', '.');
        const next = Number(text);
        if (!text || !Number.isFinite(next)) {
          input.classList.add('dt-wrong');
          input.focus();
          throw new Error('«' + dtLabel(key) + '»: нужно число');
        }
        return next === value ? [] : [{ path, value: next }];
      },
    };
  }

  if (dtIsWhen(value)) {
    const box = ovEl('div', 'dt-when');
    const parts = (['Date', 'Time'] as const).map(part => {
      const input = part === 'Date' ? dtText(String(value[part] ?? '')) : ovEl('input', 'dt-input');
      if (part === 'Time') (input as HTMLInputElement).value = String(value[part] ?? '');
      input.setAttribute('aria-label', dtLabel(part));
      (input as HTMLInputElement).placeholder = dtLabel(part).toLowerCase();
      box.appendChild(input);
      return { part, input };
    });
    return { element: box, read: () => parts.flatMap(({ part, input }) => input.value.trim() === String(value[part] ?? '').trim() ? [] : [{ path: [...path, part], value: input.value.trim() }]) };
  }

  if (Array.isArray(value) && value.every(dtPrimitive)) {
    const numeric = value.length > 0 && value.every(item => typeof item === 'number');
    const box = ovEl('div', 'dt-list');
    const inputs: HTMLTextAreaElement[] = [];
    const add = ovEl('button', 'dt-add', '+ добавить');
    add.type = 'button';
    const addItem = (text: string): HTMLTextAreaElement => {
      const line = ovEl('div', 'dt-item');
      const input = dtText(text);
      const remove = ovEl('button', 'dt-mini', '×');
      remove.type = 'button';
      remove.title = 'Убрать';
      remove.addEventListener('click', () => { inputs.splice(inputs.indexOf(input), 1); line.remove(); });
      inputs.push(input);
      line.append(input, remove);
      box.insertBefore(line, add);
      return input;
    };
    box.appendChild(add);
    for (const item of value) addItem(item === null ? '' : String(item));
    add.addEventListener('click', () => addItem('').focus());
    const before = JSON.stringify(value.map(item => item === null ? '' : String(item)));
    return {
      element: box,
      read: () => {
        const now = inputs.map(input => input.value);
        if (JSON.stringify(now) === before) return [];
        return [{ path, value: now.filter(text => text.trim()).map(text => numeric && Number.isFinite(Number(text)) ? Number(text) : text) }];
      },
    };
  }

  if (value !== null && typeof value === 'object') {
    const form = dtForm(value as MutableRecord, path);
    return { ...form, wide: true };
  }

  const shown = value === null || value === undefined ? '' : String(value);
  const input = dtText(shown);
  return { element: input, read: () => input.value === shown ? [] : [{ path, value: input.value }] };
}

function dtForm(record: MutableRecord | unknown[], path: string[]): { element: HTMLElement; read: DtRead } {
  const form = ovEl('div', 'dt-rows dt-form');
  const reads: DtRead[] = [];
  for (const [key, value] of Object.entries(record)) {
    if (DT_HIDDEN.has(key)) continue;
    const field = dtField(key, value, [...path, key]);
    reads.push(field.read);
    const row = ovEl('div', 'dt-row');
    const label = ovEl('div', 'dt-label', Array.isArray(record) ? String(Number(key) + 1) : dtLabel(key));
    const box = ovEl('div', field.wide ? 'dt-sub' : '');
    box.style.minWidth = '0';
    box.appendChild(field.element);
    row.append(label, box);
    form.appendChild(row);
  }
  return { element: form, read: () => reads.flatMap(read => read()) };
}

/** Lay the edits over a record; parts that are gone by now are created again. */
export function dtApply(record: MutableRecord, edits: readonly DetailEdit[]): MutableRecord {
  const next = structuredClone(record);
  for (const { path, value } of edits) {
    let node: Record<string, unknown> = next;
    for (const key of path.slice(0, -1)) {
      if (node[key] === null || typeof node[key] !== 'object') node[key] = {};
      node = node[key] as Record<string, unknown>;
    }
    node[path[path.length - 1]] = value;
  }
  return next;
}

export function hideDetail(modal: HTMLElement | null): void {
  if (!modal) return;
  modal.style.display = 'none';
  closeLayer(modal);
}

export function showDetail(root: ShadowRoot, title: string, value: unknown, edit?: DetailOptions): void {
  const modal = root.getElementById('detail-modal') as HTMLElement | null;
  const heading = root.getElementById('detail-title');
  const body = root.getElementById('detail-body') as HTMLElement | null;
  if (!modal || !heading || !body) return;
  heading.textContent = title;
  const record = isRecord(value) ? value : null;

  const button = (label: string, className: string, onClick: () => void, disabled = false): HTMLButtonElement => {
    const element = ovEl('button', 'dt-btn' + className, label);
    element.type = 'button';
    element.disabled = disabled;
    element.addEventListener('click', onClick);
    return element;
  };

  const view = (): void => {
    body.replaceChildren();
    if (record) {
      const rows = dtRows(record);
      body.appendChild(rows.childElementCount ? rows : ovEl('div', 'dt-empty', 'Подробностей нет.'));
    } else {
      const text = ovEl('div', 'dt-value');
      text.appendChild(dtShow('', value ?? ''));
      body.appendChild(text);
    }
    if (!edit || !record) return;
    const acts = ovEl('div', 'dt-acts');
    if (edit.onRemove) acts.appendChild(button('Удалить', ' dt-danger', () => { hideDetail(modal); edit.onRemove?.(); }, edit.mutationDisabled));
    acts.appendChild(button('Изменить', '', form, edit.mutationDisabled));
    body.appendChild(acts);
  };

  const form = (): void => {
    if (!record || !edit) return;
    const fields = dtForm(record, []);
    const acts = ovEl('div', 'dt-acts');
    const error = ovEl('span', 'dt-error');
    const save = (): void => {
      let edits: DetailEdit[];
      try { edits = fields.read(); }
      catch (failure) { error.textContent = failure instanceof Error ? failure.message : String(failure); return; }
      if (edits.length) edit.onSave(edits);
      hideDetail(modal);
    };
    acts.append(error, button('Отмена', '', view), button('Сохранить', ' dt-main', save, edit.mutationDisabled));
    fields.element.addEventListener('keydown', event => {
      if (event.key === 'Enter' && (event.ctrlKey || event.metaKey) && !edit.mutationDisabled) { event.preventDefault(); save(); }
    });
    body.replaceChildren(fields.element, acts);
    (fields.element.querySelector('textarea, input, select') as HTMLElement | null)?.focus();
  };

  view();
  // The window itself takes the focus, not its close button.
  const content = root.getElementById('detail-content');
  content?.setAttribute('tabindex', '-1');
  content?.setAttribute('autofocus', '');
  modal.style.display = 'flex';
  openLayer(modal, () => hideDetail(modal));
}
