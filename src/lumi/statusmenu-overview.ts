import type { FFMVUState, MutableRecord } from '../shared/state-schema.js';
import { asRecord, isRecord, tupleValue } from '../shared/domain/value-utils.js';
import { familiarDisplayName, statusGarments, statusText } from './statusmenu-model.js';

/**
 * Overview tab, layout "A4": world strip on top, hero and outfit on the left,
 * scene and familiars in the middle, physiology on the right, quests along
 * the bottom. Colours follow the original StatusMenu (dark teal cards, cyan
 * accents, the original capsule and liquid colours). Fill levels animate
 * from the previous render's value, or from empty on first open.
 */
export interface OverviewHooks {
  mutationDisabled: boolean;
  showDetail(title: string, value: unknown): void;
  showImage(src: string): void;
  /** Browser-local image for a storage path, else the state value, else ''. */
  imageFor(path: string): string;
  deleteQuest(key: string, title: string): void;
  openFamiliar(id: string): void;
  /** How a familiar feels about the player; shown when there is one familiar to show. */
  bond(id: string): HTMLElement;
}

const OV_SVG_NS = 'http://www.w3.org/2000/svg';
const ovLastFill = new Map<string, number>();

export type OvVesselKind = 'bladder' | 'thirst' | 'hunger' | 'reserve' | 'arousal';

const OV_HEART = 'M26 46 C20 41 5 32 5 19 C5 11 11 6 17 6 C21 6 24 8 26 12 C28 8 31 6 35 6 C41 6 47 11 47 19 C47 32 32 41 26 46Z';
const OV_DROP = 'M26 3 C26 3 44 23 44 33 A18 18 0 1 1 8 33 C8 23 26 3 26 3Z';
const OV_BOWL = 'M5 18 H47 C47 34 38 44 26 44 C14 44 5 34 5 18Z';

const OV_SHAPES: Record<OvVesselKind, { clip: string; outline: string; extra?: string; top: number; bottom: number }> = {
  bladder: { clip: '<circle cx="26" cy="26" r="23"/>', outline: '<circle cx="26" cy="26" r="23"/>', top: 3, bottom: 49 },
  thirst: { clip: '<path d="' + OV_DROP + '"/>', outline: '<path d="' + OV_DROP + '"/>', top: 3, bottom: 51 },
  hunger: { clip: '<path d="' + OV_BOWL + '"/>', outline: '<path d="' + OV_BOWL + '"/><path d="M20 48 H32"/>', top: 18, bottom: 44 },
  reserve: {
    clip: '<path d="M10 7 H42 V46 H10 Z"/>',
    outline: '<path d="M5 4 L10 7.5 V46 H42 V7.5 L46 4"/>',
    extra: '<path class="ov-vessel-ticks" d="M34 16 H42 M37 24 H42 M34 32 H42 M37 40 H42"/>',
    top: 7,
    bottom: 46,
  },
  arousal: { clip: '<path d="' + OV_HEART + '"/>', outline: '<path d="' + OV_HEART + '"/>', top: 6, bottom: 46 },
};

const OV_GRADIENTS: Record<OvVesselKind, [string, string]> = {
  bladder: ['#f4d66e', '#d9aa31'],
  thirst: ['#82b1ff', '#4272f5'],
  hunger: ['#ffe082', '#fab025'],
  reserve: ['#ffffff', '#dce9ed'],
  arousal: ['#ff80ab', '#fc8bd5'],
};


export const OVERVIEW_CSS = `
  #tab-tab-1.tab-content.active { display:flex; flex-direction:column; }
  .ov-defs { position:absolute; width:0; height:0; overflow:hidden; }
  .ov-grid { flex:1 1 0; min-height:700px; display:grid; grid-template-columns:264px minmax(0,1fr) 264px; grid-template-rows:auto minmax(0,1fr) auto; gap:8px; color:var(--text-primary); font-size:16px; line-height:1.35; }
  .ov-card { min-width:0; min-height:0; background:var(--background-card); border:1px solid var(--border-color); border-radius:8px; padding:10px 12px; overflow:hidden; }
  .ov-col { display:flex; flex-direction:column; gap:8px; min-width:0; min-height:0; }
  .ov-muted { color:var(--text-secondary); }
  .ov-ellip { min-width:0; white-space:nowrap; overflow:hidden; text-overflow:ellipsis; }
  .ov-cap { flex:none; font-size:13px; font-weight:700; letter-spacing:.07em; text-transform:uppercase; color:var(--text-secondary); }
  .ov-head { flex:none; display:flex; flex-wrap:wrap; justify-content:space-between; align-items:baseline; gap:0 14px; padding-bottom:5px; margin-bottom:2px; border-bottom:1px solid var(--border-color); color:var(--accent-primary); font-size:15px; font-weight:700; letter-spacing:.05em; text-transform:uppercase; }
  .ov-head.ov-head-solo { padding-bottom:0; margin-bottom:0; border-bottom:0; }
  .ov-head-note { min-width:0; color:var(--text-secondary); font-size:14.5px; font-weight:400; letter-spacing:0; text-transform:none; }

  .ov-world { grid-column:1/-1; min-height:46px; padding:7px 14px; box-sizing:border-box; display:flex; align-items:center; gap:14px; line-height:1.25; }
  .ov-world > span { min-width:0; overflow-wrap:anywhere; }
  .ov-world > .ov-world-time { flex:none; color:#f3fbff; font:700 21px/1 ui-monospace,SFMono-Regular,Consolas,monospace; }
  .ov-world > .ov-sep { align-self:center; height:22px; }
  .ov-sep { flex:none; width:1px; height:20px; background:var(--border-color); }

  .ov-hero { flex:none; display:flex; flex-direction:column; gap:10px; }
  .ov-id { display:flex; align-items:center; gap:10px; min-width:0; }
  .ov-avatar { position:relative; flex:none; width:46px; height:46px; border:1px solid var(--accent-primary); border-radius:50%; background:rgba(0,229,255,.05); }
  .ov-avatar .ov-avatar-img { position:absolute; inset:0; width:100%; height:100%; max-height:none; aspect-ratio:auto; object-fit:cover; border:0; border-radius:50%; cursor:zoom-in; }
  .ov-avatar .ov-avatar-ph { width:100%; height:100%; aspect-ratio:auto; display:flex; align-items:center; justify-content:center; border:0; border-radius:50%; background:transparent; color:var(--text-secondary); font-size:18px; font-weight:700; }
  .ov-avatar:has(.ov-avatar-img[style*="display: block"]) .ov-avatar-ph { display:none; }
  .ov-avatar .ov-avatar-edit { width:20px; height:20px; right:-5px; bottom:-5px; font-size:11px; opacity:0; transition:opacity .15s; }
  .ov-avatar:hover .ov-avatar-edit, .ov-avatar .ov-avatar-edit:focus-visible { opacity:1; }
  .ov-name-row { display:flex; align-items:center; gap:7px; min-width:0; }
  .ov-name { min-width:0; color:#f3fbff; font-size:18px; font-weight:700; line-height:1.2; overflow-wrap:break-word; hyphens:auto; }
  .ov-info { flex:none; width:18px; height:18px; padding:0; display:grid; place-items:center; border:1px solid var(--border-color); border-radius:50%; background:transparent; color:var(--text-secondary); font:italic 700 11px/1 Georgia,serif; cursor:pointer; }
  .ov-info:hover { border-color:var(--accent-primary); color:var(--accent-primary); }
  .ov-sub { color:var(--text-secondary); font-size:14px; }
  .ov-caps { display:grid; grid-template-columns:repeat(3,minmax(0,1fr)); gap:4px; }
  .ov-capsule { display:grid; grid-template-columns:30px minmax(0,1fr); column-gap:7px; row-gap:4px; align-items:center; min-width:0; }
  .ov-capsule-track { position:relative; width:30px; height:100px; overflow:hidden; border:1px solid rgba(196,239,249,.46); border-radius:16px; background:rgba(127,163,175,.42); box-shadow:inset 0 0 0 1px rgba(0,0,0,.12); }
  .ov-capsule-fill { position:absolute; inset:auto 0 0; height:0; border-radius:15px; transition:height .9s cubic-bezier(.22,.8,.3,1); }
  .ov-hp { background:linear-gradient(180deg,#ff8d88,#ff5c63); }
  .ov-mp { background:linear-gradient(180deg,#75a9ff,#4276ef); }
  .ov-st { background:linear-gradient(180deg,#69e8aa,#2fcf82); }
  .ov-capsule-num { min-width:0; color:#eefaff; font:700 15px/1.15 ui-monospace,SFMono-Regular,Consolas,monospace; }
  .ov-capsule-num small { display:block; margin-top:8px; color:#8fc6d8; font-size:15px; font-weight:500; }
  .ov-capsule-name { grid-column:1/-1; padding-left:4px; color:var(--text-secondary); font-size:14px; font-weight:700; }
  .ov-attrs { display:grid; grid-template-columns:repeat(3,minmax(0,1fr)); gap:4px 12px; padding-top:9px; border-top:1px solid var(--border-color); }
  .ov-attr { display:flex; justify-content:space-between; align-items:baseline; font-size:14px; }
  .ov-attr span { color:var(--text-secondary); }
  .ov-attr b { color:#f3fbff; font-size:16px; }

  .ov-kit { flex:1; display:flex; flex-direction:column; gap:10px; overflow-y:auto; scrollbar-width:thin; scrollbar-color:rgba(0,229,255,.35) transparent; }
  .ov-kit > * { flex:none; }
  .ov-line { display:flex; flex-wrap:wrap; align-items:baseline; gap:6px 8px; min-width:0; }
  .ov-cond { min-width:0; padding:1px 7px; border:1px solid var(--border-color); border-radius:4px; font-size:14.5px; line-height:1.3; overflow-wrap:anywhere; }
  .ov-cond.sev-moderate { border-color:rgba(255,213,79,.6); color:#ffe082; }
  .ov-cond.sev-high { border-color:rgba(255,138,128,.7); color:#ffb4ab; }
  .ov-list { display:flex; flex-direction:column; gap:4px; overflow-wrap:anywhere; line-height:1.25; }
  .ov-worn { padding-left:10px; text-indent:-10px; }
  .ov-worn::before { content:'·'; display:inline-block; width:10px; text-indent:0; color:var(--accent-primary); font-weight:700; }

  .ov-scene { flex:none; display:flex; flex-direction:column; gap:7px; padding:9px 12px; }
  .ov-focus { flex:1; min-width:0; color:#f3fbff; font-size:17px; font-weight:700; line-height:1.3; overflow-wrap:anywhere; }
  .ov-scene .ov-line { flex-wrap:nowrap; align-items:baseline; }
  .ov-chips { display:flex; flex-wrap:wrap; gap:5px 6px; min-width:0; }
  .ov-chip { min-width:0; max-width:100%; box-sizing:border-box; padding:1px 11px; border:1px solid rgba(0,229,255,.35); border-radius:13px; background:rgba(0,229,255,.06); font-size:15px; overflow-wrap:anywhere; }
  .ov-chip span { color:var(--text-secondary); }

  .ov-fams { flex:1; container:fams / size; display:flex; flex-direction:column; padding:9px 12px; }
  .ov-fam-list { flex:1; min-height:0; display:flex; flex-direction:column; justify-content:safe space-evenly; overflow-y:auto; scrollbar-width:thin; scrollbar-color:rgba(0,229,255,.35) transparent; }
  .ov-fam { flex:0 0 auto; padding:8px 0; display:grid; grid-template-columns:minmax(0,1fr) 190px 104px; gap:6px 16px; align-items:center; border-top:1px dashed rgba(255,255,255,.1); cursor:pointer; }
  .ov-fam:first-child { border-top:0; }
  .ov-fam:hover { background:rgba(0,229,255,.04); }
  .ov-who { display:flex; align-items:center; gap:11px; min-width:0; }
  .ov-face { position:relative; flex:none; width:44px; height:44px; overflow:hidden; display:grid; place-items:center; border:1px solid var(--accent-primary); border-radius:50%; background:rgba(0,229,255,.05); color:var(--text-secondary); font-size:17px; font-weight:700; }
  .ov-face img { position:absolute; inset:0; width:100%; height:100%; object-fit:cover; object-position:50% 15%; cursor:zoom-in; }
  .ov-who-text { min-width:0; overflow-wrap:anywhere; line-height:1.28; }
  .ov-who-name { color:#f3fbff; font-weight:700; }
  .ov-who-where { color:var(--text-secondary); font-size:14.5px; }
  .ov-who-text .ov-mood { margin-top:3px; }
  /* One or two familiars get the room there is: a real portrait and labelled needs. */
  .ov-fam.ov-pair { flex:1 1 0; min-height:190px; max-height:330px; grid-template-columns:auto minmax(0,1fr) 196px; grid-template-rows:auto minmax(0,1fr); align-items:start; }
  .ov-fam.ov-solo { flex:1 1 0; min-height:250px; max-height:none; grid-template-columns:auto minmax(0,1fr); grid-template-rows:repeat(4,auto); align-content:space-evenly; gap:12px 20px; align-items:start; }
  .ov-fam.ov-big > .ov-face { grid-row:1/-1; width:72px; height:72px; font-size:28px; }
  .ov-fam.ov-big > .ov-face.ov-photo { align-self:stretch; width:150px; height:auto; border-radius:8px; }
  .ov-fam.ov-solo > .ov-face.ov-photo { width:250px; margin:8px 0; }
  .ov-solo .fm-bond { padding-top:10px; border-top:1px dashed rgba(255,255,255,.12); }
  .ov-solo .fm-axes { gap:8px; }
  @container fams (max-height:560px) { .ov-solo .fm-said { display:none; } }
  @container fams (max-height:500px) { .ov-solo .fm-bond { display:none; } }
  .ov-fam.ov-pair > .ov-who-text { grid-column:2/-1; }
  .ov-big .ov-who-name { font-size:19px; }
  .ov-big .ov-who-where, .ov-big .ov-mood { font-size:15.5px; }
  .ov-big .ov-bars { gap:9px; }
  .ov-big .ov-bar { font-size:15px; }
  .ov-big .ov-bar-track { height:9px; border-radius:5px; }
  .ov-big .ov-bar-val { font-size:14.5px; }
  .ov-solo .ov-needs { grid-template-columns:repeat(2,minmax(min-content,1fr)); gap:14px 18px; }
  .ov-solo .ov-need { gap:10px; font-size:18px; }
  .ov-solo .ov-need .ov-vessel { width:30px; height:30px; }
  .ov-solo .ov-need .ov-vessel-line { stroke-width:2.6; }
  .ov-need-name { flex:1; color:var(--text-secondary); font-size:15.5px; font-weight:400; }
  .ov-need-name small { display:block; color:#cfe8f0; font-size:14px; }
  .ov-npc { max-height:none; flex:none; grid-template-columns:minmax(0,1fr) minmax(0,1fr); align-items:start; cursor:default; }
  .ov-npc:hover { background:transparent; }
  .ov-clamp2 { display:-webkit-box; -webkit-line-clamp:2; -webkit-box-orient:vertical; overflow:hidden; white-space:normal; }
  .ov-bars { display:flex; flex-direction:column; gap:5px; min-width:0; }
  .ov-bar { display:grid; grid-template-columns:24px minmax(0,1fr) minmax(64px,auto); align-items:center; gap:7px; font-size:14px; }
  .ov-bar > span:first-child { color:var(--text-secondary); font-weight:700; }
  .ov-bar-track { height:6px; overflow:hidden; border-radius:3px; background:rgba(0,0,0,.5); }
  .ov-bar-fill { width:0; height:100%; border-radius:3px; transition:width .9s cubic-bezier(.22,.8,.3,1); }
  .ov-bar-val { color:#cfe8f0; font:13.5px/1 ui-monospace,SFMono-Regular,Consolas,monospace; text-align:right; white-space:nowrap; }
  .ov-needs { display:grid; grid-template-columns:repeat(2,minmax(0,1fr)); gap:5px 8px; }
  .ov-need { display:flex; align-items:center; gap:6px; color:#f3fbff; font-size:15px; font-weight:700; }
  .ov-mood { min-width:0; font-size:15px; line-height:1.3; overflow-wrap:anywhere; }
  .ov-mood span { color:var(--text-secondary); }
  .ov-empty { color:#90a4ae; font-size:15px; padding:8px 0; }

  .ov-phys { display:flex; flex-direction:column; padding:9px 12px; }
  .ov-phys-row { flex:1; min-height:0; display:flex; align-items:center; gap:10px; border-bottom:1px dashed rgba(255,255,255,.1); }
  .ov-phys-row:last-child { border-bottom:0; }
  .ov-phys-text { flex:1; min-width:min-content; }
  .ov-phys-band { color:#cfe8f0; font-size:14.5px; line-height:1.2; }
  .ov-phys-num { color:#f3fbff; font:700 20px/1 ui-monospace,SFMono-Regular,Consolas,monospace; white-space:nowrap; }
  .ov-phys-num small { color:var(--text-secondary); font-size:13px; font-weight:400; }
  .ov-phys-num.ov-stack { display:flex; flex-direction:column; align-items:flex-end; gap:3px; }
  .ov-body { flex:none; display:flex; flex-wrap:wrap; align-items:baseline; gap:4px 10px; padding-top:8px; font-size:14px; }
  .ov-body b { color:#f3fbff; font-size:15px; }
  .ov-buffs { padding:0; border:0; background:transparent; color:var(--text-secondary); font:inherit; font-size:14.5px; text-align:left; text-decoration:underline dotted rgba(129,212,250,.5); text-underline-offset:3px; cursor:pointer; }
  .ov-buffs:hover { color:var(--accent-primary); }

  .ov-vessel { flex:none; width:40px; height:40px; overflow:visible; }
  .ov-vessel.ov-mini { width:16px; height:16px; }
  .ov-vessel-bg { fill:#052938; }
  .ov-vessel-line { fill:none; stroke:rgba(0,229,255,.85); stroke-width:2.2; stroke-linecap:round; stroke-linejoin:round; }
  .ov-mini .ov-vessel-line { stroke:#81d4fa; stroke-width:4.6; }
  .ov-vessel-ticks { fill:none; stroke:rgba(0,229,255,.6); stroke-width:1.6; }
  .ov-fill { transition:transform .9s cubic-bezier(.22,.8,.3,1); }

  .ov-quests { grid-column:1/-1; display:flex; flex-direction:column; gap:6px; padding:9px 12px; }
  .ov-quest-list { display:grid; grid-auto-flow:column; grid-auto-columns:calc((100% - 8px * (var(--ov-quests,3) - 1)) / var(--ov-quests,3)); gap:8px; overflow-x:auto; scrollbar-width:thin; scrollbar-color:rgba(0,229,255,.35) transparent; }
  .ov-quest { position:relative; min-width:0; box-sizing:border-box; display:flex; flex-direction:column; gap:3px; padding:7px 10px; border-left:3px solid var(--accent-primary); border-radius:4px; background:rgba(255,255,255,.05); cursor:pointer; }
  .ov-quest:hover { background:rgba(0,229,255,.07); }
  .ov-quest-top { display:flex; flex-wrap:wrap; align-items:baseline; gap:2px 8px; min-width:0; padding-right:20px; }
  .ov-quest-title { min-width:0; color:#f3fbff; font-weight:700; line-height:1.25; overflow-wrap:anywhere; }
  .ov-quest-diff { flex:none; padding:1px 6px; border-radius:4px; background:#333; font-size:13.5px; }
  .ov-quest-desc { color:var(--text-secondary); font-size:15px; display:-webkit-box; -webkit-line-clamp:3; -webkit-box-orient:vertical; overflow:hidden; overflow-wrap:anywhere; }
  .ov-quest-reward { color:#ffd700; font-size:14.5px; overflow-wrap:anywhere; }
  .ov-quest-del { position:absolute; top:5px; right:6px; padding:0 6px; border:1px solid rgba(255,100,100,.4); border-radius:4px; background:rgba(255,100,100,.2); color:#ff6b6b; font-size:13px; line-height:16px; cursor:pointer; opacity:0; transition:opacity .15s; }
  .ov-quest:hover .ov-quest-del, .ov-quest-del:focus-visible { opacity:1; }
  .ov-quest-del:disabled { display:none; }

  @container panel (max-width:1100px) {
    .ov-grid { grid-template-columns:236px minmax(0,1fr) 232px; }
    .ov-phys-row { gap:8px; }
    .ov-phys-num { font-size:18px; }
    .ov-fam { grid-template-columns:minmax(0,1fr) 104px; }
    .ov-fam:not(.ov-big) > .ov-who { grid-column:1/-1; }
    .ov-fam.ov-pair { grid-template-columns:auto minmax(0,1fr) 104px; }
    .ov-fam.ov-solo > .ov-face.ov-photo { width:150px; }
    .ov-solo .ov-needs { grid-template-columns:minmax(0,1fr); gap:8px; }
    .ov-npc { grid-template-columns:minmax(0,1fr); }
  }
  @container panel (max-width:900px) {
    .ov-grid { flex:none; min-height:0; grid-template-columns:minmax(0,1fr) minmax(0,1fr); grid-template-rows:none; }
    .ov-fams { container-type:normal; }
    .ov-world, .ov-quests, .ov-center { grid-column:1/-1; }
    .ov-world { flex-wrap:wrap; gap:4px 14px; }
    .ov-quest-list { grid-auto-flow:row; grid-auto-columns:auto; }
  }
`;

export function ovEl<K extends keyof HTMLElementTagNameMap>(tag: K, className = '', text?: string): HTMLElementTagNameMap[K] {
  const element = document.createElement(tag);
  if (className) element.className = className;
  if (text !== undefined) element.textContent = text;
  return element;
}

export function ovGet(root: unknown, path: string): unknown {
  let value: unknown = root;
  for (const part of path.split('.').filter(Boolean)) {
    if (!isRecord(value)) return undefined;
    value = value[part];
  }
  return tupleValue(value);
}

export function ovNum(root: unknown, path: string): number | null {
  const raw = ovGet(root, path);
  if (raw === null || raw === undefined || raw === '' || typeof raw === 'object') return null;
  const value = Number(raw);
  return Number.isFinite(value) ? value : null;
}

export function ovStr(root: unknown, path: string): string {
  const value = statusText(ovGet(root, path), '').trim();
  return value === '???' ? '' : value;
}

export function ovShown(value: number | null): string {
  if (value === null) return '—';
  return String(Number.isInteger(value) ? value : Math.round(value * 10) / 10);
}

export function ovPct(current: number | null, maximum: number | null): number {
  if (current === null || maximum === null || maximum <= 0) return 0;
  return Math.max(0, Math.min(100, current / maximum * 100));
}

export function ovNeedPct(value: number | null): number {
  return value === null ? 0 : Math.max(0, Math.min(100, value * 10));
}

const OV_NEED_WORDS: Record<'bladder' | 'thirst' | 'hunger' | 'arousal', string[]> = {
  bladder: ['пусто', 'немного', 'заметно', 'сильно', 'на грани', 'предел'],
  thirst: ['нет', 'лёгкая', 'заметная', 'сильная', 'на грани', 'предел'],
  hunger: ['нет', 'лёгкий', 'заметный', 'сильный', 'на грани', 'предел'],
  arousal: ['нейтрально', 'слабое', 'умеренное', 'сильное', 'на грани оргазма', 'порог'],
};

/** The four needs every body has, in the order they are shown. */
export const OV_NEEDS: Array<[keyof typeof OV_NEED_WORDS, string, string]> = [
  ['bladder', 'Bladder', 'Пузырь'], ['thirst', 'Thirst', 'Жажда'], ['hunger', 'Hunger', 'Голод'], ['arousal', 'Arousal', 'Возбуждение'],
];

/** Preset bands: 0 | 1–3 | 4–6 | 7–8 | 9 | 10. */
export function ovBand(kind: keyof typeof OV_NEED_WORDS, value: number | null): string {
  if (value === null) return '—';
  const level = Math.round(Math.max(0, Math.min(10, value)));
  const index = level === 0 ? 0 : level <= 3 ? 1 : level <= 6 ? 2 : level <= 8 ? 3 : level === 9 ? 4 : 5;
  return OV_NEED_WORDS[kind][index];
}

function ovReserveBand(current: number | null, capacity: number | null): string {
  if (current === null || capacity === null || capacity <= 0) return '—';
  const ratio = current / capacity;
  if (ratio >= 0.995) return 'полный';
  if (ratio >= 0.75) return 'почти полный';
  if (ratio >= 0.4) return 'наполовину';
  if (ratio >= 0.1) return 'мало';
  return 'пусто';
}

export function ovFillAttrs(element: Element, key: string, mode: 'v' | 'h' | 'w', pct: number): void {
  element.setAttribute('data-ov-key', key);
  element.setAttribute('data-ov-mode', mode);
  element.setAttribute('data-ov-pct', String(pct));
}

function ovApplyFill(element: Element, pct: number): void {
  const mode = element.getAttribute('data-ov-mode');
  const clamped = Math.max(0, Math.min(100, pct));
  if (mode === 'v') {
    const top = Number(element.getAttribute('data-ov-top')) || 0;
    const bottom = Number(element.getAttribute('data-ov-bottom')) || 52;
    (element as SVGElement).style.transform = 'translateY(' + (top + (1 - clamped / 100) * (bottom - top)) + 'px)';
  } else if (mode === 'h') {
    (element as HTMLElement).style.height = clamped + '%';
  } else {
    (element as HTMLElement).style.width = clamped + '%';
  }
}

export function ovDefs(): HTMLElement {
  const holder = ovEl('div', 'ov-defs');
  holder.setAttribute('aria-hidden', 'true');
  let defs = '';
  for (const kind of Object.keys(OV_SHAPES) as OvVesselKind[]) {
    const [from, to] = OV_GRADIENTS[kind];
    defs += '<clipPath id="ovc-' + kind + '">' + OV_SHAPES[kind].clip + '</clipPath>';
    defs += '<linearGradient id="ovg-' + kind + '" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="' + from + '"/><stop offset="1" stop-color="' + to + '"/></linearGradient>';
  }
  holder.innerHTML = '<svg xmlns="' + OV_SVG_NS + '" width="0" height="0" focusable="false"><defs>' + defs + '</defs></svg>';
  return holder;
}

export function ovVessel(kind: OvVesselKind, key: string, pct: number, mini = false): HTMLElement {
  const shape = OV_SHAPES[kind];
  const holder = ovEl('span');
  holder.style.display = 'contents';
  holder.innerHTML = '<svg xmlns="' + OV_SVG_NS + '" class="ov-vessel' + (mini ? ' ov-mini' : '') + '" viewBox="0 0 52 52" aria-hidden="true" focusable="false">'
    + '<g clip-path="url(#ovc-' + kind + ')"><rect class="ov-vessel-bg" width="52" height="52"/>'
    + '<rect class="ov-fill" width="52" height="52" fill="url(#ovg-' + kind + ')" data-ov-top="' + shape.top + '" data-ov-bottom="' + shape.bottom + '"/></g>'
    + '<g class="ov-vessel-line">' + shape.outline + '</g>' + (shape.extra ?? '') + '</svg>';
  const fill = holder.querySelector('.ov-fill');
  if (fill) ovFillAttrs(fill, key, 'v', pct);
  return holder;
}

function ovWorld(state: FFMVUState): HTMLElement {
  const card = ovEl('section', 'ov-card ov-world');
  const timeRaw = ovStr(state.World, 'Time');
  const comma = timeRaw.indexOf(',');
  const time = comma > 0 ? timeRaw.slice(0, comma).trim() : timeRaw;
  const era = comma > 0 ? timeRaw.slice(comma + 1).trim() : '';
  card.appendChild(ovEl('span', 'ov-world-time', time || '—'));
  const date = ovEl('span', '', ovStr(state.World, 'Date') || '—');
  if (era) {
    const eraElement = ovEl('span', 'ov-muted', ' · ' + era);
    date.appendChild(eraElement);
  }
  card.appendChild(date);
  card.appendChild(ovEl('span', 'ov-sep'));
  card.appendChild(ovEl('span', '', ovStr(state.World, 'Weather') || '—'));
  card.appendChild(ovEl('span', 'ov-sep'));
  card.appendChild(ovEl('span', '', ovStr(state.World, 'Location') || '—'));
  return card;
}

export function ovCapsule(name: string, cls: string, key: string, current: number | null, maximum: number | null): HTMLElement {
  const box = ovEl('div', 'ov-capsule');
  const track = ovEl('div', 'ov-capsule-track');
  const fill = ovEl('div', 'ov-capsule-fill ' + cls);
  ovFillAttrs(fill, key, 'h', ovPct(current, maximum));
  track.appendChild(fill);
  const numbers = ovEl('div', 'ov-capsule-num', ovShown(current));
  numbers.appendChild(ovEl('small', '', ovShown(maximum)));
  box.append(track, numbers, ovEl('div', 'ov-capsule-name', name));
  return box;
}

function ovHero(state: FFMVUState, hooks: OverviewHooks): HTMLElement {
  const main = state.Mainchar as unknown as MutableRecord;
  const card = ovEl('section', 'ov-card ov-hero');
  const name = ovStr(main, 'Name') || 'Персонаж';

  const id = ovEl('div', 'ov-id');
  const avatar = ovEl('div', 'ov-avatar img-wrapper');
  avatar.setAttribute('data-bind-fullpath', 'Mainchar.Image');
  const image = ovEl('img', 'ov-avatar-img ff25-avatar-image');
  image.setAttribute('data-bind-img', 'Mainchar.Image');
  image.alt = '';
  const placeholder = ovEl('div', 'ov-avatar-ph ff25-avatar-placeholder', name.slice(0, 1).toUpperCase());
  const edit = ovEl('div', 'ov-avatar-edit img-edit-btn', '✎');
  edit.setAttribute('data-save-root', 'Mainchar');
  edit.setAttribute('data-save-leaf', 'Image');
  edit.title = 'Сменить портрет';
  avatar.append(image, placeholder, edit);

  const text = ovEl('div');
  text.style.minWidth = '0';
  const nameRow = ovEl('div', 'ov-name-row');
  const nameElement = ovEl('span', 'ov-name', name);
  const info = ovEl('button', 'ov-info', 'i');
  info.type = 'button';
  info.title = 'Подробнее о персонаже';
  info.addEventListener('click', () => {
    const details: MutableRecord = {};
    const fields: Array<[string, string]> = [
      ['Возраст', 'Age'], ['Пол', 'Gender'], ['Раса', 'Race'], ['Занятие', 'Occupation'],
      ['Физ. атака', 'Physical_attack'], ['Физ. защита', 'Physical_defense'],
      ['Маг. атака', 'Magic_attack'], ['Маг. защита', 'Magic_defense'], ['Маг. поддержка', 'Magic_assist'],
    ];
    for (const [label, path] of fields) {
      const value = ovStr(main, path);
      if (value) details[label] = value;
    }
    hooks.showDetail(name, details);
  });
  nameRow.append(nameElement, info);
  const sub = ovEl('div', 'ov-sub',
    'LVL ' + ovShown(ovNum(main, 'Level')) + ' · EXP ' + ovShown(ovNum(main, 'Exp')) + ' · CORE ' + ovShown(ovNum(main, 'Core-points')));
  text.append(nameRow, sub);
  id.append(avatar, text);

  const caps = ovEl('div', 'ov-caps');
  caps.append(
    ovCapsule('HP', 'ov-hp', 'hp', ovNum(main, 'Hp_curr'), ovNum(main, 'Hp_max')),
    ovCapsule('MP', 'ov-mp', 'mp', ovNum(main, 'Mp_curr'), ovNum(main, 'Mp_max')),
    ovCapsule('ST', 'ov-st', 'st', ovNum(main, 'Sta_curr'), ovNum(main, 'Sta_max')),
  );

  const attrs = ovEl('div', 'ov-attrs');
  const attrList: Array<[string, string]> = [
    ['STR', 'Strength'], ['AGI', 'Agility'], ['CON', 'Constitution'],
    ['INT', 'Intelligence'], ['WIS', 'Wisdom'], ['CHA', 'Charisma'],
  ];
  for (const [label, path] of attrList) {
    const row = ovEl('div', 'ov-attr');
    row.append(ovEl('span', '', label), ovEl('b', '', ovShown(ovNum(main, path))));
    attrs.appendChild(row);
  }
  card.append(id, caps, attrs);
  return card;
}

function ovKit(state: FFMVUState): HTMLElement {
  const main = state.Mainchar as unknown as MutableRecord;
  const card = ovEl('section', 'ov-card ov-kit');

  const conditions = Object.values(asRecord(main.Conditions))
    .filter(isRecord)
    .filter(entry => statusText(entry.Status, 'active') !== 'resolved')
    .map(entry => ({ state: statusText(entry.State, '').trim(), severity: statusText(entry.Severity, 'low'), cause: statusText(entry.Cause, '') }))
    .filter(entry => entry.state);
  const condLine = ovEl('div', 'ov-line');
  condLine.appendChild(ovEl('span', 'ov-cap', 'Состояния'));
  if (!conditions.length) condLine.appendChild(ovEl('span', 'ov-muted', 'нет'));
  for (const entry of conditions) {
    const chip = ovEl('span', 'ov-cond sev-' + entry.severity, entry.state);
    if (entry.cause) chip.title = entry.cause;
    condLine.appendChild(chip);
  }

  const worn = statusGarments(main.Outfit).filter(item => item.worn);
  const wornBox = ovEl('div', 'ov-col');
  wornBox.style.gap = '3px';
  wornBox.appendChild(ovEl('div', 'ov-cap', 'Надето'));
  const list = ovEl('div', 'ov-list');
  if (!worn.length) list.appendChild(ovEl('span', 'ov-muted', 'ничего'));
  for (const item of worn) {
    // The column is narrow: the colour in brackets stays in the hint.
    const line = ovEl('span', 'ov-worn', item.name.replace(/\s*\([^()]*\)$/, '') || item.name);
    line.title = [item.name, item.look, item.state].filter(Boolean).join('\n');
    list.appendChild(line);
  }
  wornBox.appendChild(list);
  card.append(condLine, wornBox);
  return card;
}

interface OvNpc { name: string; role: string; where: string }

function ovSceneNpcs(state: FFMVUState): OvNpc[] {
  const scene = asRecord(asRecord(state.Narrative).Scene);
  const npcs = asRecord(asRecord(state.Narrative).NPCs);
  const ids = Array.isArray(scene.PresentNPCs) ? scene.PresentNPCs : [];
  return ids.map(id => {
    const npc = asRecord(npcs[String(id)]);
    return {
      name: statusText(npc.DisplayName ?? npc.Name, String(id)),
      role: statusText(npc.Role, '').trim(),
      where: statusText(npc.Location, '').trim(),
    };
  });
}

function ovScene(state: FFMVUState, npcs: OvNpc[], withChips: boolean): HTMLElement {
  const card = ovEl('section', 'ov-card ov-scene');
  const scene = asRecord(asRecord(state.Narrative).Scene);
  const focusLine = ovEl('div', 'ov-line');
  focusLine.appendChild(ovEl('span', 'ov-cap', 'Сцена'));
  const focusText = statusText(scene.Focus, '').trim();
  focusLine.appendChild(ovEl('span', 'ov-focus', focusText || '—'));
  card.appendChild(focusLine);
  if (withChips) {
    const line = ovEl('div', 'ov-line');
    line.appendChild(ovEl('span', 'ov-cap', 'В сцене'));
    const chips = ovEl('div', 'ov-chips');
    if (!npcs.length) chips.appendChild(ovEl('span', 'ov-muted', 'никого'));
    for (const npc of npcs) {
      const chip = ovEl('span', 'ov-chip', npc.name);
      // A short role reads on the chip; a long one stays in the hint.
      const role = npc.role.split(/[;,(.]/)[0].trim();
      if (role && role.length <= 32) chip.appendChild(ovEl('span', '', ' · ' + role));
      chip.title = [npc.name, npc.role, npc.where].filter(Boolean).join('\n');
      chips.appendChild(chip);
    }
    line.appendChild(chips);
    card.appendChild(line);
  }
  return card;
}

function ovFace(name: string, src: string, hooks: OverviewHooks): HTMLElement {
  const face = ovEl('div', 'ov-face' + (src ? ' ov-photo' : ''), name.slice(0, 1).toUpperCase());
  if (src) {
    const image = ovEl('img');
    image.src = src;
    image.alt = '';
    image.addEventListener('click', event => { event.stopPropagation(); hooks.showImage(src); });
    face.appendChild(image);
  }
  return face;
}

export function ovBar(label: string, cls: string, key: string, current: number | null, maximum: number | null): HTMLElement {
  const row = ovEl('div', 'ov-bar');
  const track = ovEl('div', 'ov-bar-track');
  const fill = ovEl('div', 'ov-bar-fill ' + cls);
  ovFillAttrs(fill, key, 'w', ovPct(current, maximum));
  track.appendChild(fill);
  row.append(ovEl('span', '', label), track, ovEl('span', 'ov-bar-val', ovShown(current) + '/' + ovShown(maximum)));
  return row;
}

function ovFamiliars(state: FFMVUState, npcs: OvNpc[], hooks: OverviewHooks): HTMLElement {
  const card = ovEl('section', 'ov-card ov-fams');
  const entries = Object.entries(asRecord(state.Familiar))
    .filter(([, value]) => isRecord(value))
    .map(([id, value]) => ({ id, member: value as MutableRecord }))
    .sort((a, b) => Number(ovGet(b.member, 'Is_present') === true) - Number(ovGet(a.member, 'Is_present') === true));

  const head = ovEl('div', 'ov-head');
  const list = ovEl('div', 'ov-fam-list');

  if (!entries.length) {
    head.appendChild(ovEl('span', '', 'В сцене · ' + npcs.length));
    head.appendChild(ovEl('span', 'ov-head-note', 'фамильяров нет'));
    if (!npcs.length) list.appendChild(ovEl('div', 'ov-empty', 'Никого рядом.'));
    for (const npc of npcs) {
      const row = ovEl('div', 'ov-fam ov-npc');
      const who = ovEl('div', 'ov-who');
      const text = ovEl('div', 'ov-who-text');
      text.append(ovEl('div', 'ov-who-name', npc.name), ovEl('div', 'ov-who-where', npc.role || '—'));
      who.append(ovFace(npc.name, '', hooks), text);
      const where = ovEl('div', 'ov-mood');
      where.append(ovEl('span', '', 'Где: '), document.createTextNode(npc.where || '—'));
      row.append(who, where);
      list.appendChild(row);
    }
    card.append(head, list);
    return card;
  }

  head.appendChild(ovEl('span', '', 'Фамильяры · ' + entries.length));
  const solo = entries.length === 1, big = entries.length <= 2;
  for (const { id, member } of entries) {
    const name = familiarDisplayName(member, id);
    const row = ovEl('div', 'ov-fam' + (big ? ' ov-big' : '') + (solo ? ' ov-solo' : big ? ' ov-pair' : ''));
    row.title = 'Открыть на вкладке Familiars';
    row.addEventListener('click', () => hooks.openFamiliar(id));

    const text = ovEl('div', 'ov-who-text');
    text.appendChild(ovEl('div', 'ov-who-name', name));
    const location = ovStr(member, 'Location');
    const present = ovGet(member, 'Is_present') === true;
    text.appendChild(ovEl('div', 'ov-who-where', location && location !== 'Unspecified' ? location : present ? 'рядом' : 'неизвестно где'));
    const moods = Object.values(asRecord(member.MentalStates))
      .filter(isRecord)
      .filter(entry => statusText(entry.Status, 'active') !== 'resolved')
      .map(entry => statusText(entry.State, '').trim())
      .filter(Boolean);
    if (moods.length) {
      const mood = ovEl('div', 'ov-mood');
      mood.append(ovEl('span', '', 'Настрой: '), document.createTextNode(moods.join('; ')));
      text.appendChild(mood);
    }
    const face = ovFace(name, hooks.imageFor('Familiar.' + id + '.Image'), hooks);

    const bars = ovEl('div', 'ov-bars');
    bars.append(
      ovBar('HP', 'bar-red', 'fam:' + id + ':hp', ovNum(member, 'Hp_curr'), ovNum(member, 'Hp_max')),
      ovBar('ST', 'bar-green', 'fam:' + id + ':st', ovNum(member, 'Sta_curr'), ovNum(member, 'Sta_max')),
      ovBar('MP', 'bar-blue', 'fam:' + id + ':mp', ovNum(member, 'Mp_curr'), ovNum(member, 'Mp_max')),
    );

    const needs = ovEl('div', 'ov-needs');
    for (const [kind, field, label] of OV_NEEDS) {
      const value = ovNum(member, 'Physiology.' + field);
      const need = ovEl('span', 'ov-need');
      need.title = label + ': ' + ovShown(value);
      need.appendChild(ovVessel(kind, 'fam:' + id + ':' + kind, ovNeedPct(value), true));
      if (solo) {
        const word = ovEl('span', 'ov-need-name', label);
        word.appendChild(ovEl('small', '', ovBand(kind, value)));
        need.appendChild(word);
      }
      need.appendChild(ovEl('span', '', ovShown(value)));
      needs.appendChild(need);
    }

    if (solo) row.append(face, text, bars, needs, hooks.bond(id));
    else if (big) row.append(face, text, bars, needs);
    else {
      const who = ovEl('div', 'ov-who');
      who.append(face, text);
      row.append(who, bars, needs);
    }
    list.appendChild(row);
  }
  card.append(head, list);
  return card;
}

function ovPhysRow(kind: OvVesselKind, label: string, band: string, pct: number, value: HTMLElement): HTMLElement {
  const row = ovEl('div', 'ov-phys-row');
  const text = ovEl('div', 'ov-phys-text');
  text.append(ovEl('div', 'ov-cap', label), ovEl('div', 'ov-phys-band', band));
  row.append(ovVessel(kind, 'phys:' + kind, pct), text, value);
  return row;
}

function ovNeedValue(value: number | null): HTMLElement {
  return ovEl('b', 'ov-phys-num', value === null ? '—' : value.toFixed(1));
}

function ovPhysiology(state: FFMVUState, hooks: OverviewHooks): HTMLElement {
  const main = state.Mainchar as unknown as MutableRecord;
  const card = ovEl('section', 'ov-card ov-phys');
  const head = ovEl('div', 'ov-head');
  head.appendChild(ovEl('span', '', 'Physiology'));
  const lastTime = ovStr(main, 'Physiology.LastPhysAt.Time');
  if (lastTime) {
    const note = ovEl('span', 'ov-head-note', lastTime);
    note.title = 'Последний пересчёт: ' + [ovStr(main, 'Physiology.LastPhysAt.Date'), lastTime].filter(Boolean).join(', ');
    head.appendChild(note);
  }
  card.appendChild(head);

  const bladder = ovNum(main, 'Physiology.Bladder');
  const thirst = ovNum(main, 'Physiology.Thirst');
  const hunger = ovNum(main, 'Physiology.Hunger');
  const arousal = ovNum(main, 'Physiology.Arousal');
  const semen = ovNum(main, 'Physiology.Reproductive.SemenMl');
  const capacity = ovNum(main, 'Physiology.Reproductive.SemenCapacityMl');

  const reserveValue = ovEl('b', 'ov-phys-num ov-stack');
  reserveValue.append(ovEl('span', '', ovShown(semen)), ovEl('small', '', 'из ' + ovShown(capacity) + ' мл'));

  card.append(
    ovPhysRow('bladder', 'Пузырь', ovBand('bladder', bladder), ovNeedPct(bladder), ovNeedValue(bladder)),
    ovPhysRow('thirst', 'Жажда', ovBand('thirst', thirst), ovNeedPct(thirst), ovNeedValue(thirst)),
    ovPhysRow('hunger', 'Голод', ovBand('hunger', hunger), ovNeedPct(hunger), ovNeedValue(hunger)),
    ovPhysRow('reserve', 'Резерв', ovReserveBand(semen, capacity), ovPct(semen, capacity), reserveValue),
    ovPhysRow('arousal', 'Возбуждение', ovBand('arousal', arousal), ovNeedPct(arousal), ovNeedValue(arousal)),
  );

  const length = ovNum(state, 'Narrative.Scene.HPH.player.Penis.LengthCm');
  const girth = ovNum(state, 'Narrative.Scene.HPH.player.Penis.GirthCm');
  const buffs = Object.entries(asRecord(main.Buffs)).filter(([, value]) => isRecord(value));
  if (length !== null || girth !== null || buffs.length) {
    const body = ovEl('div', 'ov-body');
    body.appendChild(ovEl('span', 'ov-cap', length !== null || girth !== null ? 'Тело' : 'Эффекты'));
    if (length !== null) {
      const item = ovEl('span');
      item.append(ovEl('b', '', ovShown(length)), ovEl('span', 'ov-muted', ' см'));
      body.appendChild(item);
    }
    if (girth !== null) {
      const item = ovEl('span');
      item.append(ovEl('b', '', ovShown(girth)), ovEl('span', 'ov-muted', ' см обхв.'));
      body.appendChild(item);
    }
    if (buffs.length) {
      const groups = new Map<string, number>();
      for (const [key] of buffs) {
        const group = key.includes('_') ? key.split('_')[0] : key;
        groups.set(group, (groups.get(group) ?? 0) + 1);
      }
      const parts = [...groups.entries()].map(([group, count]) => count > 1
        ? group.toLowerCase() + ' ×' + count
        : group.replace(/_+/g, ' '));
      const shown = parts.slice(0, 2).join(', ') + (parts.length > 2 ? ' +' + (parts.length - 2) : '');
      const button = ovEl('button', 'ov-buffs', shown);
      button.type = 'button';
      button.title = buffs.map(([key]) => key.replace(/_+/g, ' ')).join('\n');
      const detail: MutableRecord = {};
      for (const [key, value] of buffs) detail[key.replace(/_+/g, ' ')] = statusText((value as MutableRecord).Desc, '');
      button.addEventListener('click', () => hooks.showDetail('Эффекты', detail));
      body.appendChild(button);
    }
    card.appendChild(body);
  }
  return card;
}

function ovQuests(state: FFMVUState, hooks: OverviewHooks): HTMLElement {
  const main = state.Mainchar as unknown as MutableRecord;
  const card = ovEl('section', 'ov-card ov-quests');
  const quests = Object.entries(asRecord(main.Quests)).filter(([key, value]) => isRecord(value) && !key.startsWith('$'));
  const head = ovEl('div', 'ov-head');
  head.appendChild(ovEl('span', '', 'Current Quests · ' + quests.length));
  card.appendChild(head);
  if (!quests.length) {
    head.classList.add('ov-head-solo');
    head.appendChild(ovEl('span', 'ov-head-note', 'активных квестов нет'));
    return card;
  }
  const list = ovEl('div', 'ov-quest-list');
  list.style.setProperty('--ov-quests', String(Math.min(3, quests.length)));
  for (const [key, raw] of quests) {
    const quest = raw as MutableRecord;
    const title = statusText(quest.Name ?? quest.Title ?? quest.name, '').trim() || key.replace(/_+/g, ' ').trim();
    const item = ovEl('div', 'ov-quest');
    item.addEventListener('click', () => hooks.showDetail(title, quest));
    const top = ovEl('div', 'ov-quest-top');
    top.appendChild(ovEl('span', 'ov-quest-title', title));
    const difficulty = statusText(quest.Difficulty, '').trim();
    if (difficulty) top.appendChild(ovEl('span', 'ov-quest-diff', difficulty));
    item.appendChild(top);
    const desc = statusText(quest.Desc ?? quest.Description, '').trim();
    if (desc) item.appendChild(ovEl('div', 'ov-quest-desc', desc));
    const reward = statusText(quest.Reward, '').trim();
    if (reward && !/^[—–-]+$/.test(reward)) {
      item.appendChild(ovEl('div', 'ov-quest-reward', '🏆 ' + reward));
    }
    const remove = ovEl('button', 'ov-quest-del', '×');
    remove.type = 'button';
    remove.title = 'Удалить квест';
    remove.disabled = hooks.mutationDisabled;
    remove.addEventListener('click', event => { event.stopPropagation(); hooks.deleteQuest(key, title); });
    item.appendChild(remove);
    list.appendChild(item);
  }
  card.appendChild(list);
  return card;
}

/** Move every marked fill from where it was on the previous render to its new level. */
export function ovAnimateFills(root: ParentNode): void {
  const fills = Array.from(root.querySelectorAll('[data-ov-key]'));
  for (const fill of fills) ovApplyFill(fill, ovLastFill.get(fill.getAttribute('data-ov-key') || '') ?? 0);
  const settle = () => {
    for (const fill of fills) {
      const key = fill.getAttribute('data-ov-key') || '';
      const pct = Number(fill.getAttribute('data-ov-pct')) || 0;
      ovApplyFill(fill, pct);
      ovLastFill.set(key, pct);
    }
  };
  if (typeof requestAnimationFrame === 'function') requestAnimationFrame(() => requestAnimationFrame(settle));
  else settle();
}

/** Replaces the Overview tab's content. Call before image binding; `ovDefs()` must be in the same root. */
export function renderOverview(tab: HTMLElement, state: FFMVUState, hooks: OverviewHooks): void {
  const npcs = ovSceneNpcs(state);
  const hasFamiliars = Object.values(asRecord(state.Familiar)).some(isRecord);
  const grid = ovEl('div', 'ov-grid');

  const left = ovEl('div', 'ov-col');
  left.append(ovHero(state, hooks), ovKit(state));
  const center = ovEl('div', 'ov-col ov-center');
  center.append(ovScene(state, npcs, hasFamiliars), ovFamiliars(state, npcs, hooks));

  grid.append(ovWorld(state), left, center, ovPhysiology(state, hooks), ovQuests(state, hooks));
  tab.replaceChildren(grid);
  ovAnimateFills(tab);
}
