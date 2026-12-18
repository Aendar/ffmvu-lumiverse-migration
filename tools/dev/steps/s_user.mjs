import fs from 'node:fs';
export default async (p) => {
  const { chatId } = JSON.parse(fs.readFileSync('/home/claude/scratch/ids.json','utf8'));
  const log = (...a) => console.log(...a);
  p.on('dialog', d => { log('  DIALOG', d.type(), JSON.stringify(d.message().slice(0,160))); d.accept(); });
  await p.setViewportSize({ width: 1300, height: 900 });
  await p.goto('http://127.0.0.1:7860/chat/' + chatId, { waitUntil: 'networkidle' }); await p.waitForTimeout(2000);
  await p.locator('button[title="FF + MVU StatusMenu"]').click(); await p.waitForTimeout(1500);
  const notice = async () => (await p.locator('.ffsm-notice').allInnerTexts()).join(' | ');
  // Wardrobe: take off shirt, then check wardrobe column, then put back on
  await p.getByText('Wardrobe', { exact: true }).first().click(); await p.waitForTimeout(500);
  await p.locator('button', { hasText: 'Снять' }).first().click(); await p.waitForTimeout(2500);
  log('wardrobe after take-off: notice=', await notice(), '| buttons:', (await p.locator('#tab-wardrobe button, [id*=wardrobe] button').allInnerTexts()).slice(0,12).join(','));
  await p.locator('.ffsm-app').screenshot({ path: 'u_wardrobe.png' });
  const wear = p.locator('button', { hasText: /Надеть/ }).first();
  if (await wear.count()) { await wear.click(); await p.waitForTimeout(2500); log('after put-on notice=', await notice()); }
  // Equipment: hover titles of action buttons
  await p.getByText('Equipments', { exact: true }).first().click(); await p.waitForTimeout(500);
  const eqBtns = p.locator('#tab-equipments button, .tab-content.active button');
  const n = await eqBtns.count(); const info = [];
  for (let i = 0; i < Math.min(n, 6); i++) info.push((await eqBtns.nth(i).getAttribute('title')) + '/' + (await eqBtns.nth(i).innerText()).trim());
  log('equipment buttons:', info.join(' ; '));
  // Export: Download JSON
  await p.getByText('Variables', { exact: true }).first().click(); await p.waitForTimeout(500);
  const dl = p.waitForEvent('download', { timeout: 8000 }).catch(() => null);
  await p.locator('button', { hasText: 'Download JSON' }).click();
  const d = await dl; log('download:', d ? d.suggestedFilename() : 'none', '| notice=', await notice());
  log('snapshot note:', (await p.locator('.ve-snapshot-note').allInnerTexts()).join(' '));
};
