CREATE TABLE rooms (
  id TEXT PRIMARY KEY NOT NULL,
  host_hash TEXT NOT NULL,
  guest_token TEXT NOT NULL,
  state TEXT NOT NULL,
  version INTEGER NOT NULL DEFAULT 0,
  expires_at INTEGER NOT NULL
);
