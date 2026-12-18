import type { GuiIntent } from '../shared/domain/gui-intents.js';
import type { FFMVUState, MutableRecord } from '../shared/state-schema.js';
/**
 * Shared pieces of the tabs rebuilt after Overview: card headers, entries,
 * the owner bar, buttons. They sit on Overview's card styles (`.ov-card`,
 * `.ov-head`, `.ov-cap`), so every tab looks the same.
 */
export interface TabHooks {
    state: FFMVUState;
    mutationDisabled: boolean;
    /** 'player' or 'familiar:<id>', shared by Familiars, Items and Wardrobe. */
    ownerId: string;
    selectOwner(ownerId: string): void;
    intent(intent: GuiIntent): void;
    /** Everything about a record. With `path` it can be edited and removed there. */
    detail(title: string, value: unknown, path?: string[]): void;
    /** Ask, then delete the record at `path`. */
    remove(title: string, path: string[]): void;
    showImage(src: string): void;
    imageFor(path: string): string;
    equip(sourceOwnerId: string, itemKey: string): void;
}
export declare const TABKIT_CSS = "\n  .tk-tab.active { display:flex!important; flex-direction:column; }\n  .tk-fill { flex:1 1 0; min-height:700px; display:grid; gap:8px; color:var(--text-primary); font-size:15px; line-height:1.35; }\n  .tk-card { display:flex; flex-direction:column; gap:8px; }\n  .tk-grow { flex:1 1 0; min-height:0; }\n  .tk-scroll { flex:1 1 0; min-height:0; overflow-y:auto; scrollbar-width:thin; scrollbar-color:rgba(0,229,255,.35) transparent; }\n  .tk-none { color:#90a4ae; font-size:14px; }\n  .tk-entry { position:relative; min-width:0; padding:6px 0 5px; border-top:1px dashed rgba(255,255,255,.12); cursor:pointer; }\n  .tk-entry:hover { background:rgba(0,229,255,.04); }\n  .tk-entry.tk-plain { cursor:default; }\n  .tk-entry.tk-plain:hover { background:transparent; }\n  .tk-entry-top { display:flex; align-items:baseline; gap:8px; min-width:0; }\n  .tk-entry-name { flex:1; min-width:0; color:#f3fbff; font-weight:700; white-space:nowrap; overflow:hidden; text-overflow:ellipsis; }\n  .tk-entry-meta { flex:none; color:var(--text-secondary); font-size:13px; white-space:nowrap; }\n  .tk-desc { color:#cfe8f0; font-size:14px; display:-webkit-box; -webkit-line-clamp:var(--tk-lines,99); -webkit-box-orient:vertical; overflow:hidden; overflow-wrap:anywhere; }\n  .tk-card > .ov-head > span:first-child { flex:none; white-space:nowrap; }\n  .tk-x { flex:none; align-self:center; padding:0 6px; border:1px solid rgba(255,100,100,.5); border-radius:4px; background:#3a1d2b; color:#ff6b6b; font:inherit; font-size:13px; line-height:16px; cursor:pointer; opacity:0; transition:opacity .15s; }\n  .tk-entry .tk-x { position:absolute; top:7px; right:0; }\n  .tk-entry:hover .tk-x, .tk-x:focus-visible { opacity:1; }\n  .tk-x:disabled { display:none; }\n  .tk-btn { flex:none; padding:2px 10px; border:1px solid rgba(0,229,255,.4); border-radius:5px; background:rgba(0,229,255,.08); color:#b3ecff; font:inherit; font-size:13px; line-height:1.4; white-space:nowrap; cursor:pointer; }\n  .tk-btn:hover { border-color:var(--accent-primary); background:rgba(0,229,255,.2); color:#f3fbff; }\n  .tk-btn:disabled { opacity:.4; cursor:not-allowed; }\n  .tk-owners { flex:none; display:flex; align-items:center; gap:8px; min-width:0; padding:7px 12px; }\n  .tk-owner-list { flex:1; display:flex; gap:8px; min-width:0; overflow-x:auto; scrollbar-width:none; }\n  .tk-owner { flex:none; padding:2px 13px; border:1px solid rgba(0,229,255,.35); border-radius:14px; background:rgba(0,229,255,.05); color:var(--text-primary); font:inherit; font-size:14.5px; white-space:nowrap; cursor:pointer; }\n  .tk-owner:hover { border-color:var(--accent-primary); }\n  .tk-owner.active { border-color:var(--accent-primary); background:rgba(0,229,255,.22); color:#f3fbff; font-weight:700; cursor:default; }\n  .tk-owner.away { color:#9fb8c2; }\n  .tk-tag { flex:none; padding:0 6px; border:1px solid var(--border-color); border-radius:4px; color:var(--text-secondary); font-size:12.5px; white-space:nowrap; }\n  .tk-tag.tk-warn { border-color:rgba(255,213,79,.6); color:#ffe082; }\n  .tk-mono { font-family:ui-monospace,SFMono-Regular,Consolas,monospace; }\n";
export declare function tkHead(title: string, note?: string): HTMLElement;
export declare function tkCard(className?: string, ...children: Array<HTMLElement | null>): HTMLElement;
export declare function tkButton(label: string, disabled: boolean, onClick: () => void): HTMLButtonElement;
export interface TkEntry {
    name: string;
    desc?: string;
    meta?: string;
    /** What the click shows. */
    value?: unknown;
    path?: string[];
}
export declare function tkEntry(entry: TkEntry, hooks: TabHooks): HTMLElement;
/** Records of one collection, without service keys. */
export declare function tkRecords(value: unknown): Array<[string, MutableRecord]>;
export declare function tkTitle(key: string, item: MutableRecord): string;
export declare function tkDesc(item: MutableRecord): string;
/** Condition-like entries that still matter. */
export declare function tkActive(value: unknown): Array<[string, MutableRecord]>;
export declare function tkSeverity(item: MutableRecord): string;
export declare function tkOwnerBar(hooks: TabHooks, right?: HTMLElement): HTMLElement;
/**
 * Show as many lines of every description as fit without scrolling: full text
 * first, then shorter. A `.tk-fit-col` column with room left then gets more.
 * Re-runs when the tab opens or the panel is resized.
 */
export declare function tkFitLines(container: HTMLElement, steps: readonly number[]): void;
