import type { MutableRecord } from '../shared/state-schema.js';
import { attributeValue } from '../shared/domain/equipment-rules.js';
import { asRecord, isRecord } from '../shared/domain/value-utils.js';
import { familiarDisplayName, statusText } from './statusmenu-model.js';
import { ovAnimateFills, ovBar, ovEl, ovFillAttrs, ovGet, ovNeedPct, ovNum, ovPct, ovShown, ovStr, ovVessel, type OvVesselKind } from './statusmenu-overview.js';
import { tkActive, tkCard, tkDesc, tkEntry, tkFitLines, tkHead, tkRecords, tkSeverity, tkTitle, type TabHooks, type TkEntry } from './statusmenu-tabkit.js';

/**
 * Familiars tab, layout A1: a card for every familiar on top, one familiar on
 * the whole screen below. Their clothes and belongings are on Wardrobe and
 * Items, which follow the familiar picked here.
 */
export const FAMILIARS_CSS = `
  /* As tall as its content: both columns end on one line, nothing is blown up to reach the bottom. */
  .fm-grid { flex:0 1 auto; min-height:0; grid-template-columns:278px minmax(0,1fr); grid-template-rows:auto minmax(0,1fr); }
  .fm-grid.fm-solo { grid-template-rows:minmax(0,1fr); }
  .fm-pick { grid-column:1/-1; display:grid; grid-template-columns:repeat(auto-fit,minmax(215px,1fr)); gap:8px; min-width:0; }
  .fm-card { min-width:0; display:flex; align-items:center; gap:11px; padding:7px 12px; border:1px solid var(--border-color); border-radius:8px; background:var(--background-card); color:var(--text-primary); font:inherit; text-align:left; cursor:pointer; }
  .fm-card:hover { border-color:var(--accent-primary); }
  .fm-card.active { border-color:var(--accent-primary); background:rgba(0,229,255,.2); cursor:default; }
  .fm-card.away { opacity:.62; }
  .fm-card.away.active { opacity:1; }
  .fm-card .ov-face { width:40px; height:40px; }
  .fm-card-text { flex:1; min-width:0; display:flex; flex-direction:column; gap:3px; overflow-wrap:anywhere; }
  .fm-card-top { display:flex; flex-wrap:wrap; align-items:center; gap:2px 8px; min-width:0; }
  .fm-card-top b { flex:1 1 auto; min-width:0; max-width:100%; line-height:1.2; color:#f3fbff; font-size:16.5px; }
  .fm-card-where { color:var(--text-secondary); font-size:14px; line-height:1.2; }
  .fm-side { min-height:0; }
  .fm-portrait { flex:1 1 350px; min-height:200px; position:relative; overflow:hidden; border:1px solid var(--border-color); border-radius:8px; background:rgba(0,20,40,.45); }
  .fm-portrait img { position:absolute; inset:0; width:100%; height:100%; max-height:none; aspect-ratio:auto; object-fit:cover; object-position:50% 15%; border:0; border-radius:0; cursor:zoom-in; }
  .fm-portrait .fm-portrait-letter { position:absolute; inset:0; width:auto; height:auto; aspect-ratio:auto; border:0; border-radius:0; background:transparent; display:grid; place-items:center; color:rgba(129,212,250,.35); font-size:84px; font-weight:700; }
  .fm-portrait .img-edit-btn { opacity:0; transition:opacity .15s; }
  .fm-portrait:hover .img-edit-btn, .fm-portrait .img-edit-btn:focus-visible, .fm-portrait.fm-empty .img-edit-btn { opacity:1; }
  .fm-pairs { display:flex; flex-direction:column; }
  .fm-pair { display:flex; justify-content:space-between; gap:10px; padding:3px 0; border-top:1px dashed rgba(255,255,255,.1); font-size:15px; }
  .fm-pair:first-child { border-top:0; }
  .fm-pair span { flex:none; color:var(--text-secondary); }
  .fm-pair b { min-width:0; color:#f3fbff; text-align:right; overflow-wrap:anywhere; }
  .fm-pair.fm-lock b { color:#9aaab2; font-weight:400; font-style:italic; }
  .fm-head { flex:none; flex-direction:row; align-items:center; gap:16px; padding:8px 12px; }
  .fm-head > b { flex:none; color:#f3fbff; font-size:19px; }
  .fm-head > b { max-width:34%; line-height:1.2; overflow-wrap:anywhere; }
  .fm-head > span { flex:1; min-width:0; overflow-wrap:anywhere; color:var(--text-secondary); font-size:15.5px; }
  .fm-flag { flex:none; display:inline-flex; align-items:center; gap:6px; cursor:pointer; }
  .fm-flag input { width:17px; height:17px; margin:0; accent-color:#00e5ff; cursor:inherit; }
  .fm-two { flex:none; display:grid; gap:8px; }
  .fm-kit-card { flex:1 1 auto; min-height:150px; }
  .fm-kit-card .tk-scroll { flex:0 1 auto; }
  .fm-body-cols { flex:1; display:grid; grid-template-columns:minmax(0,1.15fr) minmax(0,1fr); gap:0 26px; align-items:center; }
  .fm-bars { display:flex; flex-direction:column; gap:13px; }
  .fm-bars .ov-bar { grid-template-columns:26px minmax(0,1fr) minmax(74px,auto); font-size:15px; }
  .fm-bars .ov-bar-track { height:9px; border-radius:5px; }
  .fm-bars .ov-bar-val { font-size:14.5px; }
  .fm-needs { display:flex; flex-direction:column; gap:7px; }
  .fm-need { display:grid; grid-template-columns:18px 106px minmax(0,1fr) 30px; align-items:center; gap:7px; font-size:15px; }
  .fm-need > span:nth-child(2) { color:var(--text-secondary); }
  .fm-need b, .fm-axis b { color:#f3fbff; text-align:right; }
  .fm-nums { display:grid; grid-template-columns:repeat(6,minmax(0,1fr)); text-align:center; }
  .fm-nums.fm-five { grid-template-columns:repeat(5,minmax(0,1fr)); padding-top:7px; border-top:1px dashed rgba(255,255,255,.12); }
  .fm-nums span { display:block; color:var(--text-secondary); font-size:13.5px; font-weight:700; letter-spacing:.03em; }
  .fm-nums b { color:#f3fbff; font-size:19px; line-height:1.2; }
  .fm-axes { display:flex; flex-direction:column; gap:7px; }
  .fm-axis { display:grid; grid-template-columns:120px minmax(0,1fr) 32px; align-items:center; gap:10px; font-size:15.5px; }
  .fm-axis > span:first-child { color:var(--text-secondary); }
  .fm-track { position:relative; height:7px; overflow:hidden; border-radius:4px; background:rgba(0,0,0,.5); }
  .fm-track > div { position:absolute; top:0; bottom:0; left:0; width:0; border-radius:4px; transition:width .9s cubic-bezier(.22,.8,.3,1); }
  .fm-track.fm-mid::after { content:''; position:absolute; top:0; bottom:0; left:50%; width:1px; background:rgba(129,212,250,.7); }
  .fm-track.fm-mid > div { left:50%; border-radius:0 4px 4px 0; }
  .fm-track.fm-mid > div.fm-minus { left:auto; right:50%; border-radius:4px 0 0 4px; }
  .fm-last { overflow-wrap:anywhere; padding-top:6px; border-top:1px dashed rgba(255,255,255,.12); font-size:15px; }
  .fm-last span { color:var(--text-secondary); }
  .fm-kit { display:grid; grid-template-columns:repeat(3,minmax(0,1fr)); gap:0 22px; align-content:start; }
  .fm-kit > .tk-entry:nth-child(-n+3) { border-top:0; }
  @container panel (max-width:1120px) {
    .fm-grid { grid-template-columns:240px minmax(0,1fr); }
    .fm-body-cols { grid-template-columns:minmax(0,1fr); gap:10px; }
    .fm-bars { gap:7px; }
  }
  @container panel (max-width:950px) {
    .fm-grid { grid-template-columns:minmax(0,1fr); grid-template-rows:none!important; flex:none; }
    .fm-side { display:grid; grid-template-columns:220px minmax(0,1fr); }
    .fm-portrait { min-height:280px; }
    .fm-two { grid-template-columns:minmax(0,1fr)!important; }
    .fm-kit { grid-template-columns:minmax(0,1fr); }
  }
`;

const FM_STATUS: Record<string, string> = {
  'Apprentice Familiar': 'договор ученичества', 'Official Familiar': 'официальный фамильяр', 'Non-Familiar': 'без договора',
};

export interface FmMember { id: string; name: string; member: MutableRecord; present: boolean }

/** Present ones first, otherwise the order of the state. */
export function fmMembers(familiar: unknown): FmMember[] {
  return Object.entries(asRecord(familiar))
    .filter(([, value]) => isRecord(value))
    .map(([id, value]) => ({ id, name: familiarDisplayName(value, id), member: value as MutableRecord, present: ovGet(value, 'Is_present') === true }))
    .sort((a, b) => Number(b.present) - Number(a.present));
}

function fmWhere(item: FmMember): string {
  const location = ovStr(item.member, 'Location');
  return location && location !== 'Unspecified' ? location : item.present ? 'рядом' : 'неизвестно где';
}

function fmPicker(members: FmMember[], selected: FmMember, hooks: TabHooks): HTMLElement {
  const row = ovEl('div', 'fm-pick');
  for (const item of members) {
    const card = ovEl('button', 'fm-card' + (item === selected ? ' active' : '') + (item.present ? '' : ' away'));
    card.type = 'button';
    const face = ovEl('div', 'ov-face', item.name.slice(0, 1).toUpperCase());
    const src = hooks.imageFor('Familiar.' + item.id + '.Image');
    if (src) {
      const image = ovEl('img');
      image.src = src;
      image.alt = '';
      image.style.cursor = 'inherit';
      face.appendChild(image);
    }
    const text = ovEl('div', 'fm-card-text');
    const top = ovEl('div', 'fm-card-top');
    top.appendChild(ovEl('b', '', item.name));
    if (ovGet(item.member, 'Is_in_battle_team') === true) top.appendChild(ovEl('span', 'tk-tag tk-warn', 'в бою'));
    const where = ovEl('div', 'fm-card-where', fmWhere(item));
    const track = ovEl('div', 'ov-bar-track');
    const fill = ovEl('div', 'ov-bar-fill bar-red');
    const hp = ovNum(item.member, 'Hp_curr'), hpMax = ovNum(item.member, 'Hp_max');
    ovFillAttrs(fill, 'fmpick:' + item.id, 'w', ovPct(hp, hpMax));
    track.title = 'HP ' + ovShown(hp) + ' / ' + ovShown(hpMax);
    track.appendChild(fill);
    text.append(top, where, track);
    card.append(face, text);
    card.addEventListener('click', () => { if (item !== selected) hooks.selectOwner('familiar:' + item.id); });
    row.appendChild(card);
  }
  return row;
}

function fmPortrait(item: FmMember, hooks: TabHooks): HTMLElement {
  const path = 'Familiar.' + item.id + '.Image';
  const src = hooks.imageFor(path);
  const box = ovEl('div', 'fm-portrait img-wrapper' + (src ? '' : ' fm-empty'));
  if (!src) box.appendChild(ovEl('div', 'fm-portrait-letter ff25-avatar-placeholder', item.name.slice(0, 1).toUpperCase()));
  const image = ovEl('img', 'ff25-avatar-image');
  image.dataset.bindImg = path;
  image.alt = '';
  if (src) image.src = src;
  image.style.display = src ? 'block' : 'none';
  const edit = ovEl('div', 'img-edit-btn', '✎');
  edit.title = 'Сменить портрет';
  edit.setAttribute('data-save-root', 'Familiar');
  edit.setAttribute('data-save-leaf', 'Image');
  edit.dataset.ffmvuFamiliarId = item.id;
  box.append(image, edit);
  return box;
}

function fmPersonal(item: FmMember, hooks: TabHooks): HTMLElement {
  const member = item.member;
  const pairs = ovEl('div', 'fm-pairs');
  const add = (label: string, value: string, locked = false): void => {
    if (!value) return;
    const row = ovEl('div', 'fm-pair' + (locked ? ' fm-lock' : ''));
    row.append(ovEl('span', '', label), ovEl('b', '', value));
    pairs.appendChild(row);
  };
  for (const [label, field] of [['Пол', 'Gender'], ['Рост', 'Height'], ['Грудь', 'Cup_Size'], ['Фигура', 'Body_Measurements'], ['Волосы', 'CurrentHairstyle'], ['Близость, раз', 'Sex_count'], ['Lewdness', 'Lewdness'], ['Control', 'Control_desire'], ['M-level', 'M_level']]) {
    add(label, ovStr(member, field));
  }
  // 1.9: the gate is the familiar's Bond towards the player (Affection was merged into it).
  const relation = fmRelation(hooks.state, [item.id, statusText(member.ID, item.id)]);
  const open = ((relation ? ovNum(relation, 'Bond') : null) ?? ovNum(member, 'Affection') ?? 0) >= 90;
  const secret = ovStr(member, 'Secret');
  add('Секрет', open ? secret : 'с 90 доверия', !open);
  const card = tkCard('', tkHead('Личное'), pairs);
  card.style.flex = 'none';
  return card;
}

function fmFlag(label: string, field: 'Is_present' | 'Is_in_battle_team', item: FmMember, hooks: TabHooks): HTMLElement {
  const box = ovEl('label', 'fm-flag');
  const input = ovEl('input');
  input.type = 'checkbox';
  input.checked = ovGet(item.member, field) === true;
  input.disabled = hooks.mutationDisabled;
  input.addEventListener('change', () => hooks.intent({ type: 'familiar.flag.set', familiarId: item.id, field, value: input.checked }));
  box.append(input, label);
  return box;
}

function fmHeader(item: FmMember, solo: boolean, hooks: TabHooks): HTMLElement {
  const { member } = item;
  const status = ovStr(member, 'Familiar_Status');
  const age = ovStr(member, 'Age');
  const core = attributeValue(member, 'Core-points');
  const line = [
    ovStr(member, 'Race'), ovStr(member, 'Occupation').toLowerCase(), age,
    'LVL\u00a0' + ovShown(ovNum(member, 'Level')), 'EXP\u00a0' + ovShown(ovNum(member, 'Exp')) + '\u00a0/\u00a01000', core === null ? '' : 'CORE\u00a0' + ovShown(core),
    FM_STATUS[status] ?? status, solo ? fmWhere(item) : '',
  ].filter(Boolean).join(' · ');
  const card = tkCard('fm-head');
  if (solo) card.appendChild(ovEl('b', '', item.name));
  card.append(ovEl('span', '', line), fmFlag('рядом', 'Is_present', item, hooks), fmFlag('в бою', 'Is_in_battle_team', item, hooks));
  return card;
}

function fmBody(item: FmMember): HTMLElement {
  const { id, member } = item;
  const bars = ovEl('div', 'fm-bars');
  bars.append(
    ovBar('HP', 'bar-red', 'fm:' + id + ':hp', ovNum(member, 'Hp_curr'), ovNum(member, 'Hp_max')),
    ovBar('MP', 'bar-blue', 'fm:' + id + ':mp', ovNum(member, 'Mp_curr'), ovNum(member, 'Mp_max')),
    ovBar('ST', 'bar-green', 'fm:' + id + ':st', ovNum(member, 'Sta_curr'), ovNum(member, 'Sta_max')),
  );
  const needs = ovEl('div', 'fm-needs');
  const specs: Array<[OvVesselKind, string, string, string]> = [
    ['bladder', 'Bladder', 'Пузырь', '#f4d66e,#d9aa31'], ['thirst', 'Thirst', 'Жажда', '#82b1ff,#4272f5'],
    ['hunger', 'Hunger', 'Голод', '#ffe082,#fab025'], ['arousal', 'Arousal', 'Возбуждение', '#ff80ab,#fc8bd5'],
  ];
  for (const [kind, field, label, colors] of specs) {
    const value = ovNum(member, 'Physiology.' + field);
    const row = ovEl('div', 'fm-need');
    const track = ovEl('div', 'fm-track');
    const fill = ovEl('div');
    fill.style.background = 'linear-gradient(90deg,' + colors + ')';
    ovFillAttrs(fill, 'fm:' + id + ':bar:' + kind, 'w', ovNeedPct(value));
    track.appendChild(fill);
    row.append(ovVessel(kind, 'fm:' + id + ':' + kind, ovNeedPct(value), true), ovEl('span', '', label), track, ovEl('b', '', value === null ? '—' : value.toFixed(1)));
    needs.appendChild(row);
  }
  const cols = ovEl('div', 'fm-body-cols');
  cols.append(bars, needs);
  return tkCard('', tkHead('Тело'), cols);
}

function fmNumbers(member: MutableRecord): HTMLElement {
  const block = (className: string, fields: Array<[string, string]>): HTMLElement => {
    const box = ovEl('div', 'fm-nums' + className);
    for (const [label, field] of fields) {
      const cell = ovEl('div');
      cell.append(ovEl('span', '', label), ovEl('b', '', ovShown(attributeValue(member, field))));
      box.appendChild(cell);
    }
    return box;
  };
  return tkCard('', tkHead('Характеристики'),
    block('', [['STR', 'Strength'], ['AGI', 'Agility'], ['CON', 'Constitution'], ['INT', 'Intelligence'], ['WIS', 'Wisdom'], ['CHA', 'Charisma']]),
    block(' fm-five', [['P.ATK', 'Physical_attack'], ['P.DEF', 'Physical_defense'], ['M.ATK', 'Magic_attack'], ['M.DEF', 'Magic_defense'], ['M.AST', 'Magic_assist']]));
}

/** The relationship between the player and one actor, whichever side it is stored on. */
export function fmRelation(state: TabHooks['state'], actorIds: readonly string[]): MutableRecord | null {
  for (const raw of Object.values(asRecord(asRecord(state.Narrative).Relationships))) {
    if (!isRecord(raw)) continue;
    const pair = [String(raw.A ?? ''), String(raw.B ?? '')];
    if (pair.includes('player') && pair.some(id => actorIds.includes(id))) return raw;
  }
  return null;
}

export function fmAxis(label: string, key: string, value: number | null, color: string, centred = false): HTMLElement {
  const row = ovEl('div', 'fm-axis');
  const track = ovEl('div', 'fm-track' + (centred ? ' fm-mid' : ''));
  const fill = ovEl('div', centred && (value ?? 0) < 0 ? 'fm-minus' : '');
  fill.style.background = centred && (value ?? 0) < 0 ? '#ff8a80' : color;
  ovFillAttrs(fill, key, 'w', centred ? Math.abs(value ?? 0) / 2 : value ?? 0);
  track.appendChild(fill);
  row.append(ovEl('span', '', label), track, ovEl('b', '', ovShown(value)));
  return row;
}

export const FM_AXES: Array<[string, string, string, boolean]> = [
  ['Доверие', 'Bond', '#69f0ae', true], ['Влечение', 'Sparks', '#ff80ab', false], ['Обида', 'Grudge', '#ffab40', false], ['Страх', 'Fear', '#b39ddb', false],
];

function fmAttitude(item: FmMember, hooks: TabHooks): HTMLElement {
  const relation = fmRelation(hooks.state, [item.id, statusText(item.member.ID, item.id)]);
  const axes = ovEl('div', 'fm-axes');
  if (relation) for (const [label, field, color, centred] of FM_AXES) axes.appendChild(fmAxis(label, 'fm:' + item.id + ':' + field, ovNum(relation, field) ?? 0, color, centred));
  const card = tkCard('', tkHead('Отношение к герою'), axes);
  const dynamic = relation ? ovStr(relation, 'Dynamic') : '';
  if (dynamic) card.appendChild(ovEl('div', 'fm-last', dynamic));
  return card;
}

function fmMood(item: FmMember, hooks: TabHooks): HTMLElement {
  const { id, member } = item;
  const at = (domain: string, key: string): string[] => ['Familiar', id, domain, key];
  const entries: TkEntry[] = [
    ...tkActive(member.MentalStates).map(([key, entry]) => ({ name: statusText(entry.State, key), desc: statusText(entry.Cause, ''), meta: tkSeverity(entry), value: entry, path: at('MentalStates', key) })),
    ...tkActive(member.InnerThreads).map(([key, entry]) => ({ name: statusText(entry.Subject, key), desc: [statusText(entry.Stance, ''), statusText(entry.Tension, '')].filter(Boolean).join('; '), meta: 'внутри', value: entry, path: at('InnerThreads', key) })),
    ...tkActive(member.Conditions).map(([key, entry]) => ({ name: statusText(entry.State, key), desc: statusText(entry.Cause, ''), meta: ['тело', tkSeverity(entry)].filter(Boolean).join(' · '), value: entry, path: at('Conditions', key) })),
  ];
  if (!entries.length) return tkCard('', tkHead('Настрой и состояние'), ovEl('div', 'tk-none', 'Ничего особенного.'));
  const list = ovEl('div', 'tk-scroll');
  list.dataset.scrollKey = 'fm:mood:' + id;
  for (const entry of entries) list.appendChild(tkEntry(entry, hooks));
  tkFitLines(list, [99, 3, 2, 1]);
  return tkCard('', tkHead('Настрой и состояние · ' + entries.length), list);
}

function fmKit(item: FmMember, hooks: TabHooks): HTMLElement {
  const { id, member } = item;
  const entries: TkEntry[] = [];
  for (const [domain, label] of [['Skills', ''], ['Spells', 'заклинание'], ['Talents', 'талант'], ['Buffs', 'эффект'], ['Ailments', 'недуг']]) {
    for (const [key, entry] of tkRecords(member[domain])) {
      // 1.9: a talent is a skill with Passive: true.
      const kind = domain === 'Skills' && entry.Passive === true ? 'талант' : label;
      const tier = statusText(entry.Tier, '').trim();
      const cost = statusText(entry.Cost, '').trim();
      entries.push({
        name: tkTitle(key, entry), desc: tkDesc(entry), value: entry, path: ['Familiar', id, domain, key],
        meta: [kind, tier && (/^\d+$/.test(tier) ? 'Tier ' + tier : tier), /^[—–-]*$/.test(cost) ? '' : cost].filter(Boolean).join(' · '),
      });
    }
  }
  if (!entries.length) {
    const empty = tkCard('', tkHead('Навыки, таланты, эффекты · 0', 'пока нет'));
    empty.style.flex = '1 0 auto';
    return empty;
  }
  const list = ovEl('div', 'tk-scroll fm-kit');
  list.dataset.scrollKey = 'fm:kit:' + id;
  for (const entry of entries) list.appendChild(tkEntry(entry, hooks));
  tkFitLines(list, [99, 4, 3, 2, 1]);
  return tkCard('fm-kit-card', tkHead('Навыки, таланты, эффекты · ' + entries.length), list);
}

export function renderFamiliarsTab(tab: HTMLElement, hooks: TabHooks): void {
  const members = fmMembers(hooks.state.Familiar);
  if (!members.length) {
    const empty = tkCard('', tkHead('Фамильяры · 0'), ovEl('div', 'tk-none', 'Фамильяров пока нет. Здесь появится карточка, когда персонаж станет фамильяром.'));
    empty.style.flex = 'none';
    tab.replaceChildren(empty);
    return;
  }
  const selected = members.find(item => 'familiar:' + item.id === hooks.ownerId) ?? members[0];
  const solo = members.length === 1;
  const grid = ovEl('div', 'tk-fill fm-grid' + (solo ? ' fm-solo' : ''));
  if (!solo) grid.appendChild(fmPicker(members, selected, hooks));

  const side = ovEl('div', 'ov-col fm-side');
  side.append(fmPortrait(selected, hooks), fmPersonal(selected, hooks));
  const main = ovEl('div', 'ov-col');
  const first = ovEl('div', 'fm-two');
  first.style.gridTemplateColumns = 'minmax(0,1.3fr) minmax(0,1fr)';
  first.append(fmBody(selected), fmNumbers(selected.member));
  const second = ovEl('div', 'fm-two');
  second.style.gridTemplateColumns = 'minmax(0,1fr) minmax(0,1.2fr)';
  second.append(fmAttitude(selected, hooks), fmMood(selected, hooks));
  main.append(fmHeader(selected, solo, hooks), first, second, fmKit(selected, hooks));
  grid.append(side, main);
  tab.replaceChildren(grid);
  ovAnimateFills(tab);
}
