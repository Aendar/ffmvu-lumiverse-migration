import fs from 'node:fs';
export default async (p) => {
  const { chatId } = JSON.parse(fs.readFileSync('/home/claude/scratch/ids.json','utf8'));
  await p.setViewportSize({ width: 1500, height: 1400 });
  await p.goto('http://127.0.0.1:7860/', { waitUntil: 'networkidle' });
  await p.evaluate(() => { localStorage.setItem('ffmvu.statusmenu.panelHeight.v1', '1220'); Object.keys(localStorage).filter(k => k.startsWith('mzsb_img_')).forEach(k => localStorage.removeItem(k)); });
  await p.goto('http://127.0.0.1:7860/chat/' + chatId, { waitUntil: 'networkidle' }); await p.waitForTimeout(2000);
  await p.locator('button[title="FF + MVU StatusMenu"]').click(); await p.waitForTimeout(1500);
  await p.getByText('Overview', { exact: true }).first().click(); await p.waitForTimeout(600);
  const cards = await p.evaluate(() => {
    const sh = document.querySelector('.ffsm-legacy-host').shadowRoot;
    const tab = sh.querySelector('.tab-content.active');
    const t = tab.getBoundingClientRect();
    return { tab: [t.x, t.y, t.width, t.height].map(Math.round), scrollH: tab.scrollHeight, cards: [...tab.querySelectorAll('.ff25-card, .info-card')].filter(e => e.offsetParent).map(e => { const r = e.getBoundingClientRect(); return { cls: e.className.slice(0, 40), title: (e.querySelector('.ff25-title, .card-header')?.textContent || '').trim().slice(0, 30), r: [r.x, r.y, r.width, r.height].map(Math.round) }; }) };
  });
  console.log(JSON.stringify(cards, null, 0));
  const a = await p.locator('.ffsm-app').boundingBox(); console.log('APP', JSON.stringify(a)); await p.screenshot({ path: 'ov_page.png' });
};
