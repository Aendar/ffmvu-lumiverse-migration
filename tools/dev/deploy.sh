#!/bin/bash
# Copy the locally built extension into the local Lumiverse install and restart it.
set -e
SRC=/home/claude/ffmvu-lumiverse-migration
DST=/home/claude/ext/lumiverse/data/extensions/ffmvu_migration_bridge/repo
rm -rf $DST/dist && cp -r $SRC/dist $DST/dist
cp $SRC/spindle.json $DST/spindle.json
cd /home/claude/scratch && node -e "
const { chromium } = require('playwright-core');
(async () => {
  const ctx = await chromium.launchPersistentContext('/home/claude/scratch/chrome-profile', { executablePath: '/usr/bin/google-chrome', args: ['--no-sandbox'] });
  const p = ctx.pages()[0] ?? await ctx.newPage();
  await p.goto('http://127.0.0.1:7860/', { waitUntil: 'networkidle' });
  const r = await p.evaluate(async () => { const l = await fetch('/api/v1/spindle').then(r => r.json()); const e = (l.extensions||l).find(x => x.identifier === 'ffmvu_migration_bridge'); return fetch('/api/v1/spindle/' + e.id + '/restart', { method: 'POST' }).then(r => r.status); });
  console.log('restart', r); await ctx.close();
})();"
sleep 3
