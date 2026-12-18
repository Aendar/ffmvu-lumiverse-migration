// Enter a chat the way a person does: home page -> chat from the list (SPA navigation).
// BASE=http://127.0.0.1:7861 runs it on the old Lumiverse 1.1.6, whose composer clips the panel.
import { lab, BASE } from '../lab.mjs';
export default async (p) => {
  const L = await lab(p);
  const frames = []; p.on('websocket', ws => { ws.on('framesent', f => { const t = String(f.payload); const m = /"type":"(ffmvu_\w+)"(?:,"chatId":"(\w{4}))?/.exec(t); if (m) frames.push('>' + m[1].slice(6) + (m[2] ? ':' + m[2] : '')); }); ws.on('framereceived', f => { const t = String(f.payload); if (/CHAT_SWITCHED/.test(t)) frames.push('<SWITCH:' + (/"chatId":"?(\w{4})/.exec(t)?.[1])); if (/ffmvu_gui_state/.test(t)) frames.push('<state:' + (/"chatId":"(\w{4})/.exec(t)?.[1])); }); });
  p.on('console', m => { if (['error', 'warning'].includes(m.type()) && /ffmvu|spindle/i.test(m.text())) console.log('  console', m.text().slice(0, 200)); });
  const look = async (t, mustShow = false) => {
    await p.waitForTimeout(2000);
    const r = await p.evaluate(() => {
      const app = document.querySelector('.ffsm-app'); const btn = document.querySelector('button[title="FF + MVU StatusMenu"]'); if (!app) return { btn: !!btn, app: false };
      const b = app.getBoundingClientRect(); const hit = document.elementFromPoint(b.x + b.width / 2, b.y + b.height / 2); const ia = app.closest('[data-component="InputArea"]');
      return { btn: !!btn, open: app.classList.contains('open'), box: [b.x, b.y, b.width, b.height].map(Math.round), reallyVisible: !!hit && app.contains(hit), overflow: ia && getComputedStyle(ia).overflow, text: (app.innerText || '').replace(/\s+/g, ' ').slice(0, 60) };
    });
    if (mustShow) console.log(r.open && r.reallyVisible ? 'ok  ' : 'FAIL', t);
    console.log(t, '|', p.url().replace(BASE, ''), '\n   ', JSON.stringify(r), '\n   ', frames.splice(0).join(' '));
  };
  const enter = async n => { await p.getByText('Рассказчик', { exact: true }).first().click(); await p.waitForTimeout(1200); const rows = p.locator('button[class*="openChatBtn"]'); await (await rows.count() ? rows : p.getByText(/^\d+ messages/)).nth(n).click(); };
  const openBtn = async () => { const b = p.locator('button[title="FF + MVU StatusMenu"]'); if (await b.count()) await b.first().click(); else console.log('   КНОПКИ НЕТ'); };
  await p.goto(BASE + '/', { waitUntil: 'networkidle' }); await look('главная');
  await enter(0); await look('вошёл в чат из списка');
  await openBtn(); await look('нажал кнопку', true); await p.screenshot({ path: 'enter1.png' });
  await p.goBack(); await look('назад на главную');
  await enter(1); await look('вошёл в другой чат, панель осталась', true); await p.screenshot({ path: 'enter2.png' });
  await openBtn(); await p.waitForTimeout(500);
  await p.locator('button[title="FFMVU Diagnostic Snapshot"]').first().click(); await look('закрыл и нажал диагностику', true); await p.screenshot({ path: 'enter3.png' });
};
