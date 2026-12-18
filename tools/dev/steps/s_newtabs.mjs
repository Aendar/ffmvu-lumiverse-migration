// Live check of the tabs Attributes, Items, Familiars, World, People on a generated
// state with familiars (SNAP): every button once, owner shared between tabs.
import fs from 'node:fs';
import { BASE } from '../lab.mjs';
export default async (p) => {
  const { charId } = JSON.parse(fs.readFileSync('/home/claude/scratch/ids.json', 'utf8'));
  p.on('dialog', async d => { console.log('DIALOG', d.type(), d.message().slice(0, 120)); await d.accept(); });
  await p.setViewportSize({ width: 1290, height: 1000 });
  await p.goto(BASE + '/', { waitUntil: 'networkidle' });
  await p.evaluate(() => localStorage.setItem('ffmvu.statusmenu.panelHeight.v1', '690'));
  const chatId = await p.evaluate(async id => (await fetch('/api/v1/chats', { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ character_id: id }) }).then(r => r.json())).id, charId);
  await p.goto(BASE + '/chat/' + chatId, { waitUntil: 'networkidle' }); await p.waitForTimeout(1500);
  await p.locator('button[title="FF + MVU StatusMenu"]').click(); await p.waitForTimeout(1500);
  const arm = p.locator('.ffsm-app button', { hasText: /^Arm$/ }); if (await arm.count()) { await arm.click(); await p.waitForTimeout(1000); }
  await p.evaluate(content => {
    const dt = new DataTransfer(); dt.items.add(new File([content], 'snap.json', { type: 'application/json' }));
    const app = document.querySelector('.ffsm-app');
    for (const type of ['dragover', 'drop']) app.dispatchEvent(new DragEvent(type, { dataTransfer: dt, bubbles: true, cancelable: true }));
  }, fs.readFileSync(process.env.SNAP || '/home/claude/scratch/snap_full.json', 'utf8'));
  await p.waitForTimeout(3000);
  for (const x of await p.getByRole('button', { name: 'Dismiss' }).all()) await x.click().catch(() => {});

  const tab = async name => { await p.locator('.tab-btn', { hasText: new RegExp('^' + name + '$') }).click(); await p.waitForTimeout(500); };
  const active = () => p.locator('.tab-content.active');
  const text = async () => (await active().innerText()).replace(/\s+/g, ' ');
  const toast = async () => (await p.locator('.ffsm-toast').allInnerTexts()).join(' | ').replace(/\s+/g, ' ');
  const shot = async name => p.screenshot({ path: `nt_${name}.png`, clip: await p.locator('.ffsm-app').boundingBox() });
  const ok = (what, value) => console.log(value ? 'ok  ' : 'FAIL', what);

  await tab('Attributes');
  const plus = active().locator('.at-plus');
  ok('five «+» with free points', await plus.count() === 5);
  await plus.nth(2).click(); await p.waitForTimeout(1500);
  ok('Constitution 21, 4 points left, ST keeps the buff', /CON 21/.test(await text()) && /свободных очков: 4/.test(await text()) && /154/.test(await text()));
  console.log('     toast:', await toast());
  await shot('attributes');
  await active().locator('.tk-entry').first().click(); await p.waitForTimeout(400);
  ok('entry opens details', await p.locator('#detail-modal').isVisible()); await shot('detail');
  await p.waitForTimeout(3500); ok('a refresh does not close it', await p.locator('#detail-modal').isVisible());
  await p.getByRole('button', { name: 'Изменить' }).click(); await p.locator('#detail-body textarea').last().fill('Новое имя'); await p.getByRole('button', { name: 'Сохранить' }).click(); await p.waitForTimeout(1500);
  ok('edit saved and shown', (await text()).includes('Новое имя') && !await p.locator('#detail-modal').isVisible());

  await tab('Items');
  const before = await text();
  await active().getByRole('button', { name: 'Снять' }).first().click(); await p.waitForTimeout(1500);
  ok('«Снять» moves the sword to the inventory', before.includes('ЭКИПИРОВКА · 3') && (await text()).includes('ЭКИПИРОВКА · 2') && (await text()).includes('ИНВЕНТАРЬ · 9'));
  await active().getByRole('button', { name: 'Надеть' }).first().click(); await p.waitForTimeout(500);
  const picker = p.locator('#ffmvu-equip-overlay');
  ok('«Надеть» asks who', await picker.isVisible()); console.log('     picker:', (await picker.locator('button').allInnerTexts()).join(', ')); await shot('picker');
  await picker.locator('button', { hasText: 'Мира' }).first().click(); await p.waitForTimeout(1500);
  ok('the item left the inventory', (await text()).includes('ИНВЕНТАРЬ · 8'));
  await active().locator('.tk-owners button', { hasText: 'Мира' }).click(); await p.waitForTimeout(600);
  ok('Mira wears it', (await text()).includes('ЭКИПИРОВКА · 2')); await shot('items_mira');
  await tab('Familiars'); ok('Familiars opens Mira', (await text()).includes('Полуэльф'));
  await active().locator('.fm-card', { hasText: 'Ная' }).click(); await p.waitForTimeout(600);
  ok('card switches to Naya', (await text()).includes('Лисица')); await shot('familiars');
  console.log('     pictures to edit:', await p.locator('.img-edit-btn').evaluateAll(els => els.map(e => [e.dataset.saveRoot, e.dataset.saveLeaf, e.closest('.tab-content')?.id].join('.')).join(', ')));
  await active().locator('.img-edit-btn').first().click(); await p.waitForTimeout(400); await shot('image_editor');
  const chooser = p.waitForEvent('filechooser');
  await p.locator('#ffmvu-image-edit-overlay button', { hasText: /Выбрать файл/ }).click();
  await (await chooser).setFiles('/home/claude/scratch/red.png'); await p.waitForTimeout(2500);
  const pictures = () => p.locator('.tab-content.active img').evaluateAll(els => els.filter(e => e.offsetParent && e.naturalWidth).length);
  ok('portrait and card show the new picture', await pictures() >= 2); await shot('portrait');
  const fight = active().locator('input[type=checkbox]').nth(1); const was = await fight.isChecked();
  await fight.click(); await p.waitForTimeout(1500);
  ok('«в бою» toggles', await active().locator('input[type=checkbox]').nth(1).isChecked() !== was);
  await tab('Wardrobe'); ok('Wardrobe follows Naya', (await text()).includes('Лента для волос'));
  await tab('Items'); await active().locator('.tk-owners button').first().click(); await p.waitForTimeout(500);
  await tab('Wardrobe'); ok('and the hero', (await text()).includes('рубаха'));
  await tab('World'); ok('World', (await text()).includes('Паводок')); await shot('world');
  await tab('People'); ok('People', (await text()).includes('Рыжий Кай')); await shot('people');
  await tab('Overview'); await active().locator('.ov-fam').nth(1).click(); await p.waitForTimeout(700);
  ok('a familiar in Overview opens her own page', /Лисица/.test(await text())); await shot('from_overview');
  await tab('Overview'); ok('Overview shows the picture too', await pictures() >= 1);
  await tab('Attributes');
  console.log('tabs:', (await p.locator('.tab-btn').allInnerTexts()).join(' · '), '| chat', chatId);
};
