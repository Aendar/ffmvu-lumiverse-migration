// Familiar without a Name tuple: labels on Overview, Familiars, Wardrobe.
import fs from 'node:fs';
export default async (p) => {
  const { charId } = JSON.parse(fs.readFileSync('/home/claude/scratch/ids.json','utf8'));
  p.on('dialog', d => d.accept());
  await p.setViewportSize({ width: 1290, height: 900 });
  await p.goto('http://127.0.0.1:7860/', { waitUntil: 'networkidle' });
  await p.evaluate(() => localStorage.setItem('ffmvu.statusmenu.panelHeight.v1', '690'));
  const chatId = await p.evaluate(async (charId) => (await fetch('/api/v1/chats', { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ character_id: charId }) }).then(r => r.json())).id, charId);
  await p.goto('http://127.0.0.1:7860/chat/' + chatId, { waitUntil: 'networkidle' }); await p.waitForTimeout(2000);
  await p.locator('button[title="FF + MVU StatusMenu"]').click(); await p.waitForTimeout(1500);
  const arm = p.locator('.ffsm-app button', { hasText: /^Arm$/ }); if (await arm.count()) { await arm.click(); await p.waitForTimeout(1000); }
  const content = fs.readFileSync(process.env.SNAP || '/home/claude/scratch/snap_fam.json', 'utf8');
  await p.evaluate((content) => {
    const dt = new DataTransfer(); dt.items.add(new File([content], 'snap.json', { type: 'application/json' }));
    const app = document.querySelector('.ffsm-app');
    app.dispatchEvent(new DragEvent('dragover', { dataTransfer: dt, bubbles: true, cancelable: true }));
    app.dispatchEvent(new DragEvent('drop', { dataTransfer: dt, bubbles: true, cancelable: true }));
  }, content);
  await p.waitForTimeout(2000); console.log('databank toast after drop:', await p.getByText('added to chat databank').count()); await p.waitForTimeout(1000);
  await p.screenshot({ path: 'dbg.png' }); console.log((await p.locator('.ffsm-toast').allInnerTexts()).join(' | '));
  for (const tab of ['Overview', 'Familiars', 'Wardrobe']) {
    await p.getByText(tab, { exact: true }).first().click(); await p.waitForTimeout(1300);
    const seen = await p.evaluate(() => { const t = document.querySelector('.ffsm-legacy-host').shadowRoot.querySelector('.tab-content.active');
      return { name: t.querySelector('[data-bind-val="Name"]')?.textContent, options: [...t.querySelectorAll('option')].map(o => o.textContent), owners: [...t.querySelectorAll('.outfit-owner-btn')].map(o => o.textContent), fam: [...t.querySelectorAll('.ov-fam .ov-who-name')].map(o => o.textContent), rawId: t.textContent.includes('npc_0001') }; });
    console.log(tab, JSON.stringify(seen));
    await p.locator('.ffsm-app').screenshot({ path: `fam_${tab}.png` });
  }
  console.log('chat', chatId, 'databank toast:', await p.getByText('added to chat databank').count());
};
