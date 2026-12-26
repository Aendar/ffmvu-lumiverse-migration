// FFMVU snapshot fix: checks a snapshot with the engine itself and writes a copy
// the panel accepts. Built into one file by scripts/build-snapshot-fix.mjs.
//
//   node ffmvu-fix.mjs                 every .json next to this file
//   node ffmvu-fix.mjs a.json b.json   these files
//   node ffmvu-fix.mjs --check a.json  only say what is wrong, write nothing
import { readFileSync, readdirSync, statSync, writeFileSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { webcrypto } from 'node:crypto';
import { fixSnapshotText } from '../../dist/src/tools/snapshot-fix.js';

if (!globalThis.crypto?.subtle) Object.defineProperty(globalThis, 'crypto', { value: webcrypto, configurable: true });
const VERSION = typeof __FFMVU_VERSION__ === 'string' ? __FFMVU_VERSION__ : 'dev';

const say = (line = '') => process.stdout.write(line + '\n');
const list = (title, lines, limit = 25) => {
  if (!lines.length) return;
  say('  ' + title);
  for (const line of lines.slice(0, limit)) say('    - ' + line);
  if (lines.length > limit) say('    … и ещё ' + (lines.length - limit));
};
const outputName = file => file.replace(/\.json$/i, '') + '-ok.json';

async function handle(file, checkOnly) {
  say('');
  say('=== ' + path.basename(file));
  let raw;
  try { raw = readFileSync(file, 'utf8'); } catch (error) {
    say('  НЕ ПРОЧИТАТЬ: ' + error.message);
    return false;
  }
  const report = await fixSnapshotText(raw);
  if (report.ok && !report.changed) {
    say('  ОК: движок принимает файл как есть, чинить нечего (схема ' + report.reducerVersion + ').');
    return true;
  }
  list('Исправлено:', report.fixes);
  list('Этого движок не сохранит (агент записал поле, которого нет в схеме, или запись уже не нужна):', report.dropped);
  if (!report.ok) {
    list('НЕ ПОЧИНИТЬ без тебя или агента:', report.problems);
    say('  Файл не записан.');
    return false;
  }
  if (checkOnly) {
    say('  Можно починить: запусти без --check.');
    return true;
  }
  const target = outputName(file);
  writeFileSync(target, JSON.stringify(report.snapshot, null, 2) + '\n', 'utf8');
  say('  ГОТОВО: ' + path.basename(target) + ' (схема ' + report.reducerVersion + ', движок его принимает)');
  say('  Загрузить: панель FFMVU → Variables → Import JSON.');
  return true;
}

async function main() {
  if (typeof structuredClone !== 'function') {
    say('Node.js слишком старый: нужен 18 или новее (или Bun).');
    return 1;
  }
  const args = process.argv.slice(2);
  const checkOnly = args.includes('--check');
  let files = args.filter(arg => arg !== '--check');
  say('FFMVU · проверка и починка снапшота · движок ' + VERSION);
  if (!files.length) {
    const here = path.dirname(fileURLToPath(import.meta.url));
    files = readdirSync(here)
      .filter(name => /\.json$/i.test(name) && !/-ok\.json$/i.test(name) && !/^package(-lock)?\.json$/i.test(name))
      .map(name => path.join(here, name))
      .filter(file => statSync(file).isFile());
    if (!files.length) {
      say('');
      say('Рядом со скриптом нет .json. Положи файл снапшота в эту папку и запусти ещё раз,');
      say('или перетащи файл прямо на «Починить снапшот.cmd».');
      return 1;
    }
  }
  let failed = 0;
  for (const file of files) if (!await handle(path.resolve(file), checkOnly)) failed += 1;
  say('');
  if (failed) say('Не получилось: ' + failed + ' из ' + files.length + '. Что не так — написано выше.');
  return failed ? 1 : 0;
}

process.exitCode = await main();
