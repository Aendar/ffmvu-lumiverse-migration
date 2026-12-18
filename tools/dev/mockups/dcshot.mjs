// Render a .dc.html artboard offline: only the markup inside <x-dc>.
import fs from 'node:fs'; import { chromium } from 'playwright-core';
const b = await chromium.launch({ executablePath: '/usr/bin/google-chrome', args: ['--no-sandbox'] });
for (const f of process.argv.slice(2)) {
  const s = fs.readFileSync(f, 'utf8'); const body = /<\/helmet>([\s\S]*)<\/x-dc>/.exec(s)[1];
  const p = await b.newPage({ viewport: { width: 1232, height: 690 } });
  await p.setContent('<!doctype html><meta charset=utf-8><style>body{margin:0}</style>' + body); await p.waitForTimeout(300);
  const over = await p.evaluate(() => [...document.querySelectorAll('div,span,b')].filter(e => e.scrollHeight > e.clientHeight + 2 && e.clientHeight && getComputedStyle(e).display !== 'inline' && !/ellipsis/.test(e.style.textOverflow) && !e.style.webkitLineClamp).map(e => `${e.clientHeight}<${e.scrollHeight} ${e.textContent.slice(0, 40)}`).slice(0, 8));
  console.log(f.split('/').pop(), 'overflow:', over); await p.screenshot({ path: f.split('/').pop() + '.png' });
}
await b.close();
