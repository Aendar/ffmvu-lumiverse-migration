import fs from 'node:fs';
export default async (p) => {
  const { chatId } = JSON.parse(fs.readFileSync('/home/claude/scratch/ids.json','utf8'));
  p.on('dialog', d => { console.log('DIALOG', d.message().slice(0,120)); d.accept(); });
  await p.setViewportSize({ width: 1300, height: 900 });
  await p.goto('http://127.0.0.1:7860/chat/' + chatId, { waitUntil: 'networkidle' }); await p.waitForTimeout(2000);
  await p.locator('button[title="FF + MVU StatusMenu"]').click(); await p.waitForTimeout(1500);
  await p.getByText('Wardrobe', { exact: true }).first().click(); await p.waitForTimeout(400);
  await p.locator('button', { hasText: 'Снять' }).first().click();
  await p.locator('.ffsm-toast-ok').waitFor({ timeout: 10000 });
  await p.locator('.ffsm-app').screenshot({ path: 'q_toast.png' });
  await p.locator('button', { hasText: 'Надеть' }).first().click(); await p.waitForTimeout(1500);
};
