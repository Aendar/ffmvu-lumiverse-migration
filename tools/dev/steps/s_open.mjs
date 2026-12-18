import fs from 'node:fs';
export default async (p) => {
  const { chatId } = JSON.parse(fs.readFileSync('/home/claude/scratch/ids.json','utf8'));
  await p.goto('http://127.0.0.1:7860/chat/' + chatId, { waitUntil: 'networkidle' });
  await p.waitForTimeout(3000);
  const btn = p.locator('button[title="FF + MVU StatusMenu"]');
  console.log('toggle count', await btn.count());
  if (await btn.count()) { await btn.first().click(); await p.waitForTimeout(2500); }
};
