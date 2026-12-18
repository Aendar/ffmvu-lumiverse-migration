#!/bin/bash
cd /home/claude/ext/lumiverse
export PATH=/home/claude/scratch/node_modules/.bin:$PATH
if curl -s -o /dev/null http://127.0.0.1:7860/; then echo already; exit 0; fi
FRONTEND_DIR=/home/claude/ext/lumiverse/frontend/dist LUMIVERSE_HOST=127.0.0.1 nohup bun run src/index.ts > /home/claude/scratch/lumi.log 2>&1 &
echo $! > /home/claude/scratch/lumi.pid
for i in $(seq 1 40); do sleep 1; curl -s -o /dev/null http://127.0.0.1:7860/ && { echo up; exit 0; }; done; echo fail
