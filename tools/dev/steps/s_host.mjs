import fs from 'node:fs';
export default async (p) => {
  const { chatId } = JSON.parse(fs.readFileSync('/home/claude/scratch/ids.json','utf8'));
  await p.setViewportSize({ width: 1290, height: 1000 });
  await p.goto('http://127.0.0.1:7860/', { waitUntil: 'networkidle' });
  await p.evaluate(() => { localStorage.setItem('ffmvu.statusmenu.panelHeight.v1', '690'); });
  await p.goto('http://127.0.0.1:7860/chat/' + chatId, { waitUntil: 'networkidle' }); await p.waitForTimeout(2000);
  await p.locator('button[title="FF + MVU StatusMenu"]').click(); await p.waitForTimeout(1500);
  const r = await p.evaluate(() => { const h = document.querySelector('.ffsm-legacy-host'); const b = h.getBoundingClientRect(); return [b.width, b.height]; });
  console.log('HOST', JSON.stringify(r));
};
