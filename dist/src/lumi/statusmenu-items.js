import { ACCESSORY_SLOTS } from '../shared/domain/equipment-rules.js';
import { statusItems, statusOwnerById, statusText } from './statusmenu-model.js';
import { ovEl } from './statusmenu-overview.js';
import { tkButton, tkCard, tkDesc, tkFitLines, tkHead, tkOwnerBar } from './statusmenu-tabkit.js';
/**
 * Items tab, layout A: worn equipment on the left, everything carried on the
 * right, money in the owner bar. Clothes have their own tab.
 */
export const ITEMS_CSS = `
  .it-grid { grid-template-columns:505px minmax(0,1fr); grid-template-rows:auto minmax(0,1fr); }
  .it-grid > .tk-owners { grid-column:1/-1; }
  .it-grid { align-items:start; }
  .it-grid > .tk-card { max-height:100%; }
  .it-grid .tk-scroll { flex:0 1 auto; }
  .it-money { display:flex; flex-wrap:wrap; align-items:baseline; gap:2px 16px; color:var(--text-secondary); }
  .it-coin { cursor:pointer; }
  .it-coin:hover { color:#fff; }
  .it-money b { color:#ffd700; font-size:17px; }
  .it-money .it-silver b { color:#e3eef2; }
  .it-money .it-copper b { color:#e0a37a; }
  .it-zone { padding-bottom:8px; }
  .it-zone:last-child { padding-bottom:0; }
  .it-gear { display:flex; flex-direction:column; gap:2px; min-width:0; padding:6px 0 4px; border-top:1px dashed rgba(255,255,255,.12); cursor:pointer; }
  .it-gear:hover { background:rgba(0,229,255,.04); }
  .it-gear-top { display:flex; flex-wrap:wrap; align-items:baseline; justify-content:space-between; gap:0 8px; overflow-wrap:anywhere; }
  .it-gear-top b:first-child { flex:1 1 auto; min-width:0; max-width:100%; color:#f3fbff; font-size:16px; }
  .it-bonus { color:#69f0ae; font-size:14.5px; }
  .it-gear-line { display:flex; align-items:center; gap:8px; min-width:0; }
  .it-tags { flex:1; min-width:0; overflow-wrap:anywhere; color:#9fc4d0; font-size:14px; }
  .it-looks { color:#9fc4d0; font-size:14.5px; }
  .it-groups { columns:2; column-gap:24px; }
  .it-group { break-inside:avoid; margin-bottom:14px; }
  .it-row { display:grid; grid-template-columns:minmax(0,1fr) auto; align-items:center; column-gap:8px; min-width:0; padding:6px 0 4px; border-top:1px dashed rgba(255,255,255,.12); cursor:pointer; }
  .it-row:hover { background:rgba(0,229,255,.04); }
  .it-row:hover .tk-x { opacity:1; }
  .it-row-name { display:flex; flex-wrap:wrap; align-items:baseline; gap:0 8px; min-width:0; overflow-wrap:anywhere; }
  .it-row-name b { min-width:0; color:#f3fbff; }
  .it-qty { color:var(--text-secondary); font-size:14px; font-weight:400; white-space:nowrap; }
  .it-row-name .tk-tag { white-space:normal; }
  .it-row-acts { display:flex; align-items:center; gap:6px; }
  .it-row .it-bonus { margin-right:6px; font-size:14.5px; }
  .it-row-desc { color:#9fc4d0; font-size:14.5px; display:-webkit-box; overflow-wrap:anywhere; -webkit-line-clamp:var(--tk-lines,99); -webkit-box-orient:vertical; overflow:hidden; }
  @container panel (max-width:950px) {
    .it-grid { grid-template-columns:minmax(0,1fr); grid-template-rows:none; flex:none; }
  }
`;
const IT_ZONES = [['Hand', 'Рука', 2], ['Body', 'Тело', 1], ['Accessory', 'Аксессуары', 3], ['Misc', 'Прочее', 10]];
const IT_BONUS = [
    ['WeaponDamage', 'урон'], ['WeaponMagDamage', 'маг. урон'], ['ArmorPDefBonus', 'P.DEF'], ['ArmorMDefBonus', 'M.DEF'],
    ['MaxHPBonus', 'HP'], ['MaxMPBonus', 'MP'], ['StrBonus', 'STR'], ['AgiBonus', 'AGI'], ['ConBonus', 'CON'],
    ['IntBonus', 'INT'], ['WisBonus', 'WIS'], ['ChaBonus', 'CHA'],
];
function itBonus(item) {
    return IT_BONUS
        .map(([field, label]) => ({ label, value: Number(item[field]) || 0 }))
        .filter(entry => entry.value)
        .map(entry => entry.label + ' ' + (entry.value > 0 ? '+' : '−') + Math.abs(entry.value))
        .join(' · ');
}
const IT_GROUPS = [
    ['Оружие и броня', ['weapon', 'armor', 'accessory', 'equipment']],
    ['Зелья', ['potion', 'consumable', 'medicine']],
    ['Инструменты', ['tool', 'material']],
    ['Еда', ['food', 'drink']],
    ['Документы', ['document', 'book', 'letter', 'map']],
];
const itType = (item) => statusText(item.record.Type ?? item.record.type, '').trim().toLowerCase();
/** Someone else's thing is kept as "Отмычки (Имя хозяина)". */
function itForeignOwner(item) {
    const inKey = /\(([^()]+)\)\s*$/.exec(item.key.replace(/_/g, ' '));
    return inKey && !item.name.includes(inKey[0].trim()) ? inKey[1].trim() : '';
}
function itIsMoney(item) {
    if (itForeignOwner(item))
        return false;
    return /^(currency|money|coins?|валюта|деньги|монеты?)$/.test(itType(item)) || (/монет|\bcoins?\b/i.test(item.name) && !item.equippable);
}
const itRoot = (owner) => owner.ref.kind === 'player' ? ['Mainchar'] : ['Familiar', owner.ref.id];
function itMoney(items, hooks, base) {
    const box = ovEl('div', 'it-money');
    if (!items.length)
        box.textContent = 'денег нет';
    const kinds = [[/золот|gold/i, 'золотых', 'it-gold'], [/серебр|silver/i, 'серебра', 'it-silver'], [/медн|медь|copper/i, 'меди', 'it-copper']];
    // Several stacks of one metal are one number.
    const purses = new Map();
    const kindOf = (item) => kinds.find(([pattern]) => pattern.test(item.name));
    for (const [, label] of kinds)
        purses.set(label, []);
    for (const item of items) {
        const label = kindOf(item)?.[1] ?? item.name;
        purses.set(label, [...purses.get(label) ?? [], item]);
    }
    for (const [label, stacks] of purses) {
        if (!stacks.length)
            continue;
        const coin = ovEl('span', kindOf(stacks[0])?.[2] ?? '');
        coin.title = stacks.map(item => item.name).join('\n');
        coin.append(ovEl('b', 'tk-mono', String(stacks.reduce((sum, item) => sum + Number(item.qty ?? 1), 0))), ' ' + label);
        if (stacks.length === 1) {
            const [item] = stacks;
            coin.classList.add('it-coin');
            coin.addEventListener('click', () => hooks.detail(item.name, item.record, [...base, item.key]));
        }
        box.appendChild(coin);
    }
    return box;
}
function itEquipment(items, hooks, owner) {
    const zoneOf = (item) => {
        const slot = statusText(item.record.Slot ?? item.record.slot, '').trim();
        return ACCESSORY_SLOTS.has(slot) ? 'Accessory' : slot === 'Hand' || slot === 'Body' ? slot : 'Misc';
    };
    const free = IT_ZONES.filter(([zone]) => !items.some(item => zoneOf(item) === zone)).map(([, name, limit]) => name.toLowerCase() + (limit > 1 ? ' ' + limit : ''));
    const head = tkHead('Экипировка · ' + items.length, free.length ? 'свободно: ' + free.join(', ') : '');
    const body = ovEl('div', 'tk-scroll');
    body.dataset.scrollKey = 'it:equipment:' + owner.id;
    if (!items.length)
        body.appendChild(ovEl('div', 'tk-none', 'Ничего не надето.'));
    for (const [zone, name, limit] of IT_ZONES) {
        const here = items.filter(item => zoneOf(item) === zone);
        if (!here.length)
            continue;
        const box = ovEl('div', 'it-zone');
        box.appendChild(ovEl('div', 'ov-cap', name + ' · ' + here.length + ' из ' + limit));
        for (const item of here) {
            const row = ovEl('div', 'it-gear');
            const top = ovEl('div', 'it-gear-top');
            top.append(ovEl('b', '', item.name), ovEl('b', 'it-bonus', itBonus(item.record)));
            const line = ovEl('div', 'it-gear-line');
            const level = statusText(item.record.Level, '').trim();
            line.append(ovEl('span', 'it-tags', [statusText(item.record.Type, ''), statusText(item.record.Rarity, ''), level && 'ур. ' + level].filter(Boolean).join(' · ')), tkButton('Снять', hooks.mutationDisabled, () => hooks.intent({ type: 'equipment.unequip', owner: owner.ref, equipmentKey: item.key })));
            row.append(top, line);
            const desc = tkDesc(item.record);
            if (desc)
                row.appendChild(ovEl('div', 'tk-desc', desc));
            const looks = statusText(item.record.Appearance, '').trim();
            if (looks)
                row.appendChild(ovEl('div', 'it-looks tk-desc', looks));
            const effects = [item.record.Effects, item.record.SpecialAbility].map(value => statusText(value, '').trim()).filter(value => value && !/^(\{\}|\[\]|[—–-]+)$/.test(value)).join('; ');
            if (effects)
                row.appendChild(ovEl('div', 'tk-desc', 'Особое: ' + effects));
            row.addEventListener('click', () => hooks.detail(item.name, item.record));
            box.appendChild(row);
        }
        body.appendChild(box);
    }
    tkFitLines(body, [99, 4, 3, 2, 1]);
    return tkCard('', head, body);
}
function itInventory(items, hooks, owner) {
    if (!items.length)
        return tkCard('', tkHead('Инвентарь · 0', 'пусто'));
    const root = itRoot(owner);
    const groups = ovEl('div', 'it-groups');
    const known = new Set(IT_GROUPS.flatMap(([, types]) => types));
    const sections = [
        ...IT_GROUPS.map(([name, types]) => [name, items.filter(item => types.includes(itType(item)) || (types.includes('weapon') && item.equippable && !known.has(itType(item))))]),
        ['Прочее', items.filter(item => !known.has(itType(item)) && !item.equippable)],
    ];
    for (const [name, here] of sections) {
        if (!here.length)
            continue;
        const group = ovEl('div', 'it-group');
        group.appendChild(ovEl('div', 'ov-cap', name));
        for (const item of here) {
            const row = ovEl('div', 'it-row');
            const text = ovEl('div');
            text.style.minWidth = '0';
            const title = ovEl('div', 'it-row-name');
            const label = ovEl('b', '', item.name);
            if ((item.qty ?? 1) !== 1)
                label.append(' ', ovEl('span', 'it-qty', '×' + item.qty));
            title.appendChild(label);
            const foreign = itForeignOwner(item);
            if (foreign)
                title.appendChild(ovEl('span', 'tk-tag', 'чужое · ' + foreign));
            text.appendChild(title);
            const bonus = itBonus(item.record);
            const desc = ovEl('div', 'it-row-desc');
            if (bonus)
                desc.appendChild(ovEl('span', 'it-bonus', bonus));
            desc.append(tkDesc(item.record));
            if (desc.childNodes.length)
                text.appendChild(desc);
            const acts = ovEl('div', 'it-row-acts');
            const path = [...root, 'Inventory', item.key];
            const remove = ovEl('button', 'tk-x', '×');
            remove.type = 'button';
            remove.title = 'Выбросить';
            remove.disabled = hooks.mutationDisabled;
            remove.addEventListener('click', event => { event.stopPropagation(); hooks.remove(item.name, path); });
            acts.appendChild(remove);
            if (item.equippable)
                acts.appendChild(tkButton('Надеть', hooks.mutationDisabled, () => hooks.equip(owner.id, item.key)));
            row.append(text, acts);
            row.addEventListener('click', () => hooks.detail(item.name, item.record, path));
            group.appendChild(row);
        }
        groups.appendChild(group);
    }
    const body = ovEl('div', 'tk-scroll');
    body.dataset.scrollKey = 'it:inventory:' + owner.id;
    body.appendChild(groups);
    tkFitLines(body, [99, 6, 5, 4, 3, 2, 1]);
    return tkCard('', tkHead('Инвентарь · ' + items.length, 'клик — всё о вещи, правка, выбросить'), body);
}
export function renderItemsTab(tab, hooks) {
    const owner = statusOwnerById(hooks.state, hooks.ownerId);
    const equipment = statusItems(owner.record.Equipment).filter(item => !item.key.startsWith('$'));
    const carried = statusItems(owner.record.Inventory).filter(item => !item.key.startsWith('$'));
    const money = carried.filter(itIsMoney);
    const things = carried.filter(item => !money.includes(item));
    const grid = ovEl('div', 'tk-fill it-grid');
    grid.append(tkOwnerBar(hooks, itMoney(money, hooks, [...itRoot(owner), 'Inventory'])), itEquipment(equipment, hooks, owner), itInventory(things, hooks, owner));
    tab.replaceChildren(grid);
}
//# sourceMappingURL=statusmenu-items.js.map