import { canonicalStringify } from '../hashing.js';
import type { JsonPatchOperation } from '../json-patch.js';
import type { FFMVUState, JsonValue, MutableRecord } from '../state-schema.js';
import { asRecord, clone, isRecord, text } from './value-utils.js';
import { applyEquipmentIntent } from './gui-intents/equipment.js';
import { CORE_POINT_ATTRIBUTES, spendCorePoint, type CorePointAttribute } from './equipment-rules.js';
import { isGuiVariableCoupledDomainPath, isGuiVariableDynamicCollectionPath } from './gui-variable-policy.js';

export type GuiOwnerRef =
  | { kind: 'player' }
  | { kind: 'familiar'; id: string };

export type GuiPath = string[];

export type GuiImageRef =
  | { kind: 'player-avatar' }
  | { kind: 'familiar-avatar'; id: string }
  | { kind: 'world-map' };

export type GuiFamiliarFlag = 'Is_present' | 'Is_in_battle_team';
export type GuiEditableFields = Record<string, JsonValue>;
export type GuiWorldCalcSection = 'Factions' | 'Locations' | 'Ruins' | 'Events';
export type GuiRealEstateSection = 'Estates' | 'Buildings' | 'Assets';

export type GuiIntent =
  | { type: 'outfit.wear'; owner: GuiOwnerRef; itemKey: string; worn: boolean }
  | { type: 'attribute.spend'; owner: GuiOwnerRef; attribute: CorePointAttribute }
  | { type: 'inventory.delete'; owner: GuiOwnerRef; itemKey: string }
  | { type: 'equipment.equip'; sourceOwner: GuiOwnerRef; targetOwner: GuiOwnerRef; itemKey: string }
  | { type: 'equipment.unequip'; owner: GuiOwnerRef; equipmentKey: string }
  | { type: 'image.set'; target: GuiImageRef; value: string }
  | { type: 'familiar.flag.set'; familiarId: string; field: GuiFamiliarFlag; value: boolean }
  | { type: 'skill.update'; skillKey: string; fields: GuiEditableFields }
  | { type: 'skill.delete'; skillKey: string }
  | { type: 'talent.update'; talentKey: string; fields: GuiEditableFields }
  | { type: 'talent.delete'; talentKey: string }
  | { type: 'worldcalc.update'; section: GuiWorldCalcSection; itemKey: string; fields: GuiEditableFields }
  | { type: 'worldcalc.delete'; section: GuiWorldCalcSection; itemKey: string }
  | { type: 'realestate.update'; section: GuiRealEstateSection; fields: GuiEditableFields }
  | { type: 'realestate.clear'; section: GuiRealEstateSection }
  | { type: 'variable.set'; path: GuiPath; value: JsonValue }
  | { type: 'variable.rename'; path: GuiPath; newKey: string }
  | { type: 'variable.delete'; path: GuiPath }
  | { type: 'variable.add'; parentPath: GuiPath; key: string; value: JsonValue };

function isOwnerRef(value: unknown): value is GuiOwnerRef {
  if (!isRecord(value)) return false;
  if (value.kind === 'player') return true;
  return value.kind === 'familiar' && typeof value.id === 'string' && Boolean(value.id.trim());
}

function isImageRef(value: unknown): value is GuiImageRef {
  if (!isRecord(value) || typeof value.kind !== 'string') return false;
  if (value.kind === 'player-avatar' || value.kind === 'world-map') return true;
  return value.kind === 'familiar-avatar' && typeof value.id === 'string' && Boolean(value.id.trim());
}

function validImageUrl(value: string): boolean {
  if (!value) return true;
  if (value.length > 4096) return false;
  const lower = value.toLowerCase();
  return lower.startsWith('http://') || lower.startsWith('https://');
}

const FORBIDDEN_PATH_SEGMENTS = new Set(['__proto__', 'prototype', 'constructor']);
const PROTECTED_ROOT_KEYS = new Set([
  'World_Calc', 'World', 'Mainchar', 'Familiar', 'Narrative',
  'MVUStatMenu_DB_Ver', 'GameStarted',
]);

function assertSafeKey(key: unknown, label: string): asserts key is string {
  if (typeof key !== 'string' || !key.trim() || key.length > 256 || FORBIDDEN_PATH_SEGMENTS.has(key)) {
    throw new Error('GUI_VARIABLE_INVALID_' + label.toUpperCase());
  }
}

function assertGuiPath(path: unknown, allowRoot = true): asserts path is GuiPath {
  if (!Array.isArray(path) || (!allowRoot && path.length === 0) || path.length > 64) {
    throw new Error('GUI_VARIABLE_INVALID_PATH');
  }
  for (const segment of path) assertSafeKey(segment, 'path_segment');
}

function isJsonValue(value: unknown, depth = 0): value is JsonValue {
  if (depth > 64) return false;
  if (value === null || typeof value === 'string' || typeof value === 'boolean') return true;
  if (typeof value === 'number') return Number.isFinite(value);
  if (Array.isArray(value)) return value.every(child => isJsonValue(child, depth + 1));
  if (!isRecord(value)) return false;
  return Object.entries(value).every(([key, child]) =>
    !FORBIDDEN_PATH_SEGMENTS.has(key) && isJsonValue(child, depth + 1)
  );
}

function assertVariablePayload(value: unknown): asserts value is JsonValue {
  if (!isJsonValue(value)) throw new Error('GUI_VARIABLE_VALUE_NOT_JSON');
}

const LEGACY_EDIT_HIDDEN_FIELDS = new Set(['$meta', '$key', 'template', 'name']);

function assertEditableFields(value: unknown, label: string): asserts value is GuiEditableFields {
  if (!isRecord(value)) throw new Error('GUI_INTENT_INVALID_' + label.toUpperCase() + '_FIELDS');
  for (const [key, child] of Object.entries(value)) {
    assertSafeKey(key, label + '_field');
    if (LEGACY_EDIT_HIDDEN_FIELDS.has(key)) throw new Error('GUI_INTENT_PROTECTED_' + label.toUpperCase() + '_FIELD');
    assertVariablePayload(child);
  }
}

export function assertGuiIntent(value: unknown): asserts value is GuiIntent {
  if (!isRecord(value) || typeof value.type !== 'string') throw new Error('GUI_INTENT_INVALID');
  if (value.type === 'outfit.wear') {
    if (!isOwnerRef(value.owner) || typeof value.itemKey !== 'string' || !value.itemKey || typeof value.worn !== 'boolean') {
      throw new Error('GUI_INTENT_INVALID_OUTFIT_WEAR');
    }
    return;
  }
  if (value.type === 'attribute.spend') {
    if (!isOwnerRef(value.owner) || !CORE_POINT_ATTRIBUTES.includes(value.attribute as CorePointAttribute)) throw new Error('GUI_INTENT_INVALID_ATTRIBUTE_SPEND');
    return;
  }
  if (value.type === 'inventory.delete') {
    if (!isOwnerRef(value.owner) || typeof value.itemKey !== 'string' || !value.itemKey) throw new Error('GUI_INTENT_INVALID_INVENTORY_DELETE');
    return;
  }
  if (value.type === 'equipment.equip') {
    if (!isOwnerRef(value.sourceOwner) || !isOwnerRef(value.targetOwner) || typeof value.itemKey !== 'string' || !value.itemKey) {
      throw new Error('GUI_INTENT_INVALID_EQUIP');
    }
    return;
  }
  if (value.type === 'equipment.unequip') {
    if (!isOwnerRef(value.owner) || typeof value.equipmentKey !== 'string' || !value.equipmentKey) throw new Error('GUI_INTENT_INVALID_UNEQUIP');
    return;
  }
  if (value.type === 'image.set') {
    if (!isImageRef(value.target) || typeof value.value !== 'string' || !validImageUrl(value.value.trim())) {
      throw new Error('GUI_INTENT_INVALID_IMAGE');
    }
    return;
  }
  if (value.type === 'familiar.flag.set') {
    if (typeof value.familiarId !== 'string' || !value.familiarId.trim()
      || !['Is_present', 'Is_in_battle_team'].includes(String(value.field))
      || typeof value.value !== 'boolean') {
      throw new Error('GUI_INTENT_INVALID_FAMILIAR_FLAG');
    }
    return;
  }
  if (value.type === 'skill.update') {
    assertSafeKey(value.skillKey, 'skill_key');
    assertEditableFields(value.fields, 'skill');
    return;
  }
  if (value.type === 'skill.delete') {
    assertSafeKey(value.skillKey, 'skill_key');
    return;
  }
  if (value.type === 'talent.update') {
    assertSafeKey(value.talentKey, 'talent_key');
    assertEditableFields(value.fields, 'talent');
    return;
  }
  if (value.type === 'talent.delete') {
    assertSafeKey(value.talentKey, 'talent_key');
    return;
  }
  if (value.type === 'worldcalc.update') {
    if (!['Factions', 'Locations', 'Ruins', 'Events'].includes(String(value.section))) throw new Error('GUI_INTENT_INVALID_WORLDCALC_SECTION');
    assertSafeKey(value.itemKey, 'worldcalc_item_key');
    assertEditableFields(value.fields, 'worldcalc');
    return;
  }
  if (value.type === 'worldcalc.delete') {
    if (!['Factions', 'Locations', 'Ruins', 'Events'].includes(String(value.section))) throw new Error('GUI_INTENT_INVALID_WORLDCALC_SECTION');
    assertSafeKey(value.itemKey, 'worldcalc_item_key');
    return;
  }
  if (value.type === 'realestate.update') {
    if (!['Estates', 'Buildings', 'Assets'].includes(String(value.section))) throw new Error('GUI_INTENT_INVALID_REALESTATE_SECTION');
    assertEditableFields(value.fields, 'realestate');
    return;
  }
  if (value.type === 'realestate.clear') {
    if (!['Estates', 'Buildings', 'Assets'].includes(String(value.section))) throw new Error('GUI_INTENT_INVALID_REALESTATE_SECTION');
    return;
  }
  if (value.type === 'variable.set') {
    assertGuiPath(value.path, false);
    assertVariablePayload(value.value);
    return;
  }
  if (value.type === 'variable.rename') {
    assertGuiPath(value.path, false);
    assertSafeKey(value.newKey, 'new_key');
    return;
  }
  if (value.type === 'variable.delete') {
    assertGuiPath(value.path, false);
    return;
  }
  if (value.type === 'variable.add') {
    assertGuiPath(value.parentPath, true);
    assertSafeKey(value.key, 'key');
    assertVariablePayload(value.value);
    return;
  }
  throw new Error('GUI_INTENT_UNSUPPORTED: ' + value.type);
}

function same(a: unknown, b: unknown): boolean {
  if (a === undefined || b === undefined) return a === b;
  return canonicalStringify(a) === canonicalStringify(b);
}

function ownerRecord(state: FFMVUState, owner: GuiOwnerRef): MutableRecord {
  if (owner.kind === 'player') return state.Mainchar as unknown as MutableRecord;
  const familiar = asRecord(state.Familiar)[owner.id];
  if (!isRecord(familiar)) throw new Error('GUI_OWNER_NOT_FOUND: familiar ' + owner.id);
  return familiar;
}

function requireCollection(owner: MutableRecord, key: string, create = false): MutableRecord {
  if (isRecord(owner[key])) return owner[key] as MutableRecord;
  if (!create) throw new Error('GUI_COLLECTION_NOT_FOUND: ' + key);
  owner[key] = {};
  return owner[key] as MutableRecord;
}

function setScalarPreservingTuple(owner: MutableRecord, key: string, value: string | boolean): void {
  const current = owner[key];
  if (Array.isArray(current) && current.length >= 2 && typeof current[1] === 'string') current[0] = value;
  else owner[key] = value;
}

function imageSet(state: FFMVUState, intent: Extract<GuiIntent, { type: 'image.set' }>): void {
  const value = intent.value.trim();
  if (!validImageUrl(value)) throw new Error('GUI_IMAGE_URL_INVALID');
  if (intent.target.kind === 'player-avatar') {
    setScalarPreservingTuple(state.Mainchar as unknown as MutableRecord, 'Image', value);
    return;
  }
  if (intent.target.kind === 'world-map') {
    setScalarPreservingTuple(state.World as unknown as MutableRecord, 'MapImage', value);
    return;
  }
  const familiar = ownerRecord(state, { kind: 'familiar', id: intent.target.id });
  setScalarPreservingTuple(familiar, 'Image', value);
}

function familiarFlagSet(state: FFMVUState, intent: Extract<GuiIntent, { type: 'familiar.flag.set' }>): void {
  const familiar = ownerRecord(state, { kind: 'familiar', id: intent.familiarId });
  setScalarPreservingTuple(familiar, intent.field, intent.value);
  // 1.9: being here means having a line in Scene.Focus.
  if (intent.field === 'Is_present') {
    const scene = state.Narrative.Scene as unknown as MutableRecord;
    const focus = isRecord(scene.Focus) ? scene.Focus : {};
    if (intent.value && !(intent.familiarId in focus)) focus[intent.familiarId] = '';
    if (!intent.value) delete focus[intent.familiarId];
    scene.Focus = focus;
  }
}

function wearOutfit(state: FFMVUState, intent: Extract<GuiIntent, { type: 'outfit.wear' }>): void {
  const item = asRecord(ownerRecord(state, intent.owner).Outfit)[intent.itemKey];
  if (!isRecord(item)) throw new Error('GUI_OUTFIT_ITEM_NOT_FOUND: ' + intent.itemKey);
  item.Worn = intent.worn;
}

function inventoryDelete(state: FFMVUState, intent: Extract<GuiIntent, { type: 'inventory.delete' }>): void {
  const inventory = requireCollection(ownerRecord(state, intent.owner), 'Inventory', false);
  if (!Object.prototype.hasOwnProperty.call(inventory, intent.itemKey)) {
    throw new Error('GUI_INVENTORY_ITEM_NOT_FOUND: ' + intent.itemKey);
  }
  delete inventory[intent.itemKey];
}

function mergeExistingEditableFields(current: MutableRecord, fields: GuiEditableFields, label: string): void {
  for (const [key, value] of Object.entries(fields)) {
    if (LEGACY_EDIT_HIDDEN_FIELDS.has(key)) throw new Error('GUI_' + label + '_FIELD_PROTECTED: ' + key);
    if (!Object.prototype.hasOwnProperty.call(current, key)) throw new Error('GUI_' + label + '_FIELD_NOT_FOUND: ' + key);
    current[key] = clone(value);
  }
}

function updateMaincharEditableEntry(
  state: FFMVUState,
  collectionKey: 'Skills' | 'Talents',
  itemKey: string,
  fields: GuiEditableFields,
): void {
  const collection = requireCollection(state.Mainchar as unknown as MutableRecord, collectionKey, false);
  const current = collection[itemKey];
  if (!isRecord(current)) throw new Error('GUI_' + collectionKey.toUpperCase() + '_ITEM_NOT_EDITABLE: ' + itemKey);
  mergeExistingEditableFields(current, fields, collectionKey.toUpperCase());
}

function deleteMaincharEditableEntry(
  state: FFMVUState,
  collectionKey: 'Skills' | 'Talents',
  itemKey: string,
): void {
  const collection = requireCollection(state.Mainchar as unknown as MutableRecord, collectionKey, false);
  if (!Object.prototype.hasOwnProperty.call(collection, itemKey)) {
    throw new Error('GUI_' + collectionKey.toUpperCase() + '_ITEM_NOT_FOUND: ' + itemKey);
  }
  delete collection[itemKey];
}

function talentCollection(state: FFMVUState, key: string): 'Skills' | 'Talents' {
  const talents = (state.Mainchar as unknown as MutableRecord).Talents;
  return isRecord(talents) && Object.prototype.hasOwnProperty.call(talents, key) ? 'Talents' : 'Skills';
}

function worldCalcCollection(state: FFMVUState, section: GuiWorldCalcSection): MutableRecord {
  // 1.9: a ruin is a location with Ruin: true.
  const collection = asRecord((state.World_Calc as unknown as MutableRecord)[section === 'Ruins' ? 'Locations' : section]);
  if (!isRecord(collection)) throw new Error('GUI_WORLDCALC_COLLECTION_NOT_FOUND: ' + section);
  return collection;
}

function worldCalcUpdate(state: FFMVUState, intent: Extract<GuiIntent, { type: 'worldcalc.update' }>): void {
  const collection = worldCalcCollection(state, intent.section);
  const current = collection[intent.itemKey];
  if (!isRecord(current)) throw new Error('GUI_WORLDCALC_ITEM_NOT_EDITABLE: ' + intent.section + '/' + intent.itemKey);
  mergeExistingEditableFields(current, intent.fields, 'WORLDCALC');
}

function worldCalcDelete(state: FFMVUState, intent: Extract<GuiIntent, { type: 'worldcalc.delete' }>): void {
  const collection = worldCalcCollection(state, intent.section);
  if (!Object.prototype.hasOwnProperty.call(collection, intent.itemKey)) {
    throw new Error('GUI_WORLDCALC_ITEM_NOT_FOUND: ' + intent.section + '/' + intent.itemKey);
  }
  delete collection[intent.itemKey];
}

function realEstateSection(state: FFMVUState, section: GuiRealEstateSection): MutableRecord {
  const realEstate = requireCollection(state.Mainchar as unknown as MutableRecord, 'Real_estate', false);
  return requireCollection(realEstate, section, false);
}

function realEstateUpdate(state: FFMVUState, intent: Extract<GuiIntent, { type: 'realestate.update' }>): void {
  const section = realEstateSection(state, intent.section);
  mergeExistingEditableFields(section, intent.fields, 'REALESTATE');
}

function realEstateClear(state: FFMVUState, intent: Extract<GuiIntent, { type: 'realestate.clear' }>): void {
  const realEstate = requireCollection(state.Mainchar as unknown as MutableRecord, 'Real_estate', false);
  if (!isRecord(realEstate[intent.section])) throw new Error('GUI_REALESTATE_SECTION_NOT_FOUND: ' + intent.section);
  realEstate[intent.section] = {};
}

function pathParent(root: unknown, path: GuiPath): { parent: MutableRecord | unknown[]; key: string } {
  if (!path.length) throw new Error('GUI_VARIABLE_ROOT_MUTATION_FORBIDDEN');
  let current: unknown = root;
  for (const segment of path.slice(0, -1)) {
    if (Array.isArray(current)) {
      const index = Number(segment);
      if (!Number.isInteger(index) || index < 0 || index >= current.length) throw new Error('GUI_VARIABLE_PATH_NOT_FOUND');
      current = current[index];
      continue;
    }
    if (!isRecord(current) || !Object.prototype.hasOwnProperty.call(current, segment)) throw new Error('GUI_VARIABLE_PATH_NOT_FOUND');
    current = current[segment];
  }
  if (!isRecord(current) && !Array.isArray(current)) throw new Error('GUI_VARIABLE_PARENT_NOT_CONTAINER');
  return { parent: current as MutableRecord | unknown[], key: path[path.length - 1] };
}

function hasContainerKey(parent: MutableRecord | unknown[], key: string): boolean {
  if (Array.isArray(parent)) {
    const index = Number(key);
    return Number.isInteger(index) && index >= 0 && index < parent.length;
  }
  return Object.prototype.hasOwnProperty.call(parent, key);
}

function protectedRootMutation(path: GuiPath): boolean {
  return path.length === 1 && PROTECTED_ROOT_KEYS.has(path[0]);
}

function assertVariablePathNotCoupled(path: GuiPath): void {
  if (isGuiVariableCoupledDomainPath(path)) throw new Error('GUI_VARIABLE_COUPLED_DOMAIN');
}

function variableSet(state: FFMVUState, intent: Extract<GuiIntent, { type: 'variable.set' }>): void {
  if (protectedRootMutation(intent.path)) throw new Error('GUI_VARIABLE_PROTECTED_ROOT');
  assertVariablePathNotCoupled(intent.path);
  const { parent, key } = pathParent(state, intent.path);
  if (!hasContainerKey(parent, key)) throw new Error('GUI_VARIABLE_PATH_NOT_FOUND');
  if (Array.isArray(parent)) {
    const index = Number(key);
    if (!Number.isInteger(index)) throw new Error('GUI_VARIABLE_ARRAY_INDEX_INVALID');
    parent[index] = clone(intent.value);
  } else {
    parent[key] = clone(intent.value);
  }
}

function variableRename(state: FFMVUState, intent: Extract<GuiIntent, { type: 'variable.rename' }>): void {
  if (protectedRootMutation(intent.path)) throw new Error('GUI_VARIABLE_PROTECTED_ROOT');
  assertVariablePathNotCoupled(intent.path);
  if (!isGuiVariableDynamicCollectionPath(intent.path.slice(0, -1))) throw new Error('GUI_VARIABLE_STRUCTURAL_KEY');
  const { parent, key } = pathParent(state, intent.path);
  if (Array.isArray(parent)) throw new Error('GUI_VARIABLE_RENAME_ARRAY_UNSUPPORTED');
  if (!Object.prototype.hasOwnProperty.call(parent, key)) throw new Error('GUI_VARIABLE_PATH_NOT_FOUND');
  if (key === intent.newKey) throw new Error('GUI_INTENT_NO_CHANGE');
  if (Object.prototype.hasOwnProperty.call(parent, intent.newKey)) throw new Error('GUI_VARIABLE_KEY_EXISTS');
  parent[intent.newKey] = parent[key];
  delete parent[key];
}

function variableDelete(state: FFMVUState, intent: Extract<GuiIntent, { type: 'variable.delete' }>): void {
  if (protectedRootMutation(intent.path)) throw new Error('GUI_VARIABLE_PROTECTED_ROOT');
  assertVariablePathNotCoupled(intent.path);
  if (!isGuiVariableDynamicCollectionPath(intent.path.slice(0, -1))) throw new Error('GUI_VARIABLE_STRUCTURAL_KEY');
  const { parent, key } = pathParent(state, intent.path);
  if (!hasContainerKey(parent, key)) throw new Error('GUI_VARIABLE_PATH_NOT_FOUND');
  if (Array.isArray(parent)) {
    const index = Number(key);
    if (!Number.isInteger(index)) throw new Error('GUI_VARIABLE_ARRAY_INDEX_INVALID');
    parent.splice(index, 1);
  } else {
    delete parent[key];
  }
}

function variableAdd(state: FFMVUState, intent: Extract<GuiIntent, { type: 'variable.add' }>): void {
  assertVariablePathNotCoupled(intent.parentPath);
  if (!isGuiVariableDynamicCollectionPath(intent.parentPath)) throw new Error('GUI_VARIABLE_STRUCTURAL_CONTAINER');
  let parent: unknown = state;
  for (const segment of intent.parentPath) {
    if (Array.isArray(parent)) {
      const index = Number(segment);
      if (!Number.isInteger(index) || index < 0 || index >= parent.length) throw new Error('GUI_VARIABLE_PATH_NOT_FOUND');
      parent = parent[index];
      continue;
    }
    if (!isRecord(parent) || !Object.prototype.hasOwnProperty.call(parent, segment)) throw new Error('GUI_VARIABLE_PATH_NOT_FOUND');
    parent = parent[segment];
  }
  if (!isRecord(parent)) throw new Error('GUI_VARIABLE_ADD_PARENT_NOT_OBJECT');
  if (Object.prototype.hasOwnProperty.call(parent, intent.key)) throw new Error('GUI_VARIABLE_KEY_EXISTS');
  parent[intent.key] = clone(intent.value);
}

export function applyGuiIntent(input: FFMVUState, intent: GuiIntent): FFMVUState {
  if (intent.type === 'equipment.equip' || intent.type === 'equipment.unequip') return applyEquipmentIntent(input, intent);
  const state = clone(input);
  if (intent.type === 'outfit.wear') wearOutfit(state, intent);
  else if (intent.type === 'attribute.spend') spendCorePoint(ownerRecord(state, intent.owner), intent.attribute);
  else if (intent.type === 'inventory.delete') inventoryDelete(state, intent);
  else if (intent.type === 'image.set') imageSet(state, intent);
  else if (intent.type === 'familiar.flag.set') familiarFlagSet(state, intent);
  else if (intent.type === 'skill.update') updateMaincharEditableEntry(state, 'Skills', intent.skillKey, intent.fields);
  else if (intent.type === 'skill.delete') deleteMaincharEditableEntry(state, 'Skills', intent.skillKey);
  // 1.9: talents are skills with Passive: true; a chat still on an older schema keeps its Talents.
  else if (intent.type === 'talent.update') updateMaincharEditableEntry(state, talentCollection(state, intent.talentKey), intent.talentKey, intent.fields);
  else if (intent.type === 'talent.delete') deleteMaincharEditableEntry(state, talentCollection(state, intent.talentKey), intent.talentKey);
  else if (intent.type === 'worldcalc.update') worldCalcUpdate(state, intent);
  else if (intent.type === 'worldcalc.delete') worldCalcDelete(state, intent);
  else if (intent.type === 'realestate.update') realEstateUpdate(state, intent);
  else if (intent.type === 'realestate.clear') realEstateClear(state, intent);
  else if (intent.type === 'variable.set') variableSet(state, intent);
  else if (intent.type === 'variable.rename') variableRename(state, intent);
  else if (intent.type === 'variable.delete') variableDelete(state, intent);
  else if (intent.type === 'variable.add') variableAdd(state, intent);
  else {
    const neverIntent: never = intent;
    throw new Error('GUI_INTENT_UNSUPPORTED: ' + JSON.stringify(neverIntent));
  }
  return state;
}

function escapePointerToken(value: string): string {
  return value.replace(/~/g, '~0').replace(/\//g, '~1');
}

function diffValue(before: unknown, after: unknown, path: string, out: JsonPatchOperation[]): void {
  if (same(before, after)) return;
  if (before === undefined) {
    out.push({ op: 'add', path, value: clone(after) });
    return;
  }
  if (after === undefined) {
    out.push({ op: 'remove', path });
    return;
  }
  if (isRecord(before) && isRecord(after)) {
    const beforeKeys = Object.keys(before);
    const afterKeys = Object.keys(after);
    for (const key of beforeKeys) {
      if (!Object.prototype.hasOwnProperty.call(after, key)) {
        out.push({ op: 'remove', path: path + '/' + escapePointerToken(key) });
      }
    }
    for (const key of afterKeys) {
      const childPath = path + '/' + escapePointerToken(key);
      if (!Object.prototype.hasOwnProperty.call(before, key)) out.push({ op: 'add', path: childPath, value: clone(after[key]) });
      else diffValue(before[key], after[key], childPath, out);
    }
    return;
  }
  out.push({ op: 'replace', path, value: clone(after) });
}

/** Generic deterministic deep diff used by both GUI intents and migration preflight. */
export function buildStatePatch(before: unknown, after: unknown): JsonPatchOperation[] {
  const out: JsonPatchOperation[] = [];
  diffValue(before, after, '', out);
  return out;
}

export function buildGuiIntentPatch(before: FFMVUState, after: FFMVUState): JsonPatchOperation[] {
  return buildStatePatch(before, after);
}
