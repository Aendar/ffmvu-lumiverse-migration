import { asRecord, isRecord } from '../shared/domain/value-utils.js';
import { statusText } from './statusmenu-model.js';
import { ovAnimateFills, ovEl, ovNum, ovStr } from './statusmenu-overview.js';
import { FM_AXES, fmAxis, fmRelation } from './statusmenu-familiars.js';
import { tkCard, tkDesc, tkEntry, tkHead, tkRecords, tkTitle, tkWhen } from './statusmenu-tabkit.js';
/**
 * World: what is known about places, factions, ruins and events.
 * People: everybody met who is not a familiar. GM notes, NPC knowledge and
 * agendas are spoilers and stay on Variables.
 */
export const WORLD_CSS = `
  .wd-grid { flex:none; display:grid; grid-template-columns:repeat(2,minmax(0,1fr)); gap:8px; align-items:start; color:var(--text-primary); font-size:16px; line-height:1.35; }
  .wd-person { display:grid; grid-template-columns:minmax(0,1fr) minmax(0,1.25fr); gap:6px 26px; align-items:center; padding:9px 0; border-top:1px dashed rgba(255,255,255,.12); cursor:pointer; }
  .wd-person:first-child { border-top:0; }
  .wd-person:hover { background:rgba(0,229,255,.04); }
  .wd-who { display:flex; align-items:center; gap:12px; min-width:0; }
  .wd-who > div:last-child { flex:1; min-width:0; overflow-wrap:anywhere; }
  .wd-name { display:flex; flex-wrap:wrap; align-items:center; gap:1px 8px; min-width:0; }
  .wd-status { color:#ffe082; }
  .wd-name b { min-width:0; color:#f3fbff; font-size:16.5px; }
  .wd-where { color:#9fc4d0; font-size:14.5px; }
  .wd-axes { display:grid; grid-template-columns:repeat(2,minmax(0,1fr)); gap:3px 22px; }
  .wd-axes .fm-axis { grid-template-columns:74px minmax(0,1fr) 30px; font-size:14.5px; }
  .wd-dynamic { overflow-wrap:anywhere; margin-top:4px; font-size:15px; }
  .wd-dynamic span { color:#9fc4d0; }
  @container panel (max-width:900px) { .wd-grid, .wd-person { grid-template-columns:minmax(0,1fr); } }
`;
const WD_REPUTATION = { hostile: 'враждебны', strained: 'натянуто', neutral: 'нейтрально', favorable: 'расположены', respected: 'уважают' };
/** When an event happened, from whichever date it has. */
function wdWhen(item, state) {
    for (const key of ['OccurredAt', 'BelievedOccurredAt', 'ObservedAt', 'LearnedAt', 'StartedAt']) {
        if (!isRecord(item[key]))
            continue;
        const when = tkWhen(state, ovStr(item[key], 'Date'), ovStr(item[key], 'Time'));
        // 1.9: an uncertain date is OccurredAt with Approximate: true.
        return when && (key === 'BelievedOccurredAt' || (key === 'OccurredAt' && item.Approximate === true)) ? 'примерно ' + when : when;
    }
    return '';
}
const wdCapital = (text) => text.slice(0, 1).toUpperCase() + text.slice(1);
function wdEntry(key, id, item, state) {
    const reputation = statusText(item.ReputationTier, '');
    const when = wdWhen(item, state);
    const own = statusText(item.Name ?? item.name ?? item.DisplayName ?? item.Title, '').trim();
    // Without a name the model leaves only its own key, in English: the date says more.
    const dated = !own && !/[а-яё]/i.test(id) && Boolean(when);
    return {
        name: dated ? wdCapital(when) : own || wdCapital(tkTitle(id, item)), desc: tkDesc(item), value: item, path: ['World_Calc', key, id],
        meta: [WD_REPUTATION[reputation] ?? reputation, dated ? '' : when].filter(Boolean).join(' · '),
    };
}
/** A status that fits beside the name is a mark there; a longer one gets its own line. */
const WD_BESIDE = 38;
export function renderWorldTab(tab, hooks) {
    const world = asRecord(hooks.state.World_Calc);
    const section = (title, key) => {
        // 1.9: ruins are locations with Ruin: true; they keep their own card.
        const source = key === 'Ruins' ? world.Locations : world[key];
        const records = tkRecords(source).filter(([, item]) => key === 'Ruins' ? item.Ruin === true : key === 'Locations' ? item.Ruin !== true : true)
            .concat(key === 'Ruins' ? tkRecords(world.Ruins) : []);
        if (!records.length)
            return null;
        const list = ovEl('div', 'tk-list');
        for (const [id, item] of records)
            list.appendChild(tkEntry(wdEntry(key === 'Ruins' && item.Ruin === true ? 'Locations' : key, id, item, hooks.state), hooks));
        return tkCard('', tkHead(title + ' · ' + records.length), list);
    };
    const left = ovEl('div', 'ov-col');
    const right = ovEl('div', 'ov-col');
    for (const [column, title, key] of [[left, 'События', 'Events'], [right, 'Места', 'Locations'], [left, 'Фракции', 'Factions'], [right, 'Руины', 'Ruins']]) {
        const card = section(title, key);
        if (card)
            column.appendChild(card);
    }
    const grid = ovEl('div', 'wd-grid');
    const columns = [left, right].filter(column => column.childElementCount);
    if (!columns.length)
        grid.appendChild(tkCard('', tkHead('Мир'), ovEl('div', 'tk-none', 'Пока пусто. События, места, фракции и руины появятся здесь, когда модель их запишет.')));
    grid.append(...columns);
    if (columns.length < 2)
        grid.style.gridTemplateColumns = 'minmax(0,1fr)';
    tab.replaceChildren(grid);
}
export function wdPeople(state) {
    const narrative = asRecord(state.Narrative);
    // 1.9: who is here is the set of Scene.Focus keys (before it, Scene.PresentNPCs).
    const scene = asRecord(narrative.Scene);
    const present = new Set(Array.isArray(scene.PresentNPCs) ? scene.PresentNPCs.map(String) : Object.keys(asRecord(scene.Focus)));
    const familiars = new Set(Object.entries(asRecord(state.Familiar)).flatMap(([id, member]) => [id, statusText(asRecord(member).ID, id)]));
    return Object.entries(asRecord(narrative.NPCs))
        .filter(([id, npc]) => isRecord(npc) && !familiars.has(id))
        .map(([id, raw]) => ({ id, name: statusText(raw.DisplayName ?? raw.Name, id), npc: raw, present: present.has(id) }))
        .sort((a, b) => Number(b.present) - Number(a.present));
}
export function renderPeopleTab(tab, hooks) {
    const people = wdPeople(hooks.state);
    const list = ovEl('div');
    for (const person of people) {
        const { id, npc } = person;
        const row = ovEl('div', 'wd-person');
        const who = ovEl('div', 'wd-who');
        const text = ovEl('div');
        const name = ovEl('div', 'wd-name');
        name.appendChild(ovEl('b', '', person.name));
        if (person.present)
            name.appendChild(ovEl('span', 'tk-tag', 'рядом'));
        const status = ovStr(npc, 'Status').toLowerCase() === 'active' ? '' : ovStr(npc, 'Status');
        const beside = person.name.length + status.length <= WD_BESIDE;
        if (status && beside)
            name.appendChild(ovEl('span', 'tk-tag tk-warn', status));
        const role = ovStr(npc, 'Role');
        const seen = person.present ? '' : tkWhen(hooks.state, ovStr(npc, 'LastSeenAt.Date'), ovStr(npc, 'LastSeenAt.Time'));
        const where = [ovStr(npc, 'Location'), seen && 'виделись ' + seen].filter(Boolean).join(' · ');
        text.appendChild(name);
        if (role)
            text.appendChild(ovEl('div', '', role));
        if (status && !beside)
            text.appendChild(ovEl('div', 'wd-status', status));
        if (where)
            text.appendChild(ovEl('div', 'wd-where', where));
        who.append(ovEl('div', 'ov-face', person.name.slice(0, 1).toUpperCase()), text);
        const relation = fmRelation(hooks.state, [id]);
        const side = ovEl('div');
        side.style.minWidth = '0';
        const dynamic = relation ? ovStr(relation, 'Dynamic') : '';
        if (relation) {
            const axes = ovEl('div', 'wd-axes');
            for (const [label, field, color, centred] of FM_AXES)
                axes.appendChild(fmAxis(label, 'wd:' + id + ':' + field, ovNum(relation, field) ?? 0, color, centred));
            side.appendChild(axes);
            if (dynamic)
                side.appendChild(ovEl('div', 'wd-dynamic', dynamic));
        }
        else
            side.appendChild(ovEl('div', 'tk-none', 'отношения ещё не сложились'));
        row.append(who, side);
        row.addEventListener('click', () => {
            const shown = {};
            for (const [label, value] of [['Кто', role], ['Сейчас', status], ['Где', ovStr(npc, 'Location')], ['Виделись', seen], ['Отношение', dynamic], ['Почему', relation ? ovStr(relation, 'Evidence') : '']])
                if (value)
                    shown[label] = value;
            hooks.detail(person.name, shown);
        });
        list.appendChild(row);
    }
    if (!people.length)
        list.appendChild(ovEl('div', 'tk-none', 'Пока никого. Здесь появятся все, с кем сведёт история.'));
    const card = tkCard('', tkHead('Люди · ' + people.length, asRecord(hooks.state.Familiar) && Object.keys(asRecord(hooks.state.Familiar)).length ? 'фамильяры — на своей вкладке' : ''), list);
    const box = ovEl('div', 'wd-grid');
    box.style.gridTemplateColumns = 'minmax(0,1fr)';
    box.appendChild(card);
    tab.replaceChildren(box);
    ovAnimateFills(tab);
}
//# sourceMappingURL=statusmenu-world.js.map