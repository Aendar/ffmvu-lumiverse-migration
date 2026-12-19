import { createDefaultState } from '../../src/shared/state-defaults.js';
import { dtApply } from '../../src/lumi/statusmenu-detail.js';
import { fmRelation } from '../../src/lumi/statusmenu-familiars.js';
import { statusGarments } from '../../src/lumi/statusmenu-model.js';
import { tkWhen } from '../../src/lumi/statusmenu-tabkit.js';
import { wdPeople } from '../../src/lumi/statusmenu-world.js';

// What the panel makes of the state before any of it is drawn.

let passed = 0;
function equal(actual: unknown, expected: unknown, message: string): void {
  if (JSON.stringify(actual) !== JSON.stringify(expected)) throw new Error(`ASSERT: ${message}; actual=${JSON.stringify(actual)} expected=${JSON.stringify(expected)}`);
  passed += 1;
}

const state = createDefaultState();
state.World.Date = ['812 год от основания, 23 июня', 'Date'];
state.World.Time = ['13:40', 'Time'];
equal(tkWhen(state, '812 год от основания, 23 июня', '05:20'), 'сегодня, 05:20', 'the current date is today');
equal(tkWhen(state, '812 год от основания, 22 июня', '12:05'), '22 июня, 12:05', 'the year is not repeated');
equal(tkWhen(state, '811 год от основания, 3 мая', ''), '811 год от основания, 3 мая', 'another year stays');
equal(tkWhen(state, '', ''), '', 'no date, no words');

const event = { OccurredAt: { Date: '22 июня', Time: '11:40' }, Summary: 'Было', Places: ['брод'] };
equal(dtApply(event, [{ path: ['OccurredAt', 'Time'], value: '12:30' }, { path: ['Places'], value: ['брод', 'мост'] }]),
  { OccurredAt: { Date: '22 июня', Time: '12:30' }, Summary: 'Было', Places: ['брод', 'мост'] }, 'only edited fields change');
equal(event.OccurredAt.Time, '11:40', 'the source record is not touched');
equal(dtApply({ Summary: 'Стало' }, [{ path: ['OccurredAt', 'Time'], value: '12:30' }]), { Summary: 'Стало', OccurredAt: { Time: '12:30' } }, 'a part that is gone is created again');

const narrative = state.Narrative as unknown as Record<string, any>;
narrative.NPCs = { npc_0001: { ID: 'npc_0001', DisplayName: 'Ян' }, npc_0002: { ID: 'npc_0002', DisplayName: 'Мира' }, npc_0003: { ID: 'npc_0003', DisplayName: 'Ольга' } };
narrative.Scene = { PresentNPCs: ['npc_0003'] };
narrative.Relationships = { a: { A: 'npc_0001', B: 'npc_0003', Bond: 5 }, b: { A: 'npc_0001', B: 'player', Bond: 7 } };
(state as any).Familiar = { npc_0002: { ID: 'npc_0002', DisplayName: 'Мира' } };
equal(wdPeople(state).map(person => person.name), ['Ольга', 'Ян'], 'people in the scene come first, familiars have their own tab');
equal(fmRelation(state, ['npc_0001'])?.Bond, 7, 'the relationship with the player is found on either side');

equal(statusGarments({ a: { Name: 'Сапоги', Slot: 'Feet' }, b: { Name: 'Плащ', Slot: 'Outerwear' }, c: { Name: 'Шляпа', Slot: 'Head', Worn: true } }).map(item => item.name), ['Плащ', 'Шляпа', 'Сапоги'], 'clothes go from the outside in and from the head down');

console.log('phase20 panel checks passed: ' + passed);
