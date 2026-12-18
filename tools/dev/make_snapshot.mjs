// Build an importable portable snapshot from a bare state (harness-states/*.json).
// Usage: node make_snapshot.mjs <state.json> <out.ffmvu.json> [--familiar]
//   --familiar  promote the first NPC to a Familiar the way the model does it:
//               ID/DisplayName/Aliases from the NPC record, no Name tuple.
import fs from 'node:fs';
const repo = '/home/claude/ffmvu-lumiverse-migration/dist/src';
const { StateService } = await import(repo + '/service/state-service.js');
const { createReducerRegistry } = await import(repo + '/shared/reducer-registry.js');
const { createProjectionRegistry } = await import(repo + '/shared/projection-registry.js');
const { UserStorageJsonAdapter } = await import(repo + '/lumi/user-storage-adapter.js');

const [src, out, ...flags] = process.argv.slice(2);
const state = JSON.parse(fs.readFileSync(src, 'utf8'));
if (flags.includes('--familiar')) {
  const [id, npc] = Object.entries(state.Narrative.NPCs)[0];
  state.Familiar = { [id]: {
    ...structuredClone(npc), ID: id, Aliases: npc.Aliases ?? [],
    Race: ['Human', 'Race'], Level: [1, 'Lv'], Exp: [700, 'Exp'], Is_present: [true, 'Is_present'],
    Hp_curr: [44, 'HP'], Hp_max: [44, 'HP'], Mp_curr: [49, 'MP'], Mp_max: [49, 'MP'], Sta_curr: [30, 'ST'], Sta_max: [90, 'ST'],
    Outfit: { Initialized: true, Worn: { shirt: { Name: 'Рубаха', Slot: 'Torso', Layer: 'Base' } }, Wardrobe: {} },
    Inventory: {}, Equipment: {},
  } };
}
const files = new Map();
const strip = path => String(path).replace(/^\/+/, '');
const storage = new UserStorageJsonAdapter({
  getJson: async (path, o) => files.has(strip(path)) ? structuredClone(files.get(strip(path))) : o?.fallback,
  setJson: async (path, value) => { files.set(strip(path), structuredClone(value)); },
  list: async (prefix = '') => [...files.keys()].filter(key => key.startsWith(strip(prefix))),
  exists: async path => files.has(strip(path)), mkdir: async () => {}, delete: async path => { files.delete(strip(path)); },
}, 'dev');
const service = new StateService(storage, createReducerRegistry(), createProjectionRegistry());
const scope = { userId: 'dev', chatId: 'dev-snapshot' };
const base = await service.createGenesis(scope, { state, kind: 'genesis', provenance: { source: 'dev-snapshot' } });
fs.writeFileSync(out, JSON.stringify(await service.exportPortableSnapshot(scope, base.nodeId)));
console.log('ok', out);
