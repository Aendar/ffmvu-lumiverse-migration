// Every tab of a state in the harness: node tabshot.mjs <state> <tab[@owner],...> [WxH,...]
// Besides the picture it prints what does not fit: cut text, text outside its
// card, texts lying on each other. "…" is text shortened on purpose, with the
// whole of it one click away.
import { chromium } from 'playwright-core';
const [,, s = 'full', tabs = 'attributes', sizes = '1232x690'] = process.argv;
const b = await chromium.launch({ executablePath: '/usr/bin/google-chrome', args: ['--no-sandbox'] });
const audit = () => {
  const root = document.querySelector('.ffsm-legacy-host').shadowRoot;
  const tab = root.querySelector('.tab-content.active');
  const label = e => (e.className?.baseVal ?? e.className ?? e.tagName) + ' «' + e.textContent.trim().slice(0, 34) + '»';
  const cut = [], soft = [], out = [], texts = [];
  const visible = e => { if (!e.checkVisibility()) return false; const r = e.getBoundingClientRect(); return r.width > 0 && r.height > 0 && getComputedStyle(e).visibility !== 'hidden' && getComputedStyle(e).opacity !== '0'; };
  const clip = e => { let box = { l: -1e9, t: -1e9, r: 1e9, b: 1e9 }; for (let p = e; p && p !== root; p = p.parentElement) { if (getComputedStyle(p).overflow === 'visible') continue; const r = p.getBoundingClientRect(); box = { l: Math.max(box.l, r.left), t: Math.max(box.t, r.top), r: Math.min(box.r, r.right), b: Math.min(box.b, r.bottom) }; } return box; };
  let small = 99;
  for (const e of tab.querySelectorAll('*')) {
    const own = [...e.childNodes].some(n => n.nodeType === 3 && n.data.trim());
    if (!own || !visible(e) || e.closest('svg')) continue;
    const style = getComputedStyle(e);
    small = Math.min(small, parseFloat(style.fontSize));
    let box = e; while (box && getComputedStyle(box).display === 'inline') box = box.parentElement;
    const st = getComputedStyle(box);
    if (st.overflow !== 'visible' && !/auto|scroll/.test(st.overflow + st.overflowX + st.overflowY) && (box.scrollWidth > box.clientWidth + 1 || box.scrollHeight > box.clientHeight + 2)) (st.webkitLineClamp !== 'none' && box.closest('.tk-entry,.it-row,.it-gear,.ov-quest,.wr-item,.ve-leaf') ? soft : cut).push(label(box));
    const range = document.createRange(); range.selectNodeContents(e);
    const card = e.closest('.ov-card') ?? tab; const cr = card.getBoundingClientRect(); const c = clip(e);
    for (const r of range.getClientRects()) {
      if (r.width < 2 || r.height < 2) continue;
      if (r.right > cr.right + 1 || r.left < cr.left - 1) out.push(label(e));
      const v = { l: Math.max(r.left, c.l), t: Math.max(r.top, c.t), r: Math.min(r.right, c.r), b: Math.min(r.bottom, c.b), e };
      if (v.r - v.l > 2 && v.b - v.t > 2) texts.push(v);
    }
  }
  const over = new Set();
  for (let i = 0; i < texts.length; i++) for (let j = i + 1; j < texts.length; j++) {
    const a = texts[i], c = texts[j];
    if (a.e === c.e || a.e.contains(c.e) || c.e.contains(a.e)) continue;
    if (Math.min(a.r, c.r) - Math.max(a.l, c.l) > 3 && Math.min(a.b, c.b) - Math.max(a.t, c.t) > 5) over.add(label(a.e) + ' × ' + label(c.e));
  }
  const wide = [tab, ...tab.querySelectorAll('*')].filter(e => /auto|scroll/.test(getComputedStyle(e).overflowX) && e.scrollWidth > e.clientWidth + 1 && !e.matches('.ov-quest-list')).map(label);
  // How far down the tab its cards reach: less than the tab is empty space.
  const tr = tab.getBoundingClientRect(); const bottoms = [...tab.querySelectorAll('.ov-card')].map(e => e.getBoundingClientRect().bottom);
  return { scroll: tab.scrollHeight > tab.clientHeight + 1 ? tab.clientHeight + '<' + tab.scrollHeight : 'fits', emptyBelow: Math.round((1 - (Math.max(...bottoms, tr.top) - tr.top) / tr.height) * 100) + '%', small, cut: [...new Set([...cut, ...wide.map(text => 'wider than its box: ' + text)])], out: [...new Set(out)], over: [...over], soft: soft.length };
};
let bad = 0;
for (const size of sizes.split(',')) {
  const [w, h] = size.split('x').map(Number);
  const p = await b.newPage({ viewport: { width: Math.round(w) + 12, height: h + 12 } });
  p.on('console', m => { if (m.type() === 'error' && !/404/.test(m.text())) console.log('CONSOLE', m.text()); }); p.on('pageerror', e => { bad++; console.log('PAGEERR', e.message); });
  for (const item of tabs.split(',')) {
    const [tab, owner = 'player'] = item.split('@');
    await p.goto(`http://127.0.0.1:8811/h/index.html?s=${s}&tab=${tab}&owner=${encodeURIComponent(owner)}&w=${w}&h=${h}`);
    await p.waitForFunction(() => window.__done); await p.waitForTimeout(1250);
    const r = await p.evaluate(audit);
    bad += r.cut.length + r.out.length + r.over.length;
    console.log(`${s} ${item} ${size} | ${r.scroll} | empty below ${r.emptyBelow} | min font ${r.small} | … ${r.soft}`);
    for (const [kind, list] of [['CUT ', r.cut], ['OUT ', r.out], ['OVER', r.over]]) for (const line of list.slice(0, 12)) console.log('   ' + kind, line);
    await p.locator('#wrap').screenshot({ path: `shot_${s}_${tab}${owner === 'player' ? '' : '_' + owner.replace(/\W/g, '')}_${h}.png` });
  }
  await p.close();
}
await b.close();
console.log(bad ? 'problems: ' + bad : 'nothing cut');
