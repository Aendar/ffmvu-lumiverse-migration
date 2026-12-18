// One tab of a chat at the owner's size (1232x690). TAB=Attributes CHAT=<id>
import fs from 'node:fs';
export default async (p) => {
  const chat = process.env.CHAT || JSON.parse(fs.readFileSync('/home/claude/scratch/branch.json', 'utf8')).chat;
  await p.setViewportSize({ width: 1290, height: 1000 });
  await p.goto('http://127.0.0.1:7860/', { waitUntil: 'networkidle' });
  await p.evaluate(() => localStorage.setItem('ffmvu.statusmenu.panelHeight.v1', '690'));
  await p.goto('http://127.0.0.1:7860/chat/' + chat, { waitUntil: 'networkidle' }); await p.waitForTimeout(1500);
  await p.locator('button[title="FF + MVU StatusMenu"]').click(); await p.waitForTimeout(1500);
  for (const x of await p.getByRole('button', { name: 'Dismiss' }).all()) await x.click().catch(() => {});
  await p.waitForTimeout(600);
  for (const tab of (process.env.TAB || 'Attributes').split(',')) {
    await p.getByText(tab, { exact: true }).first().click(); await p.waitForTimeout(900);
    console.log(tab, JSON.stringify(await p.evaluate(() => { const t = document.querySelector('.ffsm-legacy-host').shadowRoot.querySelector('.tab-content.active'); return { client: [t.clientWidth, t.clientHeight], scrollH: t.scrollHeight }; })));
    await p.screenshot({ path: `tab_${tab.replace(/\W/g, '')}.png`, clip: await p.locator('.ffsm-app').boundingBox() });
  }
};
