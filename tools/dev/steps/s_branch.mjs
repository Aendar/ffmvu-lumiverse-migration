// Branch a chat in the middle, then edit, delete and go on in the branch. KEEP=1 only re-reads the chats.
import fs from 'node:fs';
import { lab } from '../lab.mjs';
export default async (p) => {
  const L = await lab(p); const memo = '/home/claude/scratch/branch.json';
  if (process.env.KEEP) { for (const [k, id] of Object.entries(JSON.parse(fs.readFileSync(memo, 'utf8')))) console.log(k, '→', await L.state(id)); return; }
  const chat = await L.newChat(); await L.open(chat); await L.drop('/home/claude/scratch/snap_real.json');
  for (const t of ['b1', 'b2', 'b3']) console.log('ход', t, await L.turn(chat, t));
  const m = await L.msgs(chat); const a2 = m.filter(x => !x.is_user)[2];
  const r = await L.api('POST', `/chats/${chat}/branch`, { message_id: a2.id }); const fork = r.id ?? r.chat?.id; await p.waitForTimeout(2000);
  console.log('ветка от b2:', await L.state(fork));
  let f = await L.msgs(fork); await L.edit(fork, f[0].id, 'Правка приветствия'); await L.edit(fork, f[1].id, 'Правка старого');
  console.log('правки в ветке:', await L.state(fork));
  console.log('ход в ветке:', await L.turn(fork, 'b9'), await L.state(fork));
  f = await L.msgs(fork); await L.del(fork, f.at(-1).id); await L.del(fork, f.at(-2).id); console.log('удалён ход ветки:', await L.state(fork));
  await L.del(fork, f.at(-3).id); console.log('удалён ответ на точке ветвления:', await L.state(fork));
  console.log('исходный чат:', await L.state(chat));
  console.log('регенерация в исходном:', await L.gen(chat, '/regenerate'), await L.state(chat));
  fs.writeFileSync(memo, JSON.stringify({ chat, fork }));
};
