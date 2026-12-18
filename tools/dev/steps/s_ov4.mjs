import fs from 'node:fs';
export default async (p) => {
  const { chatId } = JSON.parse(fs.readFileSync('/home/claude/scratch/ids.json','utf8'));
  const W = Number(process.env.VW || 1500), H = Number(process.env.VH || 1000), PH = process.env.PH || '690';
  await p.setViewportSize({ width: W, height: H });
  await p.goto('http://127.0.0.1:7860/', { waitUntil: 'networkidle' });
  await p.evaluate((ph) => { localStorage.setItem('ffmvu.statusmenu.panelHeight.v1', ph); }, PH);
  await p.goto('http://127.0.0.1:7860/chat/' + chatId, { waitUntil: 'networkidle' }); await p.waitForTimeout(2000);
  await p.locator('button[title="FF + MVU StatusMenu"]').click(); await p.waitForTimeout(1500);
  await p.getByText('Overview', { exact: true }).first().click(); await p.waitForTimeout(900);
  const info = await p.evaluate(() => {
    const sh = document.querySelector('.ffsm-legacy-host').shadowRoot;
    const tab = sh.querySelector('.tab-content.active');
    const t = tab.getBoundingClientRect();
    return { tab: [t.x, t.y, t.width, t.height].map(Math.round), client: [tab.clientWidth, tab.clientHeight], scrollH: tab.scrollHeight };
  });
  console.log(JSON.stringify(info));
  const a = await p.locator('.ffsm-app').boundingBox(); console.log('APP', JSON.stringify(a));
  if (process.env.CLIP) { await p.screenshot({ path: process.env.CLIP, clip: a }); }
};
