import { installFakeSpindle, message, type FakeHost } from './backend-harness.js';
import { createDefaultState } from '../../src/shared/state-defaults.js';
import { createProjectionRegistry } from '../../src/shared/projection-registry.js';
import { createReducerRegistry, legacyReducerV158, ReducerRegistry, reducerV160 } from '../../src/shared/reducer-registry.js';
import { V160_PROJECTION_VERSION, V160_REDUCER_VERSION } from '../../src/shared/state-schema.js';
import { AnchorStore, TranscriptAttemptStore, VariantIndexStore } from '../../src/persistence/anchor-store.js';
import { HeadResolver } from '../../src/head-resolver.js';
import { UserStorageJsonAdapter } from '../../src/lumi/user-storage-adapter.js';
import { toHostTranscript } from '../../src/lumi/host-adapter.js';
import { MemoryJsonStorage } from '../../src/persistence/storage-port.js';
import { StateService } from '../../src/service/state-service.js';

// State belongs to a message: editing a message never changes it, deleting a
// message removes only its own, and the player can always walk back.

let passed = 0;
function assert(value: unknown, text: string): asserts value {
  if (!value) throw new Error('ASSERT: ' + text);
  passed += 1;
}

const host: FakeHost = installFakeSpindle('u1');
await import('../../src/lumi/backend.js');
await host.send({ type: 'ffmvu_set_enabled', enabled: true });

const reply = (weather: string) =>
  `<gametxt>Ход.</gametxt>\n<UpdateVariable><JSONPatch>[{"op":"replace","path":"/World/Weather","value":"${weather}"}]</JSONPatch></UpdateVariable>`;
const chat = (id: string) => host.chats.get(id)!;
const find = (chatId: string, id: string) => chat(chatId).find(item => item.id === id)!;

let seq = 0;
/** Plays the host's side of one generation; `during` runs while the model writes. */
async function generate(chatId: string, assistantId: string, weather: string, generationType = 'normal', during?: () => void): Promise<Record<string, unknown> | undefined> {
  const generationId = 'g' + (++seq);
  const target = find(chatId, assistantId);
  if (generationType !== 'normal') {
    target.swipes!.push(''); target.swipe_dates!.push(0); target.swipe_id = target.swipes!.length - 1; target.content = '';
    await host.emit('MESSAGE_SWIPED', { chatId, message: structuredClone(target), action: 'added', swipeId: target.swipe_id });
  }
  const swipeId = target.swipe_id!;
  await host.emit('GENERATION_STARTED', { generationId, chatId, model: 'm', targetMessageId: assistantId, targetSwipeId: swipeId, generationType });
  const context = await host.contextHandler!({ chatId, generationType, dryRun: false, userId: host.userId });
  if (context.cancelGeneration) return host.statuses.at(-1);
  await host.interceptor!([{ role: 'system', content: '<MODEL_STATE></MODEL_STATE>' }], { chatId, generationId, isDryRun: false, generationType });
  during?.();
  const text = reply(weather);
  target.content = text; target.swipes![swipeId] = text;
  await host.emit('MESSAGE_EDITED', { chatId, message: structuredClone(target) });
  await host.emit('GENERATION_ENDED', { generationId, chatId, messageId: assistantId, content: text });
  return host.statuses.at(-1);
}
async function turn(chatId: string, n: number | string, during?: () => void): Promise<void> {
  chat(chatId).push(message('u' + n, 'user', 'действие'), message('a' + n, 'assistant', ''));
  const status = await generate(chatId, 'a' + n, 'П' + n, 'normal', during);
  assert(status?.phase === 'commit_complete', `${chatId}: turn ${n} commits: ${JSON.stringify(status)}`);
}
async function panel(chatId: string): Promise<any> {
  await host.send({ type: 'ffmvu_gui_get_state', chatId });
  return [...host.frontend].reverse().find(item => item.type === 'ffmvu_gui_state' && item.chatId === chatId);
}
async function weather(chatId: string): Promise<string> {
  const state = await panel(chatId);
  return state?.ok ? String(state.state.World.Weather[0]) : `BROKEN ${state?.headHealth}: ${state?.reason}`;
}
async function is(chatId: string, expected: string, text: string): Promise<void> {
  const actual = await weather(chatId);
  assert(actual === expected, `${chatId}: ${text} (expected ${expected}, got ${actual})`);
}
async function edit(chatId: string, id: string, text: string): Promise<void> {
  const target = find(chatId, id);
  target.content = text; target.swipes![target.swipe_id!] = text;
  await host.emit('MESSAGE_EDITED', { chatId, message: structuredClone(target) });
}
async function remove(chatId: string, ...ids: string[]): Promise<void> {
  host.chats.set(chatId, chat(chatId).filter(item => !ids.includes(item.id)));
  for (const id of ids) await host.emit('MESSAGE_DELETED', { chatId, messageId: id });
}
async function navigate(chatId: string, id: string, swipeId: number): Promise<void> {
  const target = find(chatId, id); const previousSwipeId = target.swipe_id;
  target.swipe_id = swipeId; target.content = target.swipes![swipeId];
  await host.emit('MESSAGE_SWIPED', { chatId, message: structuredClone(target), action: 'navigated', swipeId, previousSwipeId });
}
async function setWeather(chatId: string, value: string): Promise<any> {
  const before = await panel(chatId);
  await host.send({
    type: 'ffmvu_gui_intent', chatId, requestId: 'gui' + (++seq), expectedHeadNodeId: before.headNodeId, expectedHeadStateHash: before.headStateHash,
    intent: { type: 'variable.set', path: ['World', 'Weather', '0'], value },
  });
  return [...host.frontend].reverse().find(item => item.type === 'ffmvu_gui_result');
}
async function snapshotOf(value: string): Promise<unknown> {
  const service = new StateService(new MemoryJsonStorage(), createReducerRegistry(), createProjectionRegistry());
  const state = createDefaultState(); state.World.Weather[0] = value;
  const base = await service.createGenesis({ userId: 'x', chatId: 'x' }, { state });
  return service.exportPortableSnapshot({ userId: 'x', chatId: 'x' }, base.nodeId);
}
async function importInto(chatId: string, value: string, replace = false): Promise<void> {
  const before = replace ? await panel(chatId) : null;
  await host.send({
    type: 'ffmvu_import_snapshot', chatId, requestId: 'imp' + (++seq), snapshot: await snapshotOf(value),
    ...(before ? { mode: 'replace-current', expectedHeadNodeId: before.headNodeId, expectedHeadStateHash: before.headStateHash } : {}),
  });
  const result = [...host.frontend].reverse().find(item => item.type === 'ffmvu_snapshot_import_result');
  assert(result?.ok === true, `${chatId}: snapshot imports: ${JSON.stringify(result?.reason)}`);
}

// ─── The same walk in a chat started from scratch and in one started from a snapshot ───
for (const origin of ['fresh', 'snapshot']) {
  const c = origin;
  host.chats.set(c, [message('greet', 'assistant', 'Начало.')]);
  if (origin === 'snapshot') await importInto(c, 'Снапшот');
  for (const n of [1, 2, 3, 4]) await turn(c, n);

  await edit(c, 'a2', 'Переписанный ответ без блоков');
  await edit(c, 'u2', 'Переписанное действие');
  await edit(c, 'u1', 'Переписанное первое действие');
  await edit(c, 'greet', 'Переписанное приветствие');
  await is(c, 'П4', 'editing any old message keeps the state');

  await remove(c, 'a2');
  await is(c, 'П4', 'deleting a reply from the middle keeps later states');
  await remove(c, 'u1', 'greet');
  await is(c, 'П4', 'deleting the opening messages keeps later states');
  await turn(c, 5);
  await is(c, 'П5', 'play continues over the gap');

  await remove(c, 'u5', 'a5');
  await is(c, 'П4', 'deleting the last exchange goes back one state');
  await remove(c, 'u4', 'a4', 'u3', 'a3');
  await is(c, 'П1', 'going back over the gap lands on the previous surviving reply');
  await turn(c, 6);
  await is(c, 'П6', 'and play continues from there');
  await remove(c, 'a1', 'u2', 'u6', 'a6');
  await is(c, origin === 'snapshot' ? 'Снапшот' : 'Clear', 'an emptied chat is back at its starting state');
  await turn(c, 7);
  await is(c, 'П7', 'and can be played again');
}

// ─── Edits and swipes of one reply ───
host.chats.set('s', [message('greet', 'assistant', 'Начало.')]);
await turn('s', 1); await turn('s', 2);
await edit('s', 'a2', 'Правка первого свайпа');
assert((await generate('s', 'a2', 'П2-второй', 'swipe'))?.phase === 'commit_complete', 'swiping an edited reply commits');
await is('s', 'П2-второй', 'the new swipe owns its state');
await edit('s', 'a2', 'Правка второго свайпа');
await navigate('s', 'a2', 0);
await is('s', 'П2', 'the edited first swipe still owns the old state');
await navigate('s', 'a2', 1);
await is('s', 'П2-второй', 'and the edited second one its own');
// The same edit while the extension was not listening.
find('s', 'a2').swipes![0] = 'Правка мимо расширения';
await navigate('s', 'a2', 0);
await is('s', 'П2', 'an edit made while the extension was off does not lose the state');
assert((await generate('s', 'a2', 'П2-третий', 'regenerate'))?.phase === 'commit_complete', 'regeneration after such an edit commits');
await is('s', 'П2-третий', 'the regenerated reply owns its state');
await navigate('s', 'a2', 1);
await is('s', 'П2-второй', 'older swipes are untouched by the regeneration');
await turn('s', 3);
await navigate('s', 'a2', 0);
await is('s', 'П3', 'switching an older reply does not move the current state');

// ─── Replies written without FFMVU ───
host.chats.set('o', [message('greet', 'assistant', 'Начало.')]);
await turn('o', 1);
chat('o').push(message('ux', 'user', 'действие'), message('ax', 'assistant', 'Ответ без расширения'));
await is('o', 'П1', 'a reply without a state does not break the chat');
assert((await panel('o')).untrackedReplies === 1, 'and the panel is told about it');
await turn('o', 2);
assert((await panel('o')).untrackedReplies === 0, 'the next reply owns a state again');

// ─── Manual edits and a history change during generation ───
host.chats.set('g', [message('greet', 'assistant', 'Начало.')]);
await turn('g', 1);
assert((await setWeather('g', 'Ручная'))?.ok === true, 'a manual edit commits');
await turn('g', 2);
await remove('g', 'a2', 'u2');
await is('g', 'Ручная', 'a manual edit belongs to the reply it was made on');
await turn('g', 3, () => { host.chats.set('g', chat('g').filter(item => item.id !== 'a1')); });
await is('g', 'П3', 'deleting the previous reply while the model writes does not lose the turn');

// ─── A snapshot restored in the middle of a chat ───
host.chats.set('r', [message('greet', 'assistant', 'Начало.')]);
await turn('r', 1); await turn('r', 2);
chat('r').push(message('u-tail', 'user', 'ещё не отправлено'));
await importInto('r', 'Восстановленная', true);
await is('r', 'Восстановленная', 'the restored snapshot is the current state');
await remove('r', 'u-tail');
await is('r', 'Восстановленная', 'deleting a player message after the restore keeps it');
assert((await setWeather('r', 'Правка после восстановления'))?.ok === true, 'manual edits work on a restored state');
await turn('r', 3);
await edit('r', 'a2', 'Переписано после восстановления');
await is('r', 'П3', 'play continues after the restore');
await remove('r', 'u3', 'a3');
await is('r', 'Правка после восстановления', 'going back returns to the restored state with its edits');
assert((await generate('r', 'a2', 'П2-новый', 'regenerate'))?.phase === 'commit_complete', 'the restored message can be regenerated');
await is('r', 'П2-новый', 'the new swipe owns its state');
await navigate('r', 'a2', 0);
await is('r', 'Правка после восстановления', 'the restored swipe keeps the restored state');
await importInto('r', 'Второе восстановление', true);
await navigate('r', 'a2', 1);
await is('r', 'П2-новый', 'a second restore belongs to its own swipe only');
await remove('r', 'u2', 'a2');
await is('r', 'П1', 'deleting the restored message goes back to the reply before it');
await remove('r', 'u1', 'a1');
await is('r', 'Clear', 'and further back to the state the chat started with');
assert((await setWeather('r', 'Снова с начала'))?.ok === true, 'an earlier checkpoint accepts manual edits');
await turn('r', 9);
await remove('r', 'u9', 'a9');
await is('r', 'Снова с начала', 'and keeps them');

// ─── Pre-import history stays hidden from the model when the boundary message is gone ───
host.chats.set('h', [message('old1', 'assistant', 'Старое 1'), message('old2', 'user', 'Старое 2'), message('old3', 'assistant', 'Старое 3')]);
await importInto('h', 'Снапшот');
await turn('h', 1);
await remove('h', 'old3');
await turn('h', 2);
const frozen = [...host.statuses].reverse().find(status => status.phase === 'frozen' && status.chatId === 'h');
assert(frozen?.suppressedHistoryMessageCount === 1, 'only surviving pre-import messages are suppressed: ' + frozen?.suppressedHistoryMessageCount);

// ─── The extension was rolled back: the previous build meets a chat upgraded by the new one ───
const scope = { userId: 'u1', chatId: 'roll' };
const hostStorage = new UserStorageJsonAdapter(host.storage, 'u1');
const previousState = createDefaultState(); previousState.World.Weather[0] = 'До обновления';
host.chats.set('roll', [message('greet', 'assistant', 'Начало.')]);
await new StateService(hostStorage, createReducerRegistry(), createProjectionRegistry()).createGenesis(scope, { state: previousState, reducerVersion: V160_REDUCER_VERSION, projectionVersion: V160_PROJECTION_VERSION });
await is('roll', 'До обновления', 'the new build upgrades the chat');
await turn('roll', 1);
await is('roll', 'П1', 'and plays on in the new schema');
const oldReducers = new ReducerRegistry(); oldReducers.register(legacyReducerV158); oldReducers.register(reducerV160);
const oldAnchors = new AnchorStore(hostStorage);
const oldState = new StateService(hostStorage, oldReducers, createProjectionRegistry());
const oldResolver = new HeadResolver(oldState.store, oldState.materializer, oldAnchors, new TranscriptAttemptStore(hostStorage), new VariantIndexStore(hostStorage));
const asOldBuild = async () => oldResolver.resolve(scope, (await oldAnchors.readRoot(scope))!.baseNodeId, toHostTranscript(chat('roll')));
const oldHead = await asOldBuild();
assert(oldHead.health === 'ok', 'the previous build opens the upgraded chat: ' + oldHead.reason);
assert((await oldState.materializer.materialize(scope, oldHead.nodeId)).state.World.Weather[0] === 'До обновления', 'and continues from the last state it can read');
host.chats.set('newer', [message('greet', 'assistant', 'Начало.')]);
await turn('newer', 1);
const newerScope = { userId: 'u1', chatId: 'newer' };
const newerHead = await oldResolver.resolve(newerScope, (await oldAnchors.readRoot(newerScope))!.baseNodeId, toHostTranscript(chat('newer')));
assert(newerHead.health === 'store_error' && String(newerHead.reason).includes('newer FFMVU version'), 'a chat born in the newer build says so instead of crashing');

console.log(`phase17 message-owned state checks passed: ${passed}`);
