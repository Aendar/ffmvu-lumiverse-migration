# Локальная проверка в живом Lumiverse (для Claude в облачной сессии)

Скрипты, которыми проверялась работа в чате до 18.12.2026. Пути в них жёсткие: `/home/claude/scratch` (рабочая папка), `/home/claude/ext/lumiverse` (Lumiverse), `/home/claude/ffmvu-lumiverse-migration` (этот репозиторий), `/home/claude/packet` (пакет владельца). Проще всего воспроизвести эту раскладку, чем переписывать пути.

## 1. Поднять Lumiverse (один раз за сессию)

```bash
mkdir -p /home/claude/ext /home/claude/scratch
git clone https://github.com/prolix-oc/Lumiverse /home/claude/ext/lumiverse   # проверялось на d60addb (v1.2.5), bun 1.4.4
cd /home/claude/ext/lumiverse && bun install
# фронтенд: если в frontend/dist нет сборки — (cd frontend && bun install && bun run build)
bun run setup   # мастер первого запуска: владелец tester и пароль (см. README Lumiverse → Manual setup)
echo '<тот же пароль>' > /home/claude/scratch/.lumi_pw   # не коммитить
cp -r /home/claude/ffmvu-lumiverse-migration/tools/dev/* /home/claude/scratch/
cd /home/claude/scratch && npm i playwright-core   # браузер: /usr/bin/google-chrome
```

Дальше Lumiverse запускается `bash start-lumi.sh` (порт 7860, лог `lumi.log`).

## 2. Поставить расширение и завести тестовый чат

```bash
node drive.mjs ./steps/s_login.mjs     # вход tester, профиль браузера в chrome-profile/
node drive.mjs ./steps/s_install.mjs   # ставит расширение с GitHub и выдаёт права
node drive.mjs ./steps/s_setup.mjs     # персонаж «Рассказчик» + чат → ids.json
```

Если пакета под рукой нет, снапшот для импорта собирается из голого стейта (`harness-states/state_real.json` в архиве передачи): `node make_snapshot.mjs <state.json> snap_real.json`. С `--familiar` первый NPC становится фамильяром без `Name`, как это делает модель.

Стейт в чат: перетащить снапшот владельца на панель (так делает `steps/s_import.mjs`) или открыть Variables → импорт. Снапшот — `state/FFMVU_Portable_Snapshot_turn_7_Clean_Scene_v2.json` из пакета `FFMVU_v046_Migration_Packet_2026-09-24.zip`, который владелец прикладывает к чату. Пакет в репозиторий не кладём: там лог личной RP.

## 3. Цикл правки

```bash
cd /home/claude/ffmvu-lumiverse-migration && npm test      # tsc + сборка dist + все фазы тестов
bash /home/claude/scratch/deploy.sh                         # копирует dist в установленное расширение и перезапускает его
cd /home/claude/scratch && VW=1290 CLIP=ov.png node drive.mjs ./steps/s_ov4.mjs page.png   # Overview как у владельца
```

- `VW=1290` + высота панели 690 дают окно StatusMenu 1232×690 — как на экране владельца раньше; сейчас у него 1276×877. `s_ov4.mjs` печатает размеры вкладки (`client` 1215×751 внутренних px) и `scrollH`: если `scrollH > client[1]`, что-то не влезло.
- После `deploy.sh` всегда открывать скриншот и смотреть глазами.
- Остальные `steps/*.mjs` — готовые сценарии прошлых проверок: `s_newtabs` (все кнопки Attributes, Items, Familiars, World, People на стейте с фамильярами: `SNAP`, по умолчанию `snap_full.json` из `make_snapshot.mjs`), `s_tab1` (снимок вкладки: `TAB=Items CHAT=<id>`), `s_user` (гардероб снять/надеть), `s_edit`/`s_ve*` (редактор переменных), `s_fork` (ветка чата), `s_recover` (сломать чат сообщением в обход расширения и восстановить), `s_import` (экспорт/импорт снапшота), `s_toast*`. Часть может устареть вместе с интерфейсом — читать перед запуском.

### Ходы с ответами модели

`mock-llm.mjs` — заглушка модели на порту 8900: каждый ответ пишет в `/World/Weather` свой номер, поэтому видно, чей стейт сейчас показан. `lab.mjs` — помощники для сценариев (новый чат, ход, правка, удаление, свайп, чтение стейта панели).

```bash
cd /home/claude/scratch && (nohup node mock-llm.mjs > mock.log 2>&1 &)
node drive.mjs ./steps/s_history.mjs hist.png     # правки, удаления, свайпы в чате из снапшота и с нуля
node drive.mjs ./steps/s_livepanel.mjs x.png      # открытая панель следует за удалениями без перезагрузки
node drive.mjs ./steps/s_branch.mjs x.png         # ветка чата: правки, удаления, ход; пишет branch.json для сценариев ниже
node drive.mjs ./steps/s_enter.mjs x.png          # вход в чат с главной, как у владельца
node drive.mjs ./steps/s_socket.mjs x.png         # сокет отвалился во время входа в чат
node drive.mjs ./steps/s_restart.mjs x.png        # Lumiverse перезапущен под открытой вкладкой
PHASE=new node drive.mjs ./steps/s_outfit.mjs x.png  # одежда: снять/надеть, ходы новым и старым пресетом (PHASE=old на прошлой сборке создаёт чат)
```

Пресет проверяется так: `PRESET=<файл.json> node drive.mjs ./steps/s_preset.mjs x.png` импортирует его через интерфейс, играет ход и оставляет в `last-request.json` ровно то, что ушло модели.

## 4. Быстрый стенд без Lumiverse (`harness/`)

Рисует `renderLegacyStatusMenu` из `dist/` с подставленным стейтом — удобно для пустых и переполненных случаев.

```bash
mkdir -p /home/claude/scratch/hroot /home/claude/scratch/harness
cp harness/index.html /home/claude/scratch/harness/
python3 -I harness/make_states.py <снапшот.json> /home/claude/scratch/harness   # state_real.json и state_full.json
ln -sfn /home/claude/ffmvu-lumiverse-migration /home/claude/scratch/hroot/repo
ln -sfn /home/claude/scratch/harness /home/claude/scratch/hroot/h
(cd /home/claude/scratch/hroot && nohup python3 -m http.server 8811 --bind 127.0.0.1 >/tmp/h.log 2>&1 &)
cd /home/claude/scratch && node hshot.mjs state_full h_full.png        # 1232×680, как хост в Lumiverse
node hshot.mjs state_full h_short.png 1232 540                       # низкая панель
python3 -I harness/make_long.py state_full.json .   # long.json: всё длиннее обычного; sparse.json: один фамильяр, восемь человек
node harness/tabshot.mjs long overview,attributes,items@familiar:npc_0009 1276x877,1232x690   # картинки и список обрезанного, вылезшего, наложенного
node harness/detailshot.mjs long   # окно записи и правка
node hint.mjs                                                        # клики: (i), квест, ×, баффы, строка фамильяра
```

Стенд — для черновой проверки. Финальная проверка — всегда в Lumiverse.

## 5. Старый Lumiverse 1.1.6

Минимальная версия в `spindle.json` — 1.1.6, и вёрстка чата там другая: поле ввода обрезает содержимое. Всё, что касается места панели в чате, проверять и на ней.

```bash
cd /home/claude/ext/lumiverse && git fetch --depth 400 --tags origin && git worktree add ../lumi116 v1.1.6
cd ../lumi116 && bun install --frozen-lockfile && cd frontend && bun install --frozen-lockfile && bun run build
sed -i 's/hostname: "::"/hostname: "127.0.0.1"/' ../src/main.ts   # в песочнице нет IPv6
cp -r /home/claude/ext/lumiverse/data /home/claude/ext/data116 && cp /home/claude/ext/lumiverse/.env ..
cd .. && PORT=7861 DATA_DIR=/home/claude/ext/data116 FRONTEND_DIR=$PWD/frontend/dist LUMIVERSE_HOST=127.0.0.1 nohup bun run src/index.ts > /tmp/lumi116.log 2>&1 &
```

Расширение туда — копией `dist/` в `data116/extensions/ffmvu_migration_bridge/repo/` и перезапуском. Шаги через `lab.mjs` берут адрес из `BASE`:

```bash
BASE=http://127.0.0.1:7861 node drive.mjs ./steps/s_enter.mjs x.png   # вход в чат из списка: панель и диагностика видны
```
