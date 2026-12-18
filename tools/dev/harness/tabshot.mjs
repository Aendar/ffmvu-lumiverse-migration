// Every tab of a state in the harness: node tabshot.mjs <state> <tab[@owner],...> [height]
import { chromium } from 'playwright-core';
const [,, s = 'full', tabs = 'attributes', h = '690'] = process.argv;
const b = await chromium.launch({ executablePath: '/usr/bin/google-chrome', args: ['--no-sandbox'] });
const p = await b.newPage({ viewport: { width: 1250, height: 1000 } });
p.on('console', m => { if (m.type() === 'error' || /INTENT|UNSUP|OWNER/.test(m.text())) console.log('CONSOLE', m.text()); }); p.on('pageerror', e => console.log('PAGEERR', e.message));
for (const item of tabs.split(',')) {
  const [tab, owner = 'player'] = item.split('@');
  await p.goto(`http://127.0.0.1:8811/h/index.html?s=${s}&tab=${tab}&owner=${encodeURIComponent(owner)}`);
  await p.evaluate(h => { document.getElementById('wrap').style.height = h + 'px'; }, h);
  await p.waitForFunction(() => window.__done); await p.waitForTimeout(1400);
  const info = await p.evaluate(() => { const sh = document.querySelector('.ffsm-legacy-host').shadowRoot; const t = sh.querySelector('.tab-content.active'); return { tab: [t.clientHeight, t.scrollHeight], inner: [...t.querySelectorAll('.tk-scroll')].filter(e => e.scrollHeight > e.clientHeight + 1).map(e => `${e.dataset.scrollKey} ${e.clientHeight}<${e.scrollHeight}`), lines: [...t.querySelectorAll('.tk-scroll')].map(e => e.style.getPropertyValue('--tk-lines')).join(' ') }; });
  console.log(s, item, JSON.stringify(info));
  await p.locator('#wrap').screenshot({ path: `shot_${s}_${tab}${owner === 'player' ? '' : '_' + owner.replace(/\W/g, '')}.png` });
}
await b.close();
