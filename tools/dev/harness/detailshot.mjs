// The record window in the harness, read and edited: node detailshot.mjs <state>
import { chromium } from 'playwright-core';
const s = process.argv[2] || 'long';
const b = await chromium.launch({ executablePath: '/usr/bin/google-chrome', args: ['--no-sandbox'] });
const p = await b.newPage({ viewport: { width: 1288, height: 889 } });
p.on('pageerror', e => console.log('PAGEERR', e.message));
const open = async (tab, pick) => {
  await p.goto(`http://127.0.0.1:8811/h/index.html?s=${s}&tab=${tab}&w=1276&h=877`);
  await p.waitForFunction(() => window.__done); await p.waitForTimeout(600);
  await p.locator(pick).last().click(); await p.waitForTimeout(250);
};
await open('world', '#tab-world .tk-list >> nth=0 >> .tk-entry');
await p.screenshot({ path: `detail_${s}_event.png` });
await p.getByRole('button', { name: 'Изменить' }).click(); await p.waitForTimeout(250);
await p.screenshot({ path: `detail_${s}_event_edit.png` });
await p.locator('.dt-when input').first().fill('12:30');
await p.locator('#detail-body textarea').last().fill('Новый текст события.');
await p.getByRole('button', { name: 'Сохранить' }).click(); await p.waitForTimeout(200);
console.log('event:', JSON.stringify((await p.evaluate(() => window.__intents)).at(-1)));
await open('items', '.it-gear, .it-row');
await p.getByRole('button', { name: 'Изменить' }).click(); await p.waitForTimeout(250);
await p.screenshot({ path: `detail_${s}_item_edit.png` });
const number = p.locator('.dt-number').first();
if (await number.count()) { await number.fill('много'); await p.getByRole('button', { name: 'Сохранить' }).click(); console.log('wrong number:', await p.locator('.dt-error').innerText()); await number.fill('7'); await p.getByRole('button', { name: 'Сохранить' }).click(); console.log('item:', JSON.stringify((await p.evaluate(() => window.__intents)).at(-1)).slice(0, 200)); }
await b.close();
