import type { HostTranscriptMessage } from './transcript-fingerprint.js';
import { AnchorStore, TranscriptAttemptStore, VariantIndexStore } from './persistence/anchor-store.js';
import type { EventStore } from './persistence/event-store.js';
import type { Materializer } from './persistence/materializer.js';
import { ResolutionSession } from './persistence/resolution-session.js';
import type { StateScope, VariantId } from './persistence/types.js';
export type HeadHealth = 'ok' | 'unreconciled' | 'diverged_history' | 'stopped_uncommitted' | 'failed_patch' | 'store_error';
export interface HeadResolution {
    health: HeadHealth;
    nodeId: string;
    stateHash: string;
    variantId?: VariantId;
    reason?: string;
    /** Base of the checkpoint the state comes from when no reply owns it. */
    checkpointBaseId?: string;
    /** Replies newer than the resolved state that never recorded a state. */
    untrackedMessageIds?: string[];
}
/**
 * State belongs to a message.
 *
 * Every assistant variant keeps the state it ended with (`AnchorRecord.tipNodeId`)
 * and the chat head is simply the state of the newest message that has one.
 * Editing a message never touches its state; deleting a message takes only its
 * own state away. The resulting gap in the journal is normal history, not an
 * error: later messages still own the states they were written with.
 *
 * A checkpoint (new game, import, restore, migration) is the state of the
 * message it was bound to.
 *
 * States written by a newer build are skipped as if they were never recorded:
 * after a rollback the chat continues from the last state this build can read.
 */
export declare class HeadResolver {
    private readonly eventStore;
    private readonly materializer;
    private readonly anchors;
    private readonly attempts;
    private readonly variants;
    constructor(eventStore: EventStore, materializer: Materializer, anchors: AnchorStore, attempts: TranscriptAttemptStore, variants: VariantIndexStore);
    createResolutionSession(scope: StateScope): ResolutionSession;
    resolve(scope: StateScope, baseId: string, messages: HostTranscriptMessage[], providedSession?: ResolutionSession): Promise<HeadResolution>;
    /** The last checkpoint in the list, passing over those written by a newer build. */
    private newestReadable;
    private readBase;
    /** Oldest first, so a later checkpoint on the same message wins. */
    private readRetiredCheckpoints;
    private resolveCheckpoint;
    /** The anchor of the active swipe, or null when this reply never recorded a state. */
    private readOwnAnchor;
    /**
     * On the message a checkpoint was bound to, the checkpoint replaces the state
     * that variant had before. A reply written afterwards (a new swipe, or a
     * Continue on top of the checkpoint) and the message's other swipes keep
     * their own states.
     */
    private isNewerThanCheckpoint;
    /** Verify the message's own evidence; earlier messages are irrelevant to it. */
    private resolveOwnState;
}
