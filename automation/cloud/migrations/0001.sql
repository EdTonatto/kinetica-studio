CREATE TABLE IF NOT EXISTS jobs (
 id TEXT PRIMARY KEY, request_key TEXT NOT NULL UNIQUE, batch_id TEXT NOT NULL,
 spec TEXT NOT NULL, status TEXT NOT NULL CHECK(status IN ('queued','running','completed','failed','cancelled')),
 created_at INTEGER NOT NULL, updated_at INTEGER NOT NULL, attempts INTEGER NOT NULL DEFAULT 0,
 worker_id TEXT, lease TEXT, lease_until INTEGER, progress INTEGER NOT NULL DEFAULT 0,
 phase TEXT NOT NULL DEFAULT 'queued', error TEXT, result TEXT
);
CREATE INDEX IF NOT EXISTS jobs_queue ON jobs(status,created_at);
CREATE INDEX IF NOT EXISTS jobs_lease ON jobs(status,lease_until);
CREATE INDEX IF NOT EXISTS jobs_batch ON jobs(batch_id,created_at);
CREATE TABLE IF NOT EXISTS assets (id TEXT PRIMARY KEY, worker_id TEXT NOT NULL, metadata TEXT NOT NULL, updated_at INTEGER NOT NULL);
CREATE INDEX IF NOT EXISTS assets_latest ON assets(updated_at DESC);
CREATE TABLE IF NOT EXISTS workers (id TEXT PRIMARY KEY, seen_at INTEGER NOT NULL, version TEXT NOT NULL);
CREATE TABLE IF NOT EXISTS oauth_codes (hash TEXT PRIMARY KEY, challenge TEXT NOT NULL, redirect_uri TEXT NOT NULL, expires INTEGER NOT NULL);
CREATE TABLE IF NOT EXISTS oauth_tokens (hash TEXT PRIMARY KEY, kind TEXT NOT NULL, expires INTEGER NOT NULL);
CREATE INDEX IF NOT EXISTS oauth_codes_exp ON oauth_codes(expires);
CREATE INDEX IF NOT EXISTS oauth_tokens_exp ON oauth_tokens(expires);
