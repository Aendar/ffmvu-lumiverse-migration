import { installFakeSpindle, message, type FakeHost } from './backend-harness.js';

let passed = 0;
function assert(value: unknown, text: string): asserts value {
  if (!value) throw new Error('ASSERT: ' + text);
  passed += 1;
}

const host: FakeHost = installFakeSpindle('u1');
await import('../../src/lumi/backend.js');
await host.send({ type: 'ffmvu_set_enabled', enabled: true });

const reply = (path: string, value: string) =>
  `<gametxt>Ход.</gametxt>\n<UpdateVariable><JSONPatch>[{"op":"replace","path":"${path}","value":"${value}"}]</JSONPatch></UpdateVariable>`;

let seq = 0;
async function turn(chatId: string, userId: string, assistantId: string, text: string): Promise<Record<string, unknown> | undefined> {
  const generationId = 'g' + (++seq);
  const chat = host.chats.get(chatId) ?? [];
  chat.push(message(userId, 'user', 'действие'), message(assistantId, 'assistant', ''));
  host.chats.set(chatId, chat);
  await host.emit('GENERATION_STARTED', { generationId, chatId, model: 'm', targetMessageId: assistantId, targetSwipeId: 0, generationType: 'normal' });
  const context = await host.contextHandler!({ chatId, generationType: 'normal', dryRun: false, userId: host.userId });
  if (context.cancelGeneration) return host.statuses.at(-1);
  await host.interceptor!([{ role: 'system', content: '<MODEL_STATE></MODEL_STATE>' }], { chatId, generationId, isDryRun: false, generationType: 'normal' });
  const saved = chat.find(item => item.id === assistantId)!;
  saved.content = text; saved.swipes = [text];
  await host.emit('GENERATION_ENDED', { generationId, chatId, messageId: assistantId, content: text });
  return host.statuses.at(-1);
}

async function stateReply(chatId: string): Promise<any> {
  await host.send({ type: 'ffmvu_gui_get_state', chatId });
  return [...host.frontend].reverse().find(item => item.type === 'ffmvu_gui_state' && item.chatId === chatId);
}

async function rebase(chatId: string): Promise<any> {
  await host.send({ type: 'ffmvu_rebase_to_transcript', chatId });
  return [...host.frontend].reverse().find(item => item.type === 'ffmvu_rebase_result' && item.chatId === chatId);
}

host.chats.set('c', [message('greet', 'assistant', 'Начало.')]);
assert((await turn('c', 'u1', 'a1', reply('/World/Weather', 'Ливень')))?.phase === 'commit_complete', 'turn 1 commits');
assert((await turn('c', 'u2', 'a2', reply('/World/Location', 'Баня')))?.phase === 'commit_complete', 'turn 2 commits');
assert((await turn('c', 'u3', 'a3', reply('/World/Weather', 'Туман')))?.phase === 'commit_complete', 'turn 3 commits');

// A healthy chat does not need (and refuses) a rebase.
assert((await rebase('c'))?.reason === 'REBASE_NOT_NEEDED', 'rebase is refused on a healthy chat');

// Deleting the middle exchange is not a breakage (phase17 covers the details).
host.chats.set('c', host.chats.get('c')!.filter(item => item.id !== 'u2' && item.id !== 'a2'));
await host.emit('MESSAGE_DELETED', { chatId: 'c', messageId: 'a2' });
assert(host.statuses.some(status => status.phase === 'transcript_changed' && status.chatId === 'c'), 'deleting a message tells the UI to refresh');
let state = await stateReply('c');
assert(state?.ok === true && state.state.World.Weather[0] === 'Туман', 'the chat stays healthy after the deletion');

// A reply stopped halfway is: its own state is unfinished.
const chat = host.chats.get('c')!;
chat.push(message('u3b', 'user', 'действие'), message('a3b', 'assistant', ''));
await host.emit('GENERATION_STARTED', { generationId: 'stop', chatId: 'c', model: 'm', targetMessageId: 'a3b', targetSwipeId: 0, generationType: 'normal' });
await host.contextHandler!({ chatId: 'c', generationType: 'normal', dryRun: false, userId: host.userId });
await host.interceptor!([{ role: 'system', content: '<MODEL_STATE></MODEL_STATE>' }], { chatId: 'c', generationId: 'stop', isDryRun: false, generationType: 'normal' });
const partial = chat.find(item => item.id === 'a3b')!; partial.content = 'Обрыв'; partial.swipes = ['Обрыв'];
await host.emit('GENERATION_STOPPED', { generationId: 'stop', chatId: 'c', content: 'Обрыв' });
state = await stateReply('c');
assert(state?.ok === false && state?.headHealth === 'stopped_uncommitted', 'a stopped reply has no finished state: ' + JSON.stringify(state?.headHealth));
const blocked = await turn('c', 'u4', 'a4', reply('/World/Weather', 'Снег'));
assert(blocked?.phase === 'blocked', 'and blocks the next generation');
host.chats.set('c', host.chats.get('c')!.filter(item => item.id !== 'u4' && item.id !== 'a4'));

// Recovery: re-anchor the latest known state at the current transcript.
const result = await rebase('c');
assert(result?.ok === true, 'rebase succeeds: ' + JSON.stringify(result));
assert(result?.sourceMessageId === 'a3b', 'the state comes from the latest reply with a known base');
state = await stateReply('c');
assert(state?.ok === true && state?.initialized === true, 'head resolves again');
assert(state.state.World.Weather[0] === 'Туман' && state.state.World.Location[0] === 'Баня', 'the last good state is kept');

const after = await turn('c', 'u5', 'a5', reply('/World/Weather', 'Ясно'));
assert(after?.phase === 'commit_complete', 'play continues after the rebase: ' + JSON.stringify(after));
state = await stateReply('c');
assert(state.state.World.Weather[0] === 'Ясно', 'new turns build on the rebased state');

console.log(`phase16 recovery checks passed: ${passed}`);
