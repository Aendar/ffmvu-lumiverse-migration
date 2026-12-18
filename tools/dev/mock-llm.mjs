// Tiny OpenAI-compatible stand-in for local FFMVU checks: every reply writes
// its own number into /World/Weather, so a state can be traced to its message.
// The number is taken from the last user message ("ход 3" -> "Погода-3"),
// plus ".rN" for the Nth reply to the same text (regenerate / swipe).
// "ход 3 patch: [{...}]" makes the reply carry those operations as well.
import http from 'node:http';
import fs from 'node:fs';
const seen = new Map();
http.createServer((req, res) => {
  let raw = ''; req.on('data', c => raw += c); req.on('end', () => {
    if (req.url.includes('/models')) { res.setHeader('content-type', 'application/json'); return res.end(JSON.stringify({ data: [{ id: 'mock', object: 'model' }] })); }
    let body = {}; try { body = JSON.parse(raw); } catch {}
    fs.writeFileSync('last-request.json', JSON.stringify(body, null, 1)); // the exact prompt, for checking presets
    const text = m => typeof m?.content === 'string' ? m.content : (m?.content ?? []).map(x => x.text ?? '').join('');
    const users = (body.messages ?? []).filter(m => m.role === 'user').map(text);
    const tag = [...users].reverse().map(t => /ход\s+([\w-]+)/i.exec(t)?.[1]).find(Boolean) ?? '0';
    const n = (seen.get(tag) ?? 0) + 1; seen.set(tag, n);
    let extra = []; try { extra = JSON.parse(/patch:\s*(\[[\s\S]*\])/.exec(users.at(-1))?.[1] ?? '[]'); } catch {}
    const weather = 'Погода-' + tag + (n > 1 ? '.r' + n : '');
    const all = JSON.stringify(body.messages ?? []);
    console.log(new Date().toISOString(), 'reply', weather, '| model sees weather:', /"Weather\\*":\s*\\*"([^"\\]+)/.exec(all)?.[1] ?? /Weather[^А-Яа-яA-Za-z]+([^"\\\],}]+)/.exec(all)?.[1], '| messages', body.messages?.length);
    const out = `<gametxt>Ответ ${weather}.</gametxt>\n<UpdateVariable><JSONPatch>${JSON.stringify([{ op: 'replace', path: '/World/Weather', value: weather }, ...extra])}</JSONPatch></UpdateVariable>`;
    if (body.stream === false) { res.setHeader('content-type', 'application/json'); return res.end(JSON.stringify({ id: 'x', object: 'chat.completion', model: 'mock', choices: [{ index: 0, message: { role: 'assistant', content: out }, finish_reason: 'stop' }], usage: { prompt_tokens: 1, completion_tokens: 1, total_tokens: 2 } })); }
    res.writeHead(200, { 'content-type': 'text/event-stream' });
    const send = d => res.write('data: ' + JSON.stringify({ id: 'x', object: 'chat.completion.chunk', model: 'mock', choices: [d] }) + '\n\n');
    send({ index: 0, delta: { role: 'assistant', content: out.slice(0, 40) } }); send({ index: 0, delta: { content: out.slice(40) } }); send({ index: 0, delta: {}, finish_reason: 'stop' });
    res.end('data: [DONE]\n\n');
  });
}).listen(8900, '127.0.0.1', () => console.log('mock llm on 8900'));
