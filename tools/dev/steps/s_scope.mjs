import fs from 'node:fs';
export default async (p) => {
  const { chatId } = JSON.parse(fs.readFileSync('/home/claude/scratch/ids.json','utf8'));
  await p.setViewportSize({ width: 1300, height: 900 });
  await p.goto('http://127.0.0.1:7860/', { waitUntil: 'networkidle' });
  const chats = await p.evaluate(async () => { const r = await fetch('/api/v1/chats?limit=50').then(r => r.json()); return (r.data || r.chats || r).map(c => c.id); });
  const other = chats.find(id => id !== chatId);
  const avatarSrc = async (id) => {
    await p.goto('http://127.0.0.1:7860/chat/' + id, { waitUntil: 'networkidle' }); await p.waitForTimeout(1800);
    await p.locator('button[title="FF + MVU StatusMenu"]').click(); await p.waitForTimeout(1500);
    const img = p.locator('img[data-bind-img="Mainchar.Image"]').first();
    if (!(await img.count())) return 'no avatar slot (state not initialized?)';
    return (await img.getAttribute('src') || '').slice(0, 30) + ' visible=' + await img.isVisible();
  };
  console.log('chat A avatar:', await avatarSrc(chatId));
  console.log('chat B avatar:', await avatarSrc(other));
};
