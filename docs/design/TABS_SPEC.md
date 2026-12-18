# Вкладки StatusMenu, кроме Overview

Overview — в `OVERVIEW_SPEC.md`. Здесь остальные вкладки: что на них есть и откуда берётся. Раскладки утверждены владельцем 18.12.2026 (Attributes A, Items A, Familiars A1, World A без лишнего + People).

Порядок вкладок: **Overview · Attributes · Familiars · Items · Wardrobe · World · People · Variables**. Equipments, Others и FF State больше нет.

## Правила

- Вкладки не повторяют друг друга. Исключение — Overview.
- На экране 1232×690 вкладка помещается целиком. Длинные тексты сами режутся до числа строк, при котором всё влезает (`tkFitLines`); если записей очень много, прокручивается список внутри карточки.
- Клик по записи — окно со всем текстом, правкой и удалением. Пока открыто любое окно, панель не перерисовывается: `layerIsOpen` / `onLayerClosed` в `overlay-layer.ts`. Правка сохраняет только изменённые поля поверх свежего состояния.
- Familiars, Items и Wardrobe показывают одного выбранного персонажа (`selectedOwnerId`).
- Технические поля для модели не показываем: заметки ГМ, повестки и знания NPC, открытые петли. Они есть в Variables.

## Что где

| Вкладка | Блок | Переменные |
|---|---|---|
| Attributes | уровень, опыт, свободные очки | `Mainchar.Level`, `Exp`, `Core-points` |
| | атрибуты, «+» | `Strength` … `Charisma`. «+» тратит очко: интент `attribute.spend`, `spendCorePoint`. Харизма за очки не растёт, как в оригинале |
| | боевые и из чего складываются | значение — из стейта; разбор — `derivedStats` и `equipmentDerivedBonus` (`equipment-rules.ts`). Чего формула не знает, подписано «ещё» |
| | навыки, таланты, эффекты | `Skills`, `Talents`; эффекты — `Conditions`, `Ailments`, `Buffs`. Баффы, у которых ключ начинается одним словом, сложены в группу |
| Familiars | карточки сверху | `Familiar.*`: имя, место, HP, «в бою». Кто не рядом — приглушён |
| | тело, характеристики, личное | поля фамильяра и его физиология |
| | отношение к герою | `Affection` и пара с `player` в `Narrative.Relationships` (`Bond`, `Sparks`, `Grudge`, `Fear`, `Dynamic`, `LastShift`) |
| | настрой и состояние; навыки, таланты, эффекты | `MentalStates`, `InnerThreads`, `Conditions`; `Skills`, `Talents`, `Buffs` фамильяра |
| Items | кто, деньги | монеты из инвентаря; несколько стопок одного металла складываются |
| | экипировка | `Equipment`, лимиты мест, «Снять» |
| | инвентарь по видам | `Inventory`, «Надеть» с выбором кому, × — выбросить |
| Wardrobe | одежда | `Outfit`, см. `OUTFIT.md`. Пока старый вид, новый ждёт «ок» владельца (`WardBig` на холсте) |
| World | события, фракции, места, руины | `World_Calc`: `Events`, `Factions`, `Locations`, `Ruins` |
| People | NPC, кроме фамильяров | `Narrative.NPCs`, отношения — `Narrative.Relationships`; кто в сцене — первым |
| Variables | всё остальное | `variables-editor.ts` |

## Код

| Модуль | Префикс | Что |
|---|---|---|
| `statusmenu-tabkit.ts` | `tk` | карточка, заголовок, запись, кнопки, выбор персонажа, подгонка строк |
| `statusmenu-attributes.ts` | `at` | Attributes |
| `statusmenu-items.ts` | `it` | Items |
| `statusmenu-familiars.ts` | `fm` | Familiars |
| `statusmenu-world.ts` | `wd` | World и People |
| `statusmenu-legacy-view.ts` | — | `TABS`, `buildTabs`, окна, Wardrobe |

Проверка: `tools/dev/harness/tabshot.mjs` (картинки на стенде) и `tools/dev/steps/s_newtabs.mjs` (все кнопки в живом Lumiverse). Правила свободных очков — `tests/unit/phase19.ts`.
