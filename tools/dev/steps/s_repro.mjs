import fs from 'node:fs';
export default async (p) => {
  const { chatId } = JSON.parse(fs.readFileSync('/home/claude/scratch/ids.json','utf8'));
  p.on('dialog', d => { console.log('DIALOG', d.message().slice(0,120)); d.accept(); });
  await p.setViewportSize({ width: 1300, height: 900 });
  await p.goto('http://127.0.0.1:7860/', { waitUntil: 'networkidle' });
  await p.evaluate(() => localStorage.setItem('ffmvu.statusmenu.panelHeight.v1', '640'));
  await p.goto('http://127.0.0.1:7860/chat/' + chatId, { waitUntil: 'networkidle' }); await p.waitForTimeout(2000);
  await p.locator('button[title="FF + MVU StatusMenu"]').click(); await p.waitForTimeout(1500);
  await p.getByText('Variables', { exact: true }).first().click(); await p.waitForTimeout(500);
  for (const k of ['Outfit','Worn','Рубаха']) { await p.locator('#tab-variables summary', { hasText: k }).first().click(); await p.waitForTimeout(250); }
  const probe = () => p.evaluate(() => {
    const host = document.querySelector('.ffsm-legacy-host'); const sh = host.shadowRoot;
    const scrollers = [...sh.querySelectorAll('*')].filter(e => e.scrollHeight > e.clientHeight + 5 && /(auto|scroll)/.test(getComputedStyle(e).overflowY));
    const worn = [...sh.querySelectorAll('#tab-variables details')].find(d => d.querySelector(':scope>summary .ve-key')?.textContent === 'Worn');
    return { scrollers: scrollers.map(e => (e.id||'') + '.' + e.className + ':' + Math.round(e.scrollTop)), wornOpen: worn?.open ?? null };
  });
  // scroll to the Color row of Рубаха
  const colorRow = p.locator('#tab-variables .ve-leaf', { hasText: /тёмно-серый|графитовый/ }).first();
  await colorRow.scrollIntoViewIfNeeded();
  console.log('BEFORE', JSON.stringify(await probe()));
  await colorRow.locator('button', { hasText: /^Edit$/ }).click(); await p.waitForTimeout(400);
  const cur = await colorRow.locator('.ve-value').innerText(); const nxt = cur.includes('графит') ? 'тёмно-серый' : 'графитовый'; await p.locator('.ffsm-app textarea').last().fill(nxt);
  await p.locator('button', { hasText: /^Save$/ }).first().click(); await p.waitForTimeout(2500);
  console.log('AFTER ', JSON.stringify(await probe()));
  console.log('value updated:', await p.locator('#tab-variables .ve-value', { hasText: nxt }).count()); await p.locator('.ffsm-app').screenshot({ path: 'repro_after.png' });
};
