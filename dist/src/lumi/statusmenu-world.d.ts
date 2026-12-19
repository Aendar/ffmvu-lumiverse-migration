import type { MutableRecord } from '../shared/state-schema.js';
import { type TabHooks } from './statusmenu-tabkit.js';
/**
 * World: what is known about places, factions, ruins and events.
 * People: everybody met who is not a familiar. GM notes, NPC knowledge and
 * agendas are spoilers and stay on Variables.
 */
export declare const WORLD_CSS = "\n  .wd-grid { flex:none; display:grid; grid-template-columns:repeat(2,minmax(0,1fr)); gap:8px; align-items:start; color:var(--text-primary); font-size:16px; line-height:1.35; }\n  .wd-grid.wd-one { grid-template-columns:minmax(0,1fr); }\n  .wd-people { display:grid; grid-template-columns:repeat(2,minmax(0,1fr)); gap:0 34px; }\n  .wd-people.wd-one { grid-template-columns:minmax(0,1fr); }\n  .wd-person { display:grid; grid-template-columns:44px minmax(0,1fr); gap:0 13px; padding:11px 0; border-top:1px dashed rgba(255,255,255,.14); line-height:1.32; overflow-wrap:anywhere; cursor:pointer; }\n  .wd-person:first-child { border-top:0; padding-top:4px; }\n  .wd-person:hover { background:rgba(0,229,255,.04); }\n  .wd-person > .ov-face { width:44px; height:44px; font-size:17px; }\n  .wd-text { min-width:0; }\n  .wd-name { display:flex; flex-wrap:wrap; align-items:baseline; gap:1px 10px; }\n  .wd-name b { min-width:0; color:#f3fbff; font-size:17px; }\n  .wd-name span:last-child:not(.tk-tag) { margin-left:auto; }\n  .wd-name span:not(.tk-tag) { color:#9fc4d0; font-size:14.5px; }\n  .wd-status { color:#ffe082; }\n  .wd-where { color:#9fc4d0; font-size:15px; }\n  .wd-axes { display:grid; grid-template-columns:repeat(2,minmax(0,1fr)); gap:3px 24px; margin-top:6px; }\n  .wd-axes .fm-axis { grid-template-columns:76px minmax(0,1fr) 34px; font-size:15px; }\n  .wd-person .fm-said { gap:2px; margin-top:6px; padding-top:0; border-top:0; font-size:15px; }\n  @container panel (max-width:900px) { .wd-grid, .wd-people { grid-template-columns:minmax(0,1fr); } }\n";
export declare function renderWorldTab(tab: HTMLElement, hooks: TabHooks): void;
interface WdPerson {
    id: string;
    name: string;
    npc: MutableRecord;
    present: boolean;
}
export declare function wdPeople(state: TabHooks['state']): WdPerson[];
export declare function renderPeopleTab(tab: HTMLElement, hooks: TabHooks): void;
export {};
