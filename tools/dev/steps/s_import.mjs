import fs from 'node:fs';
export default async (p) => {
  const { chatId, charId } = JSON.parse(fs.readFileSync('/home/claude/scratch/ids.json','utf8'));
  const dialogs = [];
  p.on('dialog', async d => { dialogs.push(d.message()); await d.accept(); });
  await p.setViewportSize({ width: 1300, height: 900 });
  await p.goto('http://127.0.0.1:7860/chat/' + chatId, { waitUntil: 'networkidle' }); await p.waitForTimeout(2000);
  await p.locator('button[title="FF + MVU StatusMenu"]').click(); await p.waitForTimeout(1500);
  const toast = async () => { await p.waitForTimeout(1500); return (await p.locator('.ffsm-toast').allInnerTexts()).map(t => t.replace(/\n×$/, '')).join(' | '); };
  const drop = async (path, name) => {
    const content = fs.readFileSync(path, 'utf8');
    await p.evaluate(({ content, name }) => {
      const dt = new DataTransfer(); dt.items.add(new File([content], name, { type: 'application/json' }));
      const app = document.querySelector('.ffsm-app');
      app.dispatchEvent(new DragEvent('dragover', { dataTransfer: dt, bubbles: true, cancelable: true }));
      app.dispatchEvent(new DragEvent('drop', { dataTransfer: dt, bubbles: true, cancelable: true }));
    }, { content, name });
  };
  // export
  await p.getByText('Variables', { exact: true }).first().click(); await p.waitForTimeout(300);
  const dl = p.waitForEvent('download', { timeout: 8000 }).catch(() => null);
  await p.locator('button', { hasText: 'Download JSON' }).click();
  const d = await dl; console.log('download:', d?.suggestedFilename(), '| toast:', await toast());
  // wrong json
  await drop('/home/claude/ffmvu-lumiverse-migration/package.json', 'package.json');
  console.log('drop package.json →', await toast());
  // tampered
  await drop('/home/claude/scratch/tampered.json', 'tampered.json');
  console.log('drop tampered →', await toast(), '| confirm text:', JSON.stringify((dialogs.at(-1) || '').slice(0, 160)));
  // good snapshot on initialized chat
  await drop('/home/claude/packet/FFMVU_v046_Migration_Packet/state/FFMVU_Portable_Snapshot_turn_7_Clean_Scene_v2.json', 'snap.json');
  console.log('drop good →', await toast());
  // new chat: start from dropped snapshot
  const newChat = await p.evaluate(async (charId) => (await fetch('/api/v1/chats', { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ character_id: charId }) }).then(r => r.json())).id, charId);
  await p.goto('http://127.0.0.1:7860/chat/' + newChat, { waitUntil: 'networkidle' }); await p.waitForTimeout(2000);
  await p.locator('button[title="FF + MVU StatusMenu"]').click(); await p.waitForTimeout(1500);
  console.log('new chat screen has new-game:', await p.locator('.ffsm-app', { hasText: 'New Game' }).count());
  await drop('/home/claude/packet/FFMVU_v046_Migration_Packet/state/FFMVU_Portable_Snapshot_turn_7_Clean_Scene_v2.json', 'snap.json');
  console.log('new chat drop →', await toast(), '| confirm:', JSON.stringify((dialogs.at(-1) || '').slice(0, 120)));
  await p.waitForTimeout(1000);
  console.log('new chat initialized:', await p.locator('text=Андар Айнзем').count() > 0);
};
