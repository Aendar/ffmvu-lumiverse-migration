import fs from 'node:fs';
export default async (p) => {
  const { chatId } = JSON.parse(fs.readFileSync('/home/claude/scratch/ids.json','utf8'));
  p.on('dialog', async d => { console.log('BROWSER DIALOG', d.message().slice(0,80)); await d.accept(); });
  await p.setViewportSize({ width: 1300, height: 900 });
  await p.goto('http://127.0.0.1:7860/chat/' + chatId, { waitUntil: 'networkidle' }); await p.waitForTimeout(2000);
  await p.locator('button[title="FF + MVU StatusMenu"]').click(); await p.waitForTimeout(1500);
  console.log('edit buttons:', await p.locator('.img-edit-btn').evaluateAll(els => els.map(e => e.dataset.saveRoot + '.' + e.dataset.saveLeaf + ' visible=' + (e.offsetParent !== null))));
  await p.getByText('Others', { exact: true }).first().click(); await p.waitForTimeout(300);
  await p.locator('.img-edit-btn[data-save-leaf="MapImage"]').click(); await p.waitForTimeout(300);
  const ed = p.locator('#ffmvu-image-edit-overlay');
  console.log('editor visible:', await ed.isVisible(), (await ed.innerText()).replace(/\n+/g, ' / ').slice(0, 200));
  await p.keyboard.press('Escape'); await p.waitForTimeout(200);
  console.log('editor visible after Esc:', await ed.isVisible());
  if (await ed.isVisible()) { await ed.locator('button', { hasText: /Cancel|Close|×/ }).first().click().catch(() => {}); }
  await p.locator('.img-edit-btn[data-save-leaf="MapImage"]').click(); await p.waitForTimeout(300);
  await ed.locator('input[type=text]').fill('ftp://bad');
  await ed.locator('button', { hasText: 'Save URL' }).click(); await p.waitForTimeout(800);
  console.log('bad url toasts:', await p.locator('.ffsm-toast').allInnerTexts(), 'editor still open:', await ed.isVisible());
  if (await ed.isVisible()) { await ed.locator('input[type=text]').fill('https://example.com/map.png'); await ed.locator('button', { hasText: 'Save URL' }).click(); await p.waitForTimeout(1500); }
  console.log('good url toasts:', await p.locator('.ffsm-toast').allInnerTexts());
  const img = p.locator('img[data-bind-img="MapImage"]');
  console.log('map img src:', (await img.getAttribute('src')).slice(0, 60));
  await img.click(); await p.waitForTimeout(300);
  console.log('popup visible:', await p.locator('.img-popup-overlay').isVisible());
  await p.keyboard.press('Escape'); await p.waitForTimeout(200);
  console.log('popup after Esc:', await p.locator('.img-popup-overlay').count());
};
