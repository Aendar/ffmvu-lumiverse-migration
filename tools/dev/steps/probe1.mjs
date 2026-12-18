import { assertModelPatchAuthorization, buildModelPatchAuthorizationView } from '/home/claude/aendar/ffmvu-lumiverse-migration/dist/src/shared/patch-policy.js';
import { buildPromptView } from '/home/claude/aendar/ffmvu-lumiverse-migration/dist/src/shared/projection.js';
import fs from 'node:fs';
const snap = JSON.parse(fs.readFileSync('/home/claude/packet/FFMVU_v046_Migration_Packet/state/FFMVU_Portable_Snapshot_turn_7_Clean_Scene_v2.json','utf8'));
const { state, view } = buildPromptView(snap.state);
const auth = buildModelPatchAuthorizationView(view);
const tryIt = (name, ops) => { try { assertModelPatchAuthorization(state, ops, auth); console.log('OK  ', name); } catch (e) { console.log('DENY', name, '→', String(e.message).slice(0,140)); } };
tryIt('create NPC only', [
  { op:'add', path:'/Narrative/NPCs/npc_0002', value:{ ID:'npc_0002', DisplayName:'Страж' } },
  { op:'replace', path:'/Narrative/NextNpcId', value:3 }]);
tryIt('create NPC + set field', [
  { op:'add', path:'/Narrative/NPCs/npc_0002', value:{ ID:'npc_0002', DisplayName:'Страж' } },
  { op:'add', path:'/Narrative/NPCs/npc_0002/Location', value:'двор' },
  { op:'replace', path:'/Narrative/NextNpcId', value:3 }]);
tryIt('new GM note + edit', [
  { op:'add', path:'/Narrative/GM_Notes/Active/note_x', value:{ Subject:'x' } },
  { op:'replace', path:'/Narrative/GM_Notes/Active/note_x/Status', value:'active' }]);
const s = JSON.stringify(view); console.log('MODEL_STATE chars', s.length);
