// The record window, the wardrobe and every tab on the sparse state, in a window
// like the owner's (2560x1379 at 125%). SNAP: snapshot made from sparse.json.
import fs from 'node:fs';
import { BASE } from '../lab.mjs';
export default async (p) => {
  const { charId } = JSON.parse(fs.readFileSync('/home/claude/scratch/ids.json', 'utf8'));
  const tag = BASE.slice(-4);
  p.on('dialog', d => d.accept());
  p.on('pageerror', e => console.log('PAGEERR', e.message));
  await p.setViewportSize({ width: 2048, height: 1103 });
  await p.goto(BASE + '/', { waitUntil: 'networkidle' });
  await p.evaluate(() => localStorage.setItem('ffmvu.statusmenu.panelHeight.v1', '877'));
  const chatId = await p.evaluate(async id => (await fetch('/api/v1/chats', { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ character_id: id }) }).then(r => r.json())).id, charId);
  await p.goto(BASE + '/chat/' + chatId, { waitUntil: 'networkidle' }); await p.waitForTimeout(1500);
  await p.locator('button[title="FF + MVU StatusMenu"]').click(); await p.waitForTimeout(1500);
  const arm = p.locator('.ffsm-app button', { hasText: /^Arm$/ }); if (await arm.count()) { await arm.click(); await p.waitForTimeout(1000); }
  await p.evaluate(content => {
    const dt = new DataTransfer(); dt.items.add(new File([content], 'snap.json', { type: 'application/json' }));
    for (const type of ['dragover', 'drop']) document.querySelector('.ffsm-app').dispatchEvent(new DragEvent(type, { dataTransfer: dt, bubbles: true, cancelable: true }));
  }, fs.readFileSync(process.env.SNAP || '/home/claude/scratch/snap_sparse.json', 'utf8'));
  await p.waitForTimeout(3000);
  for (const x of await p.getByRole('button', { name: 'Dismiss' }).all()) await x.click().catch(() => {});
  const tab = async name => { await p.locator('.tab-btn', { hasText: new RegExp('^' + name + '$') }).click(); await p.waitForTimeout(1100); };
  const active = () => p.locator('.tab-content.active');
  const text = async () => (await active().innerText()).replace(/\s+/g, ' ');
  const shot = async name => p.screenshot({ path: `rec_${tag}_${name}.png`, clip: await p.locator('.ffsm-app').boundingBox() });
  const ok = (what, value) => console.log(value ? 'ok  ' : 'FAIL', what);

  const size = await p.locator('.ffsm-app').boundingBox();
  ok('the panel is 1276 wide and stands over the composer', size.width === 1276);
  await tab('Overview'); await shot('overview');
  await tab('Familiars'); ok('attributes under short names are shown', /STR 8 AGI 15 CON 9 INT 15 WIS 18/.test(await text())); await shot('familiars');
  ok('a portrait given as a link is shown', await active().locator('.fm-portrait img').evaluate(e => e.offsetWidth > 100 && e.naturalWidth > 0));
  await tab('People'); await shot('people');
  await tab('World'); await active().locator('.tk-entry').first().click(); await p.waitForTimeout(300); await shot('event');
  await p.getByRole('button', { name: 'Изменить' }).click(); await p.waitForTimeout(300); await shot('event_edit');
  await p.locator('.dt-when input').first().fill('12:30'); await p.locator('#detail-body textarea').last().fill('Груз нашёлся у старого брода.');
  await p.getByRole('button', { name: 'Сохранить' }).click(); await p.waitForTimeout(1600);
  ok('the event is saved', /12:30/.test(await text()) && /у старого брода/.test(await text()));
  const worn = async () => Number(await active().locator('#outfit-worn-count').innerText());
  await tab('Wardrobe'); const before = await worn();
  await active().getByRole('button', { name: 'Снять' }).first().click(); await p.waitForTimeout(1600);
  ok('taken off', await worn() === before - 1); await shot('wardrobe');
  await tab('Attributes'); await shot('attributes'); await tab('Items'); await shot('items'); await tab('Variables'); await shot('variables');
};
