-- Confirmation emails sent in the last day, one row per address. It lives apart from subscribers so
-- that unsubscribing and subscribing again cannot be used to flood an inbox. The address is kept only
-- as an HMAC under the Worker secret, and the hourly cron deletes rows older than a day.
CREATE TABLE confirm_log (
  address_hash TEXT PRIMARY KEY,
  last_sent_at TEXT NOT NULL
);
