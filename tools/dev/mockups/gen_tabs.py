"""Grey layout variants for every tab. Usage: python3 gen_tabs.py <state_real.json> <out_dir>"""
import json, html, sys, os
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import demo as D
S = json.load(open(sys.argv[1], encoding='utf-8')); M = S['Mainchar']; OUT = sys.argv[2]
e = lambda t: html.escape(str(t)); tv = lambda x: x[0] if isinstance(x, list) else x; v = lambda k: tv(M[k])
DIM='#9aa4b2'; LINE='#2e3440'; CARD='#1b1f26'; TXT='#c3cad5'; EDGE='#5b6573'
ell = 'white-space: nowrap; overflow: hidden; text-overflow: ellipsis'
clamp = lambda n: f'display: -webkit-box; -webkit-line-clamp: {n}; -webkit-box-orient: vertical; overflow: hidden'
def div(style, *kids): return f'<div style="{style}">{"".join(kids)}</div>'
def sp(style, t): return f'<span style="{style}">{t}</span>'
def cap(t, r=''): return div('display: flex; justify-content: space-between; align-items: baseline; gap: 10px; flex: none', sp(f'font-size: 10.5px; font-weight: 700; letter-spacing: .08em; color: {DIM}; white-space: nowrap', t), sp(f'font-size: 11.5px; color: {DIM}; {ell}', r) if r else '')
def sub(t): return div(f'font-size: 10px; font-weight: 700; letter-spacing: .08em; color: #828d9c; flex: none', t)
def card(body, extra=''): return div(f'background: {CARD}; border: 1px solid {LINE}; border-radius: 6px; padding: 10px 12px; display: flex; flex-direction: column; gap: 8px; min-height: 0; min-width: 0; {extra}', body)
def col(body, extra=''): return div(f'display: flex; flex-direction: column; gap: 6px; min-height: 0; min-width: 0; {extra}', body)
def grid(cols, body, gap='6px 18px', extra=''): return div(f'display: grid; grid-template-columns: {cols}; gap: {gap}; min-width: 0; {extra}', body)
btn = lambda t: sp(f'border: 1px solid {EDGE}; border-radius: 5px; padding: 2px 8px; font-size: 11px; color: {DIM}; flex: none; white-space: nowrap', t)
chip = lambda t, on=False: sp(f'border: 1px solid {"#8a94a3" if on else EDGE}; border-radius: 11px; padding: 1px 10px; font-size: 12px; white-space: nowrap; {"background: #2b323d; font-weight: 600" if on else "color: "+TXT}', t)
def bar(p, h=6): return div(f'height: {h}px; border-radius: 4px; background: #11141a; border: 1px solid {LINE}; overflow: hidden; flex: 1; min-width: 0', div(f'width: {max(0,min(100,p)):.0f}%; height: 100%; background: {EDGE}'))
def mid(x, h=6):
    w = abs(x)/2; l = 50 - w if x < 0 else 50
    return div(f'position: relative; height: {h}px; border-radius: 4px; background: #11141a; border: 1px solid {LINE}; flex: 1; min-width: 0', div(f'position: absolute; top: 0; bottom: 0; left: {l:.0f}%; width: {w:.0f}%; background: {EDGE}'), div(f'position: absolute; top: -2px; bottom: -2px; left: 50%; width: 1px; background: #8a94a3'))
def face(n, s=34): return div(f'width: {s}px; height: {s}px; border-radius: 50%; border: 1.5px dashed {EDGE}; display: grid; place-items: center; color: {DIM}; font-size: {max(10,s//3)}px; flex: none', e(n[0]))
MIN = ['Overview','Attributes','Familiars','Items','World','Variables']
SEP = ['Overview','Attributes','Familiars','Items','Wardrobe','World','People','Variables']
BOARDS = []
def board(file, title, tab, body, tabs=MIN, cols='minmax(0, 1fr)', rows='minmax(0, 1fr)'):
    nav = ''.join(sp('color: #e5e9f0; font-weight: 600', t) if t == tab else sp('', t) for t in tabs)
    doc = f'''<!doctype html>
<html lang="ru">
<head>
<meta charset="utf-8">
<title>{e(title)}</title>
<script src="./support.js"></script>
</head>
<body>
<x-dc>
<helmet>
<link rel="stylesheet" href="https://fonts.googleapis.com/css2?family=Inter:wght@400;600;700&amp;display=swap">
<style>
body{{margin:0}}
a{{color:#9aa4b2}}a:hover{{color:#e5e9f0}}
</style>
</helmet>
<div style="width: 1232px; height: 690px; box-sizing: border-box; background: #0f1115; color: #e5e9f0; font-family: Inter, system-ui, sans-serif; font-size: 12.5px; line-height: 1.35; display: flex; flex-direction: column">
<div style="height: 45px; flex: none; display: flex; align-items: center; gap: 26px; padding: 0 18px; border-bottom: 1px solid {LINE}; color: {DIM}; font-size: 14px">{nav}</div>
<div style="flex: 1; min-height: 0; padding: 8px; display: grid; grid-template-columns: {cols}; grid-template-rows: {rows}; gap: 6px">
{body}
</div>
</div>
</x-dc>
<script type="text/x-dc" data-dc-script data-props='{{"$preview":{{"width":1232,"height":690}}}}'>
class Component extends DCLogic {{
renderVals() {{
return {{}};
}}
}}
</script>
</body>
</html>
'''
    open(f'{OUT}/{file}.dc.html', 'w', encoding='utf-8').write(doc); BOARDS.append((file, title))

# ─── Attributes ──────────────────────────────────────────────────────────────
st,ag,co,it,wi,ch,lv = (v(k) for k in ('Strength','Agility','Constitution','Intelligence','Wisdom','Charisma','Level'))
ATTR = [('STR','сила',st),('AGI','ловкость',ag),('CON','телосложение',co),('INT','интеллект',it),('WIS','мудрость',wi),('CHA','харизма',ch)]
half = lambda x: str(x).replace('.0','').replace('.',',')
wd = sum(x.get('WeaponDamage',0) or 0 for x in M['Equipment'].values())
def derived(full):
    arm, hpb = (3, 20) if full else (0, 0)
    q = lambda n, why: f'{sp("color: "+TXT, n)} {why}'
    sta = 50+co*3+ag*2+lv*5//3; extra = v('Sta_max')-sta
    return [
        ('HP','здоровье',v('Hp_max')+hpb,[q(20,'база'),q(co*3,'CON×3'),q(lv*6,'LVL×6')]+([q(hpb,'вещи')] if hpb else [])),
        ('MP','мана',v('Mp_max'),[q(50,'база'),q(it*4,'INT×4'),q(wi*2,'WIS×2'),q(lv*5,'LVL×5')]),
        ('ST','выносливость',v('Sta_max'),[q(50,'база'),q(co*3,'CON×3'),q(ag*2,'AGI×2'),q(lv*5//3,'LVL')]+([q(extra,'бафф')] if extra else [])),
        ('P.ATK','физ. атака',v('Physical_attack'),[q(st*2,'STR×2'),q(lv*2,'LVL×2'),q(wd,'оружие')]),
        ('P.DEF','физ. защита',v('Physical_defense')+arm,[q(half(co/2),'CON÷2'),q(lv*3,'LVL×3')]+([q(arm,'броня')] if arm else [])),
        ('M.ATK','маг. атака',v('Magic_attack'),[q(it*2,'INT×2'),q(lv*2,'LVL×2')]),
        ('M.DEF','маг. защита',v('Magic_defense'),[q(half(wi/2),'WIS÷2'),q(lv*3,'LVL×3')]),
        ('M.AST','маг. поддержка',v('Magic_assist'),[q(half(wi*1.5),'WIS×1,5'),q(half(it*.5),'INT÷2'),q(half(lv*1.5),'LVL×1,5')]),
    ]
def level(full, flat=False):
    core = 5 if full else v('Core-points'); ex = 640 if full else v('Exp')
    body = div('display: flex; align-items: center; gap: 12px', f'<b style="font-size: 15px; white-space: nowrap">LVL {lv}</b>', bar(ex/10, 8), sp(f'color: {DIM}; white-space: nowrap', f'EXP {ex} / 1000'), sp(f'width: 1px; height: 16px; background: {LINE}',''), sp(f'white-space: nowrap; color: {"#e5e9f0" if core else DIM}', f'CORE <b>{core}</b>'))
    return body if flat else card(body, 'flex: none')
def entry(name, desc, meta='', n=2, dim=False):
    return div(f'border-top: 1px solid {LINE}; padding-top: 6px; min-width: 0; min-height: 0', div('display: flex; justify-content: space-between; gap: 8px; align-items: baseline', f'<b style="font-size: 12.5px; {ell}">{e(name)}</b>', sp(f'color: {DIM}; font-size: 11px; white-space: nowrap', e(meta)) if meta else ''), div(f'font-size: 12px; color: {DIM if dim else TXT}; {clamp(n) if n else ""}', e(desc)))
def effects(full, cols, n):
    b = M['Buffs']; first = {x['Desc'].split('. ')[0]+'.' for x in b.values()}; shared = first.pop() if len(first)==1 else ''
    pre = next(iter(b)).split('_')[0]; short = lambda k: (lambda s: s[0].upper()+s[1:])(k.split('_',1)[1].replace('_',' '))
    head = div('display: flex; gap: 10px; align-items: baseline; min-width: 0; flex: none', f'<b style="font-size: 13px; white-space: nowrap">{e(pre)} ×{len(b)}</b>', sp(f'color: {DIM}; font-size: 12px; {ell}', e(shared)))
    cells = ''.join(f'<div style="break-inside: avoid; margin-bottom: 9px">' + entry(short(k), x['Desc'][len(shared):].strip(), n=n) + '</div>' for k,x in b.items())
    top = ''
    if full: top = grid('repeat(2, minmax(0, 1fr))', entry('Растянутое запястье', 'Состояние · неудачный блок', 'лёгкое', 1) + entry('Простуда', 'Недуг · ночёвка под дождём, пройдёт за три дня', 'недуг', 1))
    return card(cap(f'ЭФФЕКТЫ · {len(b)+(2 if full else 0)}', 'клик — весь текст, правка, удаление') + top + head + div(f'columns: {cols}; column-gap: 20px; min-height: 0; overflow: hidden', cells), 'flex: 1')
def skills(full, cols):
    if not full: return card(cap('НАВЫКИ · 0', 'навыков пока нет'), 'flex: 1'), card(cap('ТАЛАНТЫ · 0', 'талантов пока нет'), 'flex: 1')
    a = card(cap(f'НАВЫКИ · {len(D.SKILLS)}') + grid(f'repeat({cols}, minmax(0, 1fr))', ''.join(entry(k, x['Desc'], f'Tier {x["Tier"]} · {x["Cost"]}' if x['Cost'] != '—' else f'Tier {x["Tier"]}') for k,x in D.SKILLS.items())), 'flex: 2')
    return a, card(cap(f'ТАЛАНТЫ · {len(D.TALENTS)}') + ''.join(entry(k, x['Desc']) for k,x in D.TALENTS.items()), 'flex: 1')
def tiles(full, cols=3):
    plus = lambda a: sp('width: 18px; height: 18px; border: 1px solid #8a94a3; border-radius: 4px; display: grid; place-items: center; font-size: 13px; line-height: 1', '+') if full and a != 'CHA' else ''
    return grid(f'repeat({cols}, minmax(0, 1fr))', ''.join(div(f'border: 1px solid {LINE}; border-radius: 5px; padding: 5px 9px 6px; display: flex; flex-direction: column; gap: 1px', div('display: flex; align-items: center; gap: 7px', sp('font-size: 11.5px; font-weight: 700; letter-spacing: .06em; flex: 1', a), f'<b style="font-size: 18px; line-height: 1.15">{n}</b>', plus(a)), div(f'font-size: 11px; color: {DIM}', b)) for a,b,n in ATTR), '6px')
def attrA(full):
    rows = ''.join(div(f'flex: 1; min-height: 0; border-top: 1px solid {LINE}; display: grid; grid-template-columns: minmax(0, 1fr) auto; align-items: center; column-gap: 12px', div('min-width: 0', div('', f'<b style="font-size: 12px; letter-spacing: .04em">{a}</b> ', sp(f'color: {DIM}', b)), div(f'font-size: 11px; color: {DIM}; white-space: nowrap', '('+' + '.join(d)+') ÷ 3' if a=='MP' else ' + '.join(d))), f'<b style="font-size: 18px">{n}</b>') for a,b,n,d in derived(full))
    left = col(level(full) + card(cap('АТРИБУТЫ', 'свободных очков: 5' if full else '') + tiles(full), 'flex: none') + card(cap('БОЕВЫЕ', 'из чего складывается') + div('flex: 1; min-height: 0; display: flex; flex-direction: column', rows), 'flex: 1'))
    a, b = skills(full, 2)
    return left + col(div('display: flex; gap: 6px; flex: none', a, b) + effects(full, 2, 3 if full else 6))
def attrB(full):
    cell = lambda a,n,w=0: div(f'display: flex; flex-direction: column; align-items: center; gap: 1px; min-width: 46px', sp(f'font-size: 10.5px; font-weight: 700; letter-spacing: .06em; color: {DIM}', a), f'<b style="font-size: 18px; line-height: 1.2">{n}</b>')
    sep = sp(f'width: 1px; align-self: stretch; background: {LINE}','')
    strip = card(div('display: flex; align-items: center; justify-content: space-between; gap: 14px', div('width: 290px', level(full, True)), sep, *[cell(a,n) for a,_,n in ATTR], sep, *[cell(a,n) for a,_,n,_d in derived(full)[3:]]), 'padding: 9px 16px')
    a, b = skills(full, 1)
    if not full: return strip + col(div('display: flex; gap: 6px; flex: none', a, b) + effects(False, 3, 0))
    return strip + div('display: grid; grid-template-columns: 360px minmax(0, 1fr); gap: 6px; min-height: 0', col(a.replace('flex: 2', 'flex: none') + b), effects(True, 2, 4))
for f in (False, True):
    t = 'заполнено (пример)' if f else 'твои данные'; x = 'full' if f else ''
    board('AttrA'+x, f'A · {t}', 'Attributes', attrA(f), cols='372px minmax(0, 1fr)')
    board('AttrB'+x, f'B · {t}', 'Attributes', attrB(f), rows='auto minmax(0, 1fr)')

# ─── Items ───────────────────────────────────────────────────────────────────
LIMIT = [('Hand','Рука',2),('Body','Тело',1),('Acc','Аксессуары',3),('Misc','Прочее',10)]
zone = lambda s: 'Acc' if s in ('Finger','Wrist','Ankle','Neck') else s
def bonus(i):
    names = {'WeaponDamage':'урон','WeaponMagDamage':'маг. урон','ArmorPDefBonus':'P.DEF','ArmorMDefBonus':'M.DEF','MaxHPBonus':'HP','MaxMPBonus':'MP','StrBonus':'STR','AgiBonus':'AGI','ConBonus':'CON','IntBonus':'INT','WisBonus':'WIS'}
    return ' · '.join(f'{n} +{i[k]}' for k,n in names.items() if i.get(k))
def owners(full, right=''):
    who = chip(v('Name'), True) + (chip('Мира Ольхова') if full else '')
    return div(f'background: {CARD}; border: 1px solid {LINE}; border-radius: 6px; padding: 7px 12px; display: flex; align-items: center; gap: 8px; min-width: 0', who, sp('flex: 1',''), right)
def money(full):
    if not full: return sp(f'color: {DIM}', 'денег нет')
    c = lambda n,t: f'<span style="white-space: nowrap"><b style="font-size: 14px">{n}</b> <span style="color: {DIM}">{t}</span></span>'
    return div('display: flex; gap: 14px; align-items: baseline', c(3,'золотых'), c(41,'серебра'), c(68,'меди'))
def eq_items(full): return list(M['Equipment'].values()) + (list(D.EQUIP.values()) if full else [])
def eq_row(i, n, look=False):
    tags = ' · '.join(str(x) for x in (i.get('Type'), i.get('Rarity'), f'ур. {i["Level"]}' if i.get('Level') else '') if x)
    return div(f'border-top: 1px solid {LINE}; padding-top: 7px; min-width: 0; display: flex; flex-direction: column; gap: 2px', div('display: flex; justify-content: space-between; gap: 12px; align-items: baseline', f'<b style="font-size: 13px">{e(i["Name"])}</b>', f'<b style="font-size: 12px; white-space: nowrap">{e(bonus(i))}</b>'), div('display: flex; align-items: center; gap: 6px', sp(f'font-size: 11px; color: {DIM}; flex: 1; {ell}', e(tags)), btn('Снять')), div(f'font-size: 12px; color: {TXT}; {clamp(n) if n else ""}', e(i.get('Desc',''))), div(f'font-size: 12px; color: {DIM}', e(i['Appearance'])) if look and i.get('Appearance') else '')
def equipment(full, n, look, extra=''):
    its = eq_items(full); out = ''; free = []
    for z,name,lim in LIMIT:
        here = [i for i in its if zone(i.get('Slot')) == z]
        if here: out += div('display: flex; flex-direction: column; gap: 6px', sub(f'{name.upper()} · {len(here)} из {lim}'), ''.join(eq_row(i, n, look) for i in here))
        else: free.append(f'{name.lower()} {lim}' if lim > 1 else name.lower())
    return card(cap(f'ЭКИПИРОВКА · {len(its)}', 'свободно: ' + ', '.join(free) if free else '') + out, extra)
GROUPS = [('ОРУЖИЕ И БРОНЯ',('Weapon','Armor','Accessory','Equipment')),('ЗЕЛЬЯ',('Potion',)),('ИНСТРУМЕНТЫ',('Tool',)),('ЕДА',('Food',)),('ДОКУМЕНТЫ И ПРОЧЕЕ',('Document',))]
def inv_row(k, i):
    own = k[k.rfind('(')+1:-1] if k.endswith(')') and '(' in k else ''
    gear = i['Type'] in ('Weapon','Armor','Accessory','Equipment')
    return div(f'border-top: 1px solid {LINE}; padding: 5px 0 1px; min-width: 0; display: grid; grid-template-columns: minmax(0, 1fr) auto; column-gap: 8px; align-items: center', div('min-width: 0', div('display: flex; gap: 7px; align-items: baseline; min-width: 0', f'<b style="font-size: 12.5px; {ell}">{e(i["Name"])}</b>', sp(f'color: {DIM}; font-size: 12px', f'×{i["Qty"]}') if i['Qty'] > 1 else '', sp(f'border: 1px solid {EDGE}; border-radius: 4px; padding: 0 5px; font-size: 10.5px; color: {DIM}; white-space: nowrap', 'чужое · '+e(own)) if own else ''), div(f'font-size: 11.5px; color: {DIM}; {ell}', e((bonus(i)+' · ' if bonus(i) else '')+i['Desc']))), btn('Надеть') if gear else '')
def inventory(full, cols, extra=''):
    if not full: return card(cap('ИНВЕНТАРЬ · 0', 'пусто'), extra)
    things = {k:i for k,i in D.INV.items() if i['Type'] != 'Currency'}; out = ''
    for name, types in GROUPS:
        here = [(k,i) for k,i in things.items() if i['Type'] in types]
        if here: out += div('display: flex; flex-direction: column; gap: 5px; min-width: 0; break-inside: avoid; margin-bottom: 12px', sub(name), ''.join(inv_row(k,i) for k,i in here))
    return card(cap(f'ИНВЕНТАРЬ · {len(things)}', 'клик — подробности, выбросить') + div(f'columns: {cols}; column-gap: 20px; min-height: 0', out), extra)
def itemsA(full):
    return div('grid-column: 1 / -1; min-width: 0', owners(full, money(full))) + equipment(full, 2 if full else 0, True) + inventory(full, 2)
def itemsB():
    head = lambda *t: div(f'display: grid; grid-template-columns: minmax(0, 1fr) 110px 46px 100px 66px; gap: 10px; font-size: 10px; font-weight: 700; letter-spacing: .08em; color: #828d9c', *[sp('',x) for x in t])
    def row(i, worn, sel=False, own=''):
        gear = worn or i['Type'] in ('Weapon','Armor')
        return div(f'display: grid; grid-template-columns: minmax(0, 1fr) 110px 46px 100px 66px; gap: 10px; align-items: center; border-top: 1px solid {LINE}; padding: 5px 0; {"background: #262c36" if sel else ""}', div('display: flex; gap: 8px; min-width: 0; align-items: center', sp(f'width: 7px; height: 7px; border-radius: 50%; flex: none; {"background: #c3cad5" if worn else "border: 1px solid "+EDGE}',''), f'<b style="font-size: 12.5px; {ell}">{e(i["Name"])}</b>', sp(f'font-size: 10.5px; color: {DIM}; white-space: nowrap', 'чужое · '+e(own)) if own else ''), sp(f'color: {DIM}; font-size: 12px', e({'Weapon':'Оружие','Armor':'Броня','Accessory':'Аксессуар','Potion':'Зелье','Tool':'Инструмент','Food':'Еда','Document':'Документ'}.get(i['Type'],i['Type']))), sp(f'font-size: 12px; color: {DIM}', f'×{i["Qty"]}' if i.get('Qty',0) > 1 else ''), sp('font-size: 12px; white-space: nowrap', e(bonus(i))), div('justify-self: end', btn('Снять' if worn else 'Надеть')) if gear else '')
    eq = eq_items(True); rows = ''.join(row(i, True, n==0) for n,i in enumerate(eq)) + ''.join(row(i, False, own=k[k.rfind('(')+1:-1] if k.endswith(')') else '') for k,i in D.INV.items() if i['Type'] != 'Currency')
    s = eq[0]
    det = card(cap('ВЫБРАНО', 'надето · рука') + f'<b style="font-size: 16px; line-height: 1.25">{e(s["Name"])}</b>' + div('display: flex; gap: 6px; flex-wrap: wrap', chip(e(bonus(s)), True), chip(e(s['Rarity'])), chip(f'ур. {s["Level"]}')) + div(f'color: {TXT}', e(s['Desc'])) + sub('ВНЕШНИЙ ВИД') + div(f'color: {TXT}', e(s['Appearance'])) + sp('flex: 1','') + div('display: flex; gap: 6px', btn('Снять'), btn('Правка'), btn('Выбросить')))
    return div('grid-column: 1 / -1; min-width: 0', owners(True, money(True))) + card(head('ВЕЩЬ','ТИП','','ДАЁТ','') + div('min-height: 0', rows)) + det
ZN = [('Head','Голова'),('Outerwear','Верхнее'),('Torso','Верх'),('Legs','Низ'),('Underwear','Бельё'),('Feet','Обувь'),('Extra','Прочее')]; ORDER = {k:n for n,(k,_) in enumerate(ZN)}; ZNAME = dict(ZN)
HERO = D.simple_outfit(M['Outfit']); hero = lambda full: {**HERO, **(D.HERO_EXTRA if full else {})}
def cloth(i, n, zone_tag=True, line=True):
    state = sp(f'border: 1px solid #8a94a3; border-radius: 4px; padding: 0 6px; font-size: 11px; white-space: nowrap; {ell}', e(i['State'])) if i.get('State') else ''
    return div(f'{"border-top: 1px solid "+LINE+"; padding-top: 6px; " if line else ""}min-width: 0; display: flex; flex-direction: column; gap: 2px; {"" if i["Worn"] else "opacity: .72"}', div('display: flex; gap: 8px; align-items: baseline; min-width: 0', f'<b style="font-size: 12.5px; flex: 1; min-width: 0">{e(i["Name"])}</b>', btn('Снять' if i['Worn'] else 'Надеть')), div(f'font-size: 12px; color: {TXT}; {clamp(n) if n else ""}', (sp(f'color: {DIM}', ZNAME[i['Slot']].lower()+' · ') if zone_tag else '') + e(i['Look'])), div('display: flex', state) if state else '')
srt = lambda d, worn: sorted((i for i in d.values() if i['Worn'] == worn), key=lambda i: ORDER[i['Slot']])
def clothes(d, n, extra=''):
    on, off = srt(d, True), srt(d, False)
    return card(cap('ОДЕЖДА', f'надето {len(on)}' + (f' · снято {len(off)}' if off else '')) + sub('НАДЕТО') + ''.join(cloth(i, n) for i in on) + (div('height: 2px; flex: none') + sub('СНЯТО') + ''.join(cloth(i, 1) for i in off) if off else ''), extra)
def itemsC(full):
    if not full:
        on = srt(hero(False), True)
        return div('grid-column: 1 / -1; min-width: 0', owners(False, money(False))) + card(cap('ОДЕЖДА', f'надето {len(on)} · снято 0') + ''.join(cloth(i, 0) for i in on), 'align-self: start') + col(equipment(False, 0, True, 'flex: none') + inventory(False, 1, 'flex: none'), 'align-self: start')
    return div('grid-column: 1 / -1; min-width: 0', owners(full, money(full))) + clothes(hero(full), 2 if full else 0) + equipment(full, 2 if full else 0, True) + inventory(full, 1)
for f in (False, True):
    t = 'заполнено (пример)' if f else 'твои данные'; x = 'full' if f else ''
    if f: board('ItemsA'+x, f'A · экипировка и инвентарь · {t}', 'Items', itemsA(f), SEP, '430px minmax(0, 1fr)', 'auto minmax(0, 1fr)')
    board('ItemsC'+x, f'C · плюс одежда, без вкладки Wardrobe · {t}', 'Items', itemsC(f), MIN, '430px 390px minmax(0, 1fr)' if f else 'minmax(0, 1fr) minmax(0, 1fr)', 'auto minmax(0, 1fr)')
board('ItemsBfull', 'B · таблица и подробности · заполнено (пример)', 'Items', itemsB(), SEP, 'minmax(0, 1fr) 330px', 'auto minmax(0, 1fr)')

# ─── Wardrobe ────────────────────────────────────────────────────────────────
def wardA(d, two):
    rows = ''
    for z,name in ZN:
        here = [i for i in d.values() if i['Slot']==z]
        if not here: continue
        here.sort(key=lambda i: not i['Worn'])
        rows += div(f'border-top: 1px solid {LINE}; padding-top: 9px; display: grid; grid-template-columns: 96px minmax(0, 1fr); column-gap: 14px; flex: {1 if not two else "none"}', sp(f'font-size: 10.5px; font-weight: 700; letter-spacing: .08em; color: {DIM}; padding-top: 2px', name.upper()), grid(f'repeat({3 if two else 1}, minmax(0, 1fr))', ''.join(cloth(i, 2 if two else 0, False, False) for i in here), '8px 22px'))
    return card(cap('ПО МЕСТАМ НА ТЕЛЕ', 'яркое надето, бледное снято') + div('display: flex; flex-direction: column; gap: 10px; flex: 1; min-height: 0', rows))
def wardB(d):
    on, off = srt(d, True), srt(d, False)
    return card(cap(f'НАДЕТО · {len(on)}') + grid('repeat(2, minmax(0, 1fr))', ''.join(cloth(i, 3) for i in on), '12px 20px')) + card(cap(f'СНЯТО · {len(off)}') + ''.join(cloth(i, 2) for i in off))
who2 = div(f'background: {CARD}; border: 1px solid {LINE}; border-radius: 6px; padding: 7px 12px; display: flex; gap: 8px; grid-column: 1 / -1', chip(v('Name')), chip('Мира Ольхова', True))
board('WardBfull', 'A · к нему отдельная вкладка Wardrobe · заполнено (пример)', 'Wardrobe', who2 + wardB(D.FAM_OUTFIT), SEP, 'minmax(0, 1.9fr) minmax(0, 1fr)', 'auto minmax(0, 1fr)')

# v2: the clothes lie along the body
def who3(active): return div(f'background: {CARD}; border: 1px solid {LINE}; border-radius: 6px; padding: 7px 12px; display: flex; gap: 8px; align-items: center', chip(v('Name'), active == 0), chip('Мира Ольхова', active == 1), chip('Торвин'), chip('Ная'))
def garment(i, n=2):
    return div(f'min-width: 0; display: flex; flex-direction: column; gap: 2px; {"" if i["Worn"] else "opacity: .78"}', div('display: flex; gap: 8px; align-items: center; min-width: 0', f'<b style="font-size: 12.5px; flex: 1; min-width: 0; line-height: 1.25">{e(i["Name"])}</b>', btn('Снять' if i['Worn'] else 'Надеть')), div(f'font-size: 12px; color: {TXT}; {clamp(n) if n else ""}', e(i['Look'])), div('display: flex', sp('border: 1px solid #8a94a3; border-radius: 4px; padding: 0 6px; font-size: 11px', e(i['State']))) if i.get('State') else '')
nothing = lambda t: div(f'color: #6f7a89; font-size: 12px', t)
def ladder(d):
    cols = '66px minmax(0, 1.6fr) minmax(0, 1fr)'
    on, off = srt(d, True), srt(d, False)
    out = div(f'display: grid; grid-template-columns: {cols}; gap: 22px; flex: none', sp('',''), cap(f'НАДЕТО · {len(on)}'), cap(f'В ГАРДЕРОБЕ · {len(off)}'))
    for z,name in ZN:
        a = [i for i in on if i['Slot']==z]; b = [i for i in off if i['Slot']==z]
        out += div(f'flex: {"1 1 auto" if a or b else "none"}; display: grid; grid-template-columns: {cols}; gap: 22px; border-top: 1px solid {LINE}; padding: 7px 0 {"5px" if a or b else "7px"}',
            sp(f'font-size: 12px; font-weight: 700; color: {"#e5e9f0" if a else "#6f7a89"}', name),
            grid(f'repeat({min(2, len(a))}, minmax(0, 1fr))', ''.join(garment(i, 3) for i in a), '8px 22px', 'align-content: start') if a else nothing('пусто'),
            grid('minmax(0, 1fr)', ''.join(garment(i, 1) for i in b), '8px', 'align-content: start') if b else nothing('—'))
    return card(out, 'gap: 0; padding-bottom: 6px')
def doll(d, name):
    on, off = srt(d, True), srt(d, False)
    def slot(z, area, note=''):
        here = [i for i in on if i['Slot']==z]
        edge = f'border: 1px solid {LINE}; background: {CARD}' if here else f'border: 1.5px dashed {LINE}; background: transparent'
        return div(f'grid-area: {area}; {edge}; border-radius: 6px; padding: 8px 11px; display: flex; flex-direction: column; gap: 7px; min-width: 0; min-height: 0', cap(ZNAME[z].upper(), note), ''.join(garment(i, 3) for i in here) if here else nothing('пусто'))
    grow = lambda z: 1 + sum(1 for i in on if i['Slot']==z)
    part = lambda z, note='', g=None: slot(z, 'auto', note).replace('grid-area: auto;', f'flex: {grow(z) if g is None else g} 1 auto;', 1)
    pic = div(f'flex: 4 1 0; min-height: 0; border: 1.5px dashed {EDGE}; border-radius: 6px; display: grid; place-items: center; color: {DIM}; text-align: center', 'портрет<br>того, кто выбран')
    body = grid('minmax(0, .82fr) minmax(0, 1.2fr) minmax(0, 1fr)', col(pic + part('Outerwear', 'поверх', 1)) + col(part('Head') + part('Torso') + part('Legs') + part('Feet')) + col(part('Underwear', 'под одеждой') + part('Extra')), '6px', 'min-height: 0')
    rows = ''
    for z,nm in ZN:
        here = [i for i in off if i['Slot']==z]
        if here: rows += div('display: flex; flex-direction: column; gap: 6px', sub(nm.upper()), ''.join(div(f'border-top: 1px solid {LINE}; padding-top: 6px', garment(i, 2)) for i in here))
    return body + card(cap(f'В ГАРДЕРОБЕ · {len(off)}') + (rows or nothing('снятой одежды нет')))
def flag(i): return sp(f'border: 1px solid #8a94a3; border-radius: 4px; padding: 0 6px; font-size: 11px; white-space: nowrap; flex: none', e(i['State'])) if i.get('State') else ''
mini = lambda t: sp(f'border: 1px solid {EDGE}; border-radius: 5px; padding: 0 7px; font-size: 11px; line-height: 17px; color: {DIM}; flex: none; white-space: nowrap', t)
def piece(i, lines, act, pad='6px'):
    """Name with its mark, the description under it, the action on the right."""
    look = '' if not lines else div(f'font-size: 12px; color: {TXT if i["Worn"] else DIM}; {clamp(lines) if lines > 1 else ell}', e(i['Look']))
    return div('min-width: 0; display: grid; grid-template-columns: minmax(0, 1fr) auto; column-gap: 10px; align-items: center', div('min-width: 0', div('display: flex; gap: 8px; align-items: center; min-width: 0', f'<b style="font-size: 12.5px; font-weight: {600 if lines else 400}; {ell}">{e(i["Name"])}</b>', flag(i)), look), (btn if lines else mini)(act))
def zones(items, lines, act, cols=1, empty=True, count=False):
    out = ''
    for z,name in ZN:
        here = [i for i in items if i['Slot']==z]
        if not here and not empty: continue
        label = sp(f'font-size: 12px; font-weight: 700; color: {"#e5e9f0" if here else "#6f7a89"}', name + (f' <span style="font-weight: 400; color: {DIM}">{len(here)}</span>' if count else ''))
        out += div(f'border-top: 1px solid {LINE}; padding: {"6px" if lines else "5px"} 0; display: grid; grid-template-columns: {78 if count else 62}px minmax(0, 1fr); column-gap: 10px', label, grid(f'repeat({cols}, minmax(0, 1fr))', ''.join(piece(i, lines, act) for i in here) or nothing('ничего'), f'{"6px" if lines else "1px"} 20px'))
    return div('flex: 1; min-height: 0; overflow: hidden; display: flex; flex-direction: column', out)
def wornPane(on, note=''): return card(cap(f'НАДЕТО · {len(on)}', note) + zones(on, 3 if len(on) <= 6 else 2 if len(on) <= 9 else 1, 'Снять'))
def storePane(off, pickz=None):
    tab = lambda t,n,on: sp(f'border: 1px solid {"#8a94a3" if on else LINE}; border-radius: 10px; padding: 0 8px; font-size: 11.5px; white-space: nowrap; {"background: #2b323d; font-weight: 600" if on else "color: "+DIM}', f'{t} {n}')
    dense = len(off) > 12
    head = div('display: flex; gap: 5px; align-items: center; flex: none', sp(f'font-size: 10.5px; font-weight: 700; letter-spacing: .08em; color: {DIM}; white-space: nowrap; flex: 1', f'В ГАРДЕРОБЕ · {len(off)}'), *([tab('Всё', len(off), not pickz)] + [tab(nm, sum(1 for i in off if i['Slot']==z), z==pickz) for z,nm in ZN if any(i['Slot']==z for i in off)] if dense else []))
    show = [i for i in off if pickz in (None, i['Slot'])]
    return card(head + zones(show, 0 if dense and len(show) > 12 else 1 if dense else 2, 'Надеть', 2 if dense else 1, False, dense and not pickz))
def wardList(d, pickz=None):
    on, off = srt(d, True), srt(d, False)
    if not off: return div('grid-column: 1 / -1; min-height: 0; display: grid', wornPane(on, 'снятой одежды нет'))
    return wornPane(on) + storePane(off, pickz)
top = lambda n: div('grid-column: 1 / -1', who3(n))
solo = div('grid-column: 1 / -1', div(f'background: {CARD}; border: 1px solid {LINE}; border-radius: 6px; padding: 7px 12px; display: flex; gap: 8px', chip(v('Name'), True)))
for f,t,body in (('WardBig','3 · полный гардероб: 12 надето, 39 снято', top(1) + wardList(D.BIG_OUTFIT)), ('WardBigU','3 · нажато «Бельё»', top(1) + wardList(D.BIG_OUTFIT, 'Underwear')), ('WardMid','3 · обычный объём', top(1) + wardList(D.FAM_OUTFIT)), ('WardMe','3 · твои данные', solo + wardList(HERO))):
    board(f, t, 'Wardrobe', body, SEP, 'minmax(0, .8fr) minmax(0, 1.2fr)' if 'Big' in f else 'minmax(0, 1fr) minmax(0, 1fr)', 'auto minmax(0, 1fr)')
board('Ward2', '2 · слоты на фигуре · заполнено (пример)', 'Wardrobe', div('grid-column: 1 / -1', who3(1)) + doll(D.FAM_OUTFIT, 'Мира Ольхова'), SEP, 'minmax(0, 2.25fr) minmax(0, 1fr)', 'auto minmax(0, 1fr)')

# ─── Familiars ───────────────────────────────────────────────────────────────
STATUS = {'Apprentice Familiar': 'договор ученичества', 'Official Familiar': 'официальный фамильяр', 'Non-Familiar': 'без договора'}; SEV = {'low':'слабо','moderate':'заметно','high':'сильно'}
def big(a, cur, mx): return div('display: grid; grid-template-columns: 24px minmax(0, 1fr) 66px; align-items: center; gap: 8px', f'<b style="font-size: 12px">{a}</b>', bar(100*cur/mx, 9), sp('text-align: right; font-size: 12px; white-space: nowrap', f'{cur} / {mx}'))
def need(n, x): return div('display: grid; grid-template-columns: 88px minmax(0, 1fr) 24px; align-items: center; gap: 8px', sp(f'color: {DIM}', n), bar(x*10, 5), sp('text-align: right; font-size: 12px', f'{x:.1f}'))
def axis(n, x, lo=0): return div('display: grid; grid-template-columns: 94px minmax(0, 1fr) 30px; align-items: center; gap: 8px', sp(f'color: {DIM}', n), mid(x) if lo else bar(x, 6), f'<b style="text-align: right">{x}</b>')
def pair(a, b): return div(f'display: flex; justify-content: space-between; gap: 8px; border-top: 1px solid {LINE}; padding-top: 4px', sp(f'color: {DIM}', a), f'<b style="text-align: right">{e(b)}</b>') if str(b) != '' else ''
tick = lambda t, on: f'<span style="display: inline-flex; align-items: center; gap: 6px; white-space: nowrap; font-size: 12px"><span style="width: 14px; height: 14px; border: 1px solid #8a94a3; border-radius: 3px; display: grid; place-items: center; font-size: 10px">{"✓" if on else ""}</span>{t}</span>'
class Fam:
    def __init__(s, f): s.f = f; s.v = lambda k: tv(f.get(k,'')); s.r = f.get('Rel') or D.REL_FAM; s.p = f['Physiology']; s.name = f['DisplayName']
    def bars(s): return big('HP', s.v('Hp_curr'), s.v('Hp_max')) + big('MP', s.v('Mp_curr'), s.v('Mp_max')) + big('ST', s.v('Sta_curr'), s.v('Sta_max'))
    def needs(s): return need('Пузырь', s.p['Bladder']) + need('Жажда', s.p['Thirst']) + need('Голод', s.p['Hunger']) + need('Возбуждение', s.p['Arousal'])
    def nums(s, f=16):
        cell = lambda n,k: div('display: flex; flex-direction: column; align-items: center', sp(f'font-size: 10.5px; font-weight: 700; color: {DIM}', n), f'<b style="font-size: {f}px">{s.v(k)}</b>')
        return div('display: flex; justify-content: space-between', *[cell(n,k) for n,k in (('STR','Strength'),('AGI','Agility'),('CON','Constitution'),('INT','Intelligence'),('WIS','Wisdom'),('CHA','Charisma'))]) + div(f'display: flex; justify-content: space-between; border-top: 1px solid {LINE}; padding-top: 7px', *[cell(n,k) for n,k in (('P.ATK','Physical_attack'),('P.DEF','Physical_defense'),('M.ATK','Magic_attack'),('M.DEF','Magic_defense'),('M.AST','Magic_assist'))])
    def who(s): return f'{s.v("Race")} · {s.v("Occupation").lower()} · {s.v("Age")}'
    def lvl(s): return f'LVL {s.v("Level")} · EXP {s.v("Exp")} / 1000 · CORE {s.v("Core-points")}'
    def rel(s, last=True): return axis('Привязанность', s.v('Affection')) + axis('Доверие', s.r['Bond'], -100) + axis('Влечение', s.r['Sparks']) + axis('Обида', s.r['Grudge']) + axis('Страх', s.r['Fear']) + (div(f'border-top: 1px solid {LINE}; padding-top: 6px; font-size: 12px; color: {TXT}', sp(f'color: {DIM}','Последнее: '), e(s.r['LastShift'])) if last else '')
    def mood(s): return ''.join(entry(m['State'], m['Cause'], SEV[m['Severity']]) for m in s.f['MentalStates'].values()) + ''.join(entry(i['Subject'], f'{i["Stance"]}; {i["Tension"]}', 'внутри', 3) for i in s.f['InnerThreads'].values()) + ''.join(entry(c['State'], c['Cause'], 'тело') for c in s.f['Conditions'].values())
    def personal(s): return ''.join(pair(a, s.v(k)) for a,k in (('Рост','Height'),('Грудь','Cup_Size'),('Фигура','Body_Measurements'),('Близость, раз','Sex_count'),('Lewdness','Lewdness'),('Control','Control_desire'),('M-level','M_level'))) 
    def kit(s): return [(k, x['Desc'], f'Tier {x["Tier"]}' + (f' · {x["Cost"]}' if x['Cost'] != '—' else '')) for k,x in s.f['Skills'].items()] + [(k, x['Desc'], 'талант') for k,x in s.f['Talents'].items()] + [(k, x['Desc'], 'эффект') for k,x in s.f['Buffs'].items()]
F1, F2, F3 = Fam(D.FAM), Fam(D.FAM2), Fam(D.FAM3)
def famA():
    f = F1
    left = col(div(f'flex: 1; min-height: 0; border: 1.5px dashed {EDGE}; border-radius: 6px; display: grid; place-items: center; color: {DIM}; text-align: center', 'портрет<br>✎ сменить') + card(cap('ЛИЧНОЕ') + div('display: flex; flex-direction: column; gap: 4px', f.personal(), pair('Секрет', 'с 90 привязанности')) + div(f'border-top: 1px solid {LINE}; padding-top: 5px; font-size: 12px', sp(f'color: {DIM}', 'Волосы: '), e(f.v('CurrentHairstyle'))), 'flex: none'))
    head = card(div('display: flex; align-items: center; gap: 14px', div('min-width: 0', div('display: flex; align-items: baseline; gap: 10px', f'<b style="font-size: 18px; white-space: nowrap">{e(f.name)}</b>', sp(f'color: {DIM}; {ell}', e(f.who()))), div(f'color: {DIM}; font-size: 12px; {ell}', f'{f.lvl()} · {STATUS[f.v("Familiar_Status")]} · {f.v("Location")}')), sp('flex: 1',''), tick('рядом', True), tick('в бою', False), sp(f'width: 1px; height: 30px; background: {LINE}; flex: none',''), chip(f.name, True), chip('Торвин'), chip('Ная')), 'flex: none')
    r2 = grid('minmax(0, 1.25fr) minmax(0, 1fr)', card(cap('ТЕЛО') + grid('minmax(0, 1fr) minmax(0, 1fr)', div('display: flex; flex-direction: column; justify-content: space-between', f.bars()) + div('display: flex; flex-direction: column; gap: 5px', f.needs()), '6px 22px')) + card(cap('ХАРАКТЕРИСТИКИ') + f.nums()), '6px', 'flex: none')
    r3 = grid('minmax(0, 1fr) minmax(0, 1.25fr)', card(cap('ОТНОШЕНИЕ К ГЕРОЮ', f.r['Dynamic']) + f.rel()) + card(cap('НАСТРОЙ И СОСТОЯНИЕ') + f.mood()), '6px', 'flex: none')
    kit = card(cap(f'НАВЫКИ, ТАЛАНТЫ, ЭФФЕКТЫ · {len(f.kit())}') + grid('repeat(3, minmax(0, 1fr))', ''.join(entry(*x) for x in f.kit()), '8px 20px'), 'flex: 1')
    return left + col(head + r2 + r3 + kit)
def famB():
    def one(f):
        on = f.v('Is_present')
        return card(div('display: flex; gap: 10px; align-items: center', div(f'width: 54px; height: 54px; border: 1.5px dashed {EDGE}; border-radius: 6px; display: grid; place-items: center; color: {DIM}; font-size: 10px; flex: none', 'портрет'), div('min-width: 0; flex: 1', f'<b style="font-size: 15px">{e(f.name)}</b>', div(f'color: {DIM}; font-size: 11.5px; {ell}', e(f.who())), div(f'color: {DIM}; font-size: 11.5px; {ell}', e(f.v('Location')))), div('display: flex; flex-direction: column; gap: 5px; flex: none', tick('рядом', on), tick('в бою', f.v('Is_in_battle_team'))))
            + div('display: flex; flex-direction: column; gap: 5px', f.bars()) + grid('1fr 1fr', ''.join(div('display: flex; justify-content: space-between; font-size: 12px', sp(f'color: {DIM}', n), f'<b>{x:.1f}</b>') for n,x in (('Пузырь',f.p['Bladder']),('Жажда',f.p['Thirst']),('Голод',f.p['Hunger']),('Возбуждение',f.p['Arousal']))), '3px 22px')
            + div(f'border-top: 1px solid {LINE}; padding-top: 7px; display: flex; flex-direction: column; gap: 6px', f.nums(14))
            + div(f'border-top: 1px solid {LINE}; padding-top: 7px; display: flex; flex-direction: column; gap: 4px', f.rel(False), div(f'font-size: 12px; color: {TXT}; {ell}', e(f.r['Dynamic'])))
            + f.mood().replace('-webkit-line-clamp: 3', '-webkit-line-clamp: 1').replace('-webkit-line-clamp: 2', '-webkit-line-clamp: 1')
            + div(f'border-top: 1px solid {LINE}; padding-top: 7px; display: flex; flex-wrap: wrap; gap: 5px', *[chip(e(k)) for k,_,_ in f.kit()][:4]), 'gap: 8px; overflow: hidden')
    return one(F1) + one(F3) + one(F2)
board('FamA', 'A · один фамильяр на весь экран · заполнено (пример)', 'Familiars', famA(), cols='236px minmax(0, 1fr)')
def famCard(f, on, wide=True):
    here = f.v('Is_present'); hp = 100*f.v('Hp_curr')/f.v('Hp_max')
    tag = sp('border: 1px solid #8a94a3; border-radius: 4px; padding: 0 5px; font-size: 10.5px; flex: none', 'в бою') if f.v('Is_in_battle_team') else ''
    return div(f'{"flex: 1 1 0" if wide else "flex: none"}; min-width: 0; display: flex; gap: 10px; align-items: center; border-radius: 6px; padding: 6px 11px; border: 1px solid {"#c3cad5" if on else LINE}; background: {"#2b323d" if on else CARD}; {"" if here else "opacity: .62"}', face(f.name, 34),
        div('flex: 1; min-width: 0; display: flex; flex-direction: column; gap: 2px', div('display: flex; gap: 8px; align-items: center; min-width: 0', f'<b style="font-size: 13.5px; {ell}; flex: 1">{e(f.name)}</b>', tag), div(f'font-size: 11.5px; color: {DIM}; {ell}', e(f.v('Location'))), div('display: flex', bar(hp, 4))))
def famMain(f, named):
    line = sp(f'color: {DIM}; {ell}', e(f'{f.who()} · {f.lvl()} · {STATUS[f.v("Familiar_Status")]}'))
    head = card(div('display: flex; align-items: center; gap: 16px', f'<b style="font-size: 17px; white-space: nowrap">{e(f.name)}</b>' if named else '', line, sp('flex: 1',''), tick('рядом', True), tick('в бою', False)), 'flex: none; padding: 8px 12px')
    r2 = grid('minmax(0, 1.25fr) minmax(0, 1fr)', card(cap('ТЕЛО') + grid('minmax(0, 1fr) minmax(0, 1fr)', div('display: flex; flex-direction: column; justify-content: space-between', f.bars()) + div('display: flex; flex-direction: column; gap: 5px', f.needs()), '6px 22px')) + card(cap('ХАРАКТЕРИСТИКИ') + f.nums()), '6px', 'flex: none')
    r3 = grid('minmax(0, 1fr) minmax(0, 1.25fr)', card(cap('ОТНОШЕНИЕ К ГЕРОЮ', f.r['Dynamic']) + f.rel()) + card(cap('НАСТРОЙ И СОСТОЯНИЕ') + f.mood()), '6px', 'flex: none')
    kit = card(cap(f'НАВЫКИ, ТАЛАНТЫ, ЭФФЕКТЫ · {len(f.kit())}') + grid('repeat(3, minmax(0, 1fr))', ''.join(entry(*x) for x in f.kit()), '8px 20px'), 'flex: 1')
    return col(head + r2 + r3 + kit)
def famSide(f): return div(f'flex: 1; min-height: 0; border: 1.5px dashed {EDGE}; border-radius: 6px; display: grid; place-items: center; color: {DIM}; text-align: center', 'портрет<br>✎ сменить') + card(cap('ЛИЧНОЕ') + div('display: flex; flex-direction: column; gap: 4px', f.personal(), pair('Секрет', 'с 90 привязанности')) + div(f'border-top: 1px solid {LINE}; padding-top: 5px; font-size: 12px', sp(f'color: {DIM}', 'Волосы: '), e(f.v('CurrentHairstyle'))), 'flex: none')
pick = div('grid-column: 1 / -1; min-width: 0; display: flex; gap: 6px', famCard(F1, True), famCard(F3, False), famCard(F2, False))
board('FamS1', 'A1 · карточки сверху · заполнено (пример)', 'Familiars', pick + col(famSide(F1)) + famMain(F1, False), SEP, '236px minmax(0, 1fr)', 'auto minmax(0, 1fr)')
board('FamS2', 'A2 · список слева · заполнено (пример)', 'Familiars', col(famCard(F1, True, False) + famCard(F3, False, False) + famCard(F2, False, False) + famSide(F1)) + famMain(F1, True), SEP, '236px minmax(0, 1fr)')
board('FamB', 'B · все рядом, без переключения · заполнено (пример)', 'Familiars', famB(), cols='repeat(3, minmax(0, 1fr))')

# ─── World, People ───────────────────────────────────────────────────────────
REP = {'hostile':'враждебны','strained':'натянуто','neutral':'нейтрально','favorable':'расположены','respected':'уважают'}
def axes4(r): 
    cell = lambda n,x,lo=0: div('display: grid; grid-template-columns: 62px minmax(0, 1fr) 28px; gap: 6px; align-items: center; font-size: 11.5px', sp(f'color: {DIM}', n), mid(x, 5) if lo else bar(x, 5), f'<b style="text-align: right">{x}</b>')
    return grid('repeat(2, minmax(0, 1fr))', cell('доверие', r['Bond'], -100) + cell('влечение', r['Sparks']) + cell('обида', r['Grudge']) + cell('страх', r['Fear']), '3px 14px')
def person(n, wide):
    who = div('display: flex; gap: 10px; align-items: center; min-width: 0', face(n['n'], 34), div('min-width: 0', div('display: flex; gap: 8px; align-items: baseline', f'<b style="font-size: 13px; {ell}">{e(n["n"])}</b>', sp(f'border: 1px solid #8a94a3; border-radius: 4px; padding: 0 5px; font-size: 10.5px', 'рядом') if n['here'] else ''), div(f'font-size: 12px; color: {TXT}; {clamp(2)}', e(n['role'])), div(f'font-size: 11.5px; color: {DIM}; {clamp(2)}', e(n['where'] + (f' · виделись {n["seen"]}' if n['seen'] else '')))))
    r = n.get('r'); rel = div('min-width: 0; display: flex; flex-direction: column; gap: 4px', axes4(r), div(f'font-size: 12px; color: {TXT}; {clamp(2)}', e(r['Dynamic']) + sp(f'color: {DIM}', ' · ' + e(r['LastShift'])))) if r else div(f'font-size: 12px; color: {DIM}', 'отношения ещё не сложились')
    return div(f'border-top: 1px solid {LINE}; padding: 9px 0 3px; display: grid; grid-template-columns: {"minmax(0, 1fr) minmax(0, 1.25fr)" if wide else "minmax(0, 1fr)"}; gap: 8px 22px; align-items: center', who, rel)
npc = next(iter(S['Narrative']['NPCs'].values()))
REAL = [{'n': npc['DisplayName'], 'role': npc['Role'], 'where': npc['Location'], 'here': True, 'seen': '', 'r': None}]
def people(full, wide=True): l = D.NPCS if full else REAL; return card(cap(f'ЛЮДИ · {len(l)}', 'фамильяры — на своей вкладке') + ''.join(person(n, wide) for n in l))
def lst(title, items, n=2): return card(cap(f'{title} · {len(items)}') + ''.join(entry(a, d, REP.get(r,'') if r else '', n) for a,d,r in items), 'flex: none') if items else ''
pad = lambda l: [(a,d,None) for a,d in l]
EST = [(x['Name'], x['Location'] + '. ' + x['Desc'], None) for x in M['Real_estate']['Estates'].values()]
def mapbox(h): return div(f'flex: {h}; min-height: 0; border: 1.5px dashed {EDGE}; border-radius: 6px; display: grid; place-items: center; color: {DIM}; text-align: center', 'карта — клик увеличивает<br>✎ сменить картинку')
def none(): return div(f'color: {DIM}; font-size: 12px', 'Места, фракции, руины и события появятся здесь, когда модель их запишет.')
def worldA(): return col(mapbox(1) + grid('minmax(0, 1.4fr) minmax(0, 1fr)', lst('НЕДВИЖИМОСТЬ', EST) + lst('РУИНЫ', pad(D.RUINS)), '6px', 'flex: none')) + col(lst('СОБЫТИЯ', pad(D.EVENTS), 3) + lst('МЕСТА', D.PLACES) + lst('ФРАКЦИИ', pad(D.FACTIONS)).replace('flex: none', 'flex: 1', 1))
def worldB(full):
    if full: return people(True) + col(grid('repeat(2, minmax(0, 1fr))', col(lst('МЕСТА', D.PLACES) + lst('РУИНЫ', pad(D.RUINS))) + col(lst('СОБЫТИЯ', pad(D.EVENTS), 3) + lst('ФРАКЦИИ', pad(D.FACTIONS))), '6px', 'flex: none') + lst('НЕДВИЖИМОСТЬ', EST) + mapbox(1))
    return people(False) + col(lst('НЕДВИЖИМОСТЬ', EST, 3) + card(cap('МЕСТА, ФРАКЦИИ, РУИНЫ, СОБЫТИЯ · 0') + none(), 'flex: none') + mapbox(1))
board('WorldA', 'A · только мир, люди отдельной вкладкой · заполнено (пример)', 'World', worldA(), SEP, 'minmax(0, 1.9fr) minmax(0, 1fr)')
board('PeopleA', 'A · вкладка People · заполнено (пример)', 'People', people(True), SEP)
board('WorldBfull', 'B · мир и люди вместе · заполнено (пример)', 'World', worldB(True), cols='minmax(0, 1fr) minmax(0, 1fr)')
def lst2(title, items): return card(cap(f'{title} · {len(items)}') + ''.join(entry(a, d, REP.get(r,'') if r else '', 4) for a,d,r in items), 'flex: none') if items else ''
board('World2', 'A без карты и недвижимости · заполнено (пример)', 'World', col(lst2('СОБЫТИЯ', pad(D.EVENTS)) + lst2('ФРАКЦИИ', pad(D.FACTIONS))) + col(lst2('МЕСТА', D.PLACES) + lst2('РУИНЫ', pad(D.RUINS))), SEP, 'repeat(2, minmax(0, 1fr))')
json.dump(BOARDS, open(OUT+'/../boards.json','w',encoding='utf-8'), ensure_ascii=False)
print(len(BOARDS), 'boards')
