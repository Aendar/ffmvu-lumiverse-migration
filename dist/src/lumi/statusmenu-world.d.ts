import type { MutableRecord } from '../shared/state-schema.js';
import { type TabHooks } from './statusmenu-tabkit.js';
/**
 * World: what is known about places, factions, ruins and events.
 * People: everybody met who is not a familiar. GM notes, NPC knowledge and
 * agendas are spoilers and stay on Variables.
 */
export declare const WORLD_CSS = "\n  .wd-grid { flex:none; display:grid; grid-template-columns:repeat(2,minmax(0,1fr)); gap:8px; align-items:start; color:var(--text-primary); font-size:15px; line-height:1.35; }\n  .wd-person { display:grid; grid-template-columns:minmax(0,1fr) minmax(0,1.25fr); gap:6px 26px; align-items:center; padding:9px 0; border-top:1px dashed rgba(255,255,255,.12); cursor:pointer; }\n  .wd-person:hover { background:rgba(0,229,255,.04); }\n  .wd-who { display:flex; align-items:center; gap:12px; min-width:0; }\n  .wd-who > div:last-child { flex:1; min-width:0; }\n  .wd-name { display:flex; align-items:center; gap:8px; min-width:0; }\n  .wd-name b { color:#f3fbff; font-size:15.5px; }\n  .wd-where { color:#9fc4d0; font-size:13.5px; }\n  .wd-axes { display:grid; grid-template-columns:repeat(2,minmax(0,1fr)); gap:3px 22px; }\n  .wd-axes .fm-axis { grid-template-columns:70px minmax(0,1fr) 30px; font-size:13.5px; }\n  .wd-dynamic { margin-top:4px; font-size:14px; }\n  .wd-dynamic span { color:#9fc4d0; }\n  @container (max-width:900px) { .wd-grid, .wd-person { grid-template-columns:minmax(0,1fr); } }\n";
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
