export type JsonPrimitive = string | number | boolean | null;
export type JsonValue = JsonPrimitive | JsonValue[] | {
    [key: string]: JsonValue;
};
export type MutableRecord = Record<string, unknown>;
export type LabeledValue<T = unknown> = [T, string];
export type StateSeverity = 'low' | 'moderate' | 'high';
export type StateStatus = 'active' | 'resolved';
export interface WorldState extends MutableRecord {
    Date: LabeledValue<string>;
    Time: LabeledValue<string>;
    Location: LabeledValue<string>;
    Weather: LabeledValue<string>;
}
export interface GarmentState extends MutableRecord {
    /** Colour goes into the name: "Чулки до бедра (Тёмно-оливковые)". */
    Name: string;
    Slot: string;
    /** Material, cut and finish; written once. */
    Look: string;
    /** Present only while something lasting is wrong: stained, torn, soaked. */
    State?: string;
    Worn: boolean;
}
/** Every garment the actor owns, worn or not. */
export type OutfitState = Record<string, GarmentState>;
/** Persistent general physiology. Values are deliberately coarse (0–10). */
export interface PhysiologyState extends MutableRecord {
    Hunger: number;
    Thirst: number;
    Bladder: number;
    Arousal: number;
    LastPhysAt: {
        Date: string;
        Time: string;
    };
    /** Present only when the actor has an established reproductive capacity. */
    Reproductive?: {
        SemenMl: number | null;
        SemenCapacityMl: number | null;
    } & MutableRecord;
}
export interface ConditionEntry extends MutableRecord {
    State: string;
    Severity: StateSeverity;
    Cause?: string;
    ClearWhen?: string;
    Status: StateStatus;
    LastTouchedTurn?: number;
}
export interface InnerThreadEntry extends MutableRecord {
    Subject: string;
    Stance: string;
    Tension: string;
    Status: StateStatus;
    LastTouchedTurn?: number;
}
export interface AgendaState extends MutableRecord {
    CurrentGoal?: string;
    NextAction?: string;
    Deadline?: string;
    Location?: string;
    Pressure?: string;
    Status: StateStatus;
}
export interface MainCharacterState extends MutableRecord {
    Name: LabeledValue<string>;
    Image: LabeledValue<string>;
    Race: LabeledValue<string>;
    Age: LabeledValue<string>;
    Gender: LabeledValue<string>;
    Occupation: LabeledValue<string>;
    Level: LabeledValue<number>;
    Exp: LabeledValue<number>;
    'Core-points': LabeledValue<number>;
    Conditions: Record<string, ConditionEntry>;
    Strength: LabeledValue<number>;
    Agility: LabeledValue<number>;
    Constitution: LabeledValue<number>;
    Intelligence: LabeledValue<number>;
    Wisdom: LabeledValue<number>;
    Charisma: LabeledValue<number>;
    Hp_curr: LabeledValue<number>;
    Hp_max: LabeledValue<number>;
    Mp_curr: LabeledValue<number>;
    Mp_max: LabeledValue<number>;
    Sta_curr: LabeledValue<number>;
    Sta_max: LabeledValue<number>;
    Physical_attack: LabeledValue<number>;
    Physical_defense: LabeledValue<number>;
    Magic_attack: LabeledValue<number>;
    Magic_defense: LabeledValue<number>;
    Magic_assist: LabeledValue<number>;
    Quests: MutableRecord;
    Skills: MutableRecord;
    Equipment: MutableRecord;
    Inventory: MutableRecord;
    Talents: MutableRecord;
    Outfit: OutfitState;
    Real_estate: MutableRecord;
    Buffs: MutableRecord;
    Ailments: MutableRecord;
    Starting_weapon_request: LabeledValue<string>;
    Starting_weapon_status: LabeledValue<string>;
    Physiology: PhysiologyState;
}
export interface FamiliarMemberState extends MutableRecord {
    /** Legacy fixtures may omit these; the current normalizer always supplies them. */
    Outfit?: OutfitState;
    Conditions?: Record<string, ConditionEntry>;
    MentalStates?: Record<string, ConditionEntry>;
    InnerThreads?: Record<string, InnerThreadEntry>;
    Agenda?: AgendaState;
    Physiology?: PhysiologyState;
    /** Current arrangement only; enduring appearance stays in character sources. */
    CurrentHairstyle?: LabeledValue<string>;
}
export interface SceneState extends MutableRecord {
    /** 1.9: who is here and how, keyed by actor ID ("player", npc_0001, a familiar ID) or a short label for an unnamed person. Before 1.9: one text. */
    Focus: Record<string, string> | string;
    /** Retired in 1.9 (kept optional for the frozen readers of older schemas). */
    LastBeat?: string;
    OpenLoops?: string[];
    PresentNPCs?: string[];
    LocationKey?: string;
    RelevantWorldKeys?: string[];
    Changed?: boolean;
    HPH?: MutableRecord;
}
export interface NarrativeState extends MutableRecord {
    Version: string;
    Turn: number;
    NextNpcId: number;
    NPCs: MutableRecord;
    Relationships: MutableRecord;
    GM_Notes: {
        Active: MutableRecord;
        Archive: MutableRecord;
    } & MutableRecord;
    WorldSim: {
        Threads: MutableRecord;
        Pressures: MutableRecord;
        Archive: MutableRecord;
        LastShift: string;
    } & MutableRecord;
    Scene: SceneState;
}
export interface FFMVUState extends MutableRecord {
    World_Calc: {
        Factions: MutableRecord;
        Locations: MutableRecord;
        /** Retired in 1.9: a ruin is a location with Ruin: true. */
        Ruins?: MutableRecord;
        Events: MutableRecord;
    } & MutableRecord;
    World: WorldState;
    Mainchar: MainCharacterState;
    Familiar: Record<string, FamiliarMemberState>;
    Narrative: NarrativeState;
    MVUStatMenu_DB_Ver: string;
    GameStarted: boolean;
}
export interface LegacyMainCharacterState extends Omit<MainCharacterState, 'Conditions' | 'Physiology'> {
    Mental_state: LabeledValue<string>;
}
export interface LegacyNarrativeState extends MutableRecord {
    Version: string;
    Turn: number;
    NextNpcId: number;
    NPCs: MutableRecord;
    Relationships: MutableRecord;
    GM_Notes: {
        Active: MutableRecord;
        Archive: MutableRecord;
    } & MutableRecord;
    Chekhov: {
        Active: MutableRecord;
        Archive: MutableRecord;
        AuditEvery: number;
        LastAuditTurn: number;
    } & MutableRecord;
    WorldSim: NarrativeState['WorldSim'];
    Scene: SceneState;
}
export interface LegacyFFMVUState extends Omit<FFMVUState, 'Mainchar' | 'Familiar' | 'Narrative'> {
    Mainchar: LegacyMainCharacterState;
    Familiar: MutableRecord;
    Narrative: LegacyNarrativeState;
}
export type PromptView = MutableRecord;
export declare const STATE_SCHEMA_VERSION = "FFMVU-1.9.0";
export declare const LEGACY_REDUCER_VERSION = "FFMVU-1.5.8";
export declare const LEGACY_PROJECTION_VERSION = "FFMVU-1.5.8";
/** Frozen 1.6 semantics, retained for historic commit replay. */
export declare const V160_REDUCER_VERSION = "FFMVU-1.6.0";
export declare const V160_PROJECTION_VERSION = "FFMVU-1.6.0";
/** Frozen 1.7 semantics, retained for historic commit replay. */
export declare const V170_REDUCER_VERSION = "FFMVU-1.7.0";
export declare const V170_PROJECTION_VERSION = "FFMVU-1.7.0";
/** Frozen 1.8 semantics, retained for historic commit replay. */
export declare const V180_REDUCER_VERSION = "FFMVU-1.8.0";
export declare const V180_PROJECTION_VERSION = "FFMVU-1.8.0";
export declare const CURRENT_REDUCER_VERSION = "FFMVU-1.9.0";
export declare const CURRENT_PROJECTION_VERSION = "FFMVU-1.9.0";
export declare const REQUIRED_WORLD_TUPLES: readonly ["Date", "Time", "Location", "Weather"];
export declare const REQUIRED_MAINCHAR_TUPLES: readonly ["Name", "Age", "Gender", "Race", "Occupation", "Level", "Strength", "Agility", "Constitution", "Intelligence", "Wisdom", "Charisma"];
