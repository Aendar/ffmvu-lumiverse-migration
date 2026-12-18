export default async (p) => {
  await p.goto('http://127.0.0.1:7860/', { waitUntil: 'networkidle' });
  const r = await p.evaluate(async () => {
    const res = await fetch('/api/v1/spindle/install', { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ github_url: 'https://github.com/Aendar/ffmvu-lumiverse-migration' }) });
    const ext = await res.json();
    if (!ext.id) return ext;
    const perm = await fetch(`/api/v1/spindle/${ext.id}/permissions`, { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ grant: ['context_handler','interceptor','generation','chat_mutation'] }) }).then(r => r.text());
    const en = await fetch(`/api/v1/spindle/${ext.id}/enable`, { method: 'POST' }).then(r => r.text());
    return { id: ext.id, name: ext.name, version: ext.version, perm: perm.slice(0,300), en: en.slice(0,300) };
  });
  console.log(JSON.stringify(r).slice(0, 1200));
};
