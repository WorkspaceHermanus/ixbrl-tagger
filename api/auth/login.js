const db = require('../../lib/db');
const { verifyPassword, createSession, setSessionCookie } = require('../../lib/auth');

// Only the hub is allowed to call this cross-origin (and only it gets the
// portable token back in the body - see the X-Hub-Auth check below). A
// same-origin sign-in from this app's own page never sends that header.
const ALLOWED_ORIGIN = 'https://mcg-hub-sepia.vercel.app';

module.exports = async (req, res) => {
  if (req.headers.origin === ALLOWED_ORIGIN) {
    res.setHeader('Access-Control-Allow-Origin', ALLOWED_ORIGIN);
    res.setHeader('Access-Control-Allow-Headers', 'Content-Type, X-Hub-Auth');
    res.setHeader('Access-Control-Allow-Methods', 'POST, OPTIONS');
    res.setHeader('Vary', 'Origin');
  }
  if (req.method === 'OPTIONS') { res.status(204).end(); return; }
  if (req.method !== 'POST') { res.status(405).json({ error: 'Method not allowed' }); return; }

  const { email, password } = req.body || {};
  if (!email || !password) {
    res.status(400).json({ error: 'email and password are required' });
    return;
  }

  const { rows } = await db.query(
    'SELECT id, name, password_hash FROM users WHERE email = $1',
    [email]
  );
  const user = rows[0];
  const ok = user && await verifyPassword(password, user.password_hash);
  if (!ok) {
    res.status(401).json({ error: 'Invalid email or password' });
    return;
  }

  const memberRes = await db.query(
    'SELECT account_id FROM account_members WHERE user_id = $1 ORDER BY created_at ASC LIMIT 1',
    [user.id]
  );
  const accountId = memberRes.rows[0] && memberRes.rows[0].account_id;
  if (!accountId) {
    res.status(500).json({ error: 'Account not found for this user' });
    return;
  }

  const token = await createSession(user.id, accountId);
  setSessionCookie(res, token);
  const body = { name: user.name, email };
  if (req.headers['x-hub-auth']) body.token = token;
  res.status(200).json(body);
};
