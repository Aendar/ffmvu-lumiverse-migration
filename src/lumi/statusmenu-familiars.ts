import type { MutableRecord } from '../shared/state-schema.js';
import { attributeValue } from '../shared/domain/equipment-rules.js';
import { asRecord, isRecord } from '../shared/domain/value-utils.js';
import { familiarDisplayName, statusText } from './statusmenu-model.js';
import { OV_NEEDS, ovAnimateFills, ovBand, ovCapsule, ovEl, ovFillAttrs, ovGet, ovNeedPct, ovNum, ovPct, ovShown, ovStr, ovVessel } from './statusmenu-overview.js';
import { tkActive, tkCard, tkDesc, tkEntry, tkFitLines, tkHead, tkRecords, tkSeverity, tkTitle, type TabHooks, type TkEntry } from './statusmenu-tabkit.js';

/**
 * Familiars tab, layout A1: a card for every familiar on top, one familiar on
 * the whole screen below. Their clothes and belongings are on Wardrobe and
 * Items, which follow the familiar picked here.
 */
export const FAMILIARS_CSS = `
  .fm-grid { flex:1 0 auto; grid-template-columns:330px minmax(0,1fr); grid-template-rows:auto minmax(min-content,1fr); }
  .fm-grid.fm-solo { grid-template-rows:minmax(min-content,1fr); }
  .fm-pick { grid-column:1/-1; display:grid; grid-template-columns:repeat(auto-fit,minmax(250px,1fr)); gap:8px; min-width:0; }
  .fm-card { min-width:0; display:flex; align-items:center; gap:11px; padding:7px 12px; border:1px solid var(--border-color); border-radius:8px; background:var(--background-card); color:var(--text-primary); font:inherit; text-align:left; cursor:pointer; }
  .fm-card:hover { border-color:var(--accent-primary); }
  .fm-card.active { border-color:var(--accent-primary); background:rgba(0,229,255,.2); cursor:default; }
  .fm-card.away { opacity:.62; }
  .fm-card.away.active { opacity:1; }
  .fm-card .ov-face { width:44px; height:44px; font-size:17px; }
  .fm-card-text { flex:1; min-width:0; display:flex; flex-direction:column; gap:4px; line-height:1.25; overflow-wrap:anywhere; }
  .fm-card-top { display:flex; flex-wrap:wrap; align-items:center; gap:2px 8px; min-width:0; }
  .fm-card-top b { flex:1 1 auto; min-width:0; max-width:100%; color:#f3fbff; font-size:16.5px; }
  .fm-card-where { color:var(--text-secondary); font-size:14.5px; }
  .fm-portrait { flex:1 1 0; min-height:200px; position:relative; overflow:hidden; border:1px solid var(--border-color); border-radius:8px; background:rgba(0,20,40,.45); }
  .fm-portrait img { position:absolute; inset:0; width:100%; height:100%; max-height:none; aspect-ratio:auto; object-fit:cover; object-position:50% 15%; border:0; border-radius:0; cursor:zoom-in; }
  .fm-portrait .fm-portrait-letter { position:absolute; inset:0; width:auto; height:auto; aspect-ratio:auto; border:0; border-radius:0; background:transparent; display:grid; place-items:center; color:rgba(129,212,250,.35); font-size:84px; font-weight:700; }
  .fm-portrait .img-edit-btn { opacity:0; transition:opacity .15s; }
  .fm-portrait:hover .img-edit-btn, .fm-portrait .img-edit-btn:focus-visible, .fm-portrait.fm-empty .img-edit-btn { opacity:1; }
  .fm-pairs { display:flex; flex-direction:column; }
  .fm-pair { display:flex; justify-content:space-between; gap:14px; padding:5px 0; border-top:1px dashed rgba(255,255,255,.1); font-size:15px; line-height:1.3; }
  .fm-pair:first-child { border-top:0; }
  .fm-pair span { flex:none; color:var(--text-secondary); }
  .fm-pair b { min-width:0; color:#f3fbff; text-align:right; overflow-wrap:anywhere; }
  .fm-pair.fm-long b { font-weight:400; }
  .fm-pair.fm-lock b { color:#9aaab2; font-weight:400; font-style:italic; }
  .fm-main { display:flex; flex-direction:column; gap:8px; min-width:0; }
  .fm-head { flex:none; display:grid; grid-template-columns:minmax(0,1fr) auto; gap:3px 20px; align-items:start; padding:10px 14px; }
  .fm-head-text { min-width:0; overflow-wrap:anywhere; line-height:1.35; }
  .fm-head-text > b { display:block; color:#f3fbff; font-size:22px; line-height:1.2; }
  .fm-head-text span { color:var(--text-secondary); }
  .fm-flags { display:flex; gap:16px; padding-top:2px; }
  .fm-flag { flex:none; display:inline-flex; align-items:center; gap:7px; cursor:pointer; }
  .fm-flag input { width:18px; height:18px; margin:0; accent-color:#00e5ff; cursor:inherit; }
  .fm-two { flex:.6 0 auto; display:grid; gap:8px; }
  .fm-body { flex:1; display:grid; grid-template-columns:minmax(0,1fr) minmax(0,1.3fr); gap:8px 26px; }
  .fm-caps { display:grid; grid-template-columns:repeat(3,minmax(0,1fr)); gap:6px; }
  .fm-caps .ov-capsule { grid-template-columns:minmax(0,1fr); grid-template-rows:minmax(84px,1fr) auto auto; justify-items:center; row-gap:3px; text-align:center; }
  .fm-caps .ov-capsule-track { width:36px; height:100%; max-height:250px; align-self:center; border-radius:18px; }
  .fm-caps .ov-capsule-name { order:1; padding:0; font-size:14px; }
  .fm-caps .ov-capsule-num { order:2; }
  .fm-caps .ov-capsule-num, .fm-caps .ov-capsule-num small { font-size:16px; }
  .fm-caps .ov-capsule-num small { margin-top:1px; }
  .fm-needs { display:flex; flex-direction:column; }
  .fm-need { flex:1 1 36px; display:flex; align-items:center; gap:12px; border-top:1px dashed rgba(255,255,255,.1); }
  .fm-need:first-child { border-top:0; }
  .fm-need .ov-vessel { width:30px; height:30px; }
  .fm-need .ov-vessel-line { stroke-width:2.8; }
  .fm-need span { flex:1; min-width:0; color:var(--text-secondary); line-height:1.2; }
  .fm-need small { display:block; color:#cfe8f0; font-size:14.5px; }
  .fm-need b { min-width:34px; color:#f3fbff; font-size:18px; text-align:right; }
  .fm-level { flex:none; display:flex; flex-wrap:wrap; align-items:center; gap:4px 14px; }
  .fm-level b { color:#f3fbff; font-size:17px; }
  .fm-level .at-exp { flex:1 1 80px; }
  .fm-nums { flex:1 1 auto; display:grid; grid-auto-flow:column; grid-auto-columns:minmax(0,1fr); gap:6px; text-align:center; }
  .fm-nums > div { min-width:0; display:flex; flex-direction:column; justify-content:center; padding:4px 0; border:1px solid rgba(0,229,255,.18); border-radius:6px; background:rgba(0,0,0,.18); }
  .fm-nums span { display:block; color:var(--text-secondary); font-size:14px; font-weight:700; letter-spacing:.03em; }
  .fm-nums b { color:#f3fbff; font-size:21px; line-height:1.2; }
  .fm-axes { flex:1 1 auto; display:flex; flex-direction:column; justify-content:space-evenly; gap:5px; }
  .fm-axis { display:grid; grid-template-columns:122px minmax(0,1fr) 34px; align-items:center; gap:10px; }
  .fm-axis > span:first-child { color:var(--text-secondary); }
  .fm-axis b { color:#f3fbff; text-align:right; }
  .fm-track { position:relative; height:8px; overflow:hidden; border-radius:4px; background:rgba(0,0,0,.5); }
  .fm-track > div { position:absolute; top:0; bottom:0; left:0; width:0; border-radius:4px; transition:width .9s cubic-bezier(.22,.8,.3,1); }
  .fm-track.fm-mid::after { content:''; position:absolute; top:0; bottom:0; left:50%; width:1px; background:rgba(129,212,250,.7); }
  .fm-track.fm-mid > div { left:50%; border-radius:0 4px 4px 0; }
  .fm-track.fm-mid > div.fm-minus { left:auto; right:50%; border-radius:4px 0 0 4px; }
  .fm-bond { flex:1; display:flex; flex-direction:column; gap:8px; }
  .fm-said { display:flex; flex-direction:column; gap:6px; padding-top:7px; border-top:1px dashed rgba(255,255,255,.12); line-height:1.35; overflow-wrap:anywhere; }
  .fm-said span { color:var(--text-secondary); }
  .fm-wide .fm-bond { display:grid; grid-template-columns:repeat(2,minmax(0,1fr)); gap:8px 30px; }
  .fm-wide .fm-said { justify-content:center; padding-top:0; border-top:0; }
  .fm-kit-card { flex:2 1 0; min-height:150px; }
  .fm-kit > .tk-entry:nth-child(-n+3) { border-top:0; }
  .fm-kit { display:grid; grid-template-columns:repeat(3,minmax(0,1fr)); gap:0 22px; align-content:start; }
  @container panel (max-width:1100px) {
    .fm-grid { grid-template-columns:270px minmax(0,1fr); }
    .fm-kit { grid-template-columns:repeat(2,minmax(0,1fr)); }
    .fm-two { grid-template-columns:minmax(0,1fr)!important; }
  }
  @container panel (max-width:850px) {
    .fm-grid { grid-template-columns:minmax(0,1fr); grid-template-rows:none!important; flex:none; }
    .fm-side { display:grid; grid-template-columns:220px minmax(0,1fr); }
    .fm-portrait { min-height:280px; }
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

function fmPersonal(member: MutableRecord): HTMLElement {
  const pairs = ovEl('div', 'fm-pairs');
  const add = (label: string, value: string, locked = false): void => {
    if (!value) return;
    const row = ovEl('div', 'fm-pair' + (locked ? ' fm-lock' : value.length > 24 ? ' fm-long' : ''));
    row.append(ovEl('span', '', label), ovEl('b', '', value));
    pairs.appendChild(row);
  };
  for (const [label, field] of [['Пол', 'Gender'], ['Рост', 'Height'], ['Грудь', 'Cup_Size'], ['Фигура', 'Body_Measurements'], ['Волосы', 'CurrentHairstyle'], ['Близость, раз', 'Sex_count'], ['Lewdness', 'Lewdness'], ['Control', 'Control_desire'], ['M-level', 'M_level']]) {
    add(label, ovStr(member, field));
  }
  const open = (ovNum(member, 'Affection') ?? 0) >= 90;
  const secret = ovStr(member, 'Secret');
  add('Секрет', open ? secret : 'с 90 привязанности', !open);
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
  const text = ovEl('div', 'fm-head-text');
  if (solo) text.appendChild(ovEl('b', '', item.name));
  text.appendChild(ovEl('div', '', [ovStr(member, 'Race'), ovStr(member, 'Occupation').toLowerCase(), /^\d+$/.test(age) ? fmYears(Number(age)) : age, FM_STATUS[status] ?? status].filter(Boolean).join(' · ')));
  const where = ovEl('div');
  where.append(ovEl('span', '', 'Где: '), fmWhere(item));
  if (solo) text.appendChild(where);
  const flags = ovEl('div', 'fm-flags');
  flags.append(fmFlag('рядом', 'Is_present', item, hooks), fmFlag('в бою', 'Is_in_battle_team', item, hooks));
  return tkCard('fm-head', text, flags);
}

function fmYears(age: number): string {
  const ten = age % 100, one = age % 10;
  return age + (ten > 10 && ten < 15 ? ' лет' : one === 1 ? ' год' : one > 1 && one < 5 ? ' года' : ' лет');
}

function fmBody(item: FmMember): HTMLElement {
  const { id, member } = item;
  const caps = ovEl('div', 'fm-caps');
  caps.append(
    ovCapsule('HP', 'ov-hp', 'fm:' + id + ':hp', ovNum(member, 'Hp_curr'), ovNum(member, 'Hp_max')),
    ovCapsule('MP', 'ov-mp', 'fm:' + id + ':mp', ovNum(member, 'Mp_curr'), ovNum(member, 'Mp_max')),
    ovCapsule('ST', 'ov-st', 'fm:' + id + ':st', ovNum(member, 'Sta_curr'), ovNum(member, 'Sta_max')),
  );
  const needs = ovEl('div', 'fm-needs');
  for (const [kind, field, label] of OV_NEEDS) {
    const value = ovNum(member, 'Physiology.' + field);
    const row = ovEl('div', 'fm-need');
    const word = ovEl('span', '', label);
    word.appendChild(ovEl('small', '', ovBand(kind, value)));
    row.append(ovVessel(kind, 'fm:' + id + ':' + kind, ovNeedPct(value), true), word, ovEl('b', '', value === null ? '—' : value.toFixed(1)));
    needs.appendChild(row);
  }
  const body = ovEl('div', 'fm-body');
  body.append(caps, needs);
  return tkCard('', tkHead('Тело'), body);
}

const FM_ATTRIBUTES: Array<[string, string]> = [['STR', 'Strength'], ['AGI', 'Agility'], ['CON', 'Constitution'], ['INT', 'Intelligence'], ['WIS', 'Wisdom'], ['CHA', 'Charisma']];
const FM_COMBAT: Array<[string, string]> = [['P.ATK', 'Physical_attack'], ['P.DEF', 'Physical_defense'], ['M.ATK', 'Magic_attack'], ['M.DEF', 'Magic_defense'], ['M.AST', 'Magic_assist']];

function fmNumbers(item: FmMember): HTMLElement {
  const { id, member } = item;
  const block = (className: string, fields: Array<[string, number | null]>): HTMLElement => {
    const box = ovEl('div', 'fm-nums' + className);
    for (const [label, value] of fields) {
      const cell = ovEl('div');
      cell.append(ovEl('span', '', label), ovEl('b', '', ovShown(value)));
      box.appendChild(cell);
    }
    return box;
  };
  const exp = ovNum(member, 'Exp');
  const core = attributeValue(member, 'Core-points');
  const level = ovEl('div', 'fm-level');
  const track = ovEl('div', 'at-exp');
  const fill = ovEl('div');
  ovFillAttrs(fill, 'fm:' + id + ':exp', 'w', ovPct(exp, 1000));
  track.appendChild(fill);
  level.append(ovEl('b', '', 'LVL ' + ovShown(ovNum(member, 'Level'))), track, ovEl('span', 'ov-muted', 'EXP ' + ovShown(exp) + ' / 1000'));
  if (core) level.appendChild(ovEl('span', 'at-core at-free', 'CORE ' + ovShown(core)));
  const attributes = FM_ATTRIBUTES.map(([label, field]): [string, number | null] => [label, attributeValue(member, field)]);
  const known = attributes.some(([, value]) => value !== null);
  return tkCard('', tkHead('Характеристики'), level,
    known ? block('', attributes.filter(([label, value]) => value !== null || label !== 'CHA')) : ovEl('div', 'tk-none', 'Атрибуты модель ещё не записала.'),
    block(' fm-five', FM_COMBAT.map(([label, field]): [string, number | null] => [label, ovNum(member, field)])));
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

/** Affection, the axes of the relationship and its words. */
function fmBond(state: TabHooks['state'], id: string): HTMLElement {
  const member = asRecord(asRecord(state.Familiar)[id]);
  const relation = fmRelation(state, [id, statusText(member.ID, id)]);
  const axes = ovEl('div', 'fm-axes');
  axes.appendChild(fmAxis('Привязанность', 'fm:' + id + ':affection', ovNum(member, 'Affection'), 'linear-gradient(90deg,#ff5c8d,#ff80ab)'));
  if (relation) for (const [label, field, color, centred] of FM_AXES) axes.appendChild(fmAxis(label, 'fm:' + id + ':' + field, ovNum(relation, field) ?? 0, color, centred));
  const bond = ovEl('div', 'fm-bond');
  bond.appendChild(axes);
  const said = fmSaid(relation);
  if (said) bond.appendChild(said);
  return bond;
}

function fmAttitude(item: FmMember, hooks: TabHooks, wide: boolean): HTMLElement {
  const bond = fmBond(hooks.state, item.id);
  return tkCard(wide && bond.childElementCount > 1 ? 'fm-wide' : '', tkHead('Отношение к герою'), bond);
}

/** What is between them now, and what changed it last. */
export function fmSaid(relation: MutableRecord | null): HTMLElement | null {
  const dynamic = relation ? ovStr(relation, 'Dynamic') : '';
  const shift = relation ? ovStr(relation, 'LastShift') : '';
  if (!dynamic && !shift) return null;
  const said = ovEl('div', 'fm-said');
  if (dynamic) said.appendChild(ovEl('div', '', dynamic));
  if (shift) {
    const last = ovEl('div');
    last.append(ovEl('span', '', 'Последнее: '), shift);
    said.appendChild(last);
  }
  return said;
}

function fmMood(item: FmMember, hooks: TabHooks): HTMLElement | null {
  const { id, member } = item;
  const at = (domain: string, key: string): string[] => ['Familiar', id, domain, key];
  const entries: TkEntry[] = [
    ...tkActive(member.MentalStates).map(([key, entry]) => ({ name: statusText(entry.State, key), desc: statusText(entry.Cause, ''), meta: tkSeverity(entry), value: entry, path: at('MentalStates', key) })),
    ...tkActive(member.InnerThreads).map(([key, entry]) => ({ name: statusText(entry.Subject, key), desc: [statusText(entry.Stance, ''), statusText(entry.Tension, '')].filter(Boolean).join('; '), meta: 'внутри', value: entry, path: at('InnerThreads', key) })),
    ...tkActive(member.Conditions).map(([key, entry]) => ({ name: statusText(entry.State, key), desc: statusText(entry.Cause, ''), meta: ['тело', tkSeverity(entry)].filter(Boolean).join(' · '), value: entry, path: at('Conditions', key) })),
  ];
  if (!entries.length) return null;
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
      const tier = statusText(entry.Tier, '').trim();
      const cost = statusText(entry.Cost, '').trim();
      entries.push({
        name: tkTitle(key, entry), desc: tkDesc(entry), value: entry, path: ['Familiar', id, domain, key],
        meta: [label, tier && (/^\d+$/.test(tier) ? 'Tier ' + tier : tier), /^[—–-]*$/.test(cost) ? '' : cost].filter(Boolean).join(' · '),
      });
    }
  }
  if (!entries.length) {
    const empty = tkCard('', tkHead('Навыки, таланты, эффекты · 0', 'пока нет'));
    empty.style.flex = 'none';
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
  side.append(fmPortrait(selected, hooks), fmPersonal(selected.member));
  const main = ovEl('div', 'fm-main');
  const first = ovEl('div', 'fm-two');
  first.style.gridTemplateColumns = 'minmax(0,1.12fr) minmax(0,1fr)';
  first.append(fmBody(selected), fmNumbers(selected));
  const second = ovEl('div', 'fm-two');
  const mood = fmMood(selected, hooks);
  if (mood) second.style.gridTemplateColumns = 'minmax(0,1fr) minmax(0,1.2fr)';
  second.appendChild(fmAttitude(selected, hooks, !mood));
  if (mood) second.appendChild(mood);
  main.append(fmHeader(selected, solo, hooks), first, second, fmKit(selected, hooks));
  grid.append(side, main);
  tab.replaceChildren(grid);
  ovAnimateFills(tab);
}
