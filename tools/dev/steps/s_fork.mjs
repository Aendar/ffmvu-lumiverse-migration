import fs from 'node:fs';
export default async (p) => {
  const { chatId } = JSON.parse(fs.readFileSync('/home/claude/scratch/ids.json','utf8'));
  await p.setViewportSize({ width: 1300, height: 900 });
  await p.goto('http://127.0.0.1:7860/chat/' + chatId, { waitUntil: 'networkidle' }); await p.waitForTimeout(1500);
  const forked = await p.evaluate(async (chatId) => {
    const msgs = await fetch(`/api/v1/chats/${chatId}/messages`).then(r => r.json());
    const list = msgs.data || msgs.messages || msgs;
    const last = list[list.length - 1];
    const res = await fetch(`/api/v1/chats/${chatId}/branch`, { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ message_id: last.id }) });
    return { status: res.status, body: await res.json() };
  }, chatId);
  console.log('branch:', forked.status, JSON.stringify(forked.body).slice(0, 160));
  const newId = forked.body.id || forked.body.chat?.id;
  await p.waitForTimeout(2500);
  await p.goto('http://127.0.0.1:7860/chat/' + newId, { waitUntil: 'networkidle' }); await p.waitForTimeout(2000);
  await p.locator('button[title="FF + MVU StatusMenu"]').click(); await p.waitForTimeout(2500);
  console.log('Андар visible in branch:', await p.locator('text=Андар Айнзем').count());
  await p.locator('.ffsm-app').screenshot({ path: 'fork_live.png' });
};
