// Deterministic socket loss: HTTP works, the WebSocket is refused until released.
import fs from 'node:fs';
export default async (p) => {
  let blocked = false; const live = new Set(); let frames = [];
  const note = (dir, t) => { t = String(t); const m = /"type":"(ffmvu_\w+)"/.exec(t); if (m) frames.push(dir + m[1].slice(6)); if (/CHAT_SWITCHED/.test(t)) frames.push(dir + 'SWITCH'); if (/"CONNECTED"/.test(t)) frames.push(dir + 'CONNECTED'); };
  await p.routeWebSocket(/\/ws|\/api\/ws/, ws => {
    if (blocked) { ws.close(); return; }
    const server = ws.connectToServer(); live.add(ws);
    ws.onMessage(m => { if (blocked) return; note('>', m); server.send(m); }); server.onMessage(m => { if (blocked) return; note('<', m); ws.send(m); });
  });
  const cut = async () => { blocked = true; for (const w of live) { try { await w.close({ code: 4000 }); } catch {} } live.clear(); };
  const heal = async () => { blocked = false; await p.evaluate(() => { document.dispatchEvent(new Event('visibilitychange')); window.dispatchEvent(new Event('online')); }); };
  const look = async t => { const r = await p.evaluate(() => { const a = document.querySelector('.ffsm-app'); const sh = document.querySelector('.ffsm-legacy-host')?.shadowRoot; return { open: a?.classList.contains('open'), text: (a?.innerText || '').replace(/\s+/g, ' ').slice(0, 130), state: sh?.querySelector('.ov-world')?.textContent?.slice(0, 60), chips: [...(sh ?? a ?? document).querySelectorAll('.ffsm-tabbar-controls button')].map(b => b.textContent).join(',') }; }); console.log(t, '\n   ', JSON.stringify(r), '\n   ', frames.splice(0).join(' ')); };
  const list = async () => { await p.goto('http://127.0.0.1:7860/', { waitUntil: 'networkidle' }); await p.waitForTimeout(1500); await p.getByText('Рассказчик', { exact: true }).first().click(); await p.waitForTimeout(1500); };
  const btn = () => p.locator('button[title="FF + MVU StatusMenu"]').first().click();
  const waitConnected = async () => { for (let i = 0; i < 80 && !frames.some(f => f.includes('CONNECTED')); i++) await p.waitForTimeout(500); await p.waitForTimeout(2500); };

  console.log('== A. Сокет упал на главной, вход в чат, сокет вернулся, открыл панель');
  await list(); await cut(); frames = [];
  await p.locator('button[class*="openChatBtn"]').first().click(); await p.waitForTimeout(2000); await look('вошёл без сокета');
  await heal(); await waitConnected(); await look('сокет вернулся');
  await btn(); await p.waitForTimeout(2500); await look('открыл панель'); await p.screenshot({ path: (process.env.TAG || '') + 'sockA.png' });

  console.log('== B. То же, но панель открыли до возвращения сокета');
  await list(); await cut(); frames = [];
  await p.locator('button[class*="openChatBtn"]').first().click(); await p.waitForTimeout(1500); await btn(); await p.waitForTimeout(800); await look('панель без сокета');
  await heal(); await waitConnected(); await look('сокет вернулся'); await p.screenshot({ path: (process.env.TAG || '') + 'sockB.png' });

  console.log('== C. Первый вход: страница открыта сразу без сокета');
  await cut(); frames = []; await p.goto('http://127.0.0.1:7860/', { waitUntil: 'load' }); await p.waitForTimeout(2500);
  await p.getByText('Рассказчик', { exact: true }).first().click(); await p.waitForTimeout(1200); await p.locator('button[class*="openChatBtn"]').first().click(); await p.waitForTimeout(1000);
  await heal(); await waitConnected(); await look('сокет поднялся уже в чате'); if (await p.locator('button[title="FF + MVU StatusMenu"]').count()) { await btn(); await p.waitForTimeout(2500); } await look('открыл панель');
};
