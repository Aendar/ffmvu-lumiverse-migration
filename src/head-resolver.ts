import type { HostTranscriptMessage } from './transcript-fingerprint.js';
import { AnchorStore, TranscriptAttemptStore, VariantIndexStore } from './persistence/anchor-store.js';
import type { EventStore } from './persistence/event-store.js';
import type { Materializer } from './persistence/materializer.js';
import { ResolutionSession } from './persistence/resolution-session.js';
import { isUnknownReducerVersion } from './shared/reducer-registry.js';
import type { AnchorRecord, BaseSnapshot, RootAnchorRecord, StateCommit, StateScope, VariantId } from './persistence/types.js';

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

interface Checkpoint { root: RootAnchorRecord; base: BaseSnapshot }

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
export class HeadResolver {
  constructor(private readonly eventStore: EventStore, private readonly materializer: Materializer, private readonly anchors: AnchorStore, private readonly attempts: TranscriptAttemptStore, private readonly variants: VariantIndexStore) {}

  createResolutionSession(scope: StateScope): ResolutionSession {
    return new ResolutionSession(scope, this.eventStore, this.materializer, this.attempts);
  }

  async resolve(
    scope: StateScope,
    baseId: string,
    messages: HostTranscriptMessage[],
    providedSession?: ResolutionSession,
  ): Promise<HeadResolution> {
    const session = providedSession ?? this.createResolutionSession(scope);
    if (session.scope.userId !== scope.userId || session.scope.chatId !== scope.chatId) {
      throw new Error('RESOLUTION_SESSION_SCOPE_MISMATCH');
    }
    try {
      const base = await this.readBase(session, baseId);
      const root = await this.anchors.readRoot(scope);
      if (!root || root.baseNodeId !== base.id) {
        const state = await session.materialize(base.id);
        return { health: 'unreconciled', nodeId: state.nodeId, stateHash: state.stateHash, reason: 'root anchor missing or mismatched' };
      }
      const current: Checkpoint = { root, base };
      const retired = await this.readRetiredCheckpoints(scope, session, root);
      const byMessage = new Map<string, Checkpoint[]>();
      for (const item of [...retired, current]) {
        const messageId = item.base.transcriptBoundary?.throughMessageId;
        if (messageId) byMessage.set(messageId, [...(byMessage.get(messageId) ?? []), item]);
      }

      const untracked: string[] = [];
      const withGap = (head: HeadResolution): HeadResolution => untracked.length ? { ...head, untrackedMessageIds: [...untracked] } : head;
      for (let index = messages.length - 1; index >= 0; index--) {
        const message = messages[index];
        const checkpoint = await this.newestReadable(byMessage.get(message.id) ?? [], session);
        const own = message.role === 'assistant' ? await this.readOwnAnchor(scope, message, session) : null;
        if (own && (!checkpoint || await this.isNewerThanCheckpoint(own, checkpoint, session))) {
          try {
            return withGap(await this.resolveOwnState(own, session));
          } catch (error) {
            if (!isUnknownReducerVersion(error)) throw error;
          }
        }
        if (checkpoint) return withGap(await this.resolveCheckpoint(checkpoint, session));
        if (message.role === 'assistant') untracked.push(message.id);
      }

      // Nothing left in the chat owns a state: this is the start of the story.
      const opening = base.transcriptBoundary ? retired.find(item => !item.base.transcriptBoundary) : undefined;
      return await this.resolveCheckpoint(await this.newestReadable([...retired, current, opening ?? current], session) ?? current, session);
    } catch (error) {
      try {
        const fallback = await session.materialize(baseId);
        return { health: 'store_error', nodeId: fallback.nodeId, stateHash: fallback.stateHash, reason: String(error) };
      } catch (fallbackError) {
        if (!isUnknownReducerVersion(fallbackError)) throw fallbackError;
        return { health: 'store_error', nodeId: baseId, stateHash: '', reason: 'the whole chat was recorded by a newer FFMVU version: ' + String(fallbackError) };
      }
    }
  }

  /** The last checkpoint in the list, passing over those written by a newer build. */
  private async newestReadable(checkpoints: Checkpoint[], session: ResolutionSession): Promise<Checkpoint | undefined> {
    for (const item of [...checkpoints].reverse()) {
      try {
        await session.materialize(item.root.tipNodeId);
      } catch (error) {
        if (isUnknownReducerVersion(error)) continue;
        // Real damage is reported when the checkpoint is actually used.
      }
      return item;
    }
    return undefined;
  }

  private async readBase(session: ResolutionSession, baseId: string): Promise<BaseSnapshot> {
    const node = await session.readNode(baseId);
    if (node.type !== 'base') throw new Error('LINEAGE_BASE_NOT_BASESNAPSHOT');
    return node.value;
  }

  /** Oldest first, so a later checkpoint on the same message wins. */
  private async readRetiredCheckpoints(scope: StateScope, session: ResolutionSession, current: RootAnchorRecord): Promise<Checkpoint[]> {
    const result: Checkpoint[] = [];
    for (const baseId of current.retiredBaseIds ?? []) {
      const root = await this.anchors.readRetiredRoot(scope, baseId);
      if (root) result.push({ root, base: await this.readBase(session, baseId) });
    }
    return result;
  }

  private async resolveCheckpoint(checkpoint: Checkpoint, session: ResolutionSession): Promise<HeadResolution> {
    const { root, base } = checkpoint;
    if (root.tipNodeId !== base.id) {
      const path = await session.traceDescendantPath(base.id, root.tipNodeId);
      if (!path || !path.every(commit => isAllowedLineageCommit(commit, 'root'))) {
        const state = await session.materialize(base.id);
        return { health: 'diverged_history', nodeId: state.nodeId, stateHash: state.stateHash, reason: 'invalid root non-message lineage', checkpointBaseId: base.id };
      }
    }
    const state = await session.materialize(root.tipNodeId);
    return { health: 'ok', nodeId: state.nodeId, stateHash: state.stateHash, checkpointBaseId: base.id };
  }

  /** The anchor of the active swipe, or null when this reply never recorded a state. */
  private async readOwnAnchor(
    scope: StateScope,
    message: HostTranscriptMessage,
    session: ResolutionSession,
  ): Promise<{ message: HostTranscriptMessage; variantId: VariantId; anchor: AnchorRecord | null } | null> {
    const index = await this.variants.read(scope, message.id);
    const variantId = index?.bySwipeIndex[Number.isInteger(message.swipeId) ? message.swipeId! : 0];
    if (!variantId) return null;
    const anchor = await this.anchors.read(scope, variantId);
    if (anchor) return { message, variantId, anchor };
    // A durable commit whose anchor was never written (the host died in between)
    // is a lost state, not an absent one: surface it instead of skipping it.
    const orphan = await session.resolveCommittedAttemptTip();
    return orphan?.variantId === variantId ? { message, variantId, anchor: null } : null;
  }

  /**
   * On the message a checkpoint was bound to, the checkpoint replaces the state
   * that variant had before. A reply written afterwards (a new swipe, or a
   * Continue on top of the checkpoint) and the message's other swipes keep
   * their own states.
   */
  private async isNewerThanCheckpoint(
    own: { variantId: VariantId; anchor: AnchorRecord | null },
    checkpoint: Checkpoint,
    session: ResolutionSession,
  ): Promise<boolean> {
    if (!own.anchor) return false;
    const owner = checkpoint.base.transcriptBoundary?.throughVariantId;
    if (owner ? own.variantId !== owner : own.anchor.createdAt > checkpoint.base.createdAt) return true;
    return (await session.traceDescendantPath(checkpoint.base.id, own.anchor.tipNodeId)) !== null;
  }

  /** Verify the message's own evidence; earlier messages are irrelevant to it. */
  private async resolveOwnState(
    own: { message: HostTranscriptMessage; variantId: VariantId; anchor: AnchorRecord | null },
    session: ResolutionSession,
  ): Promise<HeadResolution> {
    const { message, variantId, anchor } = own;
    const orphan = await session.resolveCommittedAttemptTip();
    if (!anchor) {
      const commit = await session.readCommit(orphan!.nodeId);
      const before = await session.materialize(commit.parentNodeId);
      return { health: 'unreconciled', nodeId: before.nodeId, stateHash: before.stateHash, variantId, reason: `durable committed attempt ${orphan!.attemptId} has no anchor` };
    }

    let current = await session.materialize(anchor.initialBaseNodeId);
    const fail = (health: HeadHealth, reason: string): HeadResolution => ({ health, nodeId: current.nodeId, stateHash: current.stateHash, variantId, reason });
    if (anchor.messageId !== message.id) return fail('unreconciled', 'anchor message mismatch');
    const byId = new Map((await session.listAttemptsForVariant(variantId)).map(item => [item.id, item]));
    const ordered = anchor.attemptIds.map(id => byId.get(id)).filter(item => item !== undefined);
    if (!ordered.length || ordered.length !== anchor.attemptIds.length) return fail('unreconciled', 'attempt evidence missing');

    for (let n = 0; n < ordered.length; n++) {
      const attempt = ordered[n];
      if (attempt.ordinal !== n + 1) return fail('unreconciled', 'attempt ordinal mismatch');
      // Each attempt froze its own base. It normally continues the previous one,
      // but a checkpoint taken between a reply and its Continue moves it.
      if (current.nodeId !== attempt.baseNodeId) current = await session.materialize(attempt.baseNodeId);
      if (current.stateHash !== attempt.baseStateHash) return fail('diverged_history', 'attempt base state hash mismatch');
      if (attempt.status === 'committed') {
        if (!attempt.modelCommitId) return fail('unreconciled', 'committed attempt missing modelCommitId');
        const model = await session.readCommit(attempt.modelCommitId);
        if (model.kind !== 'model' || model.parentNodeId !== attempt.baseNodeId || model.anchor.variantId !== variantId || model.anchor.attemptId !== attempt.id) {
          return fail('diverged_history', 'model commit provenance mismatch');
        }
        current = await session.materialize(model.id);
      } else if (attempt.status === 'no_patch' || attempt.status === 'failed_patch') {
        // The state stays on the frozen base. A rejected patch is forensic
        // evidence only, so RP may continue from the last good state.
      } else if (attempt.status === 'stopped') {
        const next = ordered[n + 1];
        if (!next || next.generationType !== 'continue' || next.resolvesAttemptId !== attempt.id) {
          return fail('stopped_uncommitted', 'durable stopped attempt is unresolved');
        }
        // An explicit same-variant Continue may resolve a stopped segment without inventing a state mutation.
      } else {
        return fail('unreconciled', `attempt status ${attempt.status} requires explicit resolution`);
      }
    }

    if (anchor.tipNodeId !== current.nodeId) {
      const path = await session.traceDescendantPath(current.nodeId, anchor.tipNodeId);
      if (!path || !path.every(commit => isAllowedLineageCommit(commit, variantId))) return fail('diverged_history', 'invalid post-attempt lineage');
      current = await session.materialize(anchor.tipNodeId);
    }

    if (
      orphan && orphan.variantId === variantId && !anchor.attemptIds.includes(orphan.attemptId) &&
      (await session.traceDescendantPath(current.nodeId, orphan.nodeId)) !== null
    ) return fail('unreconciled', `durable committed attempt ${orphan.attemptId} is not bound to active transcript lineage`);

    return { health: 'ok', nodeId: current.nodeId, stateHash: current.stateHash, variantId };
  }
}

function isAllowedLineageCommit(commit: StateCommit, lineage: 'root' | VariantId): boolean {
  return (commit.kind === 'gui' || commit.kind === 'system' || commit.kind === 'migration' || commit.kind === 'repair')
    && commit.anchor.lineageAnchorId === lineage;
}
