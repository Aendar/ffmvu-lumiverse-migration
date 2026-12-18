import fs from 'node:fs';
export default async (p) => {
  const { chatId } = JSON.parse(fs.readFileSync('/home/claude/scratch/ids.json','utf8'));
  p.on('dialog', d => { console.log('DIALOG', d.type(), d.message().slice(0,150)); d.accept(); });
  await p.setViewportSize({ width: 1300, height: 900 });
  await p.goto('http://127.0.0.1:7860/chat/' + chatId, { waitUntil: 'networkidle' });
  await p.waitForTimeout(2000);
  await p.locator('button[title="FF + MVU StatusMenu"]').click(); await p.waitForTimeout(1500);
  await p.getByText('Variables', { exact: true }).first().click(); await p.waitForTimeout(700);
  const edit = p.locator("button", { hasText: /^Edit$/ }).nth(3);
  await edit.click(); await p.waitForTimeout(700);
  await p.locator('.ffsm-app').screenshot({ path: 'edit1.png' });
  const ta = p.locator('.ffsm-app textarea').last();
  await ta.fill('Ливень'); 
  const save = p.locator('button:has-text("Save"), button:has-text("Сохранить")').first();
  console.log('save buttons', await save.count());
  await save.click(); await p.waitForTimeout(2500);
  await p.locator('.ffsm-app').screenshot({ path: 'edit2.png' });
};
