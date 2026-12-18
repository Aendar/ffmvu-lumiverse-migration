import fs from 'node:fs';
export default async (p) => {
  const { chatId } = JSON.parse(fs.readFileSync('/home/claude/scratch/ids.json','utf8'));
  const log = (...a) => console.log(...a);
  p.on('dialog', async d => { log('  DIALOG', d.type(), JSON.stringify(d.message().slice(0,120)), d.defaultValue()); if (d.type()==='prompt') await d.accept('Тест'); else await d.accept(); });
  await p.setViewportSize({ width: 1300, height: 900 });
  await p.goto('http://127.0.0.1:7860/chat/' + chatId, { waitUntil: 'networkidle' }); await p.waitForTimeout(2000);
  await p.locator('button[title="FF + MVU StatusMenu"]').click(); await p.waitForTimeout(1500);
  const toasts = async () => (await p.locator('.ffsm-toast').allInnerTexts()).map(t => t.replace(/\n×$/, '')).join(' | ');
  const modal = async () => { const m = p.locator('dialog[open], .modal.show, .detail-modal:visible, [class*=modal]:visible').first(); return (await m.count()) ? (await m.innerText()).slice(0, 200).replace(/\n+/g, ' / ') : '-'; };
  // Items: click card, then equip
  await p.getByText('Items', { exact: true }).first().click(); await p.waitForTimeout(400);
  await p.locator('.grid-tile').first().click(); await p.waitForTimeout(500);
  const dm = p.locator('#detail-modal');
  log('item card click → detail modal visible:', await dm.isVisible(), '|', (await p.locator('#detail-content').innerText()).slice(0, 160).replace(/\n+/g, ' / '));
  await p.keyboard.press('Escape'); await p.waitForTimeout(300);
  log('after Esc still visible:', await dm.isVisible());
  await p.locator('#detail-close-btn').click(); await p.waitForTimeout(300);
  await p.locator('button.item-menu-btn').first().click(); await p.waitForTimeout(300); await p.locator('button.action-equip-btn').first().click(); await p.waitForTimeout(1500);
  log('equip toasts:', await toasts());
  // Others: pagination + ×
  await p.getByText('Others', { exact: true }).first().click(); await p.waitForTimeout(400);
  const pageInfo = async () => (await p.locator('#tab-tab-1770205502569').innerText()).match(/\d+\s*\/\s*\d+/)?.[0];
  log('others page before:', await pageInfo());
  await p.locator('#tab-tab-1770205502569 button', { hasText: '>' }).click(); await p.waitForTimeout(300);
  log('others page after >:', await pageInfo());
  const xBtn = p.locator('#tab-tab-1770205502569 button', { hasText: '×' }).first();
  log('× title:', await xBtn.getAttribute('title'));
  // Overview avatar
  await p.getByText('Overview', { exact: true }).first().click(); await p.waitForTimeout(400);
  const av = p.locator('#tab-tab-1 [class*=avatar], #tab-tab-1 [class*=portrait], #tab-tab-1 img').first();
  log('avatar el:', await av.count(), await av.evaluate(e => e.className + ' cursor=' + getComputedStyle(e).cursor).catch(() => '-'));
  if (await av.count()) { await av.click(); await p.waitForTimeout(500); log('avatar click modal:', await modal(), '| toasts:', await toasts()); await p.keyboard.press('Escape'); }
};
