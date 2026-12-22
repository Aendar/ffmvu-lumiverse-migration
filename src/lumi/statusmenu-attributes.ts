import { CORE_POINT_ATTRIBUTES, derivedStats, equipmentDerivedBonus, type CorePointAttribute, type DerivedStat } from '../shared/domain/equipment-rules.js';
import { effectStatBonus } from '../shared/domain/effects.js';
import type { MutableRecord } from '../shared/state-schema.js';
import { statusText } from './statusmenu-model.js';
import { ovAnimateFills, ovEl, ovFillAttrs, ovNum, ovPct, ovShown } from './statusmenu-overview.js';
import { tkActive, tkButton, tkCard, tkDesc, tkEntry, tkFitLines, tkHead, tkRecords, tkSeverity, tkTitle, type TabHooks, type TkEntry } from './statusmenu-tabkit.js';

/**
 * Attributes tab, layout A: numbers on the left, what the character can do and
 * what acts on them on the right. Belongings live on the Items tab.
 */
export const ATTRIBUTES_CSS = `
  .at-grid { grid-template-columns:440px minmax(0,1fr); grid-template-rows:minmax(0,1fr); }
  .at-level { flex:none; flex-direction:row; align-items:center; flex-wrap:wrap; gap:4px 14px; padding:9px 12px; }
  .at-level b { color:#f3fbff; font-size:18px; }
  .at-exp { flex:1 1 60px; height:9px; overflow:hidden; border-radius:5px; background:rgba(0,0,0,.5); }
  .at-exp div { width:0; height:100%; border-radius:5px; background:linear-gradient(90deg,#00b8d4,#00e5ff); transition:width .9s cubic-bezier(.22,.8,.3,1); }
  .at-core.at-free, .at-core.at-free b { color:#ffd700; }
  .at-tiles { display:grid; grid-template-columns:repeat(3,minmax(0,1fr)); gap:7px; }
  .at-tile { min-width:0; padding:5px 10px 6px; border:1px solid rgba(0,229,255,.18); border-radius:6px; background:rgba(0,0,0,.18); }
  .at-tile-top { display:flex; align-items:center; gap:8px; }
  .at-tile-top span { flex:1; color:var(--text-secondary); font-size:14px; font-weight:700; letter-spacing:.06em; }
  .at-tile-top b { color:#f3fbff; font-size:22px; line-height:1.15; }
  .at-tile small { color:#9fc4d0; font-size:13.5px; }
  .at-plus { width:22px; height:22px; padding:0; display:grid; place-items:center; border-color:rgba(255,215,0,.6); background:rgba(255,215,0,.12); color:#ffd700; font-size:17px; line-height:1; }
  .at-plus:hover { border-color:#ffd700; background:rgba(255,215,0,.28); color:#fff; }
  .at-combat { flex:1 1 0; min-height:0; display:flex; flex-direction:column; }
  .at-row { flex:1 0 auto; min-height:42px; display:grid; grid-template-columns:minmax(0,1fr) auto; align-items:center; column-gap:12px; border-top:1px dashed rgba(255,255,255,.12); }
  .at-row:first-child { border-top:0; }
  .at-row-name b { color:#f3fbff; letter-spacing:.03em; }
  .at-row-name span { color:var(--text-secondary); }
  .at-why { color:#9fc4d0; font-size:13.5px; line-height:1.25; }
  .at-why i { color:#e0f7fa; font-style:normal; }
  .at-total { color:#f3fbff; font-size:22px; font-weight:700; }
  .at-top { flex:0 1 auto; min-height:0; max-height:46%; display:flex; gap:8px; }
  .at-top > .ov-card { flex:1 1 0; }
  .at-top > .at-skills.at-many { flex-grow:2; }
  .at-two { display:grid; grid-template-columns:repeat(2,minmax(0,1fr)); gap:0 20px; align-content:start; }
  .at-two > .tk-entry:nth-child(2) { border-top:0; }
  .at-columns { display:grid; grid-template-columns:repeat(2,minmax(0,1fr)); gap:0 24px; }
  .at-columns .tk-entry { padding-bottom:9px; }
  .at-columns:first-child > div > .tk-entry:first-child { border-top:0; }
  .at-group { padding:2px 0 5px; color:var(--text-secondary); overflow-wrap:anywhere; }
  .at-group b { margin-right:10px; color:#f3fbff; font-size:17px; }
  @container panel (max-width:950px) {
    .at-grid { grid-template-columns:minmax(0,1fr); grid-template-rows:none; flex:none; }
    .at-columns { grid-template-columns:minmax(0,1fr); }
  }
`;

const AT_ATTRIBUTES: Array<[string, string, string]> = [
  ['STR', 'Strength', 'сила'], ['AGI', 'Agility', 'ловкость'], ['CON', 'Constitution', 'телосложение'],
  ['INT', 'Intelligence', 'интеллект'], ['WIS', 'Wisdom', 'мудрость'], ['CHA', 'Charisma', 'харизма'],
];

function atLevel(main: MutableRecord): HTMLElement {
  const card = tkCard('at-level');
  const exp = ovNum(main, 'Exp');
  const core = ovNum(main, 'Core-points') ?? 0;
  const track = ovEl('div', 'at-exp');
  const fill = ovEl('div');
  ovFillAttrs(fill, 'exp', 'w', ovPct(exp, 1000));
  track.appendChild(fill);
  const coreBox = ovEl('span', 'at-core' + (core > 0 ? ' at-free' : ''), 'CORE ');
  coreBox.title = 'Свободные очки атрибутов';
  coreBox.appendChild(ovEl('b', '', ovShown(core)));
  card.append(ovEl('b', '', 'LVL ' + ovShown(ovNum(main, 'Level'))), track, ovEl('span', 'ov-muted', 'EXP ' + ovShown(exp) + ' / 1000'), ovEl('span', 'ov-sep'), coreBox);
  return card;
}

function atAttributes(main: MutableRecord, hooks: TabHooks): HTMLElement {
  const core = ovNum(main, 'Core-points') ?? 0;
  const tiles = ovEl('div', 'at-tiles');
  for (const [label, field, word] of AT_ATTRIBUTES) {
    const tile = ovEl('div', 'at-tile');
    const top = ovEl('div', 'at-tile-top');
    top.append(ovEl('span', '', label), ovEl('b', '', ovShown(ovNum(main, field))));
    if (core >= 1 && CORE_POINT_ATTRIBUTES.includes(field as CorePointAttribute)) {
      const plus = tkButton('+', hooks.mutationDisabled, () => hooks.intent({ type: 'attribute.spend', owner: { kind: 'player' }, attribute: field as CorePointAttribute }));
      plus.classList.add('at-plus');
      plus.title = 'Потратить одно свободное очко: ' + label + ' +1';
      top.appendChild(plus);
    }
    tile.append(top, ovEl('small', '', word));
    tiles.appendChild(tile);
  }
  const card = tkCard('', tkHead('Атрибуты', core > 0 ? 'свободных очков: ' + ovShown(core) : ''), tiles);
  card.style.flex = 'none';
  return card;
}

const atHalf = (value: number): string => String(value).replace('.', ',');

/** Every derived stat with the parts it is made of, by the same formulas the engine uses. */
function atCombat(main: MutableRecord): HTMLElement {
  const n = (field: string): number => ovNum(main, field) ?? 0;
  const level = n('Level'), str = n('Strength'), agi = n('Agility'), con = n('Constitution'), int = n('Intelligence'), wis = n('Wisdom');
  const rules = derivedStats(main);
  const worn = equipmentDerivedBonus(main);
  const effects = effectStatBonus(main);
  const rows: Array<{ stat: DerivedStat; label: string; word: string; parts: Array<[number, string]>; third?: boolean; gear?: string }> = [
    { stat: 'Hp_max', label: 'HP', word: 'здоровье', parts: [[20, 'база'], [con * 3, 'CON×3'], [level * 6, 'LVL×6']] },
    { stat: 'Mp_max', label: 'MP', word: 'мана', parts: [[50, 'база'], [int * 4, 'INT×4'], [wis * 2, 'WIS×2'], [level * 5, 'LVL×5']], third: true },
    { stat: 'Sta_max', label: 'ST', word: 'выносливость', parts: [[50, 'база'], [con * 3, 'CON×3'], [agi * 2, 'AGI×2'], [Math.floor(level * 5 / 3), 'LVL×5÷3']] },
    { stat: 'Physical_attack', label: 'P.ATK', word: 'физ. атака', parts: [[str * 2, 'STR×2'], [level * 2, 'LVL×2']], gear: 'оружие' },
    { stat: 'Physical_defense', label: 'P.DEF', word: 'физ. защита', parts: [[con / 2, 'CON÷2'], [level * 3, 'LVL×3']], gear: 'броня' },
    { stat: 'Magic_attack', label: 'M.ATK', word: 'маг. атака', parts: [[int * 2, 'INT×2'], [level * 2, 'LVL×2']], gear: 'оружие' },
    { stat: 'Magic_defense', label: 'M.DEF', word: 'маг. защита', parts: [[wis / 2, 'WIS÷2'], [level * 3, 'LVL×3']], gear: 'броня' },
    { stat: 'Magic_assist', label: 'M.AST', word: 'маг. поддержка', parts: [[wis * 1.5, 'WIS×1,5'], [int / 2, 'INT÷2'], [level * 1.5, 'LVL×1,5']] },
  ];
  const list = ovEl('div', 'at-combat');
  for (const row of rows) {
    const stored = ovNum(main, row.stat);
    const why = ovEl('div', 'at-why');
    const add = (value: number, name: string): void => {
      if (why.childNodes.length) why.append(value < 0 ? ' − ' : ' + ');
      why.append(ovEl('i', '', atHalf(why.childNodes.length ? Math.abs(value) : value)), ' ' + name);
    };
    for (const [value, name] of row.parts) add(value, name);
    if (row.third) { why.prepend('('); why.append(') ÷ 3'); }
    if (worn[row.stat]) add(worn[row.stat], row.gear ?? 'вещи');
    if (effects[row.stat]) add(effects[row.stat], 'эффекты');
    // Anything the formula does not know about: a bonus written by hand.
    const rest = stored === null ? 0 : stored - rules[row.stat] - effects[row.stat];
    if (rest) add(rest, 'ещё');
    const name = ovEl('div', 'at-row-name');
    name.append(ovEl('b', '', row.label), ovEl('span', '', ' ' + row.word));
    const left = ovEl('div');
    left.style.minWidth = '0';
    left.append(name, why);
    const line = ovEl('div', 'at-row');
    line.append(left, ovEl('span', 'at-total', ovShown(stored)));
    list.appendChild(line);
  }
  return tkCard('tk-grow', tkHead('Боевые', 'из чего складывается'), list);
}

function atList(title: string, className: string, entries: TkEntry[], emptyText: string, hooks: TabHooks): HTMLElement {
  if (!entries.length) return tkCard(className, tkHead(title + ' · 0', emptyText));
  const list = ovEl('div', 'tk-scroll' + (entries.length > 2 && className.includes('at-skills') ? ' at-two' : ''));
  list.style.flex = '0 1 auto';
  list.dataset.scrollKey = 'at:' + title;
  for (const entry of entries) list.appendChild(tkEntry(entry, hooks));
  tkFitLines(list, [5, 4, 3, 2]);
  return tkCard(className + (entries.length > 2 ? ' at-many' : ''), tkHead(title + ' · ' + entries.length), list);
}

interface AtBuffGroup { name: string; shared: string; entries: TkEntry[] }

/** Buffs whose keys start with the same word ("Отвар_…") read as one group. */
function atBuffGroups(buffs: Array<[string, MutableRecord]>): AtBuffGroup[] {
  const byPrefix = new Map<string, Array<[string, MutableRecord]>>();
  for (const entry of buffs) {
    const prefix = entry[0].includes('_') ? entry[0].split('_')[0] : '';
    const group = prefix && buffs.filter(([key]) => key.startsWith(prefix + '_')).length > 1 ? prefix : '';
    byPrefix.set(group, [...(byPrefix.get(group) ?? []), entry]);
  }
  return [...byPrefix.entries()].map(([name, items]) => {
    const first = name ? new Set(items.map(([, item]) => (/^[^.]*\.\s+/.exec(tkDesc(item)) ?? [''])[0])) : new Set<string>();
    const shared = first.size === 1 ? [...first][0] : '';
    return {
      name,
      shared: shared.trim(),
      entries: items.map(([key, item]) => {
        const own = statusText(item.Name, '').trim() || key.slice(name ? name.length + 1 : 0).replace(/_+/g, ' ').trim();
        return { name: own.slice(0, 1).toUpperCase() + own.slice(1), desc: tkDesc(item).slice(shared.length), value: item, path: ['Mainchar', 'Buffs', key] };
      }),
    };
  });
}

function atEffects(main: MutableRecord, hooks: TabHooks): HTMLElement {
  const loose: TkEntry[] = [
    ...tkActive(main.Conditions).map(([key, item]) => ({ name: statusText(item.State, key), desc: statusText(item.Cause, ''), meta: ['состояние', tkSeverity(item)].filter(Boolean).join(' · '), value: item, path: ['Mainchar', 'Conditions', key] })),
    ...tkRecords(main.Ailments).map(([key, item]) => ({ name: tkTitle(key, item), desc: tkDesc(item), meta: 'недуг', value: item, path: ['Mainchar', 'Ailments', key] })),
  ];
  const groups = atBuffGroups(tkRecords(main.Buffs));
  const total = loose.length + groups.reduce((sum, group) => sum + group.entries.length, 0);
  if (!total) return tkCard('', tkHead('Эффекты · 0', 'ни состояний, ни недугов, ни баффов'));
  const body = ovEl('div', 'tk-scroll');
  body.dataset.scrollKey = 'at:effects';
  const block = (entries: TkEntry[]): HTMLElement => {
    const columns = ovEl('div', entries.length > 1 ? 'at-columns' : '');
    const half = Math.ceil(entries.length / 2);
    for (const part of entries.length > 1 ? [entries.slice(0, half), entries.slice(half)] : [entries]) {
      const column = ovEl('div', 'tk-fit-col');
      for (const entry of part) column.appendChild(tkEntry(entry, hooks));
      columns.appendChild(column);
    }
    return columns;
  };
  const plain = groups.find(group => !group.name);
  if (loose.length || plain) body.appendChild(block([...loose, ...(plain?.entries ?? [])]));
  for (const group of groups) {
    if (!group.name) continue;
    const head = ovEl('div', 'at-group');
    head.append(ovEl('b', '', group.name + ' ×' + group.entries.length), group.shared);
    body.append(head, block(group.entries));
  }
  tkFitLines(body, [99, 8, 7, 6, 5, 4, 3, 2]);
  return tkCard('tk-grow', tkHead('Эффекты · ' + total, 'клик — весь текст, правка, удаление'), body);
}

export function renderAttributesTab(tab: HTMLElement, hooks: TabHooks): void {
  const main = hooks.state.Mainchar as unknown as MutableRecord;
  const left = ovEl('div', 'ov-col');
  left.append(atLevel(main), atAttributes(main, hooks), atCombat(main));

  // 1.9: talents are skills with Passive: true; they keep their own list.
  const skills = tkRecords(main.Skills).filter(([, item]) => item.Passive !== true).map(([key, item]): TkEntry => {
    const tier = statusText(item.Tier, '').trim();
    const cost = statusText(item.Cost, '').trim();
    return { name: tkTitle(key, item), desc: tkDesc(item), meta: [tier && (/^\d+$/.test(tier) ? 'Tier ' + tier : tier), /^[—–-]*$/.test(cost) ? '' : cost].filter(Boolean).join(' · '), value: item, path: ['Mainchar', 'Skills', key] };
  });
  const talents = [
    ...tkRecords(main.Skills).filter(([, item]) => item.Passive === true).map(([key, item]): TkEntry => ({ name: tkTitle(key, item), desc: tkDesc(item), value: item, path: ['Mainchar', 'Skills', key] })),
    ...tkRecords(main.Talents).map(([key, item]): TkEntry => ({ name: tkTitle(key, item), desc: tkDesc(item), value: item, path: ['Mainchar', 'Talents', key] })),
  ];
  const top = ovEl('div', 'at-top');
  top.append(atList('Навыки', 'at-skills', skills, 'навыков пока нет', hooks), atList('Таланты', '', talents, 'талантов пока нет', hooks));
  const right = ovEl('div', 'ov-col');
  right.append(top, atEffects(main, hooks));

  const grid = ovEl('div', 'tk-fill at-grid');
  grid.append(left, right);
  tab.replaceChildren(grid);
  ovAnimateFills(tab);
}
