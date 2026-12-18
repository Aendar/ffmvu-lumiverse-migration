import type { GuiOwnerRef } from '../shared/domain/gui-intents.js';
import { asRecord } from '../shared/domain/value-utils.js';
import { statusGarments, statusOwnerById, type StatusGarment } from './statusmenu-model.js';
import { ovEl } from './statusmenu-overview.js';
import { tkButton, tkCard, tkFitLines, tkHead, tkOwnerBar, type TabHooks } from './statusmenu-tabkit.js';

/**
 * Wardrobe tab: a plain list that stays readable with a lot of clothes. What is
 * on the body is on the left, the rest on the right, both from head to feet.
 * Past a dozen stored things the right side turns into names only, in two
 * columns, with a filter by place.
 */
export const WARDROBE_CSS = `
  .wr-grid { grid-template-columns:minmax(0,1fr) minmax(0,1.15fr); grid-template-rows:auto minmax(0,1fr); align-items:start; }
  .wr-grid > .tk-owners { grid-column:1/-1; }
  .wr-grid > .tk-card { max-height:100%; box-sizing:border-box; }
  .wr-grid .tk-scroll { flex:0 1 auto; }
  .wr-grid.wr-alone { grid-template-columns:minmax(0,1fr); }
  .wr-zone { display:grid; grid-template-columns:86px minmax(0,1fr); gap:0 12px; padding:7px 0; border-top:1px dashed rgba(255,255,255,.14); }
  .wr-zone:first-child { border-top:0; padding-top:2px; }
  .wr-zone-name { color:var(--text-secondary); font-size:15px; line-height:1.5; }
  .wr-zone-name b { color:#f3fbff; font-size:14px; }
  .wr-things { min-width:0; display:flex; flex-direction:column; gap:7px; }
  .wr-two .wr-things { display:grid; grid-template-columns:repeat(2,minmax(0,1fr)); gap:4px 22px; align-items:start; }
  .wr-item { min-width:0; display:grid; grid-template-columns:minmax(0,1fr) auto; gap:1px 10px; align-items:start; cursor:pointer; }
  .wr-item:hover .wr-name { color:#00e5ff; }
  .wr-text { min-width:0; overflow-wrap:anywhere; line-height:1.32; }
  .wr-name { color:#f3fbff; font-weight:700; }
  .wr-names .wr-name { font-weight:400; }
  .wr-state { color:#ffe082; font-size:15px; }
  .wr-names .wr-item { position:relative; display:block; }
  .wr-names .tk-btn { position:absolute; top:0; right:0; background:#053447; opacity:0; }
  .wr-names .wr-item:hover .tk-btn, .wr-names .tk-btn:focus-visible { opacity:1; }
  .wr-filter { flex:none; display:flex; flex-wrap:wrap; gap:6px; }
  .wr-chip { padding:1px 11px; border:1px solid rgba(0,229,255,.3); border-radius:13px; background:transparent; color:var(--text-secondary); font:inherit; font-size:15px; cursor:pointer; }
  .wr-chip:hover { border-color:var(--accent-primary); color:#f3fbff; }
  .wr-chip.active { border-color:var(--accent-primary); background:rgba(0,229,255,.2); color:#f3fbff; }
  @container panel (max-width:950px) {
    .wr-grid { grid-template-columns:minmax(0,1fr); grid-template-rows:none; flex:none; }
    .wr-two .wr-things { grid-template-columns:minmax(0,1fr); }
  }
`;

const WR_DENSE = 12;
/** The place picked in the filter; stays while the panel is open. */
let wrFilter = '';

const wrTitle = (text: string): string => text.slice(0, 1).toUpperCase() + text.slice(1);

function wrZones(items: StatusGarment[]): Array<[string, StatusGarment[]]> {
  const zones = new Map<string, StatusGarment[]>();
  for (const item of items) zones.set(item.slot, [...zones.get(item.slot) ?? [], item]);
  return [...zones.entries()];
}

function wrList(items: StatusGarment[], mode: string, look: boolean, owner: { ref: GuiOwnerRef; record: Record<string, unknown>; root: string[] }, hooks: TabHooks): HTMLElement {
  const list = ovEl('div', 'tk-scroll ' + mode);
  for (const [slot, here] of wrZones(items)) {
    const zone = ovEl('div', 'wr-zone');
    const label = ovEl('div', 'wr-zone-name', wrTitle(slot));
    if (here.length > 1) label.append(' ', ovEl('b', '', String(here.length)));
    const things = ovEl('div', 'wr-things');
    for (const item of here) {
      const row = ovEl('div', 'wr-item');
      const text = ovEl('div', 'wr-text');
      text.appendChild(ovEl('div', 'wr-name', item.name));
      if (item.state) text.appendChild(ovEl('div', 'wr-state', item.state));
      if (look && item.look) text.appendChild(ovEl('div', 'tk-desc', item.look));
      if (!look) row.title = [item.look, item.state].filter(Boolean).join('\n');
      row.append(text, tkButton(item.worn ? 'Снять' : 'Надеть', hooks.mutationDisabled, () => hooks.intent({ type: 'outfit.wear', owner: owner.ref, itemKey: item.key, worn: !item.worn })));
      row.addEventListener('click', () => hooks.detail(item.name, asRecord(asRecord(owner.record.Outfit)[item.key]), [...owner.root, 'Outfit', item.key]));
      things.appendChild(row);
    }
    zone.append(label, things);
    list.appendChild(zone);
  }
  if (look) tkFitLines(list, [99, 4, 3, 2, 1]);
  return list;
}

export function renderWardrobeTab(tab: HTMLElement, hooks: TabHooks): void {
  const source = statusOwnerById(hooks.state, hooks.ownerId);
  const owner = { ref: source.ref, record: source.record, root: source.ref.kind === 'player' ? ['Mainchar'] : ['Familiar', source.ref.id] };
  const garments = statusGarments(owner.record.Outfit);
  const worn = garments.filter(item => item.worn);
  const stored = garments.filter(item => !item.worn);
  const grid = ovEl('div', 'tk-fill wr-grid' + (stored.length ? '' : ' wr-alone'));
  grid.appendChild(tkOwnerBar(hooks));

  if (!garments.length) {
    grid.appendChild(tkCard('', tkHead('Одежда'), ovEl('div', 'tk-none', 'Ещё не записана. Модель опишет её на следующем ходу.')));
    tab.replaceChildren(grid);
    return;
  }

  const left = worn.length ? wrList(worn, stored.length ? '' : 'wr-two', true, owner, hooks) : ovEl('div', 'tk-none', 'Ничего не надето.');
  left.dataset.scrollKey = 'wr:worn:' + source.id;
  grid.appendChild(tkCard('', tkHead('Надето · ' + worn.length, stored.length ? '' : 'снятой одежды нет'), left));

  if (stored.length) {
    const dense = stored.length > WR_DENSE;
    const zones = wrZones(stored);
    if (!dense || !zones.some(([slot]) => slot === wrFilter)) wrFilter = '';
    const shown = wrFilter ? stored.filter(item => item.slot === wrFilter) : stored;
    const look = shown.length <= WR_DENSE;
    const list = wrList(shown, (dense ? 'wr-two' : '') + (look ? '' : ' wr-names'), look, owner, hooks);
    list.dataset.scrollKey = 'wr:stored:' + source.id + ':' + wrFilter;
    let filter: HTMLElement | null = null;
    if (dense) {
      filter = ovEl('div', 'wr-filter');
      for (const [slot, count] of [['', stored.length], ...zones.map(([name, here]) => [name, here.length])] as Array<[string, number]>) {
        const chip = ovEl('button', 'wr-chip' + (slot === wrFilter ? ' active' : ''), (slot ? wrTitle(slot) : 'Всё') + ' ' + count);
        chip.type = 'button';
        chip.addEventListener('click', () => { wrFilter = slot; renderWardrobeTab(tab, hooks); });
        filter.appendChild(chip);
      }
    }
    grid.appendChild(tkCard('', tkHead('В гардеробе · ' + stored.length, look ? '' : 'наведи — надеть, клик — описание'), filter, list));
  }
  tab.replaceChildren(grid);
}
