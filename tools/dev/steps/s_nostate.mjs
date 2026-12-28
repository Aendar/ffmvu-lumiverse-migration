// A snapshot whose clothes carry State: after one turn no garment has it, and a write to it is dropped.
import { lab } from '../lab.mjs';
export default async (p) => {
  await p.setViewportSize({ width: 2048, height: 1103 });
  const L = await lab(p);
  const count = () => {
    const s = L.seen.state?.state; if (!s) return 'нет стейта';
    const owners = [s.Mainchar, ...Object.values(s.Familiar ?? {})];
    return owners.flatMap(o => Object.values(o.Outfit ?? {})).filter(g => 'State' in g).length;
  };
  const chat = await L.newChat(); await L.open(chat);
  await L.drop('/home/claude/scratch/fixdemo/Андар после агента-ok.json');
  console.log('после загрузки:', await L.state(chat), L.seen.state?.state?.MVUStatMenu_DB_Ver, 'вещей с State:', count());
  const key = Object.keys(L.seen.state.state.Mainchar.Outfit)[1];
  console.log('ход:', await L.turn(chat, 'w1 patch: ' + JSON.stringify([{ op: 'add', path: `/Mainchar/Outfit/${key}/State`, value: 'Выстирано, отжато, развешено' }])));
  console.log('после хода:', await L.state(chat), 'вещей с State:', count(), 'погода:', L.seen.state.state.World.Weather[0], JSON.stringify(L.seen.state.state.Mainchar.Outfit[key]));
  await p.getByText('Wardrobe', { exact: true }).first().click(); await p.waitForTimeout(800);
  await p.screenshot({ path: '/home/claude/scratch/nostate_wardrobe.png', clip: await p.locator('.ffsm-app').boundingBox() });
};
