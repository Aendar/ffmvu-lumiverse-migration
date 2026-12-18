import json, html, sys
S = json.load(open(sys.argv[1], encoding='utf-8'))['Mainchar']; OUT = sys.argv[2]
v = lambda k: S[k][0]
e = html.escape
DIM='#9aa4b2'; LINE='#2e3440'; CARD='#1b1f26'
cap = lambda t, r='': f'<div style="display: flex; justify-content: space-between; align-items: baseline; gap: 10px; flex: none"><span style="font-size: 10.5px; font-weight: 700; letter-spacing: .08em; color: {DIM}">{t}</span><span style="font-size: 11.5px; color: {DIM}">{r}</span></div>'
card = lambda body, extra='': f'<div style="background: {CARD}; border: 1px solid {LINE}; border-radius: 6px; padding: 10px 12px; display: flex; flex-direction: column; gap: 8px; min-height: 0; {extra}">{body}</div>'
btn = lambda t: f'<span style="border: 1px solid #5b6573; border-radius: 5px; padding: 2px 8px; font-size: 11px; color: {DIM}; flex: none">{t}</span>'
clamp = lambda n: f'display: -webkit-box; -webkit-line-clamp: {n}; -webkit-box-orient: vertical; overflow: hidden'
ell = 'white-space: nowrap; overflow: hidden; text-overflow: ellipsis'

def left(full):
    core = 5 if full else v('Core-points'); exp = 640 if full else v('Exp'); lvl = v('Level')
    st,ag,co,it,wi,l = (v(k) for k in ('Strength','Agility','Constitution','Intelligence','Wisdom','Level'))
    hpb = 10 if full else 0; arm = 5 if full else 0
    if full: wi += 1
    lv = card(f'<div style="display: flex; align-items: center; gap: 12px"><b style="font-size: 15px; white-space: nowrap">LVL {lvl}</b><div style="flex: 1; height: 8px; border-radius: 4px; background: #11141a; border: 1px solid {LINE}; overflow: hidden"><div style="width: {exp/10}%; height: 100%; background: #5b6573"></div></div><span style="color: {DIM}; white-space: nowrap">EXP {exp} / 1000</span><span style="width: 1px; height: 16px; background: {LINE}"></span><span style="white-space: nowrap; color: {"#e5e9f0" if core else DIM}">CORE <b>{core}</b></span></div>', 'flex: none')
    names = [('STR','сила',st),('AGI','ловкость',ag),('CON','телосложение',co),('INT','интеллект',it),('WIS','мудрость',wi),('CHA','харизма',v('Charisma'))]
    plus = lambda a: f'<span style="width: 18px; height: 18px; border: 1px solid #8a94a3; border-radius: 4px; display: grid; place-items: center; font-size: 13px; line-height: 1">+</span>' if core and a != 'CHA' else ''
    tiles = ''.join(f'<div style="border: 1px solid {LINE}; border-radius: 5px; padding: 5px 9px 6px; display: flex; flex-direction: column; gap: 1px"><div style="display: flex; align-items: center; gap: 7px"><span style="font-size: 11.5px; font-weight: 700; letter-spacing: .06em; flex: 1">{a}</span><b style="font-size: 18px; line-height: 1.15">{n}</b>{plus(a)}</div><div style="font-size: 11px; color: {DIM}">{b}</div></div>' for a,b,n in names)
    at = card(cap('АТРИБУТЫ', 'свободных очков: 5' if core else '') + f'<div style="display: grid; grid-template-columns: repeat(3, minmax(0, 1fr)); gap: 6px">{tiles}</div>', 'flex: none')
    wd = sum(x.get('WeaponDamage',0) or 0 for x in S['Equipment'].values())
    q = lambda n, why: f'<span style="color: #c3cad5">{n}</span> {why}'
    sta = 50+co*3+ag*2+l*5//3; extra = v('Sta_max') - sta
    half = lambda x: str(x).replace('.0','').replace('.',',')
    rows = [
        ('HP','здоровье', 20+co*3+l*6+hpb, [q(20,'база'), q(co*3,'CON×3'), q(l*6,'LVL×6')] + ([q(hpb,'вещи')] if hpb else [])),
        ('MP','мана', (50+it*4+wi*2+l*5)//3, [q(50,'база'), q(it*4,'INT×4'), q(wi*2,'WIS×2'), q(l*5,'LVL×5')]),
        ('ST','выносливость', v('Sta_max'), [q(50,'база'), q(co*3,'CON×3'), q(ag*2,'AGI×2'), q(l*5//3,'LVL')] + ([q(extra,'вне формулы')] if extra else [])),
        ('P.ATK','физ. атака', st*2+l*2+wd, [q(st*2,'STR×2'), q(l*2,'LVL×2'), q(wd,'оружие')]),
        ('P.DEF','физ. защита', int(co/2+l*3)+arm, [q(half(co/2),'CON÷2'), q(l*3,'LVL×3')] + ([q(arm,'броня')] if arm else [])),
        ('M.ATK','маг. атака', it*2+l*2, [q(it*2,'INT×2'), q(l*2,'LVL×2')]),
        ('M.DEF','маг. защита', int(wi/2+l*3), [q(half(wi/2),'WIS÷2'), q(l*3,'LVL×3')]),
        ('M.AST','маг. поддержка', int(wi*1.5+it*.5+l*1.5), [q(half(wi*1.5),'WIS×1,5'), q(half(it*.5),'INT÷2'), q(half(l*1.5),'LVL×1,5')]),
    ]
    if not full:
        for (a,_,n,_2),k in zip(rows,['Hp_max','Mp_max','Sta_max','Physical_attack','Physical_defense','Magic_attack','Magic_defense','Magic_assist']): assert n==v(k),(a,n,v(k))
    r = ''.join(f'<div style="flex: 1; min-height: 0; border-top: 1px solid {LINE}; display: grid; grid-template-columns: minmax(0, 1fr) auto; align-items: center; column-gap: 12px"><div style="min-width: 0"><div><b style="font-size: 12px; letter-spacing: .04em">{a}</b> <span style="color: {DIM}">{b}</span></div><div style="font-size: 11px; color: {DIM}; white-space: nowrap">{(" + ").join(d) if a != "MP" else "(" + " + ".join(d) + ") ÷ 3"}</div></div><b style="font-size: 18px">{n}</b></div>' for a,b,n,d in rows)
    dv = card(cap('БОЕВЫЕ', 'из чего складывается') + f'<div style="flex: 1; min-height: 0; display: flex; flex-direction: column">{r}</div>', 'flex: 1')
    return f'<div style="display: flex; flex-direction: column; gap: 6px; min-height: 0">{lv}{at}{dv}</div>'

def item(name, tags, bonus, desc, n=1):
    return f'<div style="border-top: 1px solid {LINE}; padding-top: 7px; min-width: 0; display: flex; flex-direction: column; gap: 2px"><div style="display: flex; justify-content: space-between; gap: 12px; align-items: baseline"><b style="font-size: 13px">{e(name)}</b><b style="font-size: 12px; white-space: nowrap">{e(bonus)}</b></div><div style="display: flex; align-items: center; gap: 6px"><span style="font-size: 11px; color: {DIM}; flex: 1; {ell}">{e(tags)}</span>{btn("Снять")}{btn("×")}</div><div style="font-size: 12px; color: #c3cad5; {clamp(n)}">{e(desc)}</div></div>'

def right(full):
    slots = 'рука 1/2 · тело 1/1 · аксессуары 1/3 · прочее 1/10' if full else 'рука 1/2 · тело 0/1 · аксессуары 0/3 · прочее 0/10'
    sw = list(S['Equipment'].values())[0]
    first = item(sw['Name'], f'Weapon · Hand · {sw["Rarity"]} · ур. {sw["Level"]}', f'урон +{sw["WeaponDamage"]}', sw['Desc'], 1 if full else 2)
    if full:
        eq = first + item('Пример: поясная сумка','Equipment · Misc · Common · ур. 1','HP +10','Описание второго предмета в одну строку, дальше многоточие, целиком по клику') + item('Пример: стёганая куртка','Armor · Body · Common · ур. 1','P.DEF +5','Описание доспеха') + item('Пример: медное кольцо','Accessory · Finger · Uncommon · ур. 1','WIS +1','Описание кольца')
        eq = f'<div style="display: grid; grid-template-columns: repeat(2, minmax(0, 1fr)); gap: 7px 18px">{eq}</div>'
    else: eq = first
    out = card(cap('ЭКИПИРОВКА · ' + ('4' if full else '1'), slots) + eq, 'flex: none')
    def sk(n, d): return f'<div style="border-top: 1px solid {LINE}; padding-top: 6px; min-width: 0"><div style="display: flex; justify-content: space-between; gap: 8px"><b style="font-size: 12.5px; {ell}">{n}</b><span style="color: {DIM}">×</span></div><div style="font-size: 11.5px; color: {DIM}; {clamp(2)}">{d}</div></div>'
    if full:
        g = lambda cells: f'<div style="display: grid; grid-template-columns: repeat(3, minmax(0, 1fr)); gap: 7px 18px">{cells}</div>'
        out += card(cap('НАВЫКИ · 6', 'клик — подробности и правка') + g(''.join(sk(f'Пример навыка {k}', 'Описание навыка так, как его записала модель, до двух строк; дальше многоточие') for k in range(1,7))), 'flex: none')
        out += card(cap('ТАЛАНТЫ · 3') + g(''.join(sk(f'Пример таланта {k}', 'Описание таланта до двух строк') for k in range(1,4))), 'flex: none')
    else:
        out += f'<div style="display: grid; grid-template-columns: 1fr 1fr; gap: 6px; flex: none">{card(cap("НАВЫКИ · 0","навыков пока нет"))}{card(cap("ТАЛАНТЫ · 0","талантов пока нет"))}</div>'
    buffs = S['Buffs']
    # One group per key prefix, like the Overview; a first sentence shared by the whole group is shown once.
    first = {b['Desc'].split('. ')[0] + '.' for b in buffs.values()}; shared = first.pop() if len(first) == 1 else ''
    prefix = next(iter(buffs)).split('_')[0]
    short = lambda k: k.split('_',1)[1].replace('_',' ')
    head = f'<div style="display: flex; gap: 10px; align-items: baseline; min-width: 0; flex: none"><b style="font-size: 13px; white-space: nowrap">{e(prefix)} ×{len(buffs)}</b><span style="color: {DIM}; font-size: 12px; {ell}">{e(shared)}</span></div>'
    if full:
        body = '<div style="display: flex; flex-wrap: wrap; gap: 6px">' + ''.join(f'<span style="border: 1px solid #5b6573; border-radius: 11px; padding: 1px 10px; font-size: 12px">{e(short(k))}</span>' for k in buffs) + '</div>'
    else:
        items = list(buffs.items())
        cell = lambda k,b,last: f'<div style="border-top: 1px solid {LINE}; padding-top: 6px; min-width: 0; min-height: 0; overflow: hidden{"; grid-column: 1 / 3" if last else ""}"><div style="display: flex; justify-content: space-between; gap: 8px"><b style="font-size: 12.5px">{e(short(k)[0].upper()+short(k)[1:])}</b><span style="color: {DIM}">×</span></div><div style="font-size: 12px; color: #c3cad5; {clamp(3 if last else 4)}">{e(b["Desc"][len(shared):].strip())}</div></div>'
        body = '<div style="flex: 1; min-height: 0; display: grid; grid-template-columns: repeat(2, minmax(0, 1fr)); grid-auto-rows: auto; align-content: space-between; gap: 6px 18px">' + ''.join(cell(k,b,i == len(items)-1 and len(items)%2 == 1) for i,(k,b) in enumerate(items)) + '</div>'
    out += card(cap(f'ЭФФЕКТЫ · {len(buffs)}', 'баффы и недуги · клик — полный текст') + head + body, 'flex: 1')
    return f'<div style="display: flex; flex-direction: column; gap: 6px; min-height: 0; min-width: 0">{out}</div>'

def page(title, full):
    tabs = ''.join(f'<span{" style=%scolor: #e5e9f0; font-weight: 600%s" % (chr(34),chr(34)) if t=="Attributes" else ""}>{t}</span>' for t in ['Overview','Attributes','Familiars','Wardrobe','Items','Others','FF State','Variables'])
    return f'''<!doctype html>
<html lang="ru">
<head>
<meta charset="utf-8">
<title>{title}</title>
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
<div style="height: 45px; flex: none; display: flex; align-items: center; gap: 26px; padding: 0 18px; border-bottom: 1px solid #2e3440; color: #9aa4b2; font-size: 14px">{tabs}</div>
<div style="flex: 1; min-height: 0; padding: 8px; display: grid; grid-template-columns: 400px minmax(0, 1fr); grid-template-rows: minmax(0, 1fr); gap: 6px">
{left(full)}
{right(full)}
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
open(OUT+'/T1.dc.html','w',encoding='utf-8').write(page('Attributes — схема T1', False))
open(OUT+'/T1full.dc.html','w',encoding='utf-8').write(page('Attributes — схема T1, заполнено', True))
