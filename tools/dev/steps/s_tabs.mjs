import fs from 'node:fs';
export default async (p) => {
  const { chatId } = JSON.parse(fs.readFileSync('/home/claude/scratch/ids.json','utf8'));
  await p.setViewportSize({ width: 1300, height: 1500 });
  await p.goto('http://127.0.0.1:7860/', { waitUntil: 'networkidle' });
  await p.evaluate(() => localStorage.setItem('ffmvu.statusmenu.panelHeight.v1', '1300'));
  await p.goto('http://127.0.0.1:7860/chat/' + chatId, { waitUntil: 'networkidle' });
  await p.waitForTimeout(2000);
  await p.locator('button[title="FF + MVU StatusMenu"]').click(); await p.waitForTimeout(2000);
  const tabs = ['Overview','Attributes','Familiars','Wardrobe','Equipments','Items','Others','FF State','Variables'];
  for (const [i, t] of tabs.entries()) {
    const tab = p.getByText(t, { exact: true }).first();
    await tab.click(); await p.waitForTimeout(700);
    await p.locator('.ffsm-app').screenshot({ path: `tab${i}.png` });
  }
};
