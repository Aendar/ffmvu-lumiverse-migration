// Helpers for playing turns against the local Lumiverse + mock-llm.mjs.
import fs from 'node:fs';
export const BASE = process.env.BASE || 'http://127.0.0.1:7860';
export async function lab(p) {
  const { charId } = JSON.parse(fs.readFileSync('/home/claude/scratch/ids.json', 'utf8'));
  const seen = { state: null, statuses: [] };
  const eat = raw => {
    if (typeof raw !== 'string' || !raw.includes('ffmvu_')) return;
    let m; try { m = JSON.parse(raw); } catch { return; }
    const walk = (v, d = 0) => { if (!v || typeof v !== 'object' || d > 6) return; if (v.type === 'ffmvu_gui_state') seen.state = v; if (v.type === 'ffmvu_status' && v.status) seen.statuses.push(v.status); if (v.type === 'ffmvu_diagnostic_snapshot_result') seen.diag = v; for (const x of Object.values(v)) walk(x, d + 1); };
    walk(m);
  };
  p.on('websocket', ws => ws.on('framereceived', f => eat(typeof f.payload === 'string' ? f.payload : f.payload.toString())));
  p.on('dialog', d => d.accept().catch(() => {}));
  const api = (method, path, body) => p.evaluate(async ([method, path, body]) => {
    const r = await fetch('/api/v1' + path, { method, headers: { 'content-type': 'application/json' }, ...(body ? { body: JSON.stringify(body) } : {}) });
    const t = await r.text(); let j; try { j = JSON.parse(t); } catch { j = t; } if (!r.ok) console.log('API', method, path, r.status, t.slice(0, 300)); return j;
  }, [method, path, body]);
  p.on('console', m => { if (m.text().startsWith('API')) console.log(m.text()); });
  await p.goto(BASE + '/', { waitUntil: 'networkidle' });
  const conns = await api('GET', '/connections');
  let conn = (conns.data ?? conns.connections ?? conns).find?.(c => c.name === 'mock');
  conn ??= await api('POST', '/connections', { name: 'mock', provider: 'custom', api_url: 'http://127.0.0.1:8900/v1', model: 'mock', api_key: 'mock-local', is_default: true });
  const L = { p, api, seen, conn, charId };
  L.newChat = async () => (await api('POST', '/chats', { character_id: charId })).id;
  L.msgs = async chat => { const r = await api('GET', `/chats/${chat}/messages?limit=200`); const l = r.data ?? r.messages ?? r; return [...l].sort((a, b) => a.index_in_chat - b.index_in_chat); };
  L.open = async chat => {
    seen.state = null;
    await p.goto(BASE + '/chat/' + chat, { waitUntil: 'networkidle' });
    const btn = p.locator('button[title="FF + MVU StatusMenu"]'); await btn.waitFor({ timeout: 10000 });
    await btn.click(); await p.waitForTimeout(600);
    const arm = p.locator('.ffsm-app button', { hasText: /^Arm$/ }); if (await arm.count()) { await arm.click(); await p.waitForTimeout(800); }
    for (let i = 0; i < 30 && !seen.state; i++) await p.waitForTimeout(100);
    await p.waitForTimeout(400);
  };
  L.state = async chat => { await L.open(chat); const s = seen.state; return !s ? 'NO REPLY' : s.ok ? (s.initialized === false ? 'не начат' : `ok ${s.state?.World?.Weather?.[0]}` + (s.untrackedReplies ? ` (без стейта: ${s.untrackedReplies})` : '')) : `BROKEN ${s.headHealth}: ${s.reason}`; };
  L.drop = async file => {
    const content = fs.readFileSync(file, 'utf8');
    await p.evaluate(content => { const dt = new DataTransfer(); dt.items.add(new File([content], 'snap.json', { type: 'application/json' })); const app = document.querySelector('.ffsm-app'); for (const t of ['dragover', 'drop']) app.dispatchEvent(new DragEvent(t, { dataTransfer: dt, bubbles: true, cancelable: true })); }, content);
    await p.waitForTimeout(2500);
  };
  L.wait = async (chat, before) => {
    for (let i = 0; i < 80; i++) { await p.waitForTimeout(150); const st = seen.statuses.slice(before).find(s => s.chatId === chat && ['commit_complete', 'failed_patch', 'blocked', 'commit_error', 'model_commit_conflict', 'unreconciled', 'generation_error', 'output_evidence_mismatch'].includes(s.phase)); if (st) { await p.waitForTimeout(300); return st.phase === 'commit_complete' ? 'ok' : `${st.phase} ${st.reason ?? st.error ?? ''}`; } }
    return 'timeout: ' + seen.statuses.slice(before).map(s => s.phase).join(',');
  };
  L.gen = async (chat, kind = '', extra = {}) => { const before = seen.statuses.length; const r = await api('POST', '/generate' + kind, { chat_id: chat, connection_id: conn.id, ...extra }); if (r?.error) return 'ERR ' + r.error; return L.wait(chat, before); };
  L.turn = async (chat, tag) => { await api('POST', `/chats/${chat}/messages`, { is_user: true, name: 'User', content: 'ход ' + tag }); return L.gen(chat); };
  L.edit = (chat, id, content) => api('PUT', `/chats/${chat}/messages/${id}`, { content });
  L.del = (chat, id) => api('DELETE', `/chats/${chat}/messages/${id}`);
  L.swipe = (chat, id, direction) => api('POST', `/chats/${chat}/messages/${id}/swipe`, { direction });
  L.tail = async chat => (await L.msgs(chat)).map(m => (m.is_user ? 'u' : 'a') + ':' + (m.swipes?.length > 1 ? `[${m.swipe_id + 1}/${m.swipes.length}] ` : '') + String(m.content).replace(/<Update[\s\S]*/, '').replace(/<\/?gametxt>/g, '').trim().slice(0, 22)).join(' | ');
  return L;
}
