const LOTS = require('../lots.js');
module.exports = async (req, res) => {
  const id = String(req.query.id || '').replace(/^TMA-/i, '');
  if (!/^ch_[A-Za-z0-9]+$/.test(id)) return res.status(404).json({ error: 'not found' });
  const r = await fetch('https://app.recurrente.com/api/checkouts/' + id, {
    headers: { 'X-SECRET-KEY': process.env.RECURRENTE_SECRET_KEY }
  });
  if (r.status === 404) return res.status(404).json({ error: 'not found' });
  if (!r.ok) return res.status(502).json({ error: 'unavailable' });
  const d = await r.json();
  const m = d.metadata || {};
  if (!LOTS.some(x => x.id === m.tma_lot)) return res.status(404).json({ error: 'not found' });
  if (d.status !== 'paid') return res.status(402).json({ error: 'unpaid' });
  res.status(200).json({ number: 'TMA-' + id, lot: m.tma_lot, name: m.tma_owner, date: d.created_at || null });
};
