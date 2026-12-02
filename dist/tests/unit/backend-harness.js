/**
 * A minimal in-memory Spindle host for driving the real backend module in
 * tests. It records registrations and lets a test play the host's side of a
 * generation: GENERATION_STARTED → context handler → interceptor → ENDED.
 */
export class FakeUserStorage {
    files = new Map();
    key(path, userId) { return (userId ?? '') + '::' + String(path).replace(/^\/+/, ''); }
    async getJson(path, options) {
        const key = this.key(path, options?.userId);
        return (this.files.has(key) ? structuredClone(this.files.get(key)) : options?.fallback);
    }
    async setJson(path, value, options) {
        this.files.set(this.key(path, options?.userId), structuredClone(value));
    }
    async list(prefix = '', userId) {
        const head = (userId ?? '') + '::';
        const clean = String(prefix).replace(/^\/+/, '');
        return [...this.files.keys()].filter(key => key.startsWith(head)).map(key => key.slice(head.length)).filter(path => path.startsWith(clean));
    }
    async exists(path, userId) { return this.files.has(this.key(path, userId)); }
    async mkdir() { }
    async delete(path, userId) { this.files.delete(this.key(path, userId)); }
}
export function installFakeSpindle(userId = 'u1') {
    const host = {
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
        lastPhase() { return this.statuses.at(-1)?.phase; },
    };
    const spindle = {
        contracts: { preAssemblyGenerationContext: 1 },
        userStorage: host.storage,
        chat: { getMessages: async (chatId) => structuredClone(host.chats.get(chatId) ?? []) },
        permissions: { has: () => true, onChanged: () => () => { } },
        log: { info() { }, warn() { }, error() { } },
        registerContextHandler(handler, _priority, options) {
            host.contextHandler = handler;
            host.contextOptions = options ?? null;
        },
        registerInterceptor(handler, _priority, options) {
            host.interceptor = handler;
            host.interceptorOptions = options ?? null;
        },
        on(event, handler) { host.events.set(event, handler); return () => host.events.delete(event); },
        onFrontendMessage(handler) { host.frontendHandler = handler; },
        sendToFrontend(payload) {
            host.frontend.push(structuredClone(payload));
            if (payload.type === 'ffmvu_status')
                host.statuses.push(structuredClone(payload.status));
        },
    };
    globalThis.spindle = spindle;
    return host;
}
export function message(id, role, content) {
    return { id, role, content, swipe_id: 0, swipes: [content], swipe_dates: [0] };
}
//# sourceMappingURL=backend-harness.js.map