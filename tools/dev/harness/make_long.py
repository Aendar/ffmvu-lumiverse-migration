"""Two harness states that catch layout faults. No text from anyone's game.

Usage: python3 -I make_long.py <state.json> <out_dir>
long.json    every free text is far longer than usual, names included
sparse.json  one familiar with short attribute names, eight people, few records
"""
import copy, json, sys
from urllib.parse import quote

src, out = sys.argv[1], sys.argv[2]
st = json.load(open(src, encoding='utf-8'))
L = lambda n: ('Старая мельница за вторым бродом, куда по осени сходятся обозы и где на постоялом дворе всегда горит свет, хотя хозяина давно никто не видел и ключи лежат под третьей доской крыльца. ' * 4)[:n].strip()
DATE, OLD = 'день семнадцатый месяца долгих туманов, 812 год от основания города', 'день девятый месяца долгих туманов, 812 год от основания города'

def names(rec, size):
    for k, v in (rec or {}).items():
        if not isinstance(v, dict): continue
        base = str(v.get('Name') or k.replace('_', ' '))
        v['Name'] = (base + ' из дальней кладовой старого хранителя маяка')[:size]
        for f in ('Desc', 'Appearance', 'Look'):
            if f in v: v[f] = (str(v[f]) + ' ' + L(260))[:320]
        if v.get('State'): v['State'] = str(v['State']) + ', ' + L(50).lower()
        if v.get('Cause'): v['Cause'] = L(140)
        if v.get('Cost'): v['Cost'] = '12% MP и одна мерная ложка соли'
        if v.get('Reward') and 'Desc' in v: v['Reward'] = '350 золотых, право ночлега в башне и бочонок янтарного мёда'

long = copy.deepcopy(st)
long['World'].update({'Date': [DATE, 'Date'], 'Time': ['05:47', 'Time'], 'Weather': [L(95), 'Weather'], 'Location': [L(130), 'Location']})
m = long['Mainchar']
m['Name'] = ['Константин-Александр Верхнереченский', 'Name']
for k in ('Skills', 'Talents', 'Buffs', 'Equipment', 'Inventory', 'Outfit', 'Quests', 'Ailments'): names(m.get(k), 64)
m['Conditions'] = {f'c{i}': {'State': L(n), 'Severity': s, 'Status': 'active', 'Cause': L(120)} for i, (n, s) in enumerate(((38, 'high'), (92, 'moderate'), (20, 'low')))}
for k, v in (('Hp_curr', 2840), ('Hp_max', 3950), ('Mp_curr', 1400), ('Mp_max', 2200), ('Sta_curr', 980), ('Sta_max', 2100), ('Exp', 985), ('Level', 137), ('Core-points', 35), ('Strength', 412), ('Magic_assist', 1204)): m[k] = [v, k]
nar = long['Narrative']; nar['Scene']['Focus'] = L(170)
for i, (fid, f) in enumerate(long['Familiar'].items()):
    f.pop('Name', None); f['DisplayName'] = ('Мирабелла-Теодора Ольховская из Нижнего Предместья', 'Торвин', 'Наянара Лисохвостая')[i % 3]
    f['Location'] = [L(90 + i * 30), 'Location']; f['Occupation'] = ['Странствующая травница, повитуха и хранительница переправы', '']; f['CurrentHairstyle'] = [L(90), '']
    for k in ('Skills', 'Talents', 'Buffs', 'Ailments', 'Equipment', 'Inventory', 'Outfit', 'Spells'): names(f.get(k), 64)
    f['MentalStates'] = {f'm{j}': {'State': L(60 + j * 20), 'Severity': 'moderate', 'Status': 'active', 'Cause': L(120)} for j in range(3)}
    f['Conditions'] = {'c': {'State': L(70), 'Severity': 'high', 'Status': 'active', 'Cause': L(90)}}
    f['Hp_curr'], f['Hp_max'] = [1480, ''], [2950, '']
for i, (nid, n) in enumerate(nar['NPCs'].items()):
    if nid in long['Familiar']: continue
    n['DisplayName'] = ('Неизвестный погонщик с обожжённой рукой и чужим перстнем', 'Ян', 'Староста Верхнего Брода Елисей Тимофеевич')[i % 3]
    n['Status'] = (L(88), 'ранен', L(40))[i % 3]; n['Role'] = L(110); n['Location'] = L(95); n['LastSeenAt'] = {'Date': OLD, 'Time': '12:05'}
for r in nar['Relationships'].values(): r['Dynamic'] = L(130); r['LastShift'] = L(190); r['Bond'] = r.get('Bond', 12)
w = long['World_Calc']
for k in ('Events', 'Locations', 'Factions', 'Ruins'): names(w.get(k), 64)
w.setdefault('Events', {})['mill_fire_rescue'] = {'OccurredAt': {'Date': OLD, 'Time': '11:40'}, 'ObservedAt': {'Date': DATE, 'Time': '09:15'}, 'Summary': L(210)}
json.dump(long, open(out + '/long.json', 'w', encoding='utf-8'), ensure_ascii=False)

sparse = copy.deepcopy(st)
sparse['World'].update({'Date': [DATE, 'Date'], 'Time': ['13:40', 'Time'], 'Weather': ['Холодный пасмурный день; дороги сырые после дождя, в низинах держится туман', 'Weather'], 'Location': ['Малый посад, съёмная комната над пекарней', 'Location']})
m = sparse['Mainchar']
m['Quests'] = {}; m['Skills'] = {}; m['Talents'] = {}
fid, f = next(iter(sparse['Familiar'].items()))
for k in ('Skills', 'Talents', 'Buffs', 'Ailments', 'MentalStates', 'InnerThreads', 'Conditions'): f[k] = {}
for long_name, short in (('Strength', 'STR'), ('Agility', 'AGI'), ('Constitution', 'CON'), ('Intelligence', 'INT'), ('Wisdom', 'WIS'), ('Charisma', 'CHA')): f[short] = f.pop(long_name)[0]
f.pop('Core-points', None); f['Level'] = [1, '']; f['Exp'] = [700, '']
f['Location'] = ['Малый посад, съёмная комната над пекарней', '']; f['CurrentHairstyle'] = ['Очень длинные густые волосы с мягкой волной распущены, с прямым пробором.', '']
f['Image'] = ['data:image/svg+xml,' + quote('<svg xmlns="http://www.w3.org/2000/svg" width="600" height="900"><rect width="600" height="900" fill="#5b3a4a"/><circle cx="300" cy="260" r="120" fill="#e6c2ac"/><rect x="150" y="400" width="300" height="500" rx="60" fill="#3a2c5a"/></svg>'), 'Image']
sparse['Familiar'] = {fid: f}
nar = sparse['Narrative']; nar['Scene']['Focus'] = 'Герой и его спутница остаются в комнате над пекарней и решают, идти ли дальше сегодня'
nar['Scene']['PresentNPCs'] = [fid]
people = [('Матвеич', 'Чинит лодки и держит хозяйство у переправы; к герою относится как к надёжному работнику.', (4, 0, 0, None), 0), ('Варвара', 'Ведёт дом и лечит раненых; готова продавать путникам простую еду.', None, 0),
          ('Тимофей', 'Расспрашивает задержанных и выясняет, остались ли сообщники на верхней дороге.', (15, 0, 0, 0), 0), ('Силантий', 'Спасён и лечится в доме старосты.', (15, 0, 0, 0), 1),
          ('Неизвестный погонщик с перевязанной рукой', 'Тяжело ранен, без сознания; под надзором старосты.', None, 1), ('Неизвестный погонщик с рыжей бородой', 'Ранен и задержан в посаде.', None, 1),
          ('Неизвестный погонщик у телеги', 'Ранен и задержан в посаде.', None, 1), ('Неизвестный лучник', 'Сдался; сидит связанным и помогает с расспросами из страха за свою жизнь.', (-5, 0, 10, 35), 1)]
nar['NPCs'] = {fid: nar['NPCs'].get(fid, {'ID': fid, 'DisplayName': f['DisplayName']})}
nar['Relationships'] = {k: r for k, r in nar['Relationships'].items() if fid in (r.get('A'), r.get('B'))}
for i, (name, status, rel, old) in enumerate(people):
    nid = f'npc_01{i:02d}'
    nar['NPCs'][nid] = {'ID': nid, 'DisplayName': name, 'Status': status, 'Location': 'Малый посад, дом старосты у общего колодца' if i > 1 else 'Малый посад, лодочный сарай', 'LastSeenAt': {'Date': OLD if old else DATE, 'Time': f'{5 + i:02d}:20'}}
    if rel: nar['Relationships']['r%d' % i] = {'A': 'player', 'B': nid, 'Bond': rel[0], 'Sparks': rel[1], 'Grudge': rel[2], **({} if rel[3] is None else {'Fear': rel[3]}), 'Dynamic': 'Местный заказчик, довольный удачным исходом.', 'LastShift': 'Герой вернул пропавший груз и четверых задержанных, после чего дал толковый отчёт.'}
sparse['World_Calc'] = {'Events': {'lost_cargo_returned': {'OccurredAt': {'Date': OLD, 'Time': '11:40'}, 'ObservedAt': {'Date': OLD, 'Time': '11:40'}, 'Summary': 'Герой и его спутница нашли пропавший груз и доставили задержанных в Малый посад.'}}}
json.dump(sparse, open(out + '/sparse.json', 'w', encoding='utf-8'), ensure_ascii=False)
print('ok')
