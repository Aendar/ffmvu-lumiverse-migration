// Lumiverse restarts (or the socket drops) while the tab stays open.
import { execSync } from 'node:child_process';
import fs from 'node:fs';
import { lab } from '../lab.mjs';
const sh = c => execSync(c, { stdio: 'pipe', shell: '/bin/bash' }).toString().trim();
export const stop = () => { const pid = sh('cat /home/claude/scratch/lumi.pid'); process.kill(Number(pid)); };
export const start = () => sh('bash /home/claude/scratch/start-lumi.sh');
export default async (p) => {
  const L = await lab(p); const { chat } = JSON.parse(fs.readFileSync('/home/claude/scratch/branch.json', 'utf8'));
  const frames = []; p.on('websocket', ws => { ws.on('framesent', f => { const m = /"type":"(ffmvu_\w+)"/.exec(String(f.payload)); if (m) frames.push('>' + m[1].slice(6)); }); ws.on('framereceived', f => { const t = String(f.payload); const m = /"type":"(ffmvu_\w+)"/.exec(t); if (m) frames.push('<' + m[1].slice(6)); if (/CHAT_SWITCHED/.test(t)) frames.push('<SWITCH'); }); });
  const look = async t => { const r = await p.evaluate(() => { const a = document.querySelector('.ffsm-app'); const c = a?.querySelector('.ffsm-tabbar-controls'); const sh = document.querySelector('.ffsm-legacy-host')?.shadowRoot; return { open: a?.classList.contains('open'), text: (a?.innerText || '').replace(/\s+/g, ' ').slice(0, 70), tabs: sh?.querySelector('.ov-world')?.textContent?.slice(0, 40), chips: [...(sh ?? a ?? document).querySelectorAll('.ffsm-tabbar-controls button')].map(b => b.textContent).join(',') }; }); console.log(t, '\n   ', JSON.stringify(r), '\n   ', frames.splice(0).join(' ')); };
  const btn = () => p.locator('button[title="FF + MVU StatusMenu"]').first().click();
  const uiSend = async text => { const before = L.seen.statuses.length; const box = p.locator('[data-component="InputArea"] textarea').first(); await box.fill(text); await box.press('Enter'); for (let i = 0; i < 60; i++) { await p.waitForTimeout(200); const s = L.seen.statuses.slice(before).map(x => x.phase); if (s.some(x => /commit_complete|failed|blocked|error/.test(x))) break; } return L.seen.statuses.slice(before).map(x => x.phase).join(','); };
  console.log('\n== 1. Вкладка на главной, Lumiverse перезапущен, вход в чат из списка');
  await p.goto('http://127.0.0.1:7860/', { waitUntil: 'networkidle' }); await p.waitForTimeout(1500); stop(); await p.waitForTimeout(1500); start(); await p.waitForTimeout(6000);
  await p.getByText('Рассказчик', { exact: true }).first().click(); await p.waitForTimeout(1200); await p.locator('button[class*="openChatBtn"]').first().click(); await p.waitForTimeout(2500); await look('вошёл');
  await btn(); await p.waitForTimeout(2000); await look('открыл панель'); console.log('ход через поле ввода:', await uiSend('ход r1')); await p.waitForTimeout(800); await look('после хода');
  console.log('\n== 2. Чат и панель открыты, Lumiverse перезапущен');
  stop(); await p.waitForTimeout(1200); const m = p.locator('.ffsm-app button', { hasText: '⟳' }); if (await m.count()) await m.first().click(); await p.waitForTimeout(500); await look('⟳ при обрыве');
  start(); await p.waitForTimeout(8000); await look('сервер вернулся'); if (await m.count()) await m.first().click(); await p.waitForTimeout(2000); await look('⟳ ещё раз');
  console.log('ход через поле ввода:', await uiSend('ход r2')); await p.waitForTimeout(1000); await look('после хода');
};
