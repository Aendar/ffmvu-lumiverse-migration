import fs from 'node:fs';
export default async (p) => {
  const { chatId } = JSON.parse(fs.readFileSync('/home/claude/scratch/ids.json','utf8'));
  p.on('dialog', async d => { console.log('BROWSER DIALOG', d.message().slice(0,80)); await d.accept(); });
  await p.setViewportSize({ width: 1300, height: 900 });
  await p.goto('http://127.0.0.1:7860/chat/' + chatId, { waitUntil: 'networkidle' }); await p.waitForTimeout(2000);
  await p.locator('button[title="FF + MVU StatusMenu"]').click(); await p.waitForTimeout(1500);
  const ed = p.locator('#ffmvu-image-edit-overlay');
  await p.locator('.img-edit-btn[data-save-leaf="Image"]').first().click(); await p.waitForTimeout(300);
  const b = await ed.locator('h3').boundingBox(); console.log('editor title at', b && [b.x, b.y].map(Math.round));
  await ed.locator('input[type=text]').fill('ftp://bad'); await ed.locator('input[type=text]').press('Enter'); await p.waitForTimeout(200);
  console.log('inline error:', (await ed.innerText()).match(/Ссылка должна[^\n]*/)?.[0]);
  await p.keyboard.press('Escape'); await p.waitForTimeout(200);
  console.log('editor open after Esc:', await ed.count());
  // local upload in chat A
  await p.locator('.img-edit-btn[data-save-leaf="Image"]').first().click(); await p.waitForTimeout(300);
  const chooser = p.waitForEvent('filechooser');
  await ed.locator('button', { hasText: 'Browse Local File' }).click();
  await (await chooser).setFiles('/home/claude/scratch/red.png'); await p.waitForTimeout(1500);
  const keys = await p.evaluate(() => Object.keys(localStorage).filter(k => /image/i.test(k)));
  console.log('local image keys:', keys);
  // Variables modal keyboard
  await p.getByText('Variables', { exact: true }).first().click(); await p.waitForTimeout(300);
  await p.locator('button', { hasText: /^Edit$/ }).nth(3).click(); await p.waitForTimeout(300);
  const focused = await p.evaluate(() => { let a = document.activeElement; while (a?.shadowRoot?.activeElement) a = a.shadowRoot.activeElement; return a?.tagName; });
  console.log('focused in edit modal:', focused);
  await p.keyboard.press('Escape'); await p.waitForTimeout(200);
  console.log('edit modal after Esc:', await p.locator('#ve-modal-overlay').count());
  await p.locator('button', { hasText: /^Edit$/ }).nth(3).click(); await p.waitForTimeout(300);
  await p.locator('#ve-modal-overlay textarea, #ve-modal-overlay input').first().fill('Морось');
  await p.keyboard.press('Control+Enter'); await p.waitForTimeout(1200);
  console.log('after Ctrl+Enter: modal', await p.locator('#ve-modal-overlay').count(), '| toasts', await p.locator('.ffsm-toast').allInnerTexts(), '| value shown', await p.locator('.ve-value', { hasText: 'Морось' }).count());
};
