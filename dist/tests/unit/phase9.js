import { createDefaultState } from '../../src/shared/state-defaults.js';
import { familiarDisplayName, statusCoreBudget, statusHphOverview, statusItems, statusLegacyDeletePath, statusOwnerById, statusOwners, statusPath, statusText, } from '../../src/lumi/statusmenu-model.js';
import { hasRetiredStateFields, isStatePathHiddenFromUi } from '../../src/lumi/variables-editor.js';
let passed = 0;
function assert(value, message) {
    if (!value)
        throw new Error('ASSERT: ' + message);
    passed += 1;
}
function main() {
    const state = createDefaultState();
    state.Mainchar.Name[0] = 'Андар';
    state.Familiar.evelyn = {
        Name: ['Эвелин', 'Name'],
        Inventory: { dagger: { Name: 'Кинжал', Type: 'Weapon', Slot: 'Hand', Qty: 1 } },
        Equipment: {},
        Outfit: { Initialized: true, Worn: {}, Wardrobe: {} },
    };
    const owners = statusOwners(state);
    assert(owners.length === 2 && owners[0].id === 'player' && owners[1].id === 'familiar:evelyn', 'StatusMenu owner model includes player then familiars');
    assert(statusOwnerById(state, 'familiar:evelyn').ref.kind === 'familiar', 'owner selector resolves stable familiar ref');
    assert(familiarDisplayName(state.Familiar.evelyn, 'evelyn') === 'Эвелин', 'Familiar label prefers the Name tuple');
    assert(familiarDisplayName({ ID: 'npc_0001', DisplayName: 'Мира Тест' }, 'npc_0001') === 'Мира Тест', 'promoted NPC Familiar is labelled by DisplayName');
    assert(familiarDisplayName({ Name: ['???', 'Name'], DisplayName: 'Мира Тест' }, 'npc_0001') === 'Мира Тест', 'unknown Name placeholder does not hide DisplayName');
    assert(familiarDisplayName({ Name: ['', 'Name'] }, 'npc_0001') === 'npc_0001', 'nameless Familiar falls back to its id');
    assert(JSON.stringify(statusLegacyDeletePath({ kind: 'player' }, 'Quests', 'quest_1')) === JSON.stringify(['Mainchar', 'Quests', 'quest_1']), 'legacy player Quest delete maps to exact Variables path');
    assert(JSON.stringify(statusLegacyDeletePath({ kind: 'familiar', id: 'evelyn' }, 'Buffs', 'Blessing')) === JSON.stringify(['Familiar', 'evelyn', 'Buffs', 'Blessing']), 'legacy Familiar Buff delete maps through stable familiar id');
    assert(statusLegacyDeletePath({ kind: 'player' }, 'Inventory', 'sword') === null, 'legacy generic delete mapping cannot bypass dedicated inventory semantics');
    assert(statusLegacyDeletePath({ kind: 'player' }, 'Equipment', 'sword') === null, 'legacy generic delete mapping cannot bypass equipment reversal semantics');
    state.Mainchar.Inventory.sword = { Name: 'Меч', Type: 'Weapon', Slot: 'Hand', Qty: 2 };
    state.Mainchar.Inventory.apple = { Name: 'Яблоко', Type: 'Food', Qty: 3 };
    const items = statusItems(state.Mainchar.Inventory);
    assert(items.find(item => item.key === 'sword')?.equippable === true, 'equipment-like inventory item is actionable');
    assert(items.find(item => item.key === 'apple')?.equippable === false, 'ordinary inventory item stays non-equippable');
    state.Narrative.Scene.HPH = {
        player: {
            Physiology: { Bladder: 4, Arousal: 6, ErectionLevel: 8, SemenMl: 11, SemenCapacityMl: 20 },
            Penis: { LengthCm: 19, GirthCm: 14 },
        },
    };
    const hph = statusHphOverview(state);
    assert(hph?.bladder === 4 && hph?.erection === 8 && hph?.semenMl === 11, 'Overview reads canonical HPH physiology paths');
    assert(hph?.lengthCm === 19 && hph?.girthCm === 14, 'Overview reads canonical HPH penis dimensions');
    const budget = statusCoreBudget({ str: 15, agi: 15, con: 15, int: 15, wis: 15 });
    assert(budget.spent === 50 && budget.remaining === 0 && budget.valid, 'GameStart five-stat budget matches v1.4');
    assert(statusCoreBudget({ str: 16, agi: 15, con: 15, int: 15, wis: 15 }).valid === false, 'GameStart budget rejects >50 spent points');
    assert(statusText(['08:00', 'Time']) === '08:00', 'StatusMenu display unwraps labeled tuples');
    assert(statusPath(state, 'Narrative.Scene.HPH.player.Physiology.Arousal') === 6, 'StatusMenu state path reader is deterministic');
    assert(isStatePathHiddenFromUi(['Mainchar', 'Mental_state']), 'Variables UI hides retired player Mental_state');
    assert(isStatePathHiddenFromUi(['Narrative', 'Chekhov']), 'Variables UI hides retired Chekhov domain');
    assert(isStatePathHiddenFromUi(['Narrative', 'NPCs', 'npc_0001', 'CurrentThought']), 'Variables UI hides legacy NPC thought field');
    assert(isStatePathHiddenFromUi(['Familiar', 'evelyn', 'Mental_state']), 'Variables UI hides legacy familiar mental field');
    assert(!isStatePathHiddenFromUi(['Narrative', 'Scene']), 'Variables UI keeps operational Scene state visible');
    assert(!isStatePathHiddenFromUi(['Narrative', 'WorldSim', 'Pressures']), 'Variables UI keeps WorldSim pressure state visible');
    assert(hasRetiredStateFields({ Mainchar: { Mental_state: ['Calm', 'Mental State'] } }), 'legacy field detector flags retired state');
    assert(!hasRetiredStateFields(createDefaultState()), 'legacy field detector accepts current state');
    console.log(`phase9 native StatusMenu model tests passed: ${passed}`);
}
main();
//# sourceMappingURL=phase9.js.map