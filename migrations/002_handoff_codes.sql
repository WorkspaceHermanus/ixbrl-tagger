-- Short-lived, single-use codes for hub-to-tool sign-in handoff (see
-- api/auth/handoff.js + api/auth/exchange.js). A code just points at an
-- existing session row — it doesn't create a new one, so there's nothing
-- extra to clean up beyond the existing sessions table's own lifetime.
CREATE TABLE handoff_codes (
  id          TEXT PRIMARY KEY,
  session_id  TEXT NOT NULL REFERENCES sessions(id) ON DELETE CASCADE,
  expires_at  TIMESTAMPTZ NOT NULL,
  used_at     TIMESTAMPTZ
);
