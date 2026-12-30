// Two turns in a row: the first carries one broken operation, the second builds on the first.
import { lab } from '../lab.mjs';
export default async (p) => {
  await p.setViewportSize({ width: 2048, height: 1103 });
  const L = await lab(p);
  const chat = await L.newChat(); await L.open(chat);
  await L.drop('/home/claude/scratch/fixdemo/Андар после агента-ok.json');
  console.log('загружен:', await L.state(chat));
  const inv = () => L.seen.state.state.Mainchar.Inventory;
  console.log('ход 1:', await L.turn(chat, 's1 patch: ' + JSON.stringify([
    { op: 'add', path: '/Mainchar/Inventory/Фонарь', value: { Name: 'Фонарь', Qty: 1 } },
    { op: 'replace', path: '/Mainchar/Inventory/Призрачный ключ/Qty', value: 2 },
    { op: 'remove', path: '/Mainchar/Inventory/Нет такого' },
  ])));
  console.log('после хода 1:', await L.state(chat), 'фонарь:', JSON.stringify(inv()['Фонарь']), 'погода:', L.seen.state.state.World.Weather[0]);
  const toast = (await p.locator('body').innerText()).split('\n').filter(line => /пропущено/.test(line));
  console.log('уведомление:', toast.join(' | '));
  await p.screenshot({ path: '/home/claude/scratch/salvage_toast.png' });
  console.log('ход 2:', await L.turn(chat, 's2 patch: ' + JSON.stringify([{ op: 'replace', path: '/Mainchar/Inventory/Фонарь/Qty', value: 3 }])));
  console.log('после хода 2:', await L.state(chat), 'фонарь:', JSON.stringify(inv()['Фонарь']), 'погода:', L.seen.state.state.World.Weather[0]);
  await p.getByText('Items', { exact: true }).first().click(); await p.waitForTimeout(800);
  await p.screenshot({ path: '/home/claude/scratch/salvage_items.png', clip: await p.locator('.ffsm-app').boundingBox() });
};
