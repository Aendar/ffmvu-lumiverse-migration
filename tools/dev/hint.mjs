import { chromium } from 'playwright-core';
const b = await chromium.launch({ executablePath: '/usr/bin/google-chrome', args: ['--no-sandbox'] });
const p = await b.newPage({ viewport: { width: 1250, height: 700 } });
p.on('console', m => { if (!m.text().includes('404')) console.log('CONSOLE', m.text()); });
p.on('pageerror', e => console.log('PAGEERR', e.message));
p.on('dialog', d => { console.log('DIALOG', d.message()); d.accept(); });
await p.goto('http://127.0.0.1:8811/h/index.html?s=state_full');
await p.waitForFunction(() => window.__done);
await p.waitForTimeout(250);
await p.locator('#wrap').screenshot({ path: 'h_anim.png' });
await p.waitForTimeout(1200);
const host = p.locator('.ffsm-legacy-host');
// info detail
await host.locator('.ov-info').click(); await p.waitForTimeout(300);
console.log('DETAIL', await p.evaluate(() => { const sh = document.querySelector('.ffsm-legacy-host').shadowRoot; const m = sh.getElementById('detail-modal'); return m && m.style.display + ' | ' + sh.getElementById('detail-title').textContent + ' | ' + sh.getElementById('detail-body').textContent.slice(0, 120); }));
await p.locator('#wrap').screenshot({ path: 'h_info.png' });
await p.keyboard.press('Escape'); await p.waitForTimeout(300);
console.log('AFTER ESC', await p.evaluate(() => document.querySelector('.ffsm-legacy-host').shadowRoot.getElementById('detail-modal').style.display));
// quest delete
await host.locator('.ov-quest').first().hover(); await host.locator('.ov-quest-del').first().click(); await p.waitForTimeout(300);
// buffs
await host.locator('.ov-buffs').click(); await p.waitForTimeout(300);
console.log('BUFFS', await p.evaluate(() => document.querySelector('.ffsm-legacy-host').shadowRoot.getElementById('detail-title').textContent));
await p.keyboard.press('Escape'); await p.waitForTimeout(300);
// familiar row -> tab
await host.locator('.ov-fam').first().click(); await p.waitForTimeout(300);
console.log('ACTIVE TAB', await p.evaluate(() => document.querySelector('.ffsm-legacy-host').shadowRoot.querySelector('.tab-content.active').id));
await b.close();
