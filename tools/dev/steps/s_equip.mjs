import fs from 'node:fs';
export default async (p) => {
  const { chatId } = JSON.parse(fs.readFileSync('/home/claude/scratch/ids.json','utf8'));
  p.on('dialog', async d => { console.log('DIALOG', d.type(), d.message().slice(0,120)); await d.accept(); });
  await p.setViewportSize({ width: 1300, height: 900 });
  await p.goto('http://127.0.0.1:7860/chat/' + chatId, { waitUntil: 'networkidle' }); await p.waitForTimeout(2000);
  await p.locator('button[title="FF + MVU StatusMenu"]').click(); await p.waitForTimeout(1500);
  await p.getByText('Items', { exact: true }).first().click(); await p.waitForTimeout(400);
  console.log('inventory tiles:', await p.locator('.grid-tile').count());
  await p.locator('button.item-menu-btn').first().click(); await p.waitForTimeout(300);
  const eq = p.locator('button.action-equip-btn').first();
  console.log('equip btn visible:', await eq.isVisible(), 'text:', await eq.innerText());
  await eq.click(); await p.waitForTimeout(300);
  const ov = p.locator('#ffmvu-equip-overlay');
  console.log('equip overlay visible:', await ov.isVisible(), '| options:', (await ov.locator('button').allInnerTexts()).join(', '));
  const r = await ov.evaluate(e => { const b = e.getBoundingClientRect(); let a = e.getRootNode().host; const chain = []; while (a) { const cs = getComputedStyle(a); if (cs.transform !== 'none' || cs.backdropFilter !== 'none' || cs.filter !== 'none' || cs.contain !== 'none' || cs.willChange.includes('transform')) chain.push((a.className||a.tagName).toString().slice(0,40) + ' t=' + cs.transform.slice(0,20) + ' bf=' + cs.backdropFilter + ' f=' + cs.filter + ' c=' + cs.contain); a = a.parentElement; } return { rect: [b.x, b.y, b.width, b.height].map(Math.round), vh: innerHeight, containingBlockAncestors: chain }; });
  console.log(JSON.stringify(r));
  await p.screenshot({ path: 'equip_overlay.png' });
  return;
  for (let i = 0; i < 8; i++) { await p.waitForTimeout(250); const t = await p.locator('.ffsm-toast').allInnerTexts(); if (t.length) { console.log('t+' + (i+1)*250, t); } }
  await p.getByText('Equipments', { exact: true }).first().click(); await p.waitForTimeout(400);
  console.log('equipment has sword:', await p.locator('.tab-content.active', { hasText: 'Тёмный двуручный' }).count(), '| inventory tiles now:', await p.locator('.grid-tile').count());
};
