const crypto = require('crypto');
const db = require('../../lib/db');
const { verifyToken, getSessionById } = require('../../lib/auth');

// Cross-origin: called by the MCG Hub with the bearer token it stored after
// the user signed in there. Mints a short-lived, single-use code the hub
// then opens this app with (?sso=<code>) so the tool launches signed in
// without ever putting the long-lived token itself in a URL.
const ALLOWED_ORIGIN = 'https://mcg-hub-sepia.vercel.app';
const CODE_TTL_MS = 60 * 1000;

module.exports = async (req, res) => {
  res.setHeader('Access-Control-Allow-Origin', ALLOWED_ORIGIN);
  res.setHeader('Access-Control-Allow-Headers', 'Authorization, Content-Type');
  res.setHeader('Access-Control-Allow-Methods', 'POST, OPTIONS');
  res.setHeader('Vary', 'Origin');
  if (req.method === 'OPTIONS') { res.status(204).end(); return; }
  if (req.method !== 'POST') { res.status(405).json({ error: 'Method not allowed' }); return; }

  const authHeader = req.headers.authorization || '';
  const token = authHeader.startsWith('Bearer ') ? authHeader.slice(7) : null;
  const sessionId = token && verifyToken(token);
  if (!sessionId) { res.status(401).json({ error: 'Not signed in' }); return; }

  const session = await getSessionById(sessionId);
  if (!session) { res.status(401).json({ error: 'Session expired' }); return; }

  const code = crypto.randomBytes(24).toString('base64url');
  const expiresAt = new Date(Date.now() + CODE_TTL_MS);
  await db.query(
    'INSERT INTO handoff_codes (id, session_id, expires_at) VALUES ($1, $2, $3)',
    [code, sessionId, expiresAt]
  );
  res.status(200).json({ code });
};
