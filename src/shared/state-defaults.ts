import type { FFMVUState, LegacyFFMVUState, MutableRecord } from './state-schema.js';
import { STATE_SCHEMA_VERSION, V160_REDUCER_VERSION } from './state-schema.js';
import { clone } from './domain/value-utils.js';
import { DEFAULT_MONTHS, DEFAULT_WEEKDAYS } from './domain/calendar.js';

export const LEGACY_DEFAULT_STATE: LegacyFFMVUState = {
  World_Calc: { Factions: {}, Locations: {}, Ruins: {}, Events: {} },
  World: {
    Date: ['Day 1', 'Date'],
    Time: ['08:00', 'Time'],
    Location: ['Unspecified', 'Location'],
    Weather: ['Clear', 'Weather'],
  },
  Mainchar: {
    Name: ['{{user}}', 'Name'], Image: ['', 'Portrait'], Race: ['Human', 'Race'], Age: ['18', 'Age'],
    Gender: ['Unspecified', 'Gender'], Occupation: ['Adventurer', 'Occupation'], Level: [1, 'Level'],
    Exp: [0, 'Experience'], 'Core-points': [0, 'Unassigned Points'], Mental_state: ['Calm', 'Mental State'],
    Strength: [5, 'Strength'], Agility: [5, 'Agility'], Constitution: [5, 'Constitution'],
    Intelligence: [5, 'Intelligence'], Wisdom: [5, 'Wisdom'], Charisma: [5, 'Charisma'],
    Hp_curr: [41, 'Current HP'], Hp_max: [41, 'Max HP'], Mp_curr: [28, 'Current MP'], Mp_max: [28, 'Max MP'],
    Sta_curr: [76, 'Current Stamina'], Sta_max: [76, 'Max Stamina'],
    Physical_attack: [12, 'Physical Attack'], Physical_defense: [5, 'Physical Defense'],
    Magic_attack: [12, 'Magic Attack'], Magic_defense: [5, 'Magic Defense'], Magic_assist: [10, 'Magic Support'],
    Quests: {}, Skills: {}, Equipment: {}, Inventory: {}, Talents: {},
    Outfit: { Initialized: false, Worn: {}, Wardrobe: {} },
    Real_estate: { Estates: {}, Buildings: {}, Assets: {} }, Buffs: {}, Ailments: {},
    Starting_weapon_request: ['', 'One-shot starting weapon preference'],
    Starting_weapon_status: ['none', 'none | pending | fulfilled'],
  },
  Familiar: {},
  Narrative: {
    Version: '1.0', Turn: 0, NextNpcId: 1,
    NPCs: {}, Relationships: {},
    GM_Notes: { Active: {}, Archive: {} },
    Chekhov: { Active: {}, Archive: {}, AuditEvery: 8, LastAuditTurn: 0 },
    WorldSim: { Threads: {}, Pressures: {}, Archive: {}, LastShift: '' },
    Scene: {
      Focus: '', LastBeat: '', OpenLoops: [], PresentNPCs: [], LocationKey: '',
      RelevantWorldKeys: [], Changed: true,
    },
  },
  MVUStatMenu_DB_Ver: 'FFMVU-1.5.8',
  GameStarted: false,
};

function createV160Default(): FFMVUState {
  const state = clone(LEGACY_DEFAULT_STATE) as unknown as MutableRecord;
  const mainchar = state.Mainchar as MutableRecord;
  const narrative = state.Narrative as MutableRecord;
  delete mainchar.Mental_state;
  mainchar.Conditions = {};
  delete narrative.Chekhov;
  state.MVUStatMenu_DB_Ver = V160_REDUCER_VERSION;
  return state as unknown as FFMVUState;
}

export const DEFAULT_STATE_V160: FFMVUState = createV160Default();

function createCurrentDefault(): FFMVUState {
  const state = clone(DEFAULT_STATE_V160) as unknown as MutableRecord;
  const world = state.World as MutableRecord;
  const mainchar = state.Mainchar as MutableRecord;
  mainchar.Physiology = {
    Hunger: 0,
    Thirst: 0,
    Bladder: 0,
    Arousal: 0,
    LastPhysAt: { Date: String((world.Date as unknown[])[0] ?? ''), Time: String((world.Time as unknown[])[0] ?? '') },
  };
  mainchar.Outfit = {};
  // 1.9: one fact, one place (domain/schema19.ts).
  delete mainchar.Talents;
  delete mainchar.Ailments;
  const narrative = state.Narrative as MutableRecord;
  delete narrative.WorldSim;
  narrative.Scene = { Focus: {} };
  delete (state.World_Calc as MutableRecord).Ruins;
  world.Calendar = { Era: 'год', Months: DEFAULT_MONTHS.map(month => ({ ...month })), Weekdays: [...DEFAULT_WEEKDAYS] };
  state.MVUStatMenu_DB_Ver = STATE_SCHEMA_VERSION;
  return state as unknown as FFMVUState;
}

export const DEFAULT_STATE: FFMVUState = createCurrentDefault();

export function createDefaultState(): FFMVUState {
  return clone(DEFAULT_STATE);
}

export function createLegacyDefaultState(): LegacyFFMVUState {
  return clone(LEGACY_DEFAULT_STATE);
}
