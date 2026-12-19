import type { MutableRecord } from '../shared/state-schema.js';
import { asRecord, isRecord } from '../shared/domain/value-utils.js';
import { statusText } from './statusmenu-model.js';
import { ovAnimateFills, ovEl, ovNum, ovStr } from './statusmenu-overview.js';
import { FM_AXES, fmAxis, fmRelation, fmSaid } from './statusmenu-familiars.js';
import { tkCard, tkDesc, tkEntry, tkHead, tkRecords, tkTitle, tkWhen, type TabHooks, type TkEntry } from './statusmenu-tabkit.js';

/**
 * World: what is known about places, factions, ruins and events.
 * People: everybody met who is not a familiar. GM notes, NPC knowledge and
 * agendas are spoilers and stay on Variables.
 */
export const WORLD_CSS = `
  .wd-grid { flex:none; display:grid; grid-template-columns:repeat(2,minmax(0,1fr)); gap:8px; align-items:start; color:var(--text-primary); font-size:16px; line-height:1.35; }
  .wd-grid.wd-one { grid-template-columns:minmax(0,1fr); }
  .wd-people { display:grid; grid-template-columns:repeat(2,minmax(0,1fr)); gap:0 34px; }
  .wd-people.wd-one { grid-template-columns:minmax(0,1fr); }
  .wd-person { display:grid; grid-template-columns:44px minmax(0,1fr); gap:0 13px; padding:11px 0; border-top:1px dashed rgba(255,255,255,.14); line-height:1.32; overflow-wrap:anywhere; cursor:pointer; }
  .wd-person:first-child { border-top:0; padding-top:4px; }
  .wd-person:hover { background:rgba(0,229,255,.04); }
  .wd-person > .ov-face { width:44px; height:44px; font-size:17px; }
  .wd-text { min-width:0; }
  .wd-name { display:flex; flex-wrap:wrap; align-items:baseline; gap:1px 10px; }
  .wd-name b { min-width:0; color:#f3fbff; font-size:17px; }
  .wd-name span:last-child:not(.tk-tag) { margin-left:auto; }
  .wd-name span:not(.tk-tag) { color:#9fc4d0; font-size:14.5px; }
  .wd-status { color:#ffe082; }
  .wd-where { color:#9fc4d0; font-size:15px; }
  .wd-axes { display:grid; grid-template-columns:repeat(2,minmax(0,1fr)); gap:3px 24px; margin-top:6px; }
  .wd-axes .fm-axis { grid-template-columns:76px minmax(0,1fr) 34px; font-size:15px; }
  .wd-person .fm-said { gap:2px; margin-top:6px; padding-top:0; border-top:0; font-size:15px; }
  @container panel (max-width:900px) { .wd-grid, .wd-people { grid-template-columns:minmax(0,1fr); } }
`;

const WD_REPUTATION: Record<string, string> = { hostile: 'враждебны', strained: 'натянуто', neutral: 'нейтрально', favorable: 'расположены', respected: 'уважают' };

/** When an event happened, from whichever date it has. */
function wdWhen(item: MutableRecord, state: TabHooks['state']): string {
  for (const key of ['OccurredAt', 'BelievedOccurredAt', 'ObservedAt', 'LearnedAt', 'StartedAt']) {
    if (isRecord(item[key])) return tkWhen(state, ovStr(item[key], 'Date'), ovStr(item[key], 'Time'));
  }
  return '';
}

function wdEntry(key: string, id: string, item: MutableRecord, state: TabHooks['state']): TkEntry {
  const reputation = statusText(item.ReputationTier, '');
  const when = wdWhen(item, state);
  const own = statusText(item.Name ?? item.name ?? item.DisplayName ?? item.Title, '').trim();
  // Without a name the model leaves only its own key, in English: the date says more.
  const name = own || (/[а-яё]/i.test(id) || !when ? wdCapital(tkTitle(id, item)) : wdCapital(when));
  const entry: TkEntry = { name, desc: tkDesc(item), value: item, path: ['World_Calc', key, id] };
  const meta = [WD_REPUTATION[reputation] ?? reputation, name === wdCapital(when) ? '' : when].filter(Boolean).join(' · ');
  return meta ? { ...entry, meta } : entry;
}

const wdCapital = (text: string): string => text.slice(0, 1).toUpperCase() + text.slice(1);

export function renderWorldTab(tab: HTMLElement, hooks: TabHooks): void {
  const world = asRecord(hooks.state.World_Calc);
  const section = (title: string, key: string): HTMLElement | null => {
    const records = tkRecords(world[key]);
    if (!records.length) return null;
    const list = ovEl('div', 'tk-list');
    list.style.setProperty('--tk-lines', '10');
    for (const [id, item] of records) list.appendChild(tkEntry(wdEntry(key, id, item, hooks.state), hooks));
    return tkCard('', tkHead(title + ' · ' + records.length), list);
  };
  const left = ovEl('div', 'ov-col');
  const right = ovEl('div', 'ov-col');
  for (const [column, title, key] of [[left, 'События', 'Events'], [right, 'Места', 'Locations'], [left, 'Фракции', 'Factions'], [right, 'Руины', 'Ruins']] as const) {
    const card = section(title, key);
    if (card) column.appendChild(card);
  }
  const columns = [left, right].filter(column => column.childElementCount);
  const grid = ovEl('div', 'wd-grid' + (columns.length < 2 ? ' wd-one' : ''));
  if (!columns.length) grid.appendChild(tkCard('', tkHead('Мир'), ovEl('div', 'tk-none', 'Пока пусто. События, места, фракции и руины появятся здесь, когда модель их запишет.')));
  grid.append(...columns);
  tab.replaceChildren(grid);
}

interface WdPerson { id: string; name: string; npc: MutableRecord; present: boolean }

export function wdPeople(state: TabHooks['state']): WdPerson[] {
  const narrative = asRecord(state.Narrative);
  const scene = asRecord(narrative.Scene).PresentNPCs;
  const present = new Set((Array.isArray(scene) ? scene : []).map(String));
  const familiars = new Set(Object.entries(asRecord(state.Familiar)).flatMap(([id, member]) => [id, statusText(asRecord(member).ID, id)]));
  return Object.entries(asRecord(narrative.NPCs))
    .filter(([id, npc]) => isRecord(npc) && !familiars.has(id))
    .map(([id, raw]) => ({ id, name: statusText((raw as MutableRecord).DisplayName ?? (raw as MutableRecord).Name, id), npc: raw as MutableRecord, present: present.has(id) }))
    .sort((a, b) => Number(b.present) - Number(a.present));
}

/** A status of a word or two is a mark by the name; a sentence gets its own line. */
const WD_SHORT = 26;

function wdPerson(person: WdPerson, hooks: TabHooks): { row: HTMLElement; weight: number } {
  const { id, npc } = person;
  const raw = ovStr(npc, 'Status');
  const status = raw.toLowerCase() === 'active' ? '' : raw;
  const role = ovStr(npc, 'Role');
  const place = ovStr(npc, 'Location');
  const seen = person.present ? '' : tkWhen(hooks.state, ovStr(npc, 'LastSeenAt.Date'), ovStr(npc, 'LastSeenAt.Time'));

  const row = ovEl('div', 'wd-person');
  const text = ovEl('div', 'wd-text');
  const name = ovEl('div', 'wd-name');
  name.appendChild(ovEl('b', '', person.name));
  if (person.present) name.appendChild(ovEl('span', 'tk-tag', 'рядом'));
  if (status && status.length <= WD_SHORT) name.appendChild(ovEl('span', 'tk-tag tk-warn', status));
  if (seen) {
    const when = ovEl('span', '', seen);
    when.title = 'Виделись';
    name.appendChild(when);
  }
  text.appendChild(name);
  if (role) text.appendChild(ovEl('div', '', role));
  if (status.length > WD_SHORT) text.appendChild(ovEl('div', 'wd-status', status));
  if (place) text.appendChild(ovEl('div', 'wd-where', place));

  const relation = fmRelation(hooks.state, [id]);
  if (relation) {
    const axes = ovEl('div', 'wd-axes');
    for (const [label, field, color, centred] of FM_AXES) axes.appendChild(fmAxis(label, 'wd:' + id + ':' + field, ovNum(relation, field) ?? 0, color, centred));
    text.appendChild(axes);
    const said = fmSaid(relation);
    if (said) text.appendChild(said);
  }
  row.append(ovEl('div', 'ov-face', person.name.slice(0, 1).toUpperCase()), text);
  row.addEventListener('click', () => {
    const shown: MutableRecord = {};
    const last = [ovStr(npc, 'LastSeenAt.Date'), ovStr(npc, 'LastSeenAt.Time')].filter(Boolean).join(', ');
    for (const [label, value] of [['Кто', role], ['Сейчас', status], ['Где', place], ['Виделись', person.present ? '' : last], ['Отношение', relation ? ovStr(relation, 'Dynamic') : ''], ['Последнее', relation ? ovStr(relation, 'LastShift') : '']]) if (value) shown[label] = value;
    hooks.detail(person.name, shown);
  });
  const lines = (length: number): number => Math.ceil(length / 62);
  const weight = 2 + lines(role.length) + lines(status.length) + lines(place.length) + (relation ? 2 + lines(ovStr(relation, 'Dynamic').length) + lines(ovStr(relation, 'LastShift').length) : 0);
  return { row, weight };
}

export function renderPeopleTab(tab: HTMLElement, hooks: TabHooks): void {
  const people = wdPeople(hooks.state);
  const box = ovEl('div', 'wd-people' + (people.length < 2 ? ' wd-one' : ''));
  // Two columns of about the same height, nearest people first.
  const columns = (people.length < 2 ? [0] : [0, 0]).map(() => ({ element: ovEl('div'), weight: 0 }));
  for (const person of people) {
    const { row, weight } = wdPerson(person, hooks);
    const column = columns.reduce((a, b) => b.weight < a.weight ? b : a);
    column.element.appendChild(row);
    column.weight += weight;
  }
  if (people.length) box.append(...columns.map(column => column.element));
  else box.appendChild(ovEl('div', 'tk-none', 'Пока никого. Здесь появятся все, с кем сведёт история.'));
  const grid = ovEl('div', 'wd-grid wd-one');
  grid.appendChild(tkCard('', tkHead('Люди · ' + people.length, Object.keys(asRecord(hooks.state.Familiar)).length ? 'фамильяры — на своей вкладке' : ''), box));
  tab.replaceChildren(grid);
  ovAnimateFills(tab);
}
