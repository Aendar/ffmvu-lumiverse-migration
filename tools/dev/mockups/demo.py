"""Invented sample data on top of the owner's state, to see every block filled."""
import copy
T = lambda v, l='': [v, l]

def simple_outfit(old):
    """The same conversion the engine will do: ten fields -> Name / Slot / Look / State / Worn."""
    out = {}
    fine = {'', 'intact', 'целое', 'целая', 'целые', 'чистое', 'чистая', 'чистые', 'новое'}
    for bucket, worn in (('Worn', True), ('Wardrobe', False)):
        for key, it in (old.get(bucket) or {}).items():
            color = (it.get('Color') or '').strip(' .').lower(); name = it.get('Name') or key
            stem = color.split('-')[-1][:5]
            if color and stem not in name.lower(): name += f' ({color})'
            slot = {'Underwear': 'Underwear', 'Outerwear': 'Outerwear'}.get(it.get('Layer'), it.get('Slot') or 'Extra')
            look = '; '.join(x.strip(' .') for x in (it.get('Material') or '', it.get('Appearance') or '') if x.strip(' .'))
            item = {'Name': name, 'Slot': slot, 'Look': look, 'Worn': worn}
            cond = (it.get('Condition') or '').strip(' .')
            if cond.lower() not in fine: item['State'] = cond
            out[key] = item
    return out

W = lambda name, slot, look, worn=True, state=None: {'Name': name, 'Slot': slot, 'Look': look, 'Worn': worn, **({'State': state} if state else {})}
HERO_EXTRA = {
    'плащ': W('Дорожный плащ (тёмно-серый)', 'Outerwear', 'плотная шерсть; длинный, с глубоким капюшоном и костяной застёжкой', False, 'подол в засохшей глине'),
    'рубаха2': W('Запасная рубаха (небелёная)', 'Torso', 'грубый лён; прямая, без ворота', False),
}
FAM_OUTFIT = {
    'накидка': W('Короткая накидка (хвойная)', 'Outerwear', 'валяная шерсть; до локтей, с кожаной завязкой', False),
    'блуза': W('Блуза с широкими рукавами (молочная)', 'Torso', 'тонкий лён; собрана у запястий, мелкие пуговицы спереди'),
    'юбка': W('Юбка до колена (тёмно-зелёная)', 'Legs', 'плотная саржа; разрез сбоку, широкий пояс', True, 'запачкана у подола'),
    'чулки': W('Чулки до бедра (тёмно-оливковые)', 'Legs', 'гладкий трикотаж; плотная кромка, держатся на лентах'),
    'бельё': W('Короткие панталоны (белые)', 'Underwear', 'мягкий хлопок; кружево по краю'),
    'сапоги': W('Высокие сапоги (чёрные)', 'Feet', 'телячья кожа; низкий каблук, шнуровка сзади'),
    'ночная': W('Ночная сорочка (серая)', 'Torso', 'старый мягкий хлопок; до середины бедра', False),
    'лента': W('Лента для волос (красная)', 'Head', 'шёлк; узкая, в два оборота'),
    'шляпа': W('Соломенная шляпа (светлая)', 'Head', 'плетёная солома; широкие поля', False),
    'пояс': W('Травничий пояс (рыжий)', 'Extra', 'толстая кожа; шесть петель под склянки'),
    'дорожные': W('Дорожные штаны (серые)', 'Legs', 'плотный лён; высокие, на завязках', False, 'порваны на колене'),
}
# A full wardrobe: many sets of underwear and many extras.
BIG_OUTFIT = {str(n): i for n, i in enumerate([
    W('Лента для волос (красная)', 'Head', 'шёлк; узкая, в два оборота'),
    W('Блуза с широкими рукавами (молочная)', 'Torso', 'тонкий лён; собрана у запястий, мелкие пуговицы спереди'),
    W('Юбка до колена (тёмно-зелёная)', 'Legs', 'плотная саржа; разрез сбоку, широкий пояс', True, 'запачкана у подола'),
    W('Чулки до бедра (тёмно-оливковые)', 'Legs', 'гладкий трикотаж; плотная кромка, держатся на лентах'),
    W('Корсаж на шнуровке (чёрный)', 'Underwear', 'атлас на косточках; шнуровка спереди, до талии'),
    W('Короткие панталоны (чёрные)', 'Underwear', 'мягкий хлопок; кружево по краю'),
    W('Пояс с подвязками (чёрный)', 'Underwear', 'атлас; четыре ленты с застёжками'),
    W('Высокие сапоги (чёрные)', 'Feet', 'телячья кожа; низкий каблук, шнуровка сзади'),
    W('Травничий пояс (рыжий)', 'Extra', 'толстая кожа; шесть петель под склянки'),
    W('Перчатки без пальцев (коричневые)', 'Extra', 'мягкая замша; до середины предплечья'),
    W('Бархотка (тёмно-синяя)', 'Extra', 'бархат; маленькая серебряная пряжка'),
    W('Серьги-капли (серебряные)', 'Extra', 'серебро; мелкий прозрачный камень'),
    W('Соломенная шляпа (светлая)', 'Head', 'плетёная солома; широкие поля', False), W('Шерстяной платок (серый)', 'Head', 'тонкая шерсть; с бахромой', False), W('Капор (тёмно-синий)', 'Head', 'сукно; завязки под подбородком', False),
    W('Короткая накидка (хвойная)', 'Outerwear', 'валяная шерсть; до локтей, с кожаной завязкой', False), W('Дорожный плащ (серый)', 'Outerwear', 'вощёное сукно; до щиколоток, капюшон', False, 'подол в глине'), W('Стёганая безрукавка (бурая)', 'Outerwear', 'лён на шерсти; на крючках', False),
    W('Ночная сорочка (серая)', 'Torso', 'старый мягкий хлопок; до середины бедра', False), W('Рабочая рубаха (небелёная)', 'Torso', 'грубый лён; закатанные рукава', False, 'пятна от трав'), W('Праздничная блуза (белая)', 'Torso', 'батист; вышивка по вороту', False), W('Вязаная кофта (горчичная)', 'Torso', 'крупная вязка; костяные пуговицы', False), W('Платье (вишнёвое)', 'Torso', 'плотный шёлк; открытые плечи, длина в пол', False), W('Туника (голубая)', 'Torso', 'лён; без рукавов', False),
    W('Дорожные штаны (серые)', 'Legs', 'плотный лён; высокие, на завязках', False, 'порваны на колене'), W('Длинная юбка (чёрная)', 'Legs', 'шерсть; в пол', False), W('Чулки до бедра (белые)', 'Legs', 'тонкий шёлк; кружевная кромка', False), W('Шерстяные гольфы (бежевые)', 'Legs', 'толстая вязка; до колена', False), W('Чулки в сетку (чёрные)', 'Legs', 'шёлковая сетка; мелкая ячейка', False, 'зацепка сзади'),
    W('Короткие панталоны (белые)', 'Underwear', 'мягкий хлопок; кружево по краю', False), W('Короткие панталоны (розовые)', 'Underwear', 'мягкий хлопок; бантик спереди', False), W('Кружевные трусики (красные)', 'Underwear', 'тонкое кружево; низкая посадка', False), W('Кружевные трусики (белые)', 'Underwear', 'тонкое кружево; низкая посадка', False), W('Шёлковые трусики (лавандовые)', 'Underwear', 'шёлк; завязки по бокам', False), W('Простые трусы (серые)', 'Underwear', 'хлопок; высокая посадка', False), W('Лиф на завязках (белый)', 'Underwear', 'хлопок; без косточек', False), W('Кружевной лиф (красный)', 'Underwear', 'кружево; тонкие бретели', False), W('Бюстье (лавандовое)', 'Underwear', 'шёлк; косточки', False), W('Нижняя сорочка (белая)', 'Underwear', 'батист; тонкие бретели', False), W('Тёплые панталоны (бурые)', 'Underwear', 'шерсть; до колена', False),
    W('Домашние туфли (красные)', 'Feet', 'войлок; без задника', False), W('Башмаки (коричневые)', 'Feet', 'грубая кожа; деревянная подошва', False), W('Сандалии (светлые)', 'Feet', 'ремешки из сыромяти', False),
    W('Перчатки (чёрные)', 'Extra', 'тонкая кожа; до локтя', False), W('Шейный платок (зелёный)', 'Extra', 'шёлк; мелкий узор', False), W('Плетёный пояс (красный)', 'Extra', 'шерсть; с кистями', False), W('Кожаный ошейник (чёрный)', 'Extra', 'мягкая кожа; стальное кольцо', False), W('Браслет (медный)', 'Extra', 'медь; насечка листьями', False), W('Подвязка (белая)', 'Extra', 'кружево; голубая лента', False), W('Шаль (бордовая)', 'Extra', 'тонкая шерсть; бахрома', False), W('Фартук (небелёный)', 'Extra', 'лён; большой карман', False, 'пятна от трав'),
])}
EQUIP = {
    'куртка': {'Name': 'Стёганая куртка', 'Type': 'Armor', 'Slot': 'Body', 'Rarity': 'Common', 'Level': 1, 'ArmorPDefBonus': 3, 'Desc': 'Простая защита от ножа и веток.'},
    'кольцо': {'Name': 'Медное кольцо', 'Type': 'Accessory', 'Slot': 'Finger', 'Rarity': 'Fine', 'Level': 1, 'MaxHPBonus': 20, 'Desc': 'Тонкий ободок с насечкой внутри.'},
}
INV = {
    'gold': {'Name': 'Золотая монета', 'Type': 'Currency', 'Qty': 3, 'Desc': ''},
    'silver': {'Name': 'Серебряная монета', 'Type': 'Currency', 'Qty': 41, 'Desc': ''},
    'copper': {'Name': 'Медная монета', 'Type': 'Currency', 'Qty': 68, 'Desc': ''},
    'лук': {'Name': 'Охотничий лук', 'Type': 'Weapon', 'Slot': 'Hand', 'Qty': 1, 'WeaponDamage': 4, 'Desc': 'Короткий, из тиса.'},
    'зелье': {'Name': 'Малое зелье лечения', 'Type': 'Potion', 'Qty': 2, 'Desc': 'Восстанавливает 50-80 HP.'},
    'противоядие': {'Name': 'Противоядие', 'Type': 'Potion', 'Qty': 1, 'Desc': 'От растительных ядов.'},
    'верёвка': {'Name': 'Верёвка, 10 м', 'Type': 'Tool', 'Qty': 1, 'Desc': 'Пеньковая, крепкая.'},
    'факел': {'Name': 'Факел', 'Type': 'Tool', 'Qty': 4, 'Desc': 'Горит около часа.'},
    'мясо': {'Name': 'Вяленое мясо', 'Type': 'Food', 'Qty': 3, 'Desc': 'На три дня пути.'},
    'письмо': {'Name': 'Письмо с печатью', 'Type': 'Document', 'Qty': 1, 'Desc': 'Сургуч цел, адресат не указан.'},
    'Отмычки (Рыжий Кай)': {'Name': 'Отмычки', 'Type': 'Tool', 'Qty': 1, 'Desc': 'Набор в кожаном чехле.'},
}
SKILLS = {
    'Рассекающий удар': {'Tier': 1, 'Type': 'Combat Arts', 'Cost': '12% SP', 'Desc': 'Широкий удар двуручным клинком по одной цели, множитель 1,2.'},
    'Тихий шаг': {'Tier': 2, 'Type': 'Combat Arts', 'Cost': '10% SP', 'Desc': 'Несколько минут двигается почти бесшумно.'},
    'Удержание': {'Tier': 1, 'Type': 'Combat Arts', 'Cost': '11% SP', 'Desc': 'Сковывает противника захватом на один раунд.'},
    'Чтение следов': {'Tier': 3, 'Type': 'Combat Arts', 'Cost': '—', 'Desc': 'Определяет давность, вес и походку по отпечаткам.'},
}
TALENTS = {
    'Чуткий нюх': {'Desc': 'Узнаёт людей и вещи по запаху на расстоянии нескольких шагов.'},
    'Тяжёлая рука': {'Desc': 'Безоружные удары сбивают с ног того, кто легче.'},
}
CONDS = {'c1': {'State': 'Растянутое запястье', 'Severity': 'low', 'Status': 'active', 'Cause': 'неудачный блок'}}
FAM = {
    'ID': 'npc_0009', 'DisplayName': 'Мира Ольхова', 'Race': T('Полуэльф'), 'Occupation': T('Странствующая травница'), 'Age': T('24'), 'Gender': T('Женский'),
    'Level': T(3), 'Exp': T(420), 'Core-points': T(0), 'Is_present': T(True), 'Is_in_battle_team': T(False), 'Familiar_Status': T('Apprentice Familiar'), 'Location': T('Кухня дома, лавка у печи'),
    'Hp_curr': T(58), 'Hp_max': T(65), 'Mp_curr': T(49), 'Mp_max': T(63), 'Sta_curr': T(71), 'Sta_max': T(109),
    'Strength': T(8), 'Agility': T(15), 'Constitution': T(9), 'Intelligence': T(15), 'Wisdom': T(18), 'Charisma': T(82),
    'Physical_attack': T(22), 'Physical_defense': T(13), 'Magic_attack': T(36), 'Magic_defense': T(18), 'Magic_assist': T(39),
    'Affection': T(64), 'Height': T('168 см'), 'Cup_Size': T('C'), 'Body_Measurements': T('88/62/91'), 'M_level': T(12), 'Lewdness': T(27), 'Control_desire': T(35), 'Sex_count': T(2), 'CurrentHairstyle': T('низкий узел, выбившиеся пряди'),
    'Physiology': {'Bladder': 3.1, 'Thirst': 2.4, 'Hunger': 4.6, 'Arousal': 1.5},
    'MentalStates': {'m1': {'State': 'Настороженное любопытство', 'Severity': 'moderate', 'Cause': 'не понимает, чего от неё ждут'}},
    'InnerThreads': {'i1': {'Subject': 'Остаться или уйти до снега', 'Stance': 'пока тянет остаться', 'Tension': 'боится привыкнуть к дому, где её не просили жить'}},
    'Conditions': {'c': {'State': 'Натёртая пятка', 'Severity': 'low', 'Cause': 'новые сапоги'}},
    'Skills': {'Малое исцеление': {'Tier': 1, 'Cost': '15 MP', 'Desc': 'Закрывает неглубокие раны, 50 HP.'}, 'Сонный отвар': {'Tier': 2, 'Cost': '—', 'Desc': 'Готовит снотворное из местных трав за час.'}, 'Корни-путы': {'Tier': 1, 'Cost': '12% MP', 'Desc': 'Удерживает одну цель на месте один раунд.'}},
    'Talents': {'Знание трав': {'Desc': 'Находит лекарственные растения в любом лесу.'}, 'Лёгкая рука': {'Desc': 'Раны после её перевязки не воспаляются.'}}, 'Buffs': {'Согревающий отвар': {'Desc': 'До рассвета не мёрзнет и меньше устаёт в дороге.'}}, 'Ailments': {}, 'Secret': T('…'),
}
def _fam(**k):
    f = copy.deepcopy(FAM); f.update(k); return f
FAM2 = _fam(DisplayName='Торвин', Race=T('Человек'), Occupation=T('Бывший гарпунщик'), Age=T('41'), Gender=T('Мужской'), Level=T(5), Exp=T(110), Is_present=T(False), Location=T('Порт, ждёт корабль'),
    Hp_curr=T(107), Hp_max=T(107), Mp_curr=T(31), Mp_max=T(31), Sta_curr=T(120), Sta_max=T(149), Strength=T(21), Agility=T(12), Constitution=T(19), Intelligence=T(8), Wisdom=T(15), Charisma=T(54),
    Physical_attack=T(52), Physical_defense=T(24), Magic_attack=T(26), Magic_defense=T(22), Magic_assist=T(34), Affection=T(38), Height=T('191 см'), Cup_Size=T(''), Body_Measurements=T(''), M_level=T(0), Lewdness=T(8), Control_desire=T(44), Sex_count=T(0),
    Physiology={'Bladder': 1.2, 'Thirst': 3.8, 'Hunger': 5.1, 'Arousal': 0}, MentalStates={'m': {'State': 'Тоска по морю', 'Severity': 'moderate', 'Cause': 'третья неделя на берегу'}}, InnerThreads={}, Conditions={},
    Skills={'Бросок гарпуна': {'Tier': 2, 'Cost': '14% SP', 'Desc': 'Дальний удар по одной цели.'}}, Talents={'Морской глаз': {'Desc': 'Чует перемену погоды за день.'}}, Buffs={},
    Rel={'Bond': 35, 'Sparks': 0, 'Grudge': 0, 'Fear': 2, 'Dynamic': 'ворчит, но надёжен', 'LastShift': 'получил обещанную долю'})
FAM3 = _fam(DisplayName='Ная', Race=T('Лисица-оборотень'), Occupation=T('Разведчица'), Age=T('27'), Gender=T('Женский'), Level=T(4), Exp=T(780), Is_present=T(True), Is_in_battle_team=T(True), Location=T('Двор дома, крыша сарая'),
    Hp_curr=T(44), Hp_max=T(74), Mp_curr=T(40), Mp_max=T(44), Sta_curr=T(96), Sta_max=T(130), Strength=T(12), Agility=T(22), Constitution=T(10), Intelligence=T(11), Wisdom=T(15), Charisma=T(86),
    Physical_attack=T(38), Physical_defense=T(17), Magic_attack=T(30), Magic_defense=T(19), Magic_assist=T(34), Affection=T(81), Height=T('163 см'), Cup_Size=T('B'), Body_Measurements=T('84/60/88'), M_level=T(5), Lewdness=T(46), Control_desire=T(62), Sex_count=T(7),
    Physiology={'Bladder': 4.4, 'Thirst': 1.9, 'Hunger': 2.8, 'Arousal': 4.2}, MentalStates={'m': {'State': 'Азарт', 'Severity': 'high', 'Cause': 'взяла след чужака у ограды'}}, InnerThreads={}, Conditions={'c': {'State': 'Порез на предплечье', 'Severity': 'moderate', 'Cause': 'сорвалась с ограды'}},
    Skills={'Прыжок из тени': {'Tier': 2, 'Cost': '12% SP', 'Desc': 'Первый удар по не заметившей её цели.'}}, Talents={'Лисий слух': {'Desc': 'Слышит шаги за сотню шагов.'}}, Buffs={},
    Rel={'Bond': 66, 'Sparks': 58, 'Grudge': 3, 'Fear': 0, 'Dynamic': 'дразнит и охраняет', 'LastShift': 'он встал между ней и стражей'})
REL_FAM = {'Bond': 41, 'Sparks': 22, 'Grudge': 4, 'Fear': 9, 'Dynamic': 'осторожное доверие, шутит первой', 'LastShift': 'поверила ему после перевязки'}
NPCS = [
    {'n': 'Рыжий Кай', 'role': 'Посыльный', 'where': 'крыльцо', 'here': True, 'seen': '', 'r': {'Bond': -12, 'Sparks': 0, 'Grudge': 14, 'Fear': 46, 'Dynamic': 'держится на расстоянии', 'LastShift': 'страх отступил после разговора'}},
    {'n': 'Хольм', 'role': 'Паромщик', 'where': 'переправа на южном притоке', 'here': False, 'seen': '28 мая, 17:40', 'r': {'Bond': 23, 'Sparks': 0, 'Grudge': 0, 'Fear': 6, 'Dynamic': 'возит без вопросов, ценит плату вперёд', 'LastShift': 'получил долг сполна'}},
    {'n': 'Сестра Ивита', 'role': 'Лекарка при часовне', 'where': 'Речной Брод, часовня', 'here': False, 'seen': '21 мая, 11:05', 'r': {'Bond': 8, 'Sparks': 5, 'Grudge': 0, 'Fear': 18, 'Dynamic': 'лечит, но держит дистанцию', 'LastShift': 'заметила кровь на рукаве'}},
    {'n': 'Тарн', 'role': 'Скупщик на рынке', 'where': 'Речной Брод, лавка у моста', 'here': False, 'seen': '20 мая, 14:10', 'r': {'Bond': 12, 'Sparks': 0, 'Grudge': 0, 'Fear': 22, 'Dynamic': 'выгодный знакомый, лишнего не спросит', 'LastShift': 'переплатил за редкую шкуру'}},
    {'n': 'Вдова Лесса', 'role': 'Хозяйка постоялого двора', 'where': 'Речной Брод, «Три весла»', 'here': False, 'seen': '20 мая, 22:00', 'r': {'Bond': 17, 'Sparks': 11, 'Grudge': 0, 'Fear': 4, 'Dynamic': 'держит для него комнату', 'LastShift': 'не взяла платы за ужин'}},
    {'n': 'Десятник Ульф', 'role': 'Стража южного тракта', 'where': 'застава, дорога на Брод', 'here': False, 'seen': '19 мая, 08:30', 'r': {'Bond': -31, 'Sparks': 0, 'Grudge': 37, 'Fear': 12, 'Dynamic': 'подозревает в краже лошадей', 'LastShift': 'не нашёл доказательств'}},
]
PLACES = [
    ('Речной Брод', 'Торговый городок у переправы, рынок по средам, стража дружит с паромщиками.', 'favorable'),
    ('Южный тракт', 'Главная дорога через чащи; после дождей размыта у третьей вехи.', None),
    ('Застава Ульфа', 'Шесть человек, проверяют телеги после заката.', 'strained'),
]
FACTIONS = [('Паромная артель', 'Держит переправы южного притока и цены на них.'), ('Стража тракта', 'Ищет угнанных лошадей, платит за сведения.')]
RUINS = [('Старая смолокурня', 'Обвалившиеся печи в дне пути к югу, местные обходят стороной.')]
EVENTS = [('Паводок', 'Приток поднялся на локоть, паром ходит только днём.'), ('Пропавший караван', 'Две телеги с солью не дошли до Брода, о них спрашивают на рынке.')]

def old_item(it):
    """New shape back to the ten-field one, for screenshots of the current tabs."""
    name, _, color = it['Name'].partition(' (')
    mat, _, app = it['Look'].partition('; ')
    slot, layer = (it['Slot'], 'Base') if it['Slot'] not in ('Underwear', 'Outerwear') else ('Legs' if it['Slot'] == 'Underwear' else 'Torso', it['Slot'])
    return {'Name': name, 'Type': 'Clothing', 'Slot': slot, 'Layer': layer, 'Placement': '', 'Color': color.rstrip(')'), 'Material': mat, 'Appearance': app, 'Condition': it.get('State', 'целое'), 'Arrangement': 'надето' if it['Worn'] else ''}

def old_state(real):
    s = copy.deepcopy(real); m = s['Mainchar']
    m['Equipment'].update(EQUIP); m['Inventory'] = copy.deepcopy(INV); m['Skills'] = copy.deepcopy(SKILLS); m['Talents'] = copy.deepcopy(TALENTS)
    for k, it in HERO_EXTRA.items(): m['Outfit']['Wardrobe'][k] = old_item(it)
    f = copy.deepcopy(FAM); f['Name'] = T('Мира Ольхова')
    f['Outfit'] = {'Initialized': True, 'Worn': {k: old_item(i) for k, i in FAM_OUTFIT.items() if i['Worn']}, 'Wardrobe': {k: old_item(i) for k, i in FAM_OUTFIT.items() if not i['Worn']}}
    f['Inventory'] = {}; f['Equipment'] = {}
    s['Familiar'] = {'npc_0009': f}
    s['World_Calc'] = {'Locations': {n: {'Desc': d, **({'ReputationTier': r} if r else {})} for n, d, r in PLACES}, 'Factions': {n: {'Desc': d} for n, d in FACTIONS}, 'Ruins': {n: {'Desc': d} for n, d in RUINS}, 'Events': {n: {'Desc': d} for n, d in EVENTS}}
    return s
