import type { LumiChatMessage, LumiLlmMessage, UserStorageApi } from '../../src/lumi/spindle-lite.js';

/**
 * A minimal in-memory Spindle host for driving the real backend module in
 * tests. It records registrations and lets a test play the host's side of a
 * generation: GENERATION_STARTED → context handler → interceptor → ENDED.
 */
export class FakeUserStorage implements UserStorageApi {
  readonly files = new Map<string, unknown>();
  private key(path: string, userId?: string): string { return (userId ?? '') + '::' + String(path).replace(/^\/+/, ''); }
  async getJson<T>(path: string, options?: { fallback?: T; userId?: string }): Promise<T> {
    const key = this.key(path, options?.userId);
    return (this.files.has(key) ? structuredClone(this.files.get(key)) : options?.fallback) as T;
  }
  async setJson(path: string, value: unknown, options?: { userId?: string }): Promise<void> {
    this.files.set(this.key(path, options?.userId), structuredClone(value));
  }
  async list(prefix = '', userId?: string): Promise<string[]> {
    const head = (userId ?? '') + '::';
    const clean = String(prefix).replace(/^\/+/, '');
    return [...this.files.keys()].filter(key => key.startsWith(head)).map(key => key.slice(head.length)).filter(path => path.startsWith(clean));
  }
  async exists(path: string, userId?: string): Promise<boolean> { return this.files.has(this.key(path, userId)); }
  async mkdir(): Promise<void> {}
  async delete(path: string, userId?: string): Promise<void> { this.files.delete(this.key(path, userId)); }
}

type Handler = (payload: any, userId?: string) => unknown;

export interface FakeHost {
  userId: string;
  chats: Map<string, LumiChatMessage[]>;
  storage: FakeUserStorage;
  statuses: Array<Record<string, unknown>>;
  frontend: Array<Record<string, unknown>>;
  contextHandler: ((context: any, signal?: AbortSignal) => Promise<any>) | null;
  contextOptions: Record<string, unknown> | null;
  interceptor: ((messages: LumiLlmMessage[], context: any) => Promise<any>) | null;
  interceptorOptions: Record<string, unknown> | null;
  events: Map<string, Handler>;
  frontendHandler: Handler | null;
  emit(event: string, payload: unknown): Promise<void>;
  send(payload: Record<string, unknown>): Promise<void>;
  lastPhase(): string | undefined;
}

export function installFakeSpindle(userId = 'u1'): FakeHost {
  const host: FakeHost = {
    userId,
    chats: new Map(),
    storage: new FakeUserStorage(),
    statuses: [],
    frontend: [],
    contextHandler: null,
    contextOptions: null,
    interceptor: null,
    interceptorOptions: null,
    events: new Map(),
    frontendHandler: null,
    async emit(event, payload) { await this.events.get(event)?.(payload, this.userId); },
    async send(payload) { await this.frontendHandler?.(payload, this.userId); },
    lastPhase() { return this.statuses.at(-1)?.phase as string | undefined; },
  };
  const spindle = {
    contracts: { preAssemblyGenerationContext: 1 },
    userStorage: host.storage,
    chat: { getMessages: async (chatId: string) => structuredClone(host.chats.get(chatId) ?? []) },
    permissions: { has: () => true, onChanged: () => () => {} },
    log: { info() {}, warn() {}, error() {} },
    registerContextHandler(handler: FakeHost['contextHandler'], _priority?: number, options?: Record<string, unknown>) {
      host.contextHandler = handler; host.contextOptions = options ?? null;
    },
    registerInterceptor(handler: FakeHost['interceptor'], _priority?: number, options?: Record<string, unknown>) {
      host.interceptor = handler; host.interceptorOptions = options ?? null;
    },
    on(event: string, handler: Handler) { host.events.set(event, handler); return () => host.events.delete(event); },
    onFrontendMessage(handler: Handler) { host.frontendHandler = handler; },
    sendToFrontend(payload: Record<string, unknown>) {
      host.frontend.push(structuredClone(payload));
      if (payload.type === 'ffmvu_status') host.statuses.push(structuredClone(payload.status as Record<string, unknown>));
    },
  };
  (globalThis as unknown as { spindle: unknown }).spindle = spindle;
  return host;
}

export function message(id: string, role: LumiChatMessage['role'], content: string): LumiChatMessage {
  return { id, role, content, swipe_id: 0, swipes: [content], swipe_dates: [0] };
}
