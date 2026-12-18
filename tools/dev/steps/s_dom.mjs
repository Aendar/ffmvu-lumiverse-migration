import fs from 'node:fs';
export default async (p) => {
  const { chatId } = JSON.parse(fs.readFileSync('/home/claude/scratch/ids.json','utf8'));
  await p.setViewportSize({ width: 1300, height: 900 });
  await p.goto('http://127.0.0.1:7860/chat/' + chatId, { waitUntil: 'networkidle' }); await p.waitForTimeout(2000);
  await p.locator('button[title="FF + MVU StatusMenu"]').click(); await p.waitForTimeout(1500);
  const sel = process.env.TAB;
  await p.getByText(sel, { exact: true }).first().click(); await p.waitForTimeout(400);
  const html = await p.evaluate(() => { const sh = document.querySelector('.ffsm-legacy-host').shadowRoot; const t = [...sh.querySelectorAll('.tab-content')].find(e => e.offsetParent !== null); return t.innerHTML.replace(/\s+/g, ' ').replace(/style="[^"]*"/g, ''); });
  console.log(html.slice(0, +(process.env.N || 2500)));
};
