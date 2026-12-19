import type { GuiIntent } from '../shared/domain/gui-intents.js';
import type { FFMVUState, MutableRecord } from '../shared/state-schema.js';
import { asRecord, isRecord } from '../shared/domain/value-utils.js';
import { statusOwners, statusText } from './statusmenu-model.js';
import { ovEl, ovStr } from './statusmenu-overview.js';

/**
 * Shared pieces of the tabs rebuilt after Overview: card headers, entries,
 * the owner bar, buttons. They sit on Overview's card styles (`.ov-card`,
 * `.ov-head`, `.ov-cap`), so every tab looks the same.
 */
export interface TabHooks {
  state: FFMVUState;
  mutationDisabled: boolean;
  /** 'player' or 'familiar:<id>', shared by Familiars, Items and Wardrobe. */
  ownerId: string;
  selectOwner(ownerId: string): void;
  intent(intent: GuiIntent): void;
  /** Everything about a record. With `path` it can be edited and removed there. */
  detail(title: string, value: unknown, path?: string[]): void;
  /** Ask, then delete the record at `path`. */
  remove(title: string, path: string[]): void;
  showImage(src: string): void;
  imageFor(path: string): string;
  equip(sourceOwnerId: string, itemKey: string): void;
}

export const TABKIT_CSS = `
  .tk-tab.active { display:flex!important; flex-direction:column; }
  .tk-fill { flex:1 1 0; min-height:700px; display:grid; gap:8px; color:var(--text-primary); font-size:16px; line-height:1.35; }
  .tk-card { display:flex; flex-direction:column; gap:8px; }
  .tk-grow { flex:1 1 0; min-height:0; }
  .tk-scroll { flex:1 1 0; min-height:0; overflow-y:auto; scrollbar-width:thin; scrollbar-color:rgba(0,229,255,.35) transparent; }
  .tk-none { color:#90a4ae; font-size:15px; }
  .tk-entry { position:relative; min-width:0; padding:6px 0 5px; border-top:1px dashed rgba(255,255,255,.12); cursor:pointer; }
  .tk-card > .tk-scroll > .tk-entry:first-child, .tk-card > .tk-list > .tk-entry:first-child { border-top:0; }
  .tk-entry:hover { background:rgba(0,229,255,.04); }
  .tk-entry.tk-plain { cursor:default; }
  .tk-entry.tk-plain:hover { background:transparent; }
  .tk-entry-top { display:flex; flex-wrap:wrap; align-items:baseline; gap:0 8px; min-width:0; }
  .tk-entry-name { flex:1 1 auto; min-width:0; max-width:100%; color:#f3fbff; font-weight:700; overflow-wrap:anywhere; }
  .tk-entry-meta { flex:0 1 auto; max-width:100%; color:var(--text-secondary); font-size:14px; overflow-wrap:anywhere; }
  .tk-desc { color:#cfe8f0; font-size:15px; display:-webkit-box; -webkit-line-clamp:var(--tk-lines,99); -webkit-box-orient:vertical; overflow:hidden; overflow-wrap:anywhere; }
  .tk-card > .ov-head { flex-wrap:wrap; gap:0 10px; }
  .tk-x { flex:none; align-self:center; padding:0 6px; border:1px solid rgba(255,100,100,.5); border-radius:4px; background:#3a1d2b; color:#ff6b6b; font:inherit; font-size:14px; line-height:16px; cursor:pointer; opacity:0; transition:opacity .15s; }
  .tk-entry .tk-x { position:absolute; top:7px; right:0; }
  .tk-entry:hover .tk-x, .tk-x:focus-visible { opacity:1; }
  .tk-x:disabled { display:none; }
  .tk-btn { flex:none; padding:2px 10px; border:1px solid rgba(0,229,255,.4); border-radius:5px; background:rgba(0,229,255,.08); color:#b3ecff; font:inherit; font-size:14px; line-height:1.4; white-space:nowrap; cursor:pointer; }
  .tk-btn:hover { border-color:var(--accent-primary); background:rgba(0,229,255,.2); color:#f3fbff; }
  .tk-btn:disabled { opacity:.4; cursor:not-allowed; }
  .tk-owners { flex:none; display:flex; flex-wrap:wrap; align-items:center; gap:6px 16px; min-width:0; padding:7px 12px; }
  .tk-owner-list { flex:1 1 auto; display:flex; flex-wrap:wrap; gap:6px 8px; min-width:0; }
  .tk-owner { max-width:100%; padding:2px 13px; border:1px solid rgba(0,229,255,.35); border-radius:14px; background:rgba(0,229,255,.05); color:var(--text-primary); font:inherit; font-size:15.5px; text-align:left; overflow-wrap:anywhere; cursor:pointer; }
  .tk-owner:hover { border-color:var(--accent-primary); }
  .tk-owner.active { border-color:var(--accent-primary); background:rgba(0,229,255,.22); color:#f3fbff; font-weight:700; cursor:default; }
  .tk-owner.away { color:#9fb8c2; }
  .tk-tag { flex:none; padding:0 6px; border:1px solid var(--border-color); border-radius:4px; color:var(--text-secondary); font-size:13.5px; white-space:nowrap; }
  .tk-tag.tk-warn { border-color:rgba(255,213,79,.6); color:#ffe082; }
  .tk-mono { font-family:ui-monospace,SFMono-Regular,Consolas,monospace; }
`;

export function tkHead(title: string, note = ''): HTMLElement {
  const head = ovEl('div', 'ov-head');
  head.style.marginBottom = '0';
  head.appendChild(ovEl('span', '', title));
  if (note) {
    const element = ovEl('span', 'ov-head-note', note);
    element.title = note;
    head.appendChild(element);
  }
  return head;
}

export function tkCard(className = '', ...children: Array<HTMLElement | null>): HTMLElement {
  const card = ovEl('section', 'ov-card tk-card' + (className ? ' ' + className : ''));
  for (const child of children) if (child) card.appendChild(child);
  return card;
}

export function tkButton(label: string, disabled: boolean, onClick: () => void): HTMLButtonElement {
  const button = ovEl('button', 'tk-btn', label);
  button.type = 'button';
  button.disabled = disabled;
  button.addEventListener('click', event => { event.stopPropagation(); onClick(); });
  return button;
}

export interface TkEntry {
  name: string;
  desc?: string;
  meta?: string;
  /** What the click shows. */
  value?: unknown;
  path?: string[];
}

export function tkEntry(entry: TkEntry, hooks: TabHooks): HTMLElement {
  const item = ovEl('div', 'tk-entry' + (entry.value === undefined ? ' tk-plain' : ''));
  const top = ovEl('div', 'tk-entry-top');
  const name = ovEl('span', 'tk-entry-name', entry.name);
  name.title = entry.name;
  top.appendChild(name);
  if (entry.meta) top.appendChild(ovEl('span', 'tk-entry-meta', entry.meta));
  if (entry.path) {
    const path = entry.path;
    const remove = ovEl('button', 'tk-x', '×');
    remove.type = 'button';
    remove.title = 'Удалить';
    remove.disabled = hooks.mutationDisabled;
    remove.addEventListener('click', event => { event.stopPropagation(); hooks.remove(entry.name, path); });
    top.appendChild(remove);
  }
  item.appendChild(top);
  if (entry.desc) item.appendChild(ovEl('div', 'tk-desc', entry.desc));
  if (entry.value !== undefined) item.addEventListener('click', () => hooks.detail(entry.name, entry.value, entry.path));
  return item;
}

/** Records of one collection, without service keys. */
export function tkRecords(value: unknown): Array<[string, MutableRecord]> {
  return Object.entries(asRecord(value))
    .filter(([key]) => !key.startsWith('$') && key !== 'template')
    .map(([key, raw]) => [key, isRecord(raw) ? raw : { Desc: statusText(raw, '') }]);
}

export function tkTitle(key: string, item: MutableRecord): string {
  return statusText(item.Name ?? item.name ?? item.DisplayName ?? item.Title, '').trim() || key.replace(/_+/g, ' ').trim();
}

export function tkDesc(item: MutableRecord): string {
  return statusText(item.Desc ?? item.desc ?? item.Description ?? item.description ?? item.Summary ?? item.summary, '').trim();
}

/**
 * When something was, as short as it can be said: whatever repeats the current
 * date (the year, the month) is left out, today is «сегодня».
 */
export function tkWhen(state: FFMVUState, date: string, time: string): string {
  const split = (text: string): string[] => text.split(/\s*[,·;]\s*/).filter(Boolean);
  const now = new Set([...split(ovStr(state.World, 'Date')), ...split(ovStr(state.World, 'Time')).slice(1)]);
  const rest = split(date).filter(part => !now.has(part));
  return [date && (rest.join(', ') || 'сегодня'), time].filter(Boolean).join(', ');
}

/** Condition-like entries that still matter. */
export function tkActive(value: unknown): Array<[string, MutableRecord]> {
  return tkRecords(value).filter(([, item]) => statusText(item.Status, 'active') !== 'resolved');
}

const TK_SEVERITY: Record<string, string> = { low: 'слабо', moderate: 'заметно', high: 'сильно' };
export function tkSeverity(item: MutableRecord): string {
  const value = statusText(item.Severity, '');
  return TK_SEVERITY[value] ?? value;
}

export function tkOwnerBar(hooks: TabHooks, right?: HTMLElement): HTMLElement {
  const bar = ovEl('section', 'ov-card tk-owners');
  const list = ovEl('div', 'tk-owner-list');
  for (const owner of statusOwners(hooks.state)) {
    const away = owner.ref.kind === 'familiar' && statusText(owner.record.Is_present, '') !== 'true';
    const button = ovEl('button', 'tk-owner' + (owner.id === hooks.ownerId ? ' active' : '') + (away ? ' away' : ''), owner.label);
    button.type = 'button';
    if (away) button.title = 'Сейчас не рядом';
    button.addEventListener('click', () => { if (owner.id !== hooks.ownerId) hooks.selectOwner(owner.id); });
    list.appendChild(button);
  }
  bar.appendChild(list);
  if (right) bar.appendChild(right);
  return bar;
}

/**
 * Show as many lines of every description as fit without scrolling: full text
 * first, then shorter. A `.tk-fit-col` column with room left then gets more,
 * and the last free lines go to single texts, from the top down.
 * Re-runs when the tab opens or the panel is resized.
 */
export function tkFitLines(container: HTMLElement, steps: readonly number[]): void {
  const fit = () => {
    if (!container.clientHeight) return;
    const columns = Array.from(container.querySelectorAll<HTMLElement>('.tk-fit-col'));
    const texts = Array.from(container.querySelectorAll<HTMLElement>('.tk-desc,.it-row-desc'));
    for (const item of [...columns, ...texts]) item.style.removeProperty('--tk-lines');
    const fits = (): boolean => container.scrollHeight <= container.clientHeight + 1;
    const common = steps.find(lines => { container.style.setProperty('--tk-lines', String(lines)); return fits(); });
    if (common === undefined) return;
    for (const column of columns) {
      for (const lines of steps) {
        if (lines <= common) { column.style.removeProperty('--tk-lines'); break; }
        column.style.setProperty('--tk-lines', String(lines));
        if (fits()) break;
      }
    }
    for (const text of texts) {
      if (text.scrollHeight <= text.clientHeight + 1) continue;
      const shown = Math.round(text.clientHeight / parseFloat(getComputedStyle(text).lineHeight)) || 1;
      const grown = [99, shown + 4, shown + 3, shown + 2, shown + 1].some(lines => { text.style.setProperty('--tk-lines', String(lines)); return fits(); });
      if (!grown) text.style.removeProperty('--tk-lines');
    }
  };
  if (typeof ResizeObserver === 'function') new ResizeObserver(fit).observe(container);
  else fit();
}
