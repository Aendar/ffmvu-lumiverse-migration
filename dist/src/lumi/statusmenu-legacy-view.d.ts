import type { FFMVUState } from '../shared/state-schema.js';
import type { GuiIntent } from '../shared/domain/gui-intents.js';
export type LegacyStatusTab = 'overview' | 'attributes' | 'familiars' | 'items' | 'wardrobe' | 'world' | 'people' | 'variables';
export interface LegacyStatusViewOptions {
    state: FFMVUState;
    /** The newest known state: the view may be older while an overlay keeps it open. */
    currentState?(): FFMVUState | null;
    /** Scopes browser-local images to this chat. */
    chatId?: string | null;
    activeTab: LegacyStatusTab;
    selectedOwnerId: string;
    mutationDisabled: boolean;
    onTab(tab: LegacyStatusTab): void;
    onOwner(ownerId: string): void;
    variablesSearch: string;
    onVariablesSearch(value: string): void;
    snapshotExportDisabled: boolean;
    snapshotExportBusy: boolean;
    snapshotExportNotice: string;
    onSnapshotExport(action: 'copy' | 'download'): void;
    snapshotRestoreDisabled: boolean;
    snapshotRestoreBusy: boolean;
    onSnapshotRestoreText(text: string): void;
    onIntent(intent: GuiIntent): void;
    onUnsupported(action: string): void;
}
export declare function renderLegacyStatusMenu(options: LegacyStatusViewOptions): HTMLElement;
