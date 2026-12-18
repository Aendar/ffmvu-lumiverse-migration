// Import a Loom preset through the UI, play one turn with it and leave the prompt in last-request.json. PRESET=<file> CHAT=<id>
import fs from 'node:fs';
import { lab } from '../lab.mjs';
export default async (p) => {
  await p.setViewportSize({ width: 1400, height: 950 });
  const L = await lab(p); const file = process.env.PRESET;
  const chat = process.env.CHAT || JSON.parse(fs.readFileSync('/home/claude/scratch/outfit.json', 'utf8')).chat;
  await p.evaluate(() => document.querySelector('button[data-tab-id="loom"]').click()); await p.waitForTimeout(1500);
  await p.locator('input[type=file][accept=".json"]').first().setInputFiles(file); await p.waitForTimeout(2500);
  console.log('тосты:', (await p.locator('[class*="toast" i]').allInnerTexts()).join(' | ').slice(0, 300));
  const r = await L.api('GET', '/presets?limit=200'); const all = (r.data ?? r.presets ?? r).map(x => ({ id: x.id, name: x.name }));
  console.log('пресеты:', JSON.stringify(all)); const mine = all.find(x => x.name === JSON.parse(fs.readFileSync(file, 'utf8')).name);
  await p.screenshot({ path: 'preset_ui.png' });
  await L.open(chat);
  console.log('ход:', await (async () => { await L.api('POST', `/chats/${chat}/messages`, { is_user: true, name: 'User', content: 'ход p1' }); return L.gen(chat, '', { preset_id: mine.id }); })());
  console.log(await L.state(chat));
};
