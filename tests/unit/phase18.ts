import { MemoryJsonStorage } from '../../src/persistence/storage-port.js';
import { StateService } from '../../src/service/state-service.js';
import { flattenOutfit, translateOutfitOperations } from '../../src/shared/domain/outfit.js';
import { applyJsonPatch, type JsonPatchOperation } from '../../src/shared/json-patch.js';
import { buildModelPatchAuthorizationView } from '../../src/shared/patch-policy.js';
import { createProjectionRegistry } from '../../src/shared/projection-registry.js';
import { createReducerRegistry } from '../../src/shared/reducer-registry.js';
import { computeRecentChanges } from '../../src/shared/recent-changes.js';
import { createDefaultState } from '../../src/shared/state-defaults.js';
import { normalizeState, normalizeStateV170 } from '../../src/shared/state-normalize.js';
import { validateState } from '../../src/shared/state-validate.js';
import { V170_PROJECTION_VERSION, V170_REDUCER_VERSION, type FFMVUState } from '../../src/shared/state-schema.js';

// Clothes: a garment is described once, then only Worn changes (State is retired since 28.12.2026).

let passed = 0;
function assert(value: unknown, message: string): asserts value {
  if (!value) throw new Error('ASSERT: ' + message);
  passed += 1;
}
function equal(actual: unknown, expected: unknown, message: string): void {
  assert(JSON.stringify(actual) === JSON.stringify(expected), `${message}; actual=${JSON.stringify(actual)} expected=${JSON.stringify(expected)}`);
}

// ─── The ten fields of 1.7 become four or five ───
const old = (fields: Record<string, unknown>) => ({ Type: 'Clothing', Slot: 'Legs', Layer: 'Base', Placement: '', Color: '', Material: '', Appearance: '', Condition: '', Arrangement: '', ...fields });
equal(flattenOutfit({ Initialized: true, Worn: { stockings: old({ Name: 'Чулки до бедра', Color: 'Тёмно-оливковые', Material: 'гладкий трикотаж', Appearance: 'плотная кромка', Condition: 'целые', Arrangement: 'подтянуты' }) }, Wardrobe: {} }),
  { stockings: { Name: 'Чулки до бедра (Тёмно-оливковые)', Slot: 'Legs', Look: 'гладкий трикотаж; плотная кромка', Worn: true } }, 'colour joins the name, empty and fine fields disappear');
const migrated = flattenOutfit({
  Worn: {
    skirt: old({ Name: 'Тёмно-зелёная юбка', Color: 'тёмно-зелёный', Condition: 'запачкана у подола, целая', Arrangement: 'вздёрнута до бедра' }),
    briefs: old({ Name: 'Панталоны (Короткие)', Layer: 'Underwear', Color: 'Белые' }),
    ribbon: old({ Name: 'Лента', Slot: 'Neck', Layer: 'Base', Placement: 'Шея', Material: 'шёлк' }),
    empty: {},
  },
  Wardrobe: { skirt: old({ Name: 'Тёмно-зелёная юбка', Color: 'тёмно-зелёный' }), cloak: old({ Name: 'Плащ', Slot: 'Torso', Layer: 'Outerwear', Condition: 'intact' }) },
});
equal(migrated.skirt, { Name: 'Тёмно-зелёная юбка', Slot: 'Legs', Look: '', State: 'запачкана у подола', Worn: true }, 'a colour already in the name is not repeated and only a lasting state survives');
equal(migrated.briefs, { Name: 'Панталоны (Короткие, Белые)', Slot: 'Underwear', Look: '', Worn: true }, 'underwear is a place of its own');
equal(migrated.ribbon, { Name: 'Лента', Slot: 'Extra', Look: 'Шея; шёлк', Worn: true }, 'an unusual place stays in the description');
equal(migrated.cloak, { Name: 'Плащ', Slot: 'Outerwear', Look: '', Worn: false }, 'stored clothes are simply not worn');
equal(Object.keys(migrated), ['skirt', 'briefs', 'ribbon', 'cloak'], 'a garment left in both old buckets is one garment, an empty shell is none');
equal(flattenOutfit(migrated), migrated, 'the flat record is stable');
equal(flattenOutfit({ a: { Name: 'Рубаха', Slot: 'torso', Look: 'лён', State: '', Worn: 'false', Arrangement: 'расстёгнута', Qty: 1 }, b: 'Шарф' }),
  { a: { Name: 'Рубаха', Slot: 'Torso', Look: 'лён', Worn: false }, b: { Name: 'Шарф', Slot: 'Extra', Look: '', Worn: true } }, 'extra fields and an empty State never stay in the state');

// ─── 1.7 stays readable as it was and upgrades on its own ───
const legacyInput = createDefaultState() as unknown as Record<string, any>;
legacyInput.Mainchar.Outfit = { Initialized: true, Worn: { shirt: old({ Name: 'Рубаха', Slot: 'Torso', Color: 'серая', Arrangement: 'заправлена' }) }, Wardrobe: {} };
const frozen = normalizeStateV170(legacyInput) as unknown as Record<string, any>;
assert(frozen.MVUStatMenu_DB_Ver === 'FFMVU-1.7.0' && frozen.Mainchar.Outfit.Worn.shirt.Arrangement === 'заправлена', 'the frozen 1.7 reducer keeps the old shape');
const upgraded = normalizeState(frozen);
assert(validateState(upgraded).length === 0 && upgraded.Mainchar.Outfit.shirt.Name === 'Рубаха (серая)', 'the same state in 1.8 is flat and valid');
assert(computeRecentChanges(frozen as unknown as FFMVUState, upgraded) === null, 'the upgrade itself is not reported to the model as a change of clothes');

const service = new StateService(new MemoryJsonStorage(), createReducerRegistry(), createProjectionRegistry());
const oldScope = { userId: 'u', chatId: 'old' };
const oldHead = await service.createGenesis(oldScope, { state: frozen, reducerVersion: V170_REDUCER_VERSION, projectionVersion: V170_PROJECTION_VERSION });
const moved = await service.autoMigrateLegacyState(oldScope, { parentNodeId: oldHead.nodeId, expectedParentStateHash: oldHead.stateHash, anchor: { lineageAnchorId: 'root' }, requestId: 'up' });
equal(moved.state.Mainchar.Outfit, upgraded.Mainchar.Outfit, 'a 1.7 chat is upgraded through the journal');
assert((await service.materializer.materialize(oldScope, oldHead.nodeId)).stateHash === oldHead.stateHash, 'and its old commits still replay');

// ─── A turn of the model ───
const opening = createDefaultState();
opening.Mainchar.Outfit = {
  skirt: { Name: 'Юбка до колена (Тёмно-зелёная)', Slot: 'Legs', Look: 'саржа; разрез сбоку', Worn: true },
  boots: { Name: 'Сапоги (Чёрные)', Slot: 'Feet', Look: 'телячья кожа', State: 'в грязи', Worn: true },
};
let chats = 0;
async function play(patch: JsonPatchOperation[], state: FFMVUState = opening): Promise<FFMVUState> {
  const scope = { userId: 'u', chatId: 'play' + (++chats) };
  const base = await service.createGenesis(scope, { state });
  const projection = await service.getProjectionForNode(scope, base.nodeId);
  const result = await service.finalizeModelAttempt(scope, {
    expectedParentNodeId: base.nodeId, expectedParentStateHash: base.stateHash, patch,
    authorization: buildModelPatchAuthorizationView(projection.view), projectionVersion: projection.projectionVersion, promptProtocolVersion: projection.promptProtocolVersion,
    anchor: { variantId: 'v', attemptId: 'a', lineageAnchorId: 'v' }, requestId: 'r' + chats,
  });
  return result.state;
}
let after = await play([{ op: 'replace', path: '/Mainchar/Outfit/skirt/Worn', value: false }]);
equal(after.Mainchar.Outfit.skirt, { ...opening.Mainchar.Outfit.skirt, Worn: false }, 'undressing is one field and nothing else moves');
assert(!('State' in after.Mainchar.Outfit.boots), 'a turn erases a State left from before (it is retired)');
after = await play([{ op: 'replace', path: '/Mainchar/Outfit/skirt/State', value: 'порвана по шву' }, { op: 'remove', path: '/Mainchar/Outfit/boots/State' }, { op: 'replace', path: '/World/Weather/0', value: 'Ветер' }]);
assert(!('State' in after.Mainchar.Outfit.skirt) && !('State' in after.Mainchar.Outfit.boots) && after.World.Weather[0] === 'Ветер', 'writes to State are dropped and sink nothing');
after = await play([{ op: 'add', path: '/Mainchar/Outfit/cloak', value: { Name: 'Плащ', Slot: 'Outerwear', Look: 'шерсть', State: 'мокрый', Worn: true } }, { op: 'remove', path: '/Mainchar/Outfit/skirt' }]);
equal(after.Mainchar.Outfit, { boots: { Name: 'Сапоги (Чёрные)', Slot: 'Feet', Look: 'телячья кожа', Worn: true }, cloak: { Name: 'Плащ', Slot: 'Outerwear', Look: 'шерсть', Worn: true } }, 'a new garment comes without State, a lost one is removed');

// ─── A preset that still speaks 1.7 ───
after = await play([
  { op: 'replace', path: '/Mainchar/Outfit/Initialized', value: true },
  { op: 'add', path: '/Mainchar/Outfit/Wardrobe/skirt', value: old({ Name: 'Юбка до колена', Color: 'Тёмно-зелёная', Condition: 'мокрая', Arrangement: 'снята' }) },
  { op: 'remove', path: '/Mainchar/Outfit/Worn/skirt' },
  { op: 'replace', path: '/Mainchar/Outfit/Worn/boots/Condition', value: 'чистые' },
  { op: 'replace', path: '/Mainchar/Outfit/Worn/boots/Arrangement', value: 'зашнурованы' },
  { op: 'remove', path: '/Mainchar/Outfit/Worn/ghost' },
  { op: 'replace', path: '/World/Weather/0', value: 'Дождь' },
]);
equal(after.Mainchar.Outfit, {
  skirt: { Name: 'Юбка до колена (Тёмно-зелёная)', Slot: 'Legs', Look: '', Worn: false },
  boots: { Name: 'Сапоги (Чёрные)', Slot: 'Feet', Look: 'телячья кожа', Worn: true },
}, 'old two-bucket moves land on the flat record');
assert(after.World.Weather[0] === 'Дождь', 'and never sink the rest of the turn');
const reversed = translateOutfitOperations(opening, [{ op: 'remove', path: '/Mainchar/Outfit/Worn/skirt' }, { op: 'add', path: '/Mainchar/Outfit/Wardrobe/skirt', value: old({ Name: 'Юбка' }) }]);
assert(normalizeState(applyJsonPatch(opening, reversed)).Mainchar.Outfit.skirt.Worn === false, 'remove-then-add works as well');
const untouched: JsonPatchOperation[] = [{ op: 'replace', path: '/World/Weather/0', value: 'Снег' }, { op: 'add', path: '/Mainchar/Inventory/rope', value: { Name: 'Верёвка' } }];
equal(translateOutfitOperations(opening, untouched), untouched, 'everything that is not clothes passes through');

// ─── What the model is told about changes made on the panel ───
const undressed = structuredClone(opening); undressed.Mainchar.Outfit.skirt.Worn = false; undressed.Mainchar.Outfit.boots.State = 'в крови';
const told = computeRecentChanges(opening, undressed)?.Outfit?.player as Record<string, any>;
assert(told.removed[0].id === 'skirt' && told.changed[0].toState === 'в крови', 'taking off and a new state are both reported');

console.log(`phase18 outfit checks passed: ${passed}`);
