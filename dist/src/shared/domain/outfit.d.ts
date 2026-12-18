import type { JsonPatchOperation } from '../json-patch.js';
import type { FFMVUState, MutableRecord } from '../state-schema.js';
/**
 * Clothes, schema 1.8. `Outfit` is one flat record of garments:
 *
 *   "stockings": { Name: "Чулки до бедра (Тёмно-оливковые)", Slot: "Legs", Look: "…", State: "…", Worn: true }
 *
 * Name, Slot and Look are written once. Dressing and undressing is the single
 * field Worn. State exists only while something lasting is wrong.
 */
export declare const OUTFIT_SLOTS: readonly ["Outerwear", "Head", "Torso", "Legs", "Feet", "Underwear", "Extra"];
/** Any known shape of Outfit, including Worn/Wardrobe of the schemas before 1.8, as the flat record. */
export declare function flattenOutfit(raw: unknown): Record<string, MutableRecord>;
/** What is on the body, from a state of any schema. */
export declare function wornGarments(outfit: unknown): Record<string, MutableRecord>;
export declare function validateOutfit(value: unknown, path: string, errors: string[]): void;
/**
 * A preset written for the schemas before 1.8 moves complete garments between
 * Outfit/Worn and Outfit/Wardrobe. Express the same intent on the flat record,
 * so one clothing line can never sink the state of a whole turn.
 */
export declare function translateOutfitOperations(state: FFMVUState, patch: readonly JsonPatchOperation[]): JsonPatchOperation[];
