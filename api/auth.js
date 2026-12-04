const {
  verifyPassword,
  createSessionToken,
  isAuthenticated,
  setSessionCookie,
  clearSessionCookie,
  readJsonBody
} = require('./_lib/auth');
const { getStorageStatus } = require('./_lib/store');

module.exports = async function handler(req, res) {
  res.setHeader('Cache-Control', 'no-store');

  if (req.method === 'GET') {
    return res.status(200).json({
      authenticated: isAuthenticated(req),
      storage: getStorageStatus()
    });
  }

  if (req.method === 'POST') {
    try {
      const body = await readJsonBody(req);
      const password = typeof body.password === 'string' ? body.password : '';
      if (!verifyPassword(password)) {
        return res.status(401).json({
          authenticated: false,
          error: 'Incorrect admin password.'
        });
      }

      const token = createSessionToken();
      setSessionCookie(req, res, token);
      return res.status(200).json({
        authenticated: true,
        storage: getStorageStatus()
      });
    } catch (err) {
      return res.status(400).json({
        authenticated: false,
        error: err.message || 'Invalid login request.'
      });
    }
  }

  if (req.method === 'DELETE') {
    clearSessionCookie(req, res);
    return res.status(200).json({ authenticated: false });
  }

  res.setHeader('Allow', 'GET, POST, DELETE');
  return res.status(405).json({ error: 'Method not allowed' });
};
