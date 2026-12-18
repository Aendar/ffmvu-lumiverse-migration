import fs from 'node:fs';
export default async (p) => {
  const { chatId } = JSON.parse(fs.readFileSync('/home/claude/scratch/ids.json','utf8'));
  p.on('response', r => { if (r.status() >= 400) console.log('HTTP', r.status(), r.url().slice(0, 120)); });
  p.on('console', m => { if (m.type() === 'error') console.log('CONSOLE', m.text().slice(0,160)); });
  p.on('dialog', d => { console.log('DIALOG', d.type(), d.message().slice(0,100)); d.dismiss(); });
  await p.setViewportSize({ width: 1300, height: 900 });
  await p.goto('http://127.0.0.1:7860/chat/' + chatId, { waitUntil: 'networkidle' }); await p.waitForTimeout(2000);
  await p.locator('button[title="FF + MVU StatusMenu"]').click(); await p.waitForTimeout(1500);
  const tabs = ['Overview','Attributes','Familiars','Wardrobe','Equipments','Items','Others','FF State','Variables'];
  for (const t of tabs) {
    await p.getByText(t, { exact: true }).first().click(); await p.waitForTimeout(400);
    const info = await p.evaluate(() => {
      const sh = document.querySelector('.ffsm-legacy-host')?.shadowRoot; if (!sh) return 'no shadow';
      const tab = sh.querySelector('.tab-content.active') || sh.querySelector('.tab-content[style*="block"]');
      const root = tab || sh;
      const vis = el => el.offsetParent !== null;
      const btns = [...root.querySelectorAll('button, [role=button], .clickable, [data-action]')].filter(vis).map(b => (b.textContent.trim() || b.title || b.getAttribute('aria-label') || b.className).slice(0, 24));
      const counts = {}; btns.forEach(b => counts[b] = (counts[b] || 0) + 1);
      const clickableCards = [...root.querySelectorAll('[class*=item], [class*=card]')].filter(e => vis(e) && getComputedStyle(e).cursor === 'pointer').length;
      const overflowX = [...root.querySelectorAll('*')].filter(e => vis(e) && e.scrollWidth > e.clientWidth + 2 && getComputedStyle(e).overflowX === 'hidden' && e.textContent.trim().length > 0 && e.children.length === 0).map(e => e.textContent.trim().slice(0, 30)).slice(0, 6);
      return JSON.stringify({ id: tab?.id, buttons: counts, pointerCards: clickableCards, clippedText: overflowX });
    });
    console.log(t, info);
  }
};
