import fs from 'node:fs';
export default async (p) => {
  const { chatId } = JSON.parse(fs.readFileSync('/home/claude/scratch/ids.json','utf8'));
  p.on('dialog', async d => { console.log('BROWSER DIALOG', d.message().slice(0,80)); await d.accept(); });
  await p.setViewportSize({ width: 1300, height: 900 });
  await p.goto('http://127.0.0.1:7860/chat/' + chatId, { waitUntil: 'networkidle' }); await p.waitForTimeout(2000);
  await p.locator('button[title="FF + MVU StatusMenu"]').click(); await p.waitForTimeout(1500);
  await p.getByText('Items', { exact: true }).first().click(); await p.waitForTimeout(400);
  // detail modal
  await p.locator('.grid-tile').first().click(); await p.waitForTimeout(400);
  const box = await p.locator('#detail-content').boundingBox();
  console.log('detail content box:', box && [box.x, box.y, box.width, box.height].map(Math.round));
  await p.screenshot({ path: 'ov_detail.png' });
  await p.keyboard.press('Escape'); await p.waitForTimeout(300);
  console.log('detail visible after Esc:', await p.locator('#detail-modal').isVisible());
  // equip
  await p.locator('button.item-menu-btn').first().click(); await p.waitForTimeout(200);
  await p.locator('button.action-equip-btn').first().click(); await p.waitForTimeout(300);
  const ob = await p.locator('#ffmvu-equip-overlay h3').boundingBox();
  console.log('equip picker title box:', ob && [ob.x, ob.y].map(Math.round));
  await p.screenshot({ path: 'ov_equip.png' });
  await p.locator('#ffmvu-equip-overlay button', { hasText: 'Main Character' }).click();
  await p.locator('.ffsm-toast-ok').waitFor({ timeout: 8000 });
  await p.getByText('Equipments', { exact: true }).first().click(); await p.waitForTimeout(300);
  console.log('sword equipped:', await p.locator('.tab-content.active', { hasText: 'Тёмный двуручный' }).count());
  console.log('overlay leftovers:', await p.locator('dialog.ffsm-layer').count());
};
