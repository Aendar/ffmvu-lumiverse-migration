import type { JsonStoragePort } from './storage-port.js';
import type { AnchorRecord, MessageVariantIndex, RootAnchorRecord, StateScope, TranscriptAttempt, VariantId } from './types.js';
export declare class AnchorStore {
    private readonly storage;
    constructor(storage: JsonStoragePort);
    read(scope: StateScope, variantId: string): Promise<AnchorRecord | null>;
    put(record: AnchorRecord): Promise<void>;
    readRoot(scope: StateScope): Promise<RootAnchorRecord | null>;
    putRoot(record: RootAnchorRecord): Promise<void>;
    /** A replaced checkpoint stays the state of the message it was bound to, so going back finds it. */
    retireRoot(record: RootAnchorRecord): Promise<void>;
    readRetiredRoot(scope: StateScope, baseNodeId: string): Promise<RootAnchorRecord | null>;
}
export declare class TranscriptAttemptStore {
    private readonly storage;
    private readonly immutable;
    constructor(storage: JsonStoragePort);
    append(attempt: TranscriptAttempt): Promise<void>;
    read(scope: StateScope, attemptId: string): Promise<TranscriptAttempt | null>;
    listForVariant(scope: StateScope, variantId: VariantId): Promise<TranscriptAttempt[]>;
    listForScope(scope: StateScope): Promise<TranscriptAttempt[]>;
}
export interface SwipeObservation {
    text: string;
    swipeDate?: string;
}
export type SwipeMutationAction = 'added' | 'updated' | 'deleted' | 'navigated';
export interface ReconcileResult {
    status: 'ok' | 'ambiguous';
    index?: MessageVariantIndex;
    reason?: string;
}
export declare class VariantIndexStore {
    private readonly storage;
    constructor(storage: JsonStoragePort);
    read(scope: StateScope, messageId: string): Promise<MessageVariantIndex | null>;
    write(scope: StateScope, index: MessageVariantIndex): Promise<void>;
    create(scope: StateScope, messageId: string, swipes: SwipeObservation[]): Promise<MessageVariantIndex>;
    applyAdded(scope: StateScope, messageId: string, swipeIndex: number, observation: SwipeObservation): Promise<VariantId>;
    applyUpdated(scope: StateScope, messageId: string, swipeIndex: number, observation: SwipeObservation): Promise<VariantId>;
    applyDeleted(scope: StateScope, messageId: string, swipeIndex: number): Promise<VariantId>;
    reconcileTyped(scope: StateScope, messageId: string, action: SwipeMutationAction, swipeIndex: number, swipes: SwipeObservation[]): Promise<ReconcileResult>;
    /**
     * Match stored swipes to known variants without an event saying what changed.
     *
     * Text identifies a swipe first. The host only ever appends swipes, so when
     * none disappeared a swipe whose text matches nothing was edited in place and
     * keeps the identity (and the state) of its position. `regenerated` names a
     * position that holds a new reply instead of an edit.
     */
    reconcileWholesale(scope: StateScope, messageId: string, swipes: SwipeObservation[], options?: {
        regenerated?: number;
    }): Promise<ReconcileResult>;
    private orderedVariantIds;
    private require;
}
