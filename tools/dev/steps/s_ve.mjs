import fs from 'node:fs';
export default async (p) => {
  const { chatId } = JSON.parse(fs.readFileSync('/home/claude/scratch/ids.json','utf8'));
  p.on('dialog', async d => { console.log('BROWSER DIALOG', d.type(), d.message().slice(0,80)); await d.accept(); });
  await p.setViewportSize({ width: 1300, height: 900 });
  await p.evaluate?.(() => {});
  await p.goto('http://127.0.0.1:7860/', { waitUntil: 'networkidle' });
  await p.evaluate(() => localStorage.setItem('ffmvu.statusmenu.panelHeight.v1', '640'));
  await p.goto('http://127.0.0.1:7860/chat/' + chatId, { waitUntil: 'networkidle' }); await p.waitForTimeout(2000);
  await p.locator('button[title="FF + MVU StatusMenu"]').click(); await p.waitForTimeout(1500);
  await p.getByText('Variables', { exact: true }).first().click(); await p.waitForTimeout(400);
  const toasts = async () => (await p.locator('.ffsm-toast').allInnerTexts()).map(t => t.replace(/\n×$/, ''));
  // search
  await p.locator('#tab-variables .ve-search').fill('Inventory'); await p.waitForTimeout(500);
  const invNode = p.locator('#tab-variables details.ve-node', { has: p.locator(':scope > summary .ve-key', { hasText: /^Inventory$/ }) }).first();
  console.log('inventory node found:', await invNode.count());
  await invNode.locator(':scope > .ve-children > button', { hasText: '+ Add entry' }).click(); await p.waitForTimeout(300);
  const modal = p.locator('#ve-modal-overlay');
  console.log('add modal:', (await modal.innerText()).replace(/\n+/g, ' / ').slice(0, 220));
  await p.screenshot({ path: 've_add.png' });
  const fields = await modal.locator('input, textarea, select').evaluateAll(els => els.map(e => e.tagName + ':' + (e.type||'') + ':' + (e.placeholder||'')));
  console.log('fields:', fields);
  await modal.locator('input').first().fill('Тест_факел');
  const sel = modal.locator('select'); if (await sel.count()) console.log('type options:', await sel.locator('option').allInnerTexts());
  await modal.locator('button', { hasText: /^(Add|Save|Create)$/ }).first().click(); await p.waitForTimeout(1200);
  console.log('after add toasts:', await toasts(), 'modal open:', await modal.count());
  console.log('new entry visible:', await p.locator('#tab-variables .ve-key', { hasText: 'Тест_факел' }).count(), '| search kept:', await p.locator('#tab-variables .ve-search').inputValue());
  // rename
  const row = p.locator('#tab-variables details.ve-node, #tab-variables .ve-leaf').filter({ has: p.locator('.ve-key', { hasText: /^Тест_факел$/ }) }).first();
  await row.locator('button', { hasText: 'Rename' }).first().click(); await p.waitForTimeout(300);
  await modal.locator('input').first().fill('Тест_факел_2'); await p.keyboard.press('Enter'); await p.waitForTimeout(1200);
  console.log('after rename toasts:', await toasts(), '| renamed visible:', await p.locator('#tab-variables .ve-key', { hasText: /^Тест_факел_2$/ }).count());
  // delete
  const row2 = p.locator('#tab-variables details.ve-node, #tab-variables .ve-leaf').filter({ has: p.locator('.ve-key', { hasText: /^Тест_факел_2$/ }) }).first();
  await row2.locator('button', { hasText: 'Delete' }).first().click(); await p.waitForTimeout(1200);
  console.log('after delete toasts:', await toasts(), '| gone:', (await p.locator('#tab-variables .ve-key', { hasText: /^Тест_факел_2$/ }).count()) === 0);
};
