// Open panel must follow edits/deletes without a reload.
import { lab } from '../lab.mjs';
export default async (p) => {
  const L = await lab(p); const chat = await L.newChat(); await L.open(chat);
  for (const t of ['a', 'b', 'c']) console.log('ход', t, await L.turn(chat, t));
  const shown = async () => { await p.waitForTimeout(1500); const s = L.seen.state; return `${s?.ok} ${s?.state?.World?.Weather?.[0]} без стейта: ${s?.untrackedReplies} | на панели: ${await p.evaluate(() => document.querySelector('.ffsm-legacy-host')?.shadowRoot.querySelector('.ov-world')?.textContent?.slice(0, 80) ?? document.querySelector('.ffsm-app')?.innerText.slice(0, 80))}`; };
  console.log(await shown());
  const m = await L.msgs(chat);
  await L.del(chat, m.at(-1).id); console.log('удалён c:', await shown());
  await L.api('POST', `/chats/${chat}/messages`, { is_user: false, name: 'Рассказчик', content: 'Ответ без FFMVU.' });
  await p.locator('button', { hasText: '⟳' }).first().click(); console.log('чужой ответ:', await shown());
  await p.locator('.ffsm-app').screenshot({ path: 'gap.png' });
};
