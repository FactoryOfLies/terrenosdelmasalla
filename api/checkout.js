const LOTS = require('../lots.js');
module.exports = async (req, res) => {
  if (req.method !== 'POST') return res.status(405).end();
  const { lot, name, lang } = req.body || {};
  const l = LOTS.find(x => x.id === lot);
  const owner = String(name || '').trim().slice(0, 60);
  if (!l || owner.length < 2) return res.status(400).json({ error: 'invalid' });
  const site = process.env.SITE_URL || 'https://terrenosdelmasalla.vercel.app';
  const r = await fetch('https://app.recurrente.com/api/checkouts', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', 'X-SECRET-KEY': process.env.RECURRENTE_SECRET_KEY },
    body: JSON.stringify({
      items: [{ name: l[lang === 'es' ? 'es' : 'en'][0], amount_in_cents: Math.round(l.price * 100), currency: 'USD', quantity: 1 }],
      success_url: site + '/verify.html?new=1',
      cancel_url: site + '/',
      metadata: { tma_lot: l.id, tma_owner: owner }
    })
  });
  if (!r.ok) { console.error(r.status, await r.text()); return res.status(502).json({ error: 'payment' }); }
  const d = await r.json();
  res.status(200).json({ id: d.id, url: d.checkout_url });
};
