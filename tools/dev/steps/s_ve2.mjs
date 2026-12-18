import fs from 'node:fs';
export default async (p) => {
  const { chatId } = JSON.parse(fs.readFileSync('/home/claude/scratch/ids.json','utf8'));
  p.on('dialog', async d => { console.log('BROWSER DIALOG', d.type(), d.message().slice(0,80)); await d.accept(); });
  await p.setViewportSize({ width: 1300, height: 900 });
  await p.goto('http://127.0.0.1:7860/chat/' + chatId, { waitUntil: 'networkidle' }); await p.waitForTimeout(2000);
  await p.locator('button[title="FF + MVU StatusMenu"]').click(); await p.waitForTimeout(1500);
  await p.getByText('Variables', { exact: true }).first().click(); await p.waitForTimeout(300);
  await p.locator('#tab-variables .ve-search').fill('Hunger'); await p.waitForTimeout(500);
  const leaf = p.locator('#tab-variables .ve-leaf').filter({ has: p.locator('.ve-key', { hasText: /^Hunger$/ }) }).first();
  console.log('Hunger value:', await leaf.locator('.ve-value').innerText());
  await leaf.locator('.ve-value').dblclick(); await p.waitForTimeout(300);
  const modal = p.locator('#ve-modal-overlay');
  console.log('dblclick opened edit:', await modal.count());
  const input = modal.locator('input').first();
  await input.fill(''); await input.press('Enter'); await p.waitForTimeout(300);
  console.log('empty →', await modal.locator('.ve-error').innerText().catch(() => 'no error'), '| open:', await modal.count());
  await input.fill('abc'); await input.press('Enter'); await p.waitForTimeout(300);
  console.log('abc →', await modal.locator('.ve-error').innerText().catch(() => 'no error'));
  await input.fill('1,5'); await input.press('Enter'); await p.waitForTimeout(1200);
  console.log('1,5 → modal open:', await modal.count(), '| value now:', await leaf.locator('.ve-value').innerText());
  // empty string display + label dedupe
  await p.locator('#tab-variables .ve-search').fill(''); await p.waitForTimeout(400);
  console.log('empty-value cells:', await p.locator('#tab-variables .ve-value-empty').count(), '| sample:', await p.locator('#tab-variables .ve-value-empty').first().innerText().catch(() => '-'));
  console.log('meta labels shown:', await p.locator('#tab-variables .ve-meta').count(), await p.locator('#tab-variables .ve-meta').allInnerTexts().then(a => a.slice(0, 6)));
  await p.locator('#tab-variables').screenshot({ path: 've_rows.png' });
};
