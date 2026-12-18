import fs from 'node:fs';
export default async (p) => {
  const { chatId } = JSON.parse(fs.readFileSync('/home/claude/scratch/ids.json','utf8'));
  p.on('dialog', async d => { console.log('BROWSER DIALOG', d.message().slice(0,80)); await d.accept(); });
  await p.setViewportSize({ width: 1300, height: 900 });
  await p.goto('http://127.0.0.1:7860/chat/' + chatId, { waitUntil: 'networkidle' }); await p.waitForTimeout(2000);
  await p.locator('button[title="FF + MVU StatusMenu"]').click(); await p.waitForTimeout(1500);
  await p.getByText('Equipments', { exact: true }).first().click(); await p.waitForTimeout(300);
  await p.locator('button[title="Unequip"]').first().click(); await p.locator('.ffsm-toast-ok').waitFor({ timeout: 8000 });
  await p.getByText('Items', { exact: true }).first().click(); await p.waitForTimeout(300);
  await p.locator('button.item-menu-btn').first().click(); await p.waitForTimeout(200);
  await p.locator('button.action-equip-btn').first().click();
  await p.locator('.ffsm-toast-ok').waitFor({ timeout: 8000 });
  console.log('picker shown:', await p.locator('#ffmvu-equip-overlay').count());
  await p.getByText('Equipments', { exact: true }).first().click(); await p.waitForTimeout(300);
  console.log('sword equipped directly:', await p.locator('.tab-content.active', { hasText: 'Тёмный двуручный' }).count());
};
