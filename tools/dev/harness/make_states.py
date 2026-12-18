"""Build harness states from the owner's portable snapshot (not in this public repo).

Usage: python3 -I make_states.py <snapshot.json> <out_dir>
Writes state_real.json (snapshot as is) and state_full.json (same state plus
4 sample familiars, 3 quests, a condition, higher needs and HPH body numbers),
to look at the Overview with every block filled.
"""
import copy, json, sys

src, out = sys.argv[1], sys.argv[2]
st = json.load(open(src, encoding='utf-8'))['state']
json.dump(st, open(out + '/state_real.json', 'w', encoding='utf-8'), ensure_ascii=False)

def fam(name, loc, present, hp, sta, mp, phys, moods):
    return {
        'Name': [name, 'Name'], 'Location': [loc, 'Location'], 'Is_present': [present, 'Is_present'],
        'Hp_curr': [hp[0], 'HP'], 'Hp_max': [hp[1], 'HP'], 'Sta_curr': [sta[0], 'ST'], 'Sta_max': [sta[1], 'ST'],
        'Mp_curr': [mp[0], 'MP'], 'Mp_max': [mp[1], 'MP'],
        'Physiology': {'Bladder': phys[0], 'Thirst': phys[1], 'Hunger': phys[2], 'Arousal': phys[3]},
        'MentalStates': {f'm{i}': {'State': m, 'Severity': 'low', 'Status': 'active'} for i, m in enumerate(moods)},
    }

full = copy.deepcopy(st)
full['Familiar'] = {
    'f1': fam('Familiar One', 'кухня', True, (50, 50), (109, 109), (37, 37), (2, 0.5, 1, 2), ['спокойна']),
    'f2': fam('Familiar Two', 'рядом, в отряде', True, (43, 60), (66, 120), (52, 52), (3, 1, 2, 1), ['насторожена, но держится рядом']),
    'f3': fam('Familiar Three', 'порт', False, (70, 70), (88, 100), (24, 60), (1, 2, 4, 0), ['скучает, ждёт письма']),
    'f4': fam('Familiar Four', 'лес', False, (18, 62), (29, 115), (40, 40), (1, 3, 3, 0), ['враждебна, держит дистанцию']),
}
full['Mainchar']['Quests'] = {
    'Первый_квест': {'Desc': 'Короткое описание первого квеста в одну строку', 'Difficulty': 'средне', 'Reward': 'что-то полезное'},
    'Второй_квест': {'Desc': 'Длинное описание второго квеста, чтобы проверить обрезку в две строки и многоточие в конце карточки', 'Difficulty': 'сложно', 'Reward': '—'},
    'Третий_квест': {'Desc': 'Описание третьего квеста', 'Difficulty': 'легко', 'Reward': 'спокойная зима'},
}
full['Mainchar']['Conditions'] = {'c1': {'State': 'Усталость', 'Severity': 'moderate', 'Status': 'active', 'Cause': 'долгий день'}}
full['Mainchar']['Physiology'].update({'Bladder': 6.2, 'Thirst': 3.4, 'Hunger': 7.8, 'Arousal': 9.1})
full['Mainchar']['Physiology'].setdefault('Reproductive', {})['SemenMl'] = 310
full['Narrative']['Scene']['HPH'] = {'player': {'Penis': {'LengthCm': 20, 'GirthCm': 15}}}
json.dump(full, open(out + '/state_full.json', 'w', encoding='utf-8'), ensure_ascii=False)
print('ok')
