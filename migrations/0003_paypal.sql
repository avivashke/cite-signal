-- Add PayPal Checkout columns to orders table

ALTER TABLE orders ADD COLUMN payment_provider TEXT NOT NULL DEFAULT 'paypal';
ALTER TABLE orders ADD COLUMN paypal_order_id TEXT;
ALTER TABLE orders ADD COLUMN paypal_capture_id TEXT;

CREATE INDEX IF NOT EXISTS idx_orders_paypal_order ON orders(paypal_order_id);
