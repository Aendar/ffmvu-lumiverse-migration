import fs from 'node:fs';
export default async (p) => {
  const { chatId } = JSON.parse(fs.readFileSync('/home/claude/scratch/ids.json','utf8'));
  p.on('dialog', async d => { console.log('BROWSER DIALOG', d.message().slice(0,80)); await d.accept(); });
  await p.setViewportSize({ width: 1300, height: 900 });
  await p.goto('http://127.0.0.1:7860/chat/' + chatId, { waitUntil: 'networkidle' }); await p.waitForTimeout(2000);
  await p.locator('button[title="FF + MVU StatusMenu"]').click(); await p.waitForTimeout(1500);
  const controls = p.locator('.ffsm-tabbar-controls');
  console.log('tab row controls:', (await controls.locator('button').allInnerTexts()).join(' | '));
  await p.locator('.ffsm-app').screenshot({ path: 'rc_tabrow.png', clip: undefined });
  // break the chat: add a user + assistant message FFMVU never saw
  const already = await p.locator('.ffsm-app', { hasText: 'не сходится' }).count();
  const added = already ? 'skipped (already broken)' : await p.evaluate(async (chatId) => {
    const post = (body) => fetch(`/api/v1/chats/${chatId}/messages`, { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify(body) }).then(r => r.status);
    return [await post({ is_user: true, name: 'User', content: 'Я осматриваюсь.' }), await post({ is_user: false, name: 'Рассказчик', content: 'Ответ без FFMVU.' })];
  }, chatId);
  console.log('messages added:', added);
  if (!already) { await p.locator('.ffsm-tabbar-controls button', { hasText: '⟳' }).click(); await p.waitForTimeout(1500); }
  const body = p.locator('.ffsm-app');
  console.log('recovery screen:', (await body.innerText()).replace(/\n+/g, ' / ').slice(0, 420));
  await body.screenshot({ path: 'rc_screen.png' });
  const btn = p.locator('.ffsm-app button', { hasText: 'Продолжить с последнего известного состояния' });
  await btn.click(); await p.waitForTimeout(300);
  console.log('after first click:', await p.locator('.ffsm-app button.ffsm-btn-primary').innerText());
  await p.locator('.ffsm-app button.ffsm-btn-primary').click();
  await p.locator('.ffsm-toast-ok').waitFor({ timeout: 10000 }).catch(() => {});
  console.log('toasts:', await p.locator('.ffsm-toast').allInnerTexts());
  await p.waitForTimeout(1200);
  console.log('menu back:', await p.locator('text=Андар Айнзем').count() > 0, '| tab controls:', (await p.locator('.ffsm-tabbar-controls button').allInnerTexts()).join(' | '));
};
