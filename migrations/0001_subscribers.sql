-- One row per subscribed address. Unsubscribing deletes the row.
-- confirmed_at stays NULL until the address owner confirms by email; nothing but the
-- confirmation request may be sent to an unconfirmed address.
CREATE TABLE subscribers (
  email TEXT PRIMARY KEY COLLATE NOCASE,
  lang TEXT NOT NULL CHECK (lang IN ('en', 'ko')),
  consent_version TEXT NOT NULL,
  created_at TEXT NOT NULL,
  confirmed_at TEXT
);
