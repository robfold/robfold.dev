-- When the confirmation request last went out. An address gets at most one per 24 hours,
-- and none once confirmed_at is set.
ALTER TABLE subscribers ADD COLUMN confirm_sent_at TEXT;
