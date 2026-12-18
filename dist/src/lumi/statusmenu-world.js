import { asRecord, isRecord } from '../shared/domain/value-utils.js';
import { statusText } from './statusmenu-model.js';
import { ovAnimateFills, ovEl, ovNum, ovStr } from './statusmenu-overview.js';
import { FM_AXES, fmAxis, fmRelation } from './statusmenu-familiars.js';
import { tkCard, tkDesc, tkEntry, tkHead, tkRecords, tkTitle } from './statusmenu-tabkit.js';
/**
 * World: what is known about places, factions, ruins and events.
 * People: everybody met who is not a familiar. GM notes, NPC knowledge and
 * agendas are spoilers and stay on Variables.
 */
export const WORLD_CSS = `
  .wd-grid { flex:none; display:grid; grid-template-columns:repeat(2,minmax(0,1fr)); gap:8px; align-items:start; color:var(--text-primary); font-size:15px; line-height:1.35; }
  .wd-person { display:grid; grid-template-columns:minmax(0,1fr) minmax(0,1.25fr); gap:6px 26px; align-items:center; padding:9px 0; border-top:1px dashed rgba(255,255,255,.12); cursor:pointer; }
  .wd-person:hover { background:rgba(0,229,255,.04); }
  .wd-who { display:flex; align-items:center; gap:12px; min-width:0; }
  .wd-who > div:last-child { flex:1; min-width:0; }
  .wd-name { display:flex; align-items:center; gap:8px; min-width:0; }
  .wd-name b { color:#f3fbff; font-size:15.5px; }
  .wd-where { color:#9fc4d0; font-size:13.5px; }
  .wd-axes { display:grid; grid-template-columns:repeat(2,minmax(0,1fr)); gap:3px 22px; }
  .wd-axes .fm-axis { grid-template-columns:70px minmax(0,1fr) 30px; font-size:13.5px; }
  .wd-dynamic { margin-top:4px; font-size:14px; }
  .wd-dynamic span { color:#9fc4d0; }
  @container (max-width:900px) { .wd-grid, .wd-person { grid-template-columns:minmax(0,1fr); } }
`;
const WD_REPUTATION = { hostile: 'враждебны', strained: 'натянуто', neutral: 'нейтрально', favorable: 'расположены', respected: 'уважают' };
export function renderWorldTab(tab, hooks) {
    const world = asRecord(hooks.state.World_Calc);
    const section = (title, key) => {
        const records = tkRecords(world[key]);
        if (!records.length)
            return null;
        const list = ovEl('div');
        list.style.setProperty('--tk-lines', '4');
        for (const [id, item] of records) {
            const reputation = statusText(item.ReputationTier, '');
            list.appendChild(tkEntry({ name: tkTitle(id, item), desc: tkDesc(item), meta: WD_REPUTATION[reputation] ?? reputation, value: item, path: ['World_Calc', key, id] }, hooks));
        }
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
    const scene = asRecord(narrative.Scene).PresentNPCs;
    const present = new Set((Array.isArray(scene) ? scene : []).map(String));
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
        name.appendChild(ovEl('b', 'ov-ellip', person.name));
        if (person.present)
            name.appendChild(ovEl('span', 'tk-tag', 'рядом'));
        const status = ovStr(npc, 'Status');
        if (status && status.toLowerCase() !== 'active')
            name.appendChild(ovEl('span', 'tk-tag tk-warn', status));
        const role = ovStr(npc, 'Role');
        const roleLine = ovEl('div', 'ov-clamp2', role);
        roleLine.title = role;
        const seen = person.present ? '' : [ovStr(npc, 'LastSeenAt.Date'), ovStr(npc, 'LastSeenAt.Time')].filter(Boolean).join(', ');
        const where = [ovStr(npc, 'Location'), seen && 'виделись ' + seen].filter(Boolean).join(' · ');
        const whereLine = ovEl('div', 'wd-where ov-clamp2', where);
        whereLine.title = where;
        text.append(name, roleLine, whereLine);
        who.append(ovEl('div', 'ov-face', person.name.slice(0, 1).toUpperCase()), text);
        const relation = fmRelation(hooks.state, [id]);
        const side = ovEl('div');
        side.style.minWidth = '0';
        const dynamic = relation ? ovStr(relation, 'Dynamic') : '';
        const shift = relation ? ovStr(relation, 'LastShift') : '';
        if (relation) {
            const axes = ovEl('div', 'wd-axes');
            for (const [label, field, color, centred] of FM_AXES)
                axes.appendChild(fmAxis(label, 'wd:' + id + ':' + field, ovNum(relation, field), color, centred));
            side.appendChild(axes);
            if (dynamic || shift) {
                const line = ovEl('div', 'wd-dynamic ov-clamp2', dynamic);
                if (shift)
                    line.appendChild(ovEl('span', '', (dynamic ? ' · ' : '') + shift));
                line.title = [dynamic, shift].filter(Boolean).join('\n');
                side.appendChild(line);
            }
        }
        else
            side.appendChild(ovEl('div', 'tk-none', 'отношения ещё не сложились'));
        row.append(who, side);
        row.addEventListener('click', () => {
            const shown = {};
            for (const [label, value] of [['Кто', role], ['Где', ovStr(npc, 'Location')], ['Виделись', seen], ['Отношение', dynamic], ['Последнее', shift]])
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