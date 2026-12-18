export default async (p) => {
  await p.goto('http://127.0.0.1:7860/', { waitUntil: 'networkidle' });
  const r = await p.evaluate(async () => {
    const j = (u, b) => fetch(u, { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify(b) }).then(r => r.json());
    const ch = await j('/api/v1/characters', { name: 'Рассказчик', description: 'Мир Yr Aethfaes', first_mes: 'Моросящий дождь стучит по крыше лесной усадьбы.' });
    const chat = await j('/api/v1/chats', { character_id: ch.id });
    return { charId: ch.id, chatId: chat.id, err: ch.error || chat.error };
  });
  console.log(JSON.stringify(r));
  require_fs: { const fs = await import('node:fs'); fs.writeFileSync('/home/claude/scratch/ids.json', JSON.stringify(r)); }
};
