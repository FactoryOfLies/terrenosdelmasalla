const crypto = require('crypto');
const LOTS = require('../lots.js');

async function db(...cmd) {
  const url = process.env.KV_REST_API_URL || process.env.UPSTASH_REDIS_REST_URL;
  const token = process.env.KV_REST_API_TOKEN || process.env.UPSTASH_REDIS_REST_TOKEN;
  const r = await fetch(url, { method: 'POST', headers: { Authorization: 'Bearer ' + token }, body: JSON.stringify(cmd) });
  if (!r.ok) throw new Error('database ' + r.status);
  return (await r.json()).result;
}

async function numberFor(id) {
  for (let i = 0; i < 5; i++) {
    const saved = await db('GET', 'checkout:' + id);
    if (saved) return String(saved);
    const n = String(crypto.randomInt(10000000, 100000000));
    if (await db('SET', 'cert:' + n, id, 'NX')) await db('SET', 'checkout:' + id, n, 'NX');
  }
  throw new Error('no number');
}

module.exports = async (req, res) => {
  try {
    const q = String(req.query.id || '').replace(/^TMA-/i, '');
    let id = null;
    if (/^\d{8}$/.test(q)) id = await db('GET', 'cert:' + q);
    else if (/^ch_[A-Za-z0-9]+$/.test(q)) id = q;
    if (!id) return res.status(404).json({ error: 'not found' });
    const r = await fetch('https://app.recurrente.com/api/checkouts/' + id, {
      headers: { 'X-SECRET-KEY': process.env.RECURRENTE_SECRET_KEY }
    });
    if (r.status === 404) return res.status(404).json({ error: 'not found' });
    if (!r.ok) throw new Error('recurrente ' + r.status);
    const d = await r.json();
    const m = d.metadata || {};
    if (!LOTS.some(x => x.id === m.tma_lot)) return res.status(404).json({ error: 'not found' });
    if (d.status !== 'paid') return res.status(402).json({ error: 'unpaid' });
    res.status(200).json({ number: await numberFor(id), lot: m.tma_lot, name: m.tma_owner, date: d.created_at || null });
  } catch (e) {
    console.error(e);
    res.status(502).json({ error: 'unavailable' });
  }
};
