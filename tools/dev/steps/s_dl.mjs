export default async (p) => {
  await p.goto('http://127.0.0.1:7860/', { waitUntil: 'networkidle' });
  for (const name of ['Андар_ход-7.json', 'Andar_hod-7.ffmvu.json', 'Андар.ffmvu.json']) {
    const dl = p.waitForEvent('download', { timeout: 5000 }).catch(() => null);
    await p.evaluate(n => { const a = document.createElement('a'); a.href = URL.createObjectURL(new Blob(['{}'], { type: 'application/json' })); a.download = n; document.body.appendChild(a); a.click(); a.remove(); }, name);
    const d = await dl; console.log(name, '->', d ? d.suggestedFilename() : 'none');
  }
};
