// Clothes across an update and a rollback of the extension.
// PHASE=old (build before 1.8) -> PHASE=new (this build) -> PHASE=back (old build again) -> PHASE=again (this build).
import fs from 'node:fs';
import { lab } from '../lab.mjs';
const FILE = '/home/claude/scratch/outfit.json';
export default async (p) => {
  await p.setViewportSize({ width: 1290, height: 1000 });
  const L = await lab(p); const phase = process.env.PHASE || 'new';
  await p.evaluate(() => localStorage.setItem('ffmvu.statusmenu.panelHeight.v1', '690'));
  const outfit = () => JSON.stringify(L.seen.state?.state?.Mainchar?.Outfit ?? null);
  const schema = () => L.seen.state?.state?.MVUStatMenu_DB_Ver;
  if (phase === 'old') {
    const chat = await L.newChat(); await L.open(chat); await L.drop(process.env.SNAP || '/home/claude/scratch/snap_real.json');
    console.log('ход 1:', await L.turn(chat, 'o1')); console.log('ход 2:', await L.turn(chat, 'o2'));
    console.log(await L.state(chat), schema(), outfit().slice(0, 160)); fs.writeFileSync(FILE, JSON.stringify({ chat })); return;
  }
  const { chat } = JSON.parse(fs.readFileSync(FILE, 'utf8'));
  console.log('вход:', await L.state(chat), schema()); console.log(outfit());
  if (phase === 'back') { console.log('ход старой сборкой:', await L.turn(chat, 'b1')); console.log(await L.state(chat), schema(), outfit().slice(0, 160)); return; }
  if (phase === 'again') { console.log('ход:', await L.turn(chat, 'g1')); console.log(await L.state(chat), schema(), outfit().slice(0, 300)); return; }
  await p.getByText('Wardrobe', { exact: true }).first().click(); await p.waitForTimeout(700);
  const shot = async name => p.screenshot({ path: name, clip: await p.locator('.ffsm-app').boundingBox() });
  await shot('outfit1.png');
  const root = p.locator('.ffsm-legacy-host');
  await root.locator('.tab-content.active').getByRole('button', { name: 'Снять' }).first().click(); await p.waitForTimeout(1500); await shot('outfit2.png');
  console.log('снял на панели:', outfit());
  const key = Object.keys(L.seen.state.state.Mainchar.Outfit);
  console.log('ход новым пресетом:', await L.turn(chat, 'n1 patch: ' + JSON.stringify([
    { op: 'replace', path: `/Mainchar/Outfit/${key[2]}/Worn`, value: false }, { op: 'add', path: `/Mainchar/Outfit/${key[3]}/State`, value: 'в засохшей глине' },
    { op: 'add', path: '/Mainchar/Outfit/Плащ', value: { Name: 'Дорожный плащ (Серый)', Slot: 'Outerwear', Look: 'плотная шерсть; длинный, с капюшоном', Worn: true } }])));
  console.log(await L.state(chat), outfit());
  console.log('ход старым пресетом:', await L.turn(chat, 'n2 patch: ' + JSON.stringify([
    { op: 'add', path: '/Mainchar/Outfit/Wardrobe/Плащ', value: { Name: 'Дорожный плащ', Type: 'Clothing', Slot: 'Torso', Layer: 'Outerwear', Placement: '', Color: 'Серый', Material: 'плотная шерсть', Appearance: 'длинный, с капюшоном', Condition: 'мокрый', Arrangement: 'снят' } },
    { op: 'remove', path: '/Mainchar/Outfit/Worn/Плащ' }])));
  console.log(await L.state(chat), outfit());
  await p.getByText('Wardrobe', { exact: true }).first().click(); await p.waitForTimeout(700); await shot('outfit3.png');
  await p.getByText('Overview', { exact: true }).first().click(); await p.waitForTimeout(700); await shot('outfit_ov.png');
};
