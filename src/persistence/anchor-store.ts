import { canonicalHash } from '../shared/hashing.js';
import type { JsonStoragePort } from './storage-port.js';
import { anchorPath, attemptPath, attemptPrefix, retiredRootPath, rootAnchorPath, variantIndexPath } from './paths.js';
import { createId, isoNow } from './ids.js';
import { ImmutableStore } from './immutable-store.js';
import type { AnchorRecord, MessageVariantIndex, RootAnchorRecord, StateScope, TranscriptAttempt, VariantId } from './types.js';

export class AnchorStore {
  constructor(private readonly storage: JsonStoragePort) {}
  read(scope: StateScope, variantId: string): Promise<AnchorRecord | null> { return this.storage.getJson(anchorPath(scope, variantId)); }
  put(record: AnchorRecord): Promise<void> { return this.storage.setJson(anchorPath(record.scope, record.variantId), record); }
  readRoot(scope: StateScope): Promise<RootAnchorRecord | null> { return this.storage.getJson(rootAnchorPath(scope)); }
  putRoot(record: RootAnchorRecord): Promise<void> { return this.storage.setJson(rootAnchorPath(record.scope), record); }

  /** A replaced checkpoint stays the state of the message it was bound to, so going back finds it. */
  retireRoot(record: RootAnchorRecord): Promise<void> { return this.storage.setJson(retiredRootPath(record.scope, record.baseNodeId), record); }
  readRetiredRoot(scope: StateScope, baseNodeId: string): Promise<RootAnchorRecord | null> { return this.storage.getJson(retiredRootPath(scope, baseNodeId)); }
}

export class TranscriptAttemptStore {
  private readonly immutable: ImmutableStore;
  constructor(private readonly storage: JsonStoragePort) { this.immutable = new ImmutableStore(storage); }
  async append(attempt: TranscriptAttempt): Promise<void> { await this.immutable.put(attemptPath(attempt.scope, attempt.id), attempt); }
  read(scope: StateScope, attemptId: string): Promise<TranscriptAttempt | null> { return this.storage.getJson(attemptPath(scope, attemptId)); }
  async listForVariant(scope: StateScope, variantId: VariantId): Promise<TranscriptAttempt[]> {
    const result = (await this.listForScope(scope)).filter(attempt => attempt.variantId === variantId);
    result.sort((a, b) => a.ordinal - b.ordinal || a.id.localeCompare(b.id));
    for (let i = 1; i < result.length; i++) if (result[i - 1].ordinal === result[i].ordinal) throw new Error('ATTEMPT_ORDINAL_AMBIGUOUS');
    return result;
  }
  async listForScope(scope: StateScope): Promise<TranscriptAttempt[]> {
    const paths = await this.storage.list(attemptPrefix(scope));
    const result: TranscriptAttempt[] = [];
    for (const path of paths) {
      const attempt = await this.storage.getJson<TranscriptAttempt>(path);
      if (attempt?.scope.userId === scope.userId && attempt.scope.chatId === scope.chatId) result.push(attempt);
    }
    result.sort((a, b) => a.createdAt.localeCompare(b.createdAt) || a.id.localeCompare(b.id));
    return result;
  }
}

export interface SwipeObservation { text: string; swipeDate?: string }
export type SwipeMutationAction = 'added' | 'updated' | 'deleted' | 'navigated';
export interface ReconcileResult { status: 'ok' | 'ambiguous'; index?: MessageVariantIndex; reason?: string }

export class VariantIndexStore {
  constructor(private readonly storage: JsonStoragePort) {}
  read(scope: StateScope, messageId: string): Promise<MessageVariantIndex | null> { return this.storage.getJson(variantIndexPath(scope, messageId)); }
  write(scope: StateScope, index: MessageVariantIndex): Promise<void> { return this.storage.setJson(variantIndexPath(scope, index.messageId), index); }

  async create(scope: StateScope, messageId: string, swipes: SwipeObservation[]): Promise<MessageVariantIndex> {
    const bySwipeIndex: Record<number, VariantId> = {};
    const swipeFingerprints: MessageVariantIndex['swipeFingerprints'] = {};
    for (let i = 0; i < swipes.length; i++) {
      const variantId = createId('variant');
      const storedMessageTextHash = await canonicalHash(swipes[i].text);
      bySwipeIndex[i] = variantId;
      swipeFingerprints[variantId] = { storedMessageTextHash, ...(swipes[i].swipeDate ? { swipeDate: swipes[i].swipeDate } : {}) };
    }
    const index = { messageId, bySwipeIndex, swipeFingerprints, updatedAt: isoNow() };
    await this.write(scope, index);
    return index;
  }

  async applyAdded(scope: StateScope, messageId: string, swipeIndex: number, observation: SwipeObservation): Promise<VariantId> {
    const index = await this.require(scope, messageId);
    const ids = this.orderedVariantIds(index);
    if (!ids) throw new Error('SWIPE_INDEX_NONCONTIGUOUS');
    if (!Number.isInteger(swipeIndex) || swipeIndex < 0 || swipeIndex > ids.length) throw new Error('SWIPE_INDEX_INVALID');

    const variantId = createId('variant');
    const next: Record<number, VariantId> = {};
    for (let i = 0; i < ids.length; i++) next[i < swipeIndex ? i : i + 1] = ids[i];
    next[swipeIndex] = variantId;
    index.bySwipeIndex = next;
    index.swipeFingerprints[variantId] = { storedMessageTextHash: await canonicalHash(observation.text), ...(observation.swipeDate ? { swipeDate: observation.swipeDate } : {}) };
    index.updatedAt = isoNow(); await this.write(scope, index); return variantId;
  }

  async applyUpdated(scope: StateScope, messageId: string, swipeIndex: number, observation: SwipeObservation): Promise<VariantId> {
    const index = await this.require(scope, messageId); const variantId = index.bySwipeIndex[swipeIndex];
    if (!variantId) throw new Error('SWIPE_INDEX_UNBOUND');
    index.swipeFingerprints[variantId] = { storedMessageTextHash: await canonicalHash(observation.text), ...(observation.swipeDate ? { swipeDate: observation.swipeDate } : {}) };
    index.updatedAt = isoNow(); await this.write(scope, index); return variantId;
  }

  async applyDeleted(scope: StateScope, messageId: string, swipeIndex: number): Promise<VariantId> {
    const index = await this.require(scope, messageId); const deleted = index.bySwipeIndex[swipeIndex];
    if (!deleted) throw new Error('SWIPE_INDEX_UNBOUND');
    const next: Record<number, VariantId> = {};
    for (const [raw, variantId] of Object.entries(index.bySwipeIndex)) {
      const n = Number(raw); if (n < swipeIndex) next[n] = variantId; else if (n > swipeIndex) next[n - 1] = variantId;
    }
    index.bySwipeIndex = next; delete index.swipeFingerprints[deleted]; index.updatedAt = isoNow(); await this.write(scope, index); return deleted;
  }

  async reconcileTyped(
    scope: StateScope,
    messageId: string,
    action: SwipeMutationAction,
    swipeIndex: number,
    swipes: SwipeObservation[],
  ): Promise<ReconcileResult> {
    const previous = await this.read(scope, messageId);
    if (!previous) return { status: 'ok', index: await this.create(scope, messageId, swipes) };

    const ids = this.orderedVariantIds(previous);
    if (!ids) return this.reconcileWholesale(scope, messageId, swipes);
    const hashes = await Promise.all(swipes.map(item => canonicalHash(item.text)));
    const fingerprintMatches = (variantId: VariantId, hash: string): boolean =>
      previous.swipeFingerprints[variantId]?.storedMessageTextHash === hash;
    const currentMatchesPost = ids.length === hashes.length && ids.every((id, index) => fingerprintMatches(id, hashes[index]));

    if (action === 'navigated') {
      return currentMatchesPost
        ? { status: 'ok', index: previous }
        : this.reconcileWholesale(scope, messageId, swipes);
    }

    if (action === 'updated') {
      if (
        ids.length === hashes.length &&
        swipeIndex >= 0 &&
        swipeIndex < hashes.length &&
        ids.every((id, index) => index === swipeIndex || fingerprintMatches(id, hashes[index]))
      ) {
        await this.applyUpdated(scope, messageId, swipeIndex, swipes[swipeIndex]);
        return { status: 'ok', index: await this.require(scope, messageId) };
      }
      return this.reconcileWholesale(scope, messageId, swipes);
    }

    if (action === 'deleted') {
      if (currentMatchesPost) return { status: 'ok', index: previous };
      if (ids.length === hashes.length + 1 && swipeIndex >= 0 && swipeIndex < ids.length) {
        // The event names the exact slot, so survivors shift by position. Their
        // text may differ from what we knew (an edit made while we were off).
        await this.applyDeleted(scope, messageId, swipeIndex);
        return this.reconcileWholesale(scope, messageId, swipes);
      }
      return this.reconcileWholesale(scope, messageId, swipes);
    }

    if (action === 'added') {
      if (currentMatchesPost) return { status: 'ok', index: previous };
      if (ids.length + 1 === hashes.length && swipeIndex >= 0 && swipeIndex < hashes.length) {
        const oldHashesInPost = hashes.filter((_, index) => index !== swipeIndex);
        if (ids.every((id, index) => fingerprintMatches(id, oldHashesInPost[index]))) {
          await this.applyAdded(scope, messageId, swipeIndex, swipes[swipeIndex]);
          return { status: 'ok', index: await this.require(scope, messageId) };
        }
      }
      return this.reconcileWholesale(scope, messageId, swipes);
    }

    return this.reconcileWholesale(scope, messageId, swipes);
  }

  /**
   * Match stored swipes to known variants without an event saying what changed.
   *
   * Text identifies a swipe first. The host only ever appends swipes, so when
   * none disappeared a swipe whose text matches nothing was edited in place and
   * keeps the identity (and the state) of its position. `regenerated` names a
   * position that holds a new reply instead of an edit.
   */
  async reconcileWholesale(
    scope: StateScope,
    messageId: string,
    swipes: SwipeObservation[],
    options: { regenerated?: number } = {},
  ): Promise<ReconcileResult> {
    const previous = await this.read(scope, messageId);
    if (!previous) return { status: 'ok', index: await this.create(scope, messageId, swipes) };
    const hashes = await Promise.all(swipes.map(item => canonicalHash(item.text)));
    const unused = new Set(Object.values(previous.bySwipeIndex));
    const positionsStable = swipes.length >= unused.size;
    const bySwipeIndex: Record<number, VariantId> = {};
    const claim = (i: number, id: VariantId) => { bySwipeIndex[i] = id; unused.delete(id); };
    const matches = (id: VariantId | undefined, hash: string) => Boolean(id) && previous.swipeFingerprints[id!]?.storedMessageTextHash === hash;

    if (positionsStable) {
      for (let i = 0; i < swipes.length; i++) if (matches(previous.bySwipeIndex[i], hashes[i])) claim(i, previous.bySwipeIndex[i]);
    }
    for (let i = 0; i < swipes.length; i++) {
      if (bySwipeIndex[i]) continue;
      const candidates = [...unused].filter(id => matches(id, hashes[i]));
      if (candidates.length > 1) return { status: 'ambiguous', reason: `multiple old variants match swipe ${i}` };
      if (candidates.length === 1) claim(i, candidates[0]);
    }
    const nextFingerprints: MessageVariantIndex['swipeFingerprints'] = {};
    for (let i = 0; i < swipes.length; i++) {
      if (!bySwipeIndex[i]) {
        const inPlace = previous.bySwipeIndex[i];
        if (positionsStable && i !== options.regenerated && inPlace && unused.has(inPlace)) claim(i, inPlace);
        else bySwipeIndex[i] = createId('variant');
      }
      nextFingerprints[bySwipeIndex[i]] = { storedMessageTextHash: hashes[i], ...(swipes[i].swipeDate ? { swipeDate: swipes[i].swipeDate } : {}) };
    }
    const index = { messageId, bySwipeIndex, swipeFingerprints: nextFingerprints, updatedAt: isoNow() };
    await this.write(scope, index); return { status: 'ok', index };
  }

  private orderedVariantIds(index: MessageVariantIndex): VariantId[] | null {
    const keys = Object.keys(index.bySwipeIndex).map(Number).sort((a, b) => a - b);
    if (keys.some((key, position) => !Number.isInteger(key) || key !== position)) return null;
    return keys.map(key => index.bySwipeIndex[key]).filter(Boolean);
  }

  private async require(scope: StateScope, messageId: string): Promise<MessageVariantIndex> {
    const value = await this.read(scope, messageId); if (!value) throw new Error('VARIANT_INDEX_MISSING'); return value;
  }
}
