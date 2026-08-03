const db = require('../../lib/db');
const { sign, getSessionById, setSessionCookie } = require('../../lib/auth');

// Same-origin: called by index.html itself when it finds ?sso=<code> in the
// URL. Marking the code used and reading it back happens in one atomic
// UPDATE so two near-simultaneous exchange attempts can't both succeed.
module.exports = async (req, res) => {
  if (req.method !== 'POST') { res.status(405).json({ error: 'Method not allowed' }); return; }

  const { code } = req.body || {};
  if (!code) { res.status(400).json({ error: 'code is required' }); return; }

  const { rows } = await db.query(
    `UPDATE handoff_codes SET used_at = now()
     WHERE id = $1 AND used_at IS NULL AND expires_at > now()
     RETURNING session_id`,
    [code]
  );
  const row = rows[0];
  if (!row) { res.status(401).json({ error: 'Invalid or expired code' }); return; }

  const session = await getSessionById(row.session_id);
  if (!session) { res.status(401).json({ error: 'Session no longer valid' }); return; }

  setSessionCookie(res, sign(row.session_id));
  res.status(200).json({});
};
