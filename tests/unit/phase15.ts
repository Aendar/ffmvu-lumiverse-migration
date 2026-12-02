import { installFakeSpindle, message, type FakeHost } from './backend-harness.js';
import type { LumiChatMessage } from '../../src/lumi/spindle-lite.js';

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

let generationSeq = 0;
async function runGeneration(chatId: string, targetId: string, text: string, type: 'normal' | 'swipe'): Promise<Record<string, unknown> | undefined> {
  const generationId = 'g' + (++generationSeq);
  const chat = host.chats.get(chatId)!;
  const target = chat.find(item => item.id === targetId)!;
  const swipeId = type === 'swipe' ? target.swipes.length : 0;
  if (type === 'swipe') { target.swipes.push(''); target.swipe_dates.push(0); target.swipe_id = swipeId; target.content = ''; }
  await host.emit('GENERATION_STARTED', { generationId, chatId, model: 'm', targetMessageId: targetId, targetSwipeId: swipeId, generationType: type });
  const context = await host.contextHandler!({ chatId, generationType: type, dryRun: false, userId: host.userId });
  if (context.cancelGeneration) return host.statuses.at(-1);
  await host.interceptor!([{ role: 'system', content: '<MODEL_STATE></MODEL_STATE>' }], { chatId, generationId, isDryRun: false, generationType: type });
  target.swipes[swipeId] = text; target.content = text;
  await host.emit('GENERATION_ENDED', { generationId, chatId, messageId: targetId, content: text });
  return host.statuses.at(-1);
}

async function turn(chatId: string, userId: string, assistantId: string, text: string) {
  const chat = host.chats.get(chatId) ?? [];
  chat.push(message(userId, 'user', 'действие'), message(assistantId, 'assistant', ''));
  host.chats.set(chatId, chat);
  return runGeneration(chatId, assistantId, text, 'normal');
}

async function stateOf(chatId: string): Promise<any> {
  await host.send({ type: 'ffmvu_gui_get_state', chatId });
  const reply = [...host.frontend].reverse().find(item => item.type === 'ffmvu_gui_state' && item.chatId === chatId) as any;
  return reply?.initialized ? reply.state : null;
}

let forkSeq = 0;
async function fork(sourceChatId: string, atMessageId: string, options: { await?: boolean } = {}): Promise<{ chatId: string; map: Record<string, string> }> {
  const chatId = 'fork' + (++forkSeq);
  const source = host.chats.get(sourceChatId)!;
  const cut = source.findIndex(item => item.id === atMessageId);
  const map: Record<string, string> = {};
  const copied: LumiChatMessage[] = source.slice(0, cut + 1).map(item => {
    const id = chatId + '-' + item.id; map[item.id] = id;
    return { ...structuredClone(item), id };
  });
  host.chats.set(chatId, copied);
  const job = host.emit('CHAT_FORKED', { sourceChatId, forkedChatId: chatId, forkedAtMessageId: atMessageId, messageIdMap: map });
  if (options.await !== false) await job;
  return { chatId, map };
}

// Source campaign: turn 1 sets the weather, turn 2 moves to the bathhouse.
host.chats.set('src', [message('greet', 'assistant', 'Дождь.')]);
assert((await turn('src', 'u1', 'a1', reply('/World/Weather', 'Ливень')))?.phase === 'commit_complete', 'source turn 1 commits');
assert((await turn('src', 'u2', 'a2', reply('/World/Location', 'Баня')))?.phase === 'commit_complete', 'source turn 2 commits');

// A. Branch at the latest assistant reply, then keep playing.
const a = await fork('src', 'a2');
let state = await stateOf(a.chatId);
assert(state?.World.Location[0] === 'Баня' && state?.World.Weather[0] === 'Ливень', 'branch at a reply inherits the post-reply state');
const statusA = await turn(a.chatId, 'u3', 'a3', reply('/World/Weather', 'Туман'));
assert(statusA?.phase === 'commit_complete', 'normal turn in the branch commits: ' + JSON.stringify(statusA));

// B. Edit & Send shape: branch at a reply and immediately swipe that reply.
const b = await fork('src', 'a2');
const statusB = await runGeneration(b.chatId, b.map.a2, reply('/World/Weather', 'Гроза'), 'swipe');
assert(statusB?.phase === 'commit_complete', 'swiping the fork-point reply commits: ' + JSON.stringify(statusB));
state = await stateOf(b.chatId);
assert(state?.World.Weather[0] === 'Гроза', 'swipe result is applied');
assert(state?.World.Location[0] !== 'Баня', 'swipe rewinds to the pre-reply state instead of stacking on the old reply');

// C. Branch at a user message.
const c = await fork('src', 'u2');
state = await stateOf(c.chatId);
assert(state?.World.Weather[0] === 'Ливень' && state?.World.Location[0] !== 'Баня', 'branch at a user message inherits the state before its reply');

// D. Generation starts before adoption finishes (Edit & Send fires immediately).
const d = await fork('src', 'a2', { await: false });
const statusD = await turn(d.chatId, 'u3', 'a3', reply('/World/Weather', 'Снег'));
assert(statusD?.phase === 'commit_complete', 'early generation waits for adoption instead of bootstrapping defaults');
state = await stateOf(d.chatId);
assert(state?.World.Location[0] === 'Баня', 'early generation built on the inherited state');

// E. A non-FFMVU chat is left alone.
host.chats.set('plain', [message('p1', 'user', 'привет')]);
const e = await fork('plain', 'p1');
assert((await stateOf(e.chatId)) === null, 'branching a chat without FFMVU state does not invent state');

console.log(`phase15 chat branch checks passed: ${passed}`);
