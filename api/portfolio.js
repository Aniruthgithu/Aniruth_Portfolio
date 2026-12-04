const { isAuthenticated, readJsonBody } = require('./_lib/auth');
const { loadPortfolio, savePortfolio } = require('./_lib/store');

module.exports = async function handler(req, res) {
  res.setHeader('Cache-Control', 'no-store');

  if (req.method === 'GET') {
    try {
      const result = await loadPortfolio();
      return res.status(200).json(result);
    } catch (err) {
      return res.status(500).json({ error: err.message || 'Failed to load portfolio data.' });
    }
  }

  if (req.method === 'PUT' || req.method === 'POST') {
    if (!isAuthenticated(req)) {
      return res.status(401).json({ error: 'Unauthorized. Please log in as admin.' });
    }

    try {
      const body = await readJsonBody(req);
      const payload = body && body.data ? body.data : body;
      const result = await savePortfolio(payload);
      return res.status(200).json(result);
    } catch (err) {
      const status = err.statusCode || 500;
      return res.status(status).json({ error: err.message || 'Failed to save portfolio data.' });
    }
  }

  res.setHeader('Allow', 'GET, PUT, POST');
  return res.status(405).json({ error: 'Method not allowed' });
};
