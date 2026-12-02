import type { LumiChatMessage, LumiLlmMessage, UserStorageApi } from '../../src/lumi/spindle-lite.js';
/**
 * A minimal in-memory Spindle host for driving the real backend module in
 * tests. It records registrations and lets a test play the host's side of a
 * generation: GENERATION_STARTED → context handler → interceptor → ENDED.
 */
export declare class FakeUserStorage implements UserStorageApi {
    readonly files: Map<string, unknown>;
    private key;
    getJson<T>(path: string, options?: {
        fallback?: T;
        userId?: string;
    }): Promise<T>;
    setJson(path: string, value: unknown, options?: {
        userId?: string;
    }): Promise<void>;
    list(prefix?: string, userId?: string): Promise<string[]>;
    exists(path: string, userId?: string): Promise<boolean>;
    mkdir(): Promise<void>;
    delete(path: string, userId?: string): Promise<void>;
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
export declare function installFakeSpindle(userId?: string): FakeHost;
export declare function message(id: string, role: LumiChatMessage['role'], content: string): LumiChatMessage;
export {};
