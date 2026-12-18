import fs from 'node:fs';
export default async (p) => {
  const { chatId } = JSON.parse(fs.readFileSync('/home/claude/scratch/ids.json','utf8'));
  await p.setViewportSize({ width: 1300, height: 900 });
  await p.goto('http://127.0.0.1:7860/chat/' + chatId, { waitUntil: 'networkidle' }); await p.waitForTimeout(2000);
  await p.locator('button[title="FF + MVU StatusMenu"]').click(); await p.waitForTimeout(1500);
  await p.locator('.ffsm-tabbar-controls button', { hasText: 'FFMVU вкл' }).click(); await p.waitForTimeout(1200);
  console.log('after toggle:', (await p.locator('.ffsm-tabbar-controls button').allInnerTexts()).join(' | '), '| edit disabled:', await p.locator('#tab-variables button', { hasText: /^Edit$/ }).first().isDisabled());
  await p.locator('.ffsm-app').screenshot({ path: 'rc_tabrow.png' });
  await p.locator('.ffsm-tabbar-controls button', { hasText: 'FFMVU выкл' }).click(); await p.waitForTimeout(1200);
  console.log('after re-arm:', (await p.locator('.ffsm-tabbar-controls button').allInnerTexts()).join(' | '));
};
