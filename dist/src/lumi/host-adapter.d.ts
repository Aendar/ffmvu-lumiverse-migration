import type { HostTranscriptMessage } from '../transcript-fingerprint.js';
import type { LumiChatMessage, LumiLlmMessage } from './spindle-lite.js';
export declare function toHostTranscript(messages: LumiChatMessage[]): HostTranscriptMessage[];
export declare function swipeObservations(message: LumiChatMessage): Array<{
    text: string;
    swipeDate?: string;
}>;
export declare function filterTranscriptForGeneration(messages: LumiChatMessage[], generationType: string, targetMessageId?: string): LumiChatMessage[];
export declare function suppressChatHistoryBySourceIds(messages: LumiLlmMessage[], excludedSourceMessageIds: readonly string[]): LumiLlmMessage[];
/**
 * Historical assistant prose remains narrative evidence, but its embedded
 * machine-state block is never prompt authority. MODEL_STATE/STATE_TRAIL own
 * structured state for the next generation, including after rejected patches.
 */
export declare function stripHistoricalStateBlocks(messages: LumiLlmMessage[]): LumiLlmMessage[];
