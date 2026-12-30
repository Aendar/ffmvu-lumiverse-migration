import { salvageModelPatch, type SkippedOperation } from '../shared/patch-salvage.js';
import { canonicalHash } from '../shared/hashing.js';
import { applyJsonPatch, assertModelOperationPolicy, assertPatchResourceLimits, canonicalizeIncomingModelOperation, type JsonPatchOperation } from '../shared/json-patch.js';
import { assertModelPatchAuthorization, type ModelPatchAuthorizationView } from '../shared/patch-policy.js';
import { computeProjectionConsumptionPatchForReducer } from '../shared/projection-consumption.js';
import type { ProjectionRegistry } from '../shared/projection-registry.js';
import type { ReducerRegistry } from '../shared/reducer-registry.js';
import { CURRENT_PROJECTION_VERSION, CURRENT_REDUCER_VERSION, LEGACY_PROJECTION_VERSION, LEGACY_REDUCER_VERSION, STATE_SCHEMA_VERSION, V180_REDUCER_VERSION, type FFMVUState } from '../shared/state-schema.js';
import { createDefaultState, createLegacyDefaultState } from '../shared/state-defaults.js';
import { AnchorStore } from '../persistence/anchor-store.js';
import { EventStore } from '../persistence/event-store.js';
import { Materializer } from '../persistence/materializer.js';
import type { ResolutionSession } from '../persistence/resolution-session.js';
import { createId, isoNow } from '../persistence/ids.js';
import type { JsonStoragePort } from '../persistence/storage-port.js';
import { EVENT_FORMAT_VERSION, PORTABLE_SNAPSHOT_FORMAT, type BaseSnapshot, type BaseSnapshotKind, type ChatStoreRevision, type CommitAnchor, type MaterializedState, type PortableSnapshot, type ProjectionSeed, type StateCommit, type StateCommitKind, type StateScope, type TranscriptBaseBoundary } from '../persistence/types.js';
import { ScopeMutex } from './scope-mutex.js';
import { applyGameStartPayload, type GameStartPayload } from '../shared/domain/gamestart.js';
import { extractLegacyImport } from '../shared/domain/snapshot.js';
import { applyGuiIntent, buildGuiIntentPatch, buildStatePatch, type GuiIntent } from '../shared/domain/gui-intents.js';
import { translateOutfitOperations } from '../shared/domain/outfit.js';
import { translateRetiredOperations } from '../shared/domain/schema19.js';
import { reconcileTurn, TURN_RECONCILIATION_VERSION } from '../shared/domain/turn-reconciliation.js';
import { reconcileModelEquipmentState } from '../shared/domain/equipment-reconciliation.js';
import { EQUIPMENT_RECONCILIATION_VERSION } from '../shared/domain/equipment-rules.js';

const HPH_SCENE_ROOT = '/Narrative/Scene/HPH';

export class ModelPatchRejectedError extends Error {
  constructor(message: string) {
    super(message);
    this.name = 'ModelPatchRejectedError';
  }
}

function withRequiredModelStructuralParents(state: FFMVUState, patch: readonly JsonPatchOperation[]): JsonPatchOperation[] {
  const scene = state.Narrative.Scene as unknown as Record<string, unknown>;
  const hphMissing = !Object.prototype.hasOwnProperty.call(scene, 'HPH');
  if (!hphMissing) return [...patch];

  const writesHphRoot = patch.some(operation => operation.path === HPH_SCENE_ROOT);
  const writesHphDescendant = patch.some(operation => operation.path.startsWith(HPH_SCENE_ROOT + '/'));
  if (!writesHphDescendant || writesHphRoot) return [...patch];

  // HPH owner state remains trigger-created by the model. This only supplies the otherwise-missing
  // structural parent so a first valid add to /Narrative/Scene/HPH/<owner> can be applied atomically.
  return [{ op: 'add', path: HPH_SCENE_ROOT, value: {} }, ...patch];
}

export interface CreateGenesisInput {
  state?: unknown;
  kind?: BaseSnapshotKind;
  transcriptBoundary?: TranscriptBaseBoundary;
  projectionSeed?: ProjectionSeed;
  provenance?: Record<string, unknown>;
  reducerVersion?: string;
  projectionVersion?: string;
  promptProtocolVersion?: string;
  stateSchemaVersion?: string;
}
export interface CommitPatchInput {
  parentNodeId: string;
  expectedParentStateHash?: string;
  patch: JsonPatchOperation[];
  kind: StateCommitKind;
  anchor?: CommitAnchor;
  requestId?: string;
  note?: string;
  /** A migration deliberately changes reducer/projection ownership at this commit. */
  reducerVersion?: string;
  projectionVersion?: string;
  promptProtocolVersion?: string;
  /** Require that no unrelated durable commit landed while this operation was prepared. */
  requireCurrentPhysicalTip?: boolean;
}

export interface CommitGuiIntentInput {
  expectedParentNodeId: string;
  expectedParentStateHash: string;
  intent: GuiIntent;
  anchor: CommitAnchor;
  requestId: string;
}

/**
 * Deterministic in-place upgrade for a legacy semantic head. Unlike the
 * generic migration draft, it has no user-supplied target state: the current
 * reducer is the sole migration definition.
 */
export interface AutoMigrateLegacyStateInput {
  parentNodeId: string;
  expectedParentStateHash: string;
  anchor: CommitAnchor;
  requestId: string;
}

export interface StageLegacyMigrationCheckpointInput {
  parentNodeId: string;
  expectedParentStateHash: string;
  transcriptBoundary?: TranscriptBaseBoundary;
  requestId: string;
}

export interface FinalizeModelAttemptInput {
  expectedParentNodeId: string;
  expectedParentStateHash: string;
  patch: JsonPatchOperation[] | null;
  authorization: ModelPatchAuthorizationView;
  projectionVersion: string;
  promptProtocolVersion: string;
  anchor: CommitAnchor;
  requestId: string;
  rawGenerationHash?: string;
  rawPatchPayloadHash?: string;
  storedMessageTextHash?: string;
  presetVersion?: string;
}
export interface FinalizeModelAttemptResult extends MaterializedState {
  status: 'committed' | 'no_patch';
  modelCommitId: string | null;
  systemCommitId: string | null;
  transactionId: string | null;
  committedNodeIds: string[];
  nextPromptViewHash: string;
  canonicalPatchHash?: string;
  /** Model operations left out of the commit, and why. */
  skippedOperations: SkippedOperation[];
}

export class StateService {
  readonly store: EventStore;
  readonly materializer: Materializer;
  readonly anchors: AnchorStore;
  private readonly mutex = new ScopeMutex();

  constructor(private readonly storage: JsonStoragePort, private readonly reducers: ReducerRegistry, private readonly projections: ProjectionRegistry) {
    this.store = new EventStore(storage); this.materializer = new Materializer(this.store, reducers); this.anchors = new AnchorStore(storage);
  }

  private async verifyPortableSnapshot(snapshot: PortableSnapshot): Promise<FFMVUState> {
    if (!snapshot || snapshot.format !== PORTABLE_SNAPSHOT_FORMAT) throw new Error('UNSUPPORTED_PORTABLE_SNAPSHOT_FORMAT');
    const { snapshotHash, ...payload } = snapshot;
    if (await canonicalHash(payload) !== snapshotHash) throw new Error('PORTABLE_SNAPSHOT_HASH_MISMATCH');
    const reducer = this.reducers.get(snapshot.reducerVersion);
    this.projections.get(snapshot.projectionSeed.projectionVersion);
    const normalized = reducer.normalize(snapshot.state);
    const errors = reducer.validate(normalized);
    if (errors.length) throw new Error('PORTABLE_SNAPSHOT_INVALID_STATE: ' + errors.join('; '));
    if (await canonicalHash(normalized) !== snapshot.stateHash) throw new Error('PORTABLE_SNAPSHOT_STATE_HASH_MISMATCH');
    if (await canonicalHash(snapshot.projectionSeed.projection) !== snapshot.projectionSeed.promptViewHash) {
      throw new Error('PORTABLE_SNAPSHOT_PROJECTION_HASH_MISMATCH');
    }
    return normalized;
  }

  /**
   * Append a new semantic base to an existing physical journal without binding
   * it to the transcript yet. The backend performs the transcript/head race
   * checks and only then atomically replaces the RootAnchor.
   *
   * The previous physical tip is journal ancestry only; it is never selected
   * as semantic state authority for the new base.
   */
  private async stageCheckpointBase(scope: StateScope, input: {
    state: unknown;
    transcriptBoundary?: TranscriptBaseBoundary;
    reducerVersion: string;
    projectionVersion: string;
    promptProtocolVersion: string;
    stateSchemaVersion: string;
    projectionSeed?: ProjectionSeed;
    provenance: Record<string, unknown>;
  }): Promise<MaterializedState> {
    return this.mutex.run(scope, async () => {
      const physical = await this.store.resolveStoreHead(scope);
      if (physical.status !== 'ok' || !physical.head || !physical.headHash) {
        throw new Error('CHECKPOINT_STORE_NOT_WRITABLE: ' + physical.status);
      }

      const reducer = this.reducers.get(input.reducerVersion);
      const state = reducer.normalize(input.state);
      const errors = reducer.validate(state);
      if (errors.length) throw new Error('Invalid checkpoint state: ' + errors.join('; '));

      const stateHash = await canonicalHash(state);
      const baseId = createId('base');
      const transactionId = createId('tx');
      const defaultView = this.projections.get(input.projectionVersion).build(state);
      const defaultPromptViewHash = await canonicalHash(defaultView);

      let projectionBinding: BaseSnapshot['projectionBinding'];
      let projectionSeed: ProjectionSeed | undefined;
      if (input.projectionSeed) {
        const seed = structuredClone(input.projectionSeed);
        this.projections.get(seed.projectionVersion);
        const seedHash = await canonicalHash(seed.projection);
        if (seedHash !== seed.promptViewHash) throw new Error('CHECKPOINT_PROJECTION_SEED_HASH_MISMATCH');
        projectionSeed = seed;
        projectionBinding = {
          sourceKind: 'base-seed',
          sourceBaseId: baseId,
          projectionVersion: seed.projectionVersion,
          promptProtocolVersion: seed.promptProtocolVersion,
          promptViewHash: seed.promptViewHash,
        };
      } else {
        projectionBinding = {
          sourceKind: 'node',
          sourceNodeId: baseId,
          sourceStateHash: stateHash,
          projectionVersion: input.projectionVersion,
          promptProtocolVersion: input.promptProtocolVersion,
          promptViewHash: defaultPromptViewHash,
        };
      }

      const base: BaseSnapshot = {
        eventFormatVersion: EVENT_FORMAT_VERSION,
        id: baseId,
        scope,
        kind: 'fork',
        stateSchemaVersion: input.stateSchemaVersion,
        reducerVersion: input.reducerVersion,
        state,
        stateHash,
        projectionBinding,
        ...(projectionSeed ? { projectionSeed } : {}),
        ...(input.transcriptBoundary ? { transcriptBoundary: structuredClone(input.transcriptBoundary) } : {}),
        provenance: structuredClone(input.provenance),
        createdAt: isoNow(),
      };
      const baseArtifactHash = await this.store.writeBase(base);
      await this.store.writeRevision({
        eventFormatVersion: EVENT_FORMAT_VERSION,
        revisionId: createId('rev'),
        scope,
        previousStoreRevisionId: physical.head.revisionId,
        previousStoreRevisionHash: physical.headHash,
        transactionId,
        committedArtifacts: [{ type: 'base', id: baseId, hash: baseArtifactHash }],
        semanticTipNodeId: baseId,
        semanticTipStateHash: stateHash,
        createdAt: isoNow(),
      });

      const result = { nodeId: baseId, stateHash, state };

      return result;
    });
  }

  async createGenesis(scope: StateScope, input: CreateGenesisInput = {}): Promise<MaterializedState> {
    return this.mutex.run(scope, async () => {
      const head = await this.store.resolveStoreHead(scope); if (head.status !== 'empty') throw new Error('GENESIS_ALREADY_EXISTS_OR_STORE_UNHEALTHY: ' + head.status);
      const reducerVersion = input.reducerVersion ?? CURRENT_REDUCER_VERSION;
      const projectionVersion = input.projectionVersion ?? CURRENT_PROJECTION_VERSION;
      const promptProtocolVersion = input.promptProtocolVersion ?? 'ffmvu-model-state-v1';
      const stateSchemaVersion = input.stateSchemaVersion ?? reducerVersion;
      const reducer = this.reducers.get(reducerVersion);
      const state = reducer.normalize(input.state ?? (reducerVersion === LEGACY_REDUCER_VERSION ? createLegacyDefaultState() : createDefaultState()));
      const errors = reducer.validate(state); if (errors.length) throw new Error('Invalid genesis state: ' + errors.join('; '));
      const stateHash = await canonicalHash(state); const baseId = createId('base'); const transactionId = createId('tx');
      const defaultView = this.projections.get(projectionVersion).build(state);
      const defaultPromptViewHash = await canonicalHash(defaultView);
      let projectionBinding: BaseSnapshot['projectionBinding'];
      let projectionSeed: ProjectionSeed | undefined;
      if (input.projectionSeed) {
        const seed = structuredClone(input.projectionSeed);
        this.projections.get(seed.projectionVersion);
        const seedHash = await canonicalHash(seed.projection);
        if (seedHash !== seed.promptViewHash) throw new Error('GENESIS_PROJECTION_SEED_HASH_MISMATCH');
        projectionSeed = seed;
        projectionBinding = {
          sourceKind: 'base-seed', sourceBaseId: baseId,
          projectionVersion: seed.projectionVersion,
          promptProtocolVersion: seed.promptProtocolVersion,
          promptViewHash: seed.promptViewHash,
        };
      } else {
        projectionBinding = {
          sourceKind: 'node', sourceNodeId: baseId, sourceStateHash: stateHash,
          projectionVersion,
          promptProtocolVersion,
          promptViewHash: defaultPromptViewHash,
        };
      }
      const base: BaseSnapshot = {
        eventFormatVersion: EVENT_FORMAT_VERSION, id: baseId, scope, kind: input.kind ?? 'genesis', stateSchemaVersion,
        reducerVersion, state, stateHash, projectionBinding,
        ...(projectionSeed ? { projectionSeed } : {}),
        ...(input.transcriptBoundary ? { transcriptBoundary: structuredClone(input.transcriptBoundary) } : {}),
        ...(input.provenance ? { provenance: structuredClone(input.provenance) } : {}),
        createdAt: isoNow(),
      };
      const baseArtifactHash = await this.store.writeBase(base);
      const revision: ChatStoreRevision = { eventFormatVersion: EVENT_FORMAT_VERSION, revisionId: createId('rev'), scope, previousStoreRevisionId: null, previousStoreRevisionHash: null, transactionId, committedArtifacts: [{ type: 'base', id: baseId, hash: baseArtifactHash }], semanticTipNodeId: baseId, semanticTipStateHash: stateHash, createdAt: isoNow() };
      await this.store.writeRevision(revision);
      const result = { nodeId: baseId, stateHash, state };
      await this.anchors.putRoot({ anchorId: 'root', scope, baseNodeId: baseId, tipNodeId: baseId, updatedAt: isoNow() });
      return result;
    });
  }

  async startNewGame(scope: StateScope, payload: GameStartPayload, transcriptBoundary?: TranscriptBaseBoundary): Promise<MaterializedState> {
    const state = applyGameStartPayload(createDefaultState(), payload);
    return this.createGenesis(scope, {
      state,
      kind: 'genesis',
      ...(transcriptBoundary ? { transcriptBoundary } : {}),
      provenance: { source: 'gamestart-v1.4', gameStarted: true },
    });
  }

  async importLegacyState(scope: StateScope, input: unknown, transcriptBoundary?: TranscriptBaseBoundary): Promise<MaterializedState> {
    const extracted = await extractLegacyImport(input);
    return this.createGenesis(scope, {
      state: extracted.state,
      kind: 'legacy-import',
      reducerVersion: LEGACY_REDUCER_VERSION,
      projectionVersion: extracted.projectionSeed?.projectionVersion ?? LEGACY_PROJECTION_VERSION,
      promptProtocolVersion: extracted.projectionSeed?.promptProtocolVersion ?? 'ffmvu-model-state-v1',
      stateSchemaVersion: LEGACY_REDUCER_VERSION,
      ...(extracted.projectionSeed ? { projectionSeed: extracted.projectionSeed } : {}),
      ...(transcriptBoundary ? { transcriptBoundary } : {}),
      provenance: extracted.provenance,
    });
  }

  async exportPortableSnapshot(scope: StateScope, nodeId: string): Promise<PortableSnapshot> {
    if (!await this.store.isNodeCommitted(scope, nodeId)) throw new Error('SNAPSHOT_NODE_NOT_COMMITTED');
    const materialized = await this.materializer.materialize(scope, nodeId);
    const artifact = await this.store.readNode(scope, nodeId);
    const projection = await this.getProjectionForNode(scope, nodeId);
    const portableWithoutHash = {
      format: PORTABLE_SNAPSHOT_FORMAT as typeof PORTABLE_SNAPSHOT_FORMAT,
      createdAt: isoNow(),
      source: {
        chatId: scope.chatId,
        nodeId,
        stateHash: materialized.stateHash,
        turn: Number(materialized.state.Narrative.Turn) || 0,
        gameDate: String(materialized.state.World.Date?.[0] ?? ''),
        gameTime: String(materialized.state.World.Time?.[0] ?? ''),
      },
      stateSchemaVersion: artifact.value.reducerVersion,
      reducerVersion: artifact.value.reducerVersion,
      state: structuredClone(materialized.state),
      stateHash: materialized.stateHash,
      projectionSeed: {
        projectionVersion: projection.projectionVersion,
        promptProtocolVersion: projection.promptProtocolVersion,
        projection: structuredClone(projection.view),
        promptViewHash: projection.viewHash,
        provenance: 'fork-exact' as const,
      },
    };
    const snapshotHash = await canonicalHash(portableWithoutHash);
    return { ...portableWithoutHash, snapshotHash };
  }

  /**
   * Seed a Lumiverse chat branch (CHAT_FORKED) from the source chat's state at
   * the fork point. Unlike a portable-snapshot import, the copied transcript is
   * the same story, so earlier messages stay in model history.
   */
  async importChatFork(
    scope: StateScope,
    snapshot: PortableSnapshot,
    transcriptBoundary: TranscriptBaseBoundary | undefined,
    fork: { sourceChatId: string; forkedAtMessageId: string },
  ): Promise<MaterializedState> {
    return this.importPortableSnapshot(scope, snapshot, transcriptBoundary, {
      source: 'chat-fork',
      sourceChatId: fork.sourceChatId,
      forkedAtMessageId: fork.forkedAtMessageId,
    });
  }

  async importPortableSnapshot(
    scope: StateScope,
    snapshot: PortableSnapshot,
    transcriptBoundary?: TranscriptBaseBoundary,
    provenanceOverride?: Record<string, unknown>,
  ): Promise<MaterializedState> {
    const normalized = await this.verifyPortableSnapshot(snapshot);
    return this.createGenesis(scope, {
      state: normalized,
      kind: 'fork',
      reducerVersion: snapshot.reducerVersion,
      projectionVersion: snapshot.projectionSeed.projectionVersion,
      promptProtocolVersion: snapshot.projectionSeed.promptProtocolVersion,
      stateSchemaVersion: snapshot.stateSchemaVersion,
      projectionSeed: {
        ...structuredClone(snapshot.projectionSeed),
        provenance: 'fork-exact',
      },
      ...(transcriptBoundary ? { transcriptBoundary } : {}),
      provenance: {
        source: 'portable-snapshot',
        sourceChatId: snapshot.source.chatId,
        sourceNodeId: snapshot.source.nodeId,
        sourceStateHash: snapshot.source.stateHash,
        sourceSnapshotHash: snapshot.snapshotHash,
        sourceCreatedAt: snapshot.createdAt,
        ...(provenanceOverride ?? {}),
      },
    });
  }

  /**
   * Verify a portable snapshot exactly as exported, then stage it as a new
   * current-chat checkpoint. Pre-current snapshots are upgraded deterministically
   * to the current schema before staging; their original hashes remain
   * provenance and are never rewritten.
   */
  async stagePortableSnapshotCheckpoint(
    scope: StateScope,
    snapshot: PortableSnapshot,
    transcriptBoundary?: TranscriptBaseBoundary,
    requestId?: string,
  ): Promise<MaterializedState> {
    const normalized = await this.verifyPortableSnapshot(snapshot);

    if (snapshot.reducerVersion !== CURRENT_REDUCER_VERSION) {
      const reducer = this.reducers.get(CURRENT_REDUCER_VERSION);
      const migrated = reducer.normalize(normalized);
      const errors = reducer.validate(migrated);
      if (errors.length) throw new Error('PORTABLE_SNAPSHOT_MIGRATION_INVALID: ' + errors.join('; '));
      return this.stageCheckpointBase(scope, {
        state: migrated,
        ...(transcriptBoundary ? { transcriptBoundary } : {}),
        reducerVersion: CURRENT_REDUCER_VERSION,
        projectionVersion: CURRENT_PROJECTION_VERSION,
        promptProtocolVersion: 'ffmvu-model-state-v1',
        stateSchemaVersion: STATE_SCHEMA_VERSION,
        provenance: {
          source: 'portable-snapshot-checkpoint',
          sourceChatId: snapshot.source.chatId,
          sourceNodeId: snapshot.source.nodeId,
          sourceStateHash: snapshot.source.stateHash,
          sourceSnapshotHash: snapshot.snapshotHash,
          sourceCreatedAt: snapshot.createdAt,
          sourceReducerVersion: snapshot.reducerVersion,
          migratedToReducerVersion: CURRENT_REDUCER_VERSION,
          ...(requestId ? { requestId } : {}),
        },
      });
    }

    return this.stageCheckpointBase(scope, {
      state: normalized,
      ...(transcriptBoundary ? { transcriptBoundary } : {}),
      reducerVersion: snapshot.reducerVersion,
      projectionVersion: snapshot.projectionSeed.projectionVersion,
      promptProtocolVersion: snapshot.projectionSeed.promptProtocolVersion,
      stateSchemaVersion: snapshot.stateSchemaVersion,
      projectionSeed: {
        ...structuredClone(snapshot.projectionSeed),
        provenance: 'fork-exact',
      },
      provenance: {
        source: 'portable-snapshot-checkpoint',
        sourceChatId: snapshot.source.chatId,
        sourceNodeId: snapshot.source.nodeId,
        sourceStateHash: snapshot.source.stateHash,
        sourceSnapshotHash: snapshot.snapshotHash,
        sourceCreatedAt: snapshot.createdAt,
        ...(requestId ? { requestId } : {}),
      },
    });
  }

  /**
   * Stage an active pre-current semantic state as a current-schema checkpoint.
   * The source node is semantic authority; the latest physical journal tip is
   * used only as the previous StoreRevision link.
   */
  async stageLegacyMigrationCheckpoint(
    scope: StateScope,
    input: StageLegacyMigrationCheckpointInput,
  ): Promise<MaterializedState> {
    if (!await this.store.isNodeCommitted(scope, input.parentNodeId)) throw new Error('CHECKPOINT_MIGRATION_SOURCE_NOT_COMMITTED');
    const parent = await this.materializer.materialize(scope, input.parentNodeId);
    if (parent.stateHash !== input.expectedParentStateHash) throw new Error('CHECKPOINT_MIGRATION_STALE_HEAD');
    const artifact = await this.store.readNode(scope, input.parentNodeId);
    if (artifact.value.reducerVersion === CURRENT_REDUCER_VERSION) throw new Error('CHECKPOINT_MIGRATION_NOT_REQUIRED');

    const reducer = this.reducers.get(CURRENT_REDUCER_VERSION);
    const migrated = reducer.normalize(parent.state);
    const errors = reducer.validate(migrated);
    if (errors.length) throw new Error('CHECKPOINT_MIGRATION_TARGET_INVALID: ' + errors.join('; '));

    return this.stageCheckpointBase(scope, {
      state: migrated,
      ...(input.transcriptBoundary ? { transcriptBoundary: input.transcriptBoundary } : {}),
      reducerVersion: CURRENT_REDUCER_VERSION,
      projectionVersion: CURRENT_PROJECTION_VERSION,
      promptProtocolVersion: 'ffmvu-model-state-v1',
      stateSchemaVersion: STATE_SCHEMA_VERSION,
      provenance: {
        source: 'schema-migration-checkpoint',
        sourceNodeId: parent.nodeId,
        sourceStateHash: parent.stateHash,
        sourceReducerVersion: artifact.value.reducerVersion,
        migratedToReducerVersion: CURRENT_REDUCER_VERSION,
        requestId: input.requestId,
      },
    });
  }

  /**
   * Upgrade one pre-current head to the current schema without involving the UI,
   * a copied snapshot, or an LLM. The resulting migration commit preserves
   * the existing transcript/variant lineage just like any other system state
   * transition.
   */
  async autoMigrateLegacyState(scope: StateScope, input: AutoMigrateLegacyStateInput): Promise<MaterializedState> {
    if (!await this.store.isNodeCommitted(scope, input.parentNodeId)) throw new Error('AUTO_MIGRATION_SOURCE_NOT_COMMITTED');
    const parent = await this.materializer.materialize(scope, input.parentNodeId);
    if (parent.stateHash !== input.expectedParentStateHash) throw new Error('AUTO_MIGRATION_STALE_HEAD');
    const artifact = await this.store.readNode(scope, input.parentNodeId);
    if (artifact.value.reducerVersion === CURRENT_REDUCER_VERSION) throw new Error('AUTO_MIGRATION_NOT_REQUIRED');

    const reducer = this.reducers.get(CURRENT_REDUCER_VERSION);
    const target = reducer.normalize(parent.state);
    const errors = reducer.validate(target);
    if (errors.length) throw new Error('AUTO_MIGRATION_TARGET_INVALID: ' + errors.join('; '));
    const patch = buildStatePatch(parent.state, target);
    assertPatchResourceLimits(patch);

    return this.commitPatch(scope, {
      parentNodeId: parent.nodeId,
      expectedParentStateHash: parent.stateHash,
      patch,
      kind: 'migration',
      anchor: structuredClone(input.anchor),
      requestId: input.requestId,
      note: 'automatic-schema-upgrade-v1.9',
      reducerVersion: CURRENT_REDUCER_VERSION,
      projectionVersion: CURRENT_PROJECTION_VERSION,
      promptProtocolVersion: 'ffmvu-model-state-v1',
      requireCurrentPhysicalTip: true,
    });
  }

  async commitGuiIntent(scope: StateScope, input: CommitGuiIntentInput): Promise<MaterializedState> {
    if (!input.anchor.lineageAnchorId) throw new Error('GUI_LINEAGE_ANCHOR_REQUIRED');
    const parent = await this.materializer.materialize(scope, input.expectedParentNodeId);
    if (parent.stateHash !== input.expectedParentStateHash) {
      throw new Error('GUI_COMMIT_CONFLICT: expected parent state hash mismatch');
    }
    const rawNext = applyGuiIntent(parent.state, input.intent);
    const reducerArtifact = await this.store.readNode(scope, input.expectedParentNodeId);
    const reducer = this.reducers.get(reducerArtifact.value.reducerVersion);
    const next = reducer.normalize(rawNext);
    const errors = reducer.validate(next);
    if (errors.length) throw new Error('Invalid GUI intent result: ' + errors.join('; '));
    const patch = buildGuiIntentPatch(parent.state, next);
    if (!patch.length) throw new Error('GUI_INTENT_NO_CHANGE');
    return this.commitPatch(scope, {
      parentNodeId: input.expectedParentNodeId,
      expectedParentStateHash: input.expectedParentStateHash,
      patch,
      kind: 'gui',
      anchor: structuredClone(input.anchor),
      requestId: input.requestId,
      note: 'gui-intent:' + input.intent.type,
    });
  }

  async commitPatch(scope: StateScope, input: CommitPatchInput): Promise<MaterializedState> {
    return this.mutex.run(scope, async () => {
      assertPatchResourceLimits(input.patch);
      const physical = await this.store.resolveStoreHead(scope);
      if (physical.status !== 'ok' || !physical.head || !physical.headHash) throw new Error('STORE_NOT_WRITABLE: ' + physical.status);
      if (input.requireCurrentPhysicalTip && (
        physical.head.semanticTipNodeId !== input.parentNodeId
        || (input.expectedParentStateHash !== undefined && physical.head.semanticTipStateHash !== input.expectedParentStateHash)
      )) throw new Error('COMMIT_STALE_HEAD');
      if (!await this.store.isNodeCommitted(scope, input.parentNodeId)) throw new Error('PARENT_NOT_COMMITTED');
      const parentArtifact = await this.store.readNode(scope, input.parentNodeId);
      const parent = await this.materializer.materialize(scope, input.parentNodeId);
      if (input.expectedParentStateHash && parent.stateHash !== input.expectedParentStateHash) {
        throw new Error('COMMIT_CONFLICT: expected parent state hash mismatch');
      }
      const reducerVersion = input.reducerVersion ?? parentArtifact.value.reducerVersion;
      const reducer = this.reducers.get(reducerVersion);
      const nextState = reducer.normalize(applyJsonPatch(parent.state, input.patch));
      const errors = reducer.validate(nextState); if (errors.length) throw new Error('Invalid commit result: ' + errors.join('; '));
      const resultStateHash = await canonicalHash(nextState); const commitId = createId('node'); const transactionId = createId('tx');
      const projectionVersion = input.projectionVersion ?? parentArtifact.value.projectionBinding.projectionVersion;
      const promptProtocolVersion = input.promptProtocolVersion ?? parentArtifact.value.projectionBinding.promptProtocolVersion;
      const projection = this.projections.get(projectionVersion).build(nextState); const promptViewHash = await canonicalHash(projection); const patchHash = await canonicalHash(input.patch);
      const commit: StateCommit = {
        eventFormatVersion: EVENT_FORMAT_VERSION, id: commitId, scope, kind: input.kind, anchor: structuredClone(input.anchor ?? {}), parentNodeId: parent.nodeId, parentStateHash: parent.stateHash,
        patch: structuredClone(input.patch), patchHash, reducerVersion, resultStateHash,
        projectionBinding: { sourceKind: 'node', sourceNodeId: commitId, sourceStateHash: resultStateHash, projectionVersion, promptProtocolVersion, promptViewHash },
        transactionId, previousStoreRevisionId: physical.head.revisionId, previousStoreRevisionHash: physical.headHash,
        ...(input.requestId ? { requestId: input.requestId } : {}), ...(input.note ? { note: input.note } : {}), createdAt: isoNow(),
      };
      const commitArtifactHash = await this.store.writeCommit(commit);
      const revision: ChatStoreRevision = { eventFormatVersion: EVENT_FORMAT_VERSION, revisionId: createId('rev'), scope, previousStoreRevisionId: physical.head.revisionId, previousStoreRevisionHash: physical.headHash, transactionId, committedArtifacts: [{ type: 'commit', id: commitId, hash: commitArtifactHash }], semanticTipNodeId: commitId, semanticTipStateHash: resultStateHash, createdAt: isoNow() };
      await this.store.writeRevision(revision); const result = { nodeId: commitId, stateHash: resultStateHash, state: nextState }; return result;
    });
  }


  async finalizeModelAttempt(scope: StateScope, input: FinalizeModelAttemptInput): Promise<FinalizeModelAttemptResult> {
    return this.mutex.run(scope, async () => {
      const physical = await this.store.resolveStoreHead(scope);
      if (physical.status !== 'ok' || !physical.head || !physical.headHash) throw new Error('STORE_NOT_WRITABLE: ' + physical.status);
      if (!await this.store.isNodeCommitted(scope, input.expectedParentNodeId)) throw new Error('PARENT_NOT_COMMITTED');

      const parentArtifact = await this.store.readNode(scope, input.expectedParentNodeId);
      const parent = await this.materializer.materialize(scope, input.expectedParentNodeId);
      if (parent.stateHash !== input.expectedParentStateHash) throw new Error('MODEL_COMMIT_CONFLICT: frozen parent state hash mismatch');
      const reducer = this.reducers.get(parentArtifact.value.reducerVersion);

      const rawPatch = input.patch ?? [];
      let canonicalPatch: JsonPatchOperation[] = [];
      let workingState = structuredClone(parent.state);
      let hasModelPatch = false;
      let canonicalPatchHash: string | undefined;
      let skippedOperations: SkippedOperation[] = [];
      let r1State: FFMVUState;
      try {
        assertPatchResourceLimits(rawPatch);
        const parentVersion = parentArtifact.value.reducerVersion;
        const flatOutfit = parentVersion === CURRENT_REDUCER_VERSION || parentVersion === V180_REDUCER_VERSION;
        const outfitPatch = flatOutfit ? translateOutfitOperations(parent.state, rawPatch) : rawPatch;
        const currentPatch = parentVersion === CURRENT_REDUCER_VERSION ? translateRetiredOperations(parent.state, outfitPatch) : outfitPatch;
        const patchWithStructuralParents = withRequiredModelStructuralParents(parent.state, currentPatch);
        // One bad operation no longer sinks the turn: it is skipped and the rest is committed.
        const salvaged = salvageModelPatch(parent.state, patchWithStructuralParents, input.authorization, reducer);
        canonicalPatch = salvaged.canonicalPatch;
        skippedOperations = salvaged.skipped;
        workingState = salvaged.state;
        assertPatchResourceLimits(canonicalPatch);

        hasModelPatch = canonicalPatch.length > 0;
        canonicalPatchHash = hasModelPatch ? await canonicalHash(canonicalPatch) : undefined;
        r1State = hasModelPatch ? reducer.normalize(applyJsonPatch(parent.state, canonicalPatch)) : structuredClone(parent.state);
        const r1Errors = reducer.validate(r1State);
        if (r1Errors.length) throw new Error('Invalid model commit result: ' + r1Errors.join('; '));
      } catch (error) {
        throw new ModelPatchRejectedError(String(error));
      }

      const r1StateHash = hasModelPatch ? await canonicalHash(r1State) : parent.stateHash;
      const modelCommitId = hasModelPatch ? createId('node') : null;
      const r1NodeId = modelCommitId ?? parent.nodeId;
      const projectionImplementation = this.projections.get(input.projectionVersion);
      const r1Projection = projectionImplementation.build(r1State);
      const r1PromptViewHash = await canonicalHash(r1Projection);

      let reconciledState = r1State;
      let reconciledStateHash = r1StateHash;
      let reconciliationPatch: JsonPatchOperation[] = [];
      let reconciliationCommitId: string | null = null;
      let equipmentChanged = false;
      // A reply that carried a patch block, even an empty one, is a turn: time passes and the system keeps the books.
      const isTurn = input.patch !== null && input.patch !== undefined;
      if ((hasModelPatch || isTurn) && parentArtifact.value.reducerVersion === CURRENT_REDUCER_VERSION) {
        try {
          const equipped = reducer.normalize(reconcileModelEquipmentState(parent.state, r1State, canonicalPatch));
          equipmentChanged = buildStatePatch(r1State, equipped).length > 0;
          const candidate = isTurn ? reducer.normalize(reconcileTurn(parent.state, equipped, canonicalPatch)) : equipped;
          const errors = reducer.validate(candidate);
          if (errors.length) throw new Error('Invalid equipment reconciliation result: ' + errors.join('; '));
          reconciliationPatch = buildStatePatch(r1State, candidate);
          assertPatchResourceLimits(reconciliationPatch);
          if (reconciliationPatch.length) {
            reconciledState = candidate;
            reconciledStateHash = await canonicalHash(candidate);
            reconciliationCommitId = createId('node');
          }
        } catch (error) {
          throw new ModelPatchRejectedError('EQUIPMENT_RECONCILIATION_FAILED: ' + String(error));
        }
      }

      const preConsumptionNodeId = reconciliationCommitId ?? r1NodeId;
      const preConsumptionState = reconciledState;
      const preConsumptionStateHash = reconciledStateHash;
      const nextProjection = projectionImplementation.build(preConsumptionState);
      const nextPromptViewHash = await canonicalHash(nextProjection);
      const transactionId = createId('tx');
      const commits: StateCommit[] = [];

      if (modelCommitId) {
        commits.push({
          eventFormatVersion: EVENT_FORMAT_VERSION, id: modelCommitId, scope, kind: 'model',
          anchor: structuredClone(input.anchor), parentNodeId: parent.nodeId, parentStateHash: parent.stateHash,
          patch: structuredClone(canonicalPatch), patchHash: canonicalPatchHash!, reducerVersion: parentArtifact.value.reducerVersion, resultStateHash: r1StateHash,
          projectionBinding: { sourceKind: 'node', sourceNodeId: modelCommitId, sourceStateHash: r1StateHash, projectionVersion: input.projectionVersion, promptProtocolVersion: input.promptProtocolVersion, promptViewHash: r1PromptViewHash },
          transactionId, previousStoreRevisionId: physical.head.revisionId, previousStoreRevisionHash: physical.headHash, requestId: input.requestId,
          ...(input.rawGenerationHash ? { rawGenerationHash: input.rawGenerationHash } : {}),
          ...(input.rawPatchPayloadHash ? { rawPatchPayloadHash: input.rawPatchPayloadHash } : {}),
          ...(input.storedMessageTextHash ? { storedMessageTextHash: input.storedMessageTextHash } : {}),
          ...(input.presetVersion ? { presetVersion: input.presetVersion } : {}),
          createdAt: isoNow(),
        });
      }

      if (reconciliationCommitId) {
        commits.push({
          eventFormatVersion: EVENT_FORMAT_VERSION, id: reconciliationCommitId, scope, kind: 'system',
          anchor: structuredClone(input.anchor), parentNodeId: r1NodeId, parentStateHash: r1StateHash,
          patch: structuredClone(reconciliationPatch), patchHash: await canonicalHash(reconciliationPatch), reducerVersion: parentArtifact.value.reducerVersion, resultStateHash: reconciledStateHash,
          projectionBinding: { sourceKind: 'node', sourceNodeId: reconciliationCommitId, sourceStateHash: reconciledStateHash, projectionVersion: input.projectionVersion, promptProtocolVersion: input.promptProtocolVersion, promptViewHash: nextPromptViewHash },
          transactionId, previousStoreRevisionId: physical.head.revisionId, previousStoreRevisionHash: physical.headHash, requestId: input.requestId,
          note: [equipmentChanged ? EQUIPMENT_RECONCILIATION_VERSION : '', isTurn ? TURN_RECONCILIATION_VERSION : ''].filter(Boolean).join('+') || EQUIPMENT_RECONCILIATION_VERSION, createdAt: isoNow(),
        });
      }

      const consumptionPatch = computeProjectionConsumptionPatchForReducer(
        parentArtifact.value.reducerVersion,
        preConsumptionState,
        nextProjection,
      );
      let finalNodeId = preConsumptionNodeId;
      let finalStateHash = preConsumptionStateHash;
      let finalState = preConsumptionState;
      let systemCommitId: string | null = reconciliationCommitId;

      if (consumptionPatch.length) {
        const consumedState = reducer.normalize(applyJsonPatch(preConsumptionState, consumptionPatch));
        const errors = reducer.validate(consumedState);
        if (errors.length) throw new Error('Invalid projection consumption result: ' + errors.join('; '));
        const consumedStateHash = await canonicalHash(consumedState);
        systemCommitId = createId('node');
        commits.push({
          eventFormatVersion: EVENT_FORMAT_VERSION, id: systemCommitId, scope, kind: 'system',
          anchor: structuredClone(input.anchor), parentNodeId: preConsumptionNodeId, parentStateHash: preConsumptionStateHash,
          patch: structuredClone(consumptionPatch), patchHash: await canonicalHash(consumptionPatch), reducerVersion: parentArtifact.value.reducerVersion, resultStateHash: consumedStateHash,
          projectionBinding: { sourceKind: 'node', sourceNodeId: preConsumptionNodeId, sourceStateHash: preConsumptionStateHash, projectionVersion: input.projectionVersion, promptProtocolVersion: input.promptProtocolVersion, promptViewHash: nextPromptViewHash },
          transactionId, previousStoreRevisionId: physical.head.revisionId, previousStoreRevisionHash: physical.headHash, requestId: input.requestId,
          note: 'projection-consumption', createdAt: isoNow(),
        });
        finalNodeId = systemCommitId;
        finalStateHash = consumedStateHash;
        finalState = consumedState;
      } else if (!modelCommitId && !reconciliationCommitId) {
        const binding = parentArtifact.value.projectionBinding;
        const directMatches =
          binding.sourceKind === 'node' && binding.sourceNodeId === parent.nodeId && binding.sourceStateHash === parent.stateHash &&
          binding.projectionVersion === input.projectionVersion && binding.promptProtocolVersion === input.promptProtocolVersion &&
          binding.promptViewHash === nextPromptViewHash;
        if (!directMatches) {
          systemCommitId = createId('node');
          commits.push({
            eventFormatVersion: EVENT_FORMAT_VERSION, id: systemCommitId, scope, kind: 'system',
            anchor: structuredClone(input.anchor), parentNodeId: parent.nodeId, parentStateHash: parent.stateHash,
            patch: [], patchHash: await canonicalHash([]), reducerVersion: parentArtifact.value.reducerVersion, resultStateHash: parent.stateHash,
            projectionBinding: { sourceKind: 'node', sourceNodeId: systemCommitId, sourceStateHash: parent.stateHash, projectionVersion: input.projectionVersion, promptProtocolVersion: input.promptProtocolVersion, promptViewHash: nextPromptViewHash },
            transactionId, previousStoreRevisionId: physical.head.revisionId, previousStoreRevisionHash: physical.headHash, requestId: input.requestId,
            note: 'projection-refresh', createdAt: isoNow(),
          });
          finalNodeId = systemCommitId;
        }
      }

      if (commits.length) {
        const committedArtifacts: ChatStoreRevision['committedArtifacts'] = [];
        for (const commit of commits) {
          const artifactHash = await this.store.writeCommit(commit);
          committedArtifacts.push({ type: 'commit', id: commit.id, hash: artifactHash });
        }
        await this.store.writeRevision({
          eventFormatVersion: EVENT_FORMAT_VERSION, revisionId: createId('rev'), scope,
          previousStoreRevisionId: physical.head.revisionId, previousStoreRevisionHash: physical.headHash,
          transactionId, committedArtifacts, semanticTipNodeId: finalNodeId, semanticTipStateHash: finalStateHash, createdAt: isoNow(),
        });
      }

      return {
        nodeId: finalNodeId, stateHash: finalStateHash, state: finalState,
        status: hasModelPatch ? 'committed' : 'no_patch',
        modelCommitId, systemCommitId, transactionId: commits.length ? transactionId : null,
        committedNodeIds: commits.map(commit => commit.id), nextPromptViewHash,
        ...(canonicalPatchHash ? { canonicalPatchHash } : {}),
        skippedOperations,
      };
    });
  }

  async readLatestCommittedTransactionTip(scope: StateScope): Promise<MaterializedState | null> { const revision = await this.store.resolveStoreHead(scope); if (revision.status === 'empty') return null; if (revision.status !== 'ok' || !revision.head) throw new Error('STORE_HEAD_' + revision.status.toUpperCase()); return this.materializer.materialize(scope, revision.head.semanticTipNodeId); }
  async getProjectionForNode(
    scope: StateScope,
    nodeId: string,
    session?: ResolutionSession,
  ): Promise<{ nodeId: string; stateHash: string; reducerVersion: string; sourceKind: 'node' | 'base-seed'; sourceNodeId?: string; sourceStateHash?: string; sourceBaseId?: string; projectionVersion: string; promptProtocolVersion: string; view: Record<string, unknown>; viewHash: string }> {
    if (session && (session.scope.userId !== scope.userId || session.scope.chatId !== scope.chatId)) {
      throw new Error('RESOLUTION_SESSION_SCOPE_MISMATCH');
    }
    const isCommitted = (id: string) => session ? session.isNodeCommitted(id) : this.store.isNodeCommitted(scope, id);
    const materialize = (id: string) => session ? session.materialize(id) : this.materializer.materialize(scope, id);
    const readNode = (id: string) => session ? session.readNode(id) : this.store.readNode(scope, id);

    if (!await isCommitted(nodeId)) throw new Error('NODE_NOT_COMMITTED');
    const target = await materialize(nodeId);
    const artifact = await readNode(nodeId);
    const binding = artifact.value.projectionBinding;
    if (binding.sourceKind === 'base-seed') {
      if (artifact.type !== 'base' || !artifact.value.projectionSeed) throw new Error('BASE_SEED_BINDING_WITHOUT_SEED');
      const seed = artifact.value.projectionSeed;
      if (binding.sourceBaseId !== artifact.value.id || seed.projectionVersion !== binding.projectionVersion || seed.promptProtocolVersion !== binding.promptProtocolVersion) throw new Error('BASE_SEED_BINDING_MISMATCH');
      const viewHash = await canonicalHash(seed.projection);
      if (viewHash !== binding.promptViewHash || viewHash !== seed.promptViewHash) throw new Error('BASE_SEED_PROJECTION_HASH_MISMATCH');
      return { nodeId: target.nodeId, stateHash: target.stateHash, reducerVersion: artifact.value.reducerVersion, sourceKind: 'base-seed', sourceBaseId: artifact.value.id, projectionVersion: binding.projectionVersion, promptProtocolVersion: binding.promptProtocolVersion, view: structuredClone(seed.projection) as Record<string, unknown>, viewHash };
    }
    if (!binding.sourceNodeId || !binding.sourceStateHash) throw new Error('NODE_PROJECTION_BINDING_INCOMPLETE');
    if (!await isCommitted(binding.sourceNodeId)) throw new Error('PROJECTION_SOURCE_NOT_COMMITTED');
    const source = await materialize(binding.sourceNodeId);
    if (source.stateHash !== binding.sourceStateHash) throw new Error('PROJECTION_SOURCE_STATE_HASH_MISMATCH');
    const view = this.projections.get(binding.projectionVersion).build(source.state) as Record<string, unknown>;
    const viewHash = await canonicalHash(view);
    if (viewHash !== binding.promptViewHash) throw new Error('PROJECTION_BINDING_HASH_MISMATCH');
    return { nodeId: target.nodeId, stateHash: target.stateHash, reducerVersion: artifact.value.reducerVersion, sourceKind: 'node', sourceNodeId: source.nodeId, sourceStateHash: source.stateHash, projectionVersion: binding.projectionVersion, promptProtocolVersion: binding.promptProtocolVersion, view, viewHash };
  }

}
