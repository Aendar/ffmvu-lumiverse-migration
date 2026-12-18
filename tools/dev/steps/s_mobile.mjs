import fs from 'node:fs';
export default async (p) => {
  const { chatId } = JSON.parse(fs.readFileSync('/home/claude/scratch/ids.json','utf8'));
  await p.setViewportSize({ width: 390, height: 844 });
  await p.goto('http://127.0.0.1:7860/chat/' + chatId, { waitUntil: 'networkidle' });
  await p.waitForTimeout(2500);
  await p.locator('button[title="FF + MVU StatusMenu"]').click(); await p.waitForTimeout(2500);
};
