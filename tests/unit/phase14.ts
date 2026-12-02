import { installFakeSpindle, message, type FakeHost } from './backend-harness.js';

let passed = 0;
function assert(value: unknown, message: string): asserts value {
  if (!value) throw new Error('ASSERT: ' + message);
  passed += 1;
}

const host: FakeHost = installFakeSpindle('u1');
await import('../../src/lumi/backend.js');

const output = (weather: string) =>
  '<gametxt>Дождь усилился.</gametxt>\n<UpdateVariable><JSONPatch>[{"op":"replace","path":"/World/Weather","value":"' + weather + '"}]</JSONPatch></UpdateVariable>';

interface GenerationPlan {
  chatId: string;
  userMessageId: string;
  assistantId: string;
  generationId: string;
  weather: string;
  interceptor: 'live' | 'skip' | 'dry-run-only';
  abortDuringContext?: boolean;
}

async function generate(plan: GenerationPlan): Promise<Record<string, unknown> | undefined> {
  const chat = host.chats.get(plan.chatId) ?? [];
  chat.push(message(plan.userMessageId, 'user', 'Я выглядываю в окно.'));
  chat.push(message(plan.assistantId, 'assistant', ''));
  host.chats.set(plan.chatId, chat);

  await host.emit('GENERATION_STARTED', { generationId: plan.generationId, chatId: plan.chatId, model: 'm', targetMessageId: plan.assistantId, targetSwipeId: 0, generationType: 'normal' });
  const controller = new AbortController();
  const pendingContext = host.contextHandler!({ chatId: plan.chatId, generationType: 'normal', dryRun: false, userId: host.userId }, controller.signal);
  if (plan.abortDuringContext) controller.abort(new Error('timed out'));
  const context = await pendingContext;
  if (context.cancelGeneration || plan.abortDuringContext) return context;

  const prompt = [{ role: 'system' as const, content: 'preset\n<MODEL_STATE></MODEL_STATE>' }];
  if (plan.interceptor === 'live') await host.interceptor!(prompt, { chatId: plan.chatId, generationId: plan.generationId, isDryRun: false, generationType: 'normal' });
  if (plan.interceptor === 'dry-run-only') await host.interceptor!(prompt, { chatId: plan.chatId, generationId: plan.generationId, isDryRun: true, generationType: 'normal' });

  const saved = host.chats.get(plan.chatId)!.find(item => item.id === plan.assistantId)!;
  saved.content = output(plan.weather);
  saved.swipes = [saved.content];
  await host.emit('GENERATION_ENDED', { generationId: plan.generationId, chatId: plan.chatId, messageId: plan.assistantId, content: saved.content });
  return host.statuses.at(-1);
}

await host.send({ type: 'ffmvu_set_enabled', enabled: true });

assert(host.contextOptions?.required === true, 'context handler is registered as required so host failures stop the generation');
assert(Number(host.contextOptions?.timeoutMs) >= 30_000, 'context handler gets a budget large enough for long chats');
assert(host.interceptorOptions?.required === true, 'MODEL_STATE interceptor is registered as required');

// 1. Interceptor never ran: the model wrote its patch blind.
let status = await generate({ chatId: 'c1', userMessageId: 'u1', assistantId: 'a1', generationId: 'g1', weather: 'Ливень', interceptor: 'skip' });
assert(status?.phase === 'failed_patch', 'blind patch is not committed: ' + JSON.stringify(status));
assert(status?.failureClass === 'model_state_not_injected', 'failure names the missing MODEL_STATE');
assert(status?.nextTurnAllowed === true, 'RP can continue after a blind patch');

// 2. Next turn with a live interceptor commits normally on top.
status = await generate({ chatId: 'c1', userMessageId: 'u2', assistantId: 'a2', generationId: 'g2', weather: 'Туман', interceptor: 'live' });
assert(status?.phase === 'commit_complete', 'injected generation commits: ' + JSON.stringify(status));

// 3. A dry-run interceptor pass must not count as delivery for the live attempt.
status = await generate({ chatId: 'c1', userMessageId: 'u3', assistantId: 'a3', generationId: 'g3', weather: 'Гроза', interceptor: 'dry-run-only' });
assert(status?.phase === 'failed_patch' && status?.failureClass === 'model_state_not_injected', 'dry run does not mark MODEL_STATE as delivered');

// 4. Host aborts the context handler mid-freeze: no orphaned frozen attempt.
await generate({ chatId: 'c2', userMessageId: 'u1', assistantId: 'a1', generationId: 'g4', weather: 'x', interceptor: 'live', abortDuringContext: true });
await host.emit('GENERATION_STOPPED', { generationId: 'g4', chatId: 'c2', content: '' });
host.chats.set('c2', host.chats.get('c2')!.filter(item => item.id !== 'a1'));
status = await generate({ chatId: 'c2', userMessageId: 'u2', assistantId: 'a2', generationId: 'g5', weather: 'Ясно', interceptor: 'live' });
assert(status?.phase === 'commit_complete', 'after a host abort the chat is not stuck on pending_generation_exists: ' + JSON.stringify(status));

console.log(`phase14 MODEL_STATE delivery checks passed: ${passed}`);
