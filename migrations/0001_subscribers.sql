-- One row per subscribed address. Unsubscribing deletes the row.
CREATE TABLE subscribers (
  email TEXT PRIMARY KEY COLLATE NOCASE,
  lang TEXT NOT NULL CHECK (lang IN ('en', 'ko')),
  consent_version TEXT NOT NULL,
  created_at TEXT NOT NULL
);
