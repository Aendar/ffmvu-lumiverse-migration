// Edit / delete / swipe old messages: every step prints the state the panel gets.
import { lab } from '../lab.mjs';
export default async (p) => {
  const L = await lab(p);
  const start = { 'снапшот': async chat => { await L.open(chat); await L.drop('/home/claude/scratch/snap_real.json'); }, 'с нуля': async chat => { await L.open(chat); } };
  const only = process.env.ONLY;
  for (const [name, begin] of Object.entries(start)) {
    if (only && !name.includes(only)) continue;
    const step = async (title, chat, fn) => { const r = await fn?.(); console.log(`  ${title}${typeof r === 'string' ? ' → ' + r : ''}\n     стейт: ${await L.state(chat)}`); };
    const fresh = async (title) => { console.log(`\n== Чат ${name} — ${title}`); const chat = await L.newChat(); await begin(chat); for (const t of [1, 2, 3, 4]) { const r = await L.turn(chat, t); if (r !== 'ok') console.log('  ход', t, r); } console.log('  начало:', await L.state(chat)); return chat; };
    let chat = await fresh('правки');
    let m = await L.msgs(chat);
    await step('правка ответа 2', chat, () => L.edit(chat, m.filter(x => !x.is_user)[2].id, 'Исправленный ответ 2 без блоков'));
    await step('правка своего сообщения 3', chat, () => L.edit(chat, m.filter(x => x.is_user)[2].id, 'ход 3 исправлен'));
    await step('правка приветствия (граница базы)', chat, () => L.edit(chat, m[0].id, 'Исправленное приветствие'));
    await step('следующий ход 5', chat, () => L.turn(chat, 5));
    chat = await fresh('удаления');
    m = await L.msgs(chat);
    await step('удалён ответ 2 (середина)', chat, () => L.del(chat, m.filter(x => !x.is_user)[2].id));
    await step('удалено своё сообщение 2', chat, () => L.del(chat, m.filter(x => x.is_user)[1].id));
    await step('следующий ход 5', chat, () => L.turn(chat, 5));
    await step('удалено приветствие (граница базы)', chat, () => L.del(chat, m[0].id));
    await step('следующий ход 6', chat, () => L.turn(chat, 6));
    await step('регенерация последнего', chat, () => L.gen(chat, '/regenerate'));
    console.log('    ', await L.tail(chat));
    const last = (await L.msgs(chat)).at(-1);
    await step('правка текста активного свайпа', chat, () => L.edit(chat, last.id, 'Исправленный второй свайп'));
    await step('свайп назад', chat, () => L.swipe(chat, last.id, 'left').then(() => {}));
    await step('свайп вперёд', chat, () => L.swipe(chat, last.id, 'right').then(() => {}));
    for (let i = 0; i < 20; i++) { const all = await L.msgs(chat); if (!all.length) break; await L.del(chat, all.at(-1).id); if (!all.at(-1).is_user) console.log(`  удалён последний ответ: ${await L.tail(chat) || '(пусто)'}\n     стейт: ${await L.state(chat)}`); }
    await step('новый ход 9 в опустевшем чате', chat, () => L.turn(chat, 9));
  }
};
