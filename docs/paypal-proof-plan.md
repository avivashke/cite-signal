# PayPal / order-email no-spend proof plan

This plan verifies the PayPal capture -> notification chain without spending money or running a real payment. It uses mocks and test doubles only. No real PayPal order, no real Resend email, no real transaction is created.

## What this proves (without spending)
- markOrderPaidAndNotify sets the order row to status `in_production`
- markOrderPaidAndNotify stores the PayPal capture id in `orders.paypal_capture_id`
- markOrderPaidAndNotify sets all `order_articles` rows for that order to status `writing`
- markOrderPaidAndNotify inserts one `activity_feed` row with `event_type = 'order'`
- The owner email payload has subject `[CiteSignal PAID ORDER] <domain> — <amount> (<n> articles)`
- The customer email payload has subject `Order Confirmed — Your <n> GEO PR Articles for <domain>`

## What only a real payment can prove
- The actual PayPal capture call returns `COMPLETED`
- The PayPal sandbox/live API behaves as the code expects
- Resend delivers both emails to real inboxes
- The PayPal return redirect and token handling work end to end

## Test doubles and fixtures

### Fixtures
```
orderId        = 'ord_test_paypal_proof_001'
captureId      = 'CAPTURE_TEST_001'
customerEmail  = 'testcustomer@example.com'
domain         = 'dignityplumbing.com'
brandName      = 'Dignity Plumbing'
planId         = 'starter-5'
articleCount   = 5
amountCents    = 4750
currency       = 'USD'
targetRegion   = 'Global'
ownerEmail     = 'avivashke95@gmail.com'
```

### Mocked PayPal responses (test doubles)
- createPayPalOrder mock: returns `{ paypalOrderId: 'PP_ORDER_TEST_001', approveUrl: 'https://example.com/approve' }`
- capturePayPalOrder mock: returns `{ status: 'COMPLETED', captureId: 'CAPTURE_TEST_001' }`

### Mocked Resend (test double)
- sendEmail mock: records the call (to, subject, html) and returns `{ sent: true, provider: 'mock' }`. No HTTP request is made.

### Mocked env (test double)
```
env.DB         = in-memory or local D1 database with schema from migrations/
env.OWNER_EMAIL = 'avivashke95@gmail.com'
env.EMAIL_FROM  = 'CiteSignal <test@citesignal.com>'
env.APP_URL     = 'https://cite-signal.com'
env.RESEND_API_KEY = 'mock-key-not-real'   # only needed if using real Resend; mock bypasses
```

## Setup steps (local only, no spending)

1. Create a local test database from the project migrations:
   ```
   cd cite-signal
   npx wrangler d1 migrations apply citesignal-db --local
   ```
2. Insert the fixture order row in `pending` status:
   ```sql
   INSERT INTO orders (id, customer_email, customer_name, domain, brand_name, plan_id, billing_mode, article_count, target_region, currency, amount_cents, status, payment_provider, notes)
   VALUES ('ord_test_paypal_proof_001', 'testcustomer@example.com', 'Test Customer', 'dignityplumbing.com', 'Dignity Plumbing', 'starter-5', 'payment', 5, 'Global', 'USD', 4750, 'pending', 'paypal', NULL);
   ```
3. Insert 5 fixture order_articles in `queued` status:
   ```sql
   INSERT INTO order_articles (id, order_id, position, format_type, title, angle, excerpt, body, target_keywords, publisher_tier, status)
   VALUES ('art_test_001', 'ord_test_paypal_proof_001', 1, 'Entity Authority Profile', 'Test article 1', 'angle 1', 'excerpt 1', 'body 1', '[]', 'Tier-1', 'queued'),
          ('art_test_002', 'ord_test_paypal_proof_001', 2, 'Buyer Comparison Guide', 'Test article 2', 'angle 2', 'excerpt 2', 'body 2', '[]', 'Tier-1', 'queued'),
          ('art_test_003', 'ord_test_paypal_proof_001', 3, 'Data & Benchmark Brief', 'Test article 3', 'angle 3', 'excerpt 3', 'body 3', '[]', 'Tier-1', 'queued'),
          ('art_test_004', 'ord_test_paypal_proof_001', 4, 'Answer-Engine FAQ Digest', 'Test article 4', 'angle 4', 'excerpt 4', 'body 4', '[]', 'Tier-1', 'queued'),
          ('art_test_005', 'ord_test_paypal_proof_001', 5, 'Regional Market Spotlight', 'Test article 5', 'angle 5', 'excerpt 5', 'body 5', '[]', 'Tier-1', 'queued');
   ```
4. Call `markOrderPaidAndNotify(env, 'ord_test_paypal_proof_001', 'CAPTURE_TEST_001')` with the mocked env.
5. Run the assertions below.
6. Clean up: delete the test order and related rows.

## Assertions (exact queries)

After calling markOrderPaidAndNotify with the fixtures:

### A1: order status is in_production
```sql
SELECT status, paypal_capture_id FROM orders WHERE id = 'ord_test_paypal_proof_001';
-- Expected: status = 'in_production', paypal_capture_id = 'CAPTURE_TEST_001'
```

### A2: order_articles status is writing
```sql
SELECT status, COUNT(*) FROM order_articles WHERE order_id = 'ord_test_paypal_proof_001' GROUP BY status;
-- Expected: status = 'writing', count = 5
```

### A3: activity_feed row inserted
```sql
SELECT event_type, domain, article_count FROM activity_feed WHERE domain = 'dignityplumbing.com' AND event_type = 'order' ORDER BY id DESC LIMIT 1;
-- Expected: event_type = 'order', domain = 'dignityplumbing.com', article_count = 5
```

### A4: owner email payload
Mocked sendEmail call #1:
- `to` = 'avivashke95@gmail.com'
- `subject` = '[CiteSignal PAID ORDER] dignityplumbing.com — 47.50 USD (5 articles)'
- `html` contains 'New Paid Order on CiteSignal (PayPal)!' and 'Order ID: ord_test_paypal_proof_001'

### A5: customer email payload
Mocked sendEmail call #2:
- `to` = 'testcustomer@example.com'
- `subject` = 'Order Confirmed — Your 5 GEO PR Articles for dignityplumbing.com'
- `html` contains 'Thank you for ordering with CiteSignal!' and 'Order ID: ord_test_paypal_proof_001'

### A6: capture idempotency (optional)
Call markOrderPaidAndNotify again with the same orderId and a different captureId (e.g. 'CAPTURE_TEST_002'). Assert:
- `orders.status` remains `in_production`
- `orders.paypal_capture_id` remains `CAPTURE_TEST_001` (COALESCE keeps first non-null)
- `order_articles.status` remains `writing`
- A second `activity_feed` row is inserted (the function does not guard against duplicate calls)

## What needs credentials / spending
- **No credentials needed** for the DB and email-payload assertions if using mocked env and mocked sendEmail.
- **PayPal credentials needed** only to test the real capture API call (createPayPalOrder / capturePayPalOrder against PayPal sandbox). This is NOT part of this plan.
- **Resend credentials needed** only to test real email delivery. This is NOT part of this plan.

## Implementation status
- **Status: Plan only.** The project has no test runner (package.json has no test script). Implementing requires either adding a test framework (vitest/jest) or running a manual script against local D1.
- **Recommended next step:** Add a small integration test using `wrangler d1 --local` and a Node script that calls the local worker endpoints with mocked PayPal/Resend. This is left as a plan until Aviv approves the time spend on test infrastructure.
- **No code change was made** to support this plan. markOrderPaidAndNotify is internal (not exported). To make it testable, export it from checkout.ts or extract it into a service module.

## Cleanup
After running assertions, delete test rows:
```sql
DELETE FROM activity_feed WHERE domain = 'dignityplumbing.com' AND event_type = 'order' AND id LIKE 'act_%';
DELETE FROM order_articles WHERE order_id = 'ord_test_paypal_proof_001';
DELETE FROM orders WHERE id = 'ord_test_paypal_proof_001';
```

## Confirmation
- 0 real messages sent.
- 0 real orders created.
- 0 real payments attempted.
- Secrets used: none (names only referenced in docs).
EOF
echo "written"