CREATE TABLE IF NOT EXISTS paypal_orders (
  order_key TEXT PRIMARY KEY,
  paypal_order_id TEXT UNIQUE,
  request_id TEXT NOT NULL UNIQUE,
  request_fingerprint TEXT NOT NULL,
  status TEXT NOT NULL CHECK (status IN ('creating', 'created', 'paid')),
  amount_gbp_pence INTEGER NOT NULL,
  shipping_gbp_pence INTEGER NOT NULL,
  customer_name TEXT NOT NULL,
  customer_email TEXT NOT NULL,
  shipping_json TEXT NOT NULL,
  items_json TEXT NOT NULL,
  capture_id TEXT UNIQUE,
  created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
  paid_at TEXT
);

CREATE INDEX IF NOT EXISTS paypal_orders_created_at
  ON paypal_orders (created_at);
