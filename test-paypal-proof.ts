// @ts-nocheck
/// <reference types="better-sqlite3" />
import Database from 'better-sqlite3';
import fs from 'fs';
import path from 'path';
import crypto from 'crypto';

const DB_PATH = path.join(__dirname, 'test-paypal-proof.db');
// Remove previous test DB to start clean
if (fs.existsSync(DB_PATH)) fs.unlinkSync(DB_PATH);

const db = new Database(DB_PATH);

// Helper: wrap better-sqlite3 stmt to add .first() method
function makeStmt(sql: string) {
  const stmt = db.prepare(sql);
  // .first() returns the first row, or undefined if none
  ;(stmt as any).first = function (this: any, ...params: any[]) {
    const filled = this.bind(...params);
    const rows = filled.all();
    return rows.length ? rows[0] : undefined;
  };
  return stmt;
}

// Apply migrations
function applyMigration(file: string) {
  const sql = fs.readFileSync(path.join(__dirname, 'migrations', file), 'utf8');
  db.exec(sql);
}
applyMigration('0001_init.sql');
applyMigration('0002_analytics_and_contact.sql');
applyMigration('0003_paypal.sql');

// === EMAIL MOCK SETUP (fetch-level spy) ===
// We cannot patch the module namespace (readonly), so instead we mock
// globalThis.fetch to capture the email params that sendEmail sends to the
// Resend API. This captures the REAL sendEmail params (recipient/subject/body).
// === /EMAIL MOCK SETUP ===

// Captured email payloads from the fetch spy
const capturedEmails: Array<{ to: string; subject: string; html: string }> = [];

// Save original fetch
const originalFetch = globalThis.fetch;

// Replace fetch with a spy that captures Resend API calls
globalThis.fetch = async function (input: any, init?: any): Promise<any> {
  const url = typeof input === 'string' ? input : input?.url;
  if (url && url.includes('api.resend.com/emails')) {
    // Capture the email params from the request body
    const body = JSON.parse(init?.body || '{}');
    capturedEmails.push({
      to: Array.isArray(body.to) ? body.to[0] : body.to,
      subject: body.subject,
      html: body.html,
    });
    // Return a mock success response (no real network call)
    return {
      ok: true,
      status: 200,
      text: async () => '{"id":"mock-email-id"}',
      json: async () => ({ id: 'mock-email-id' }),
    } as any;
  }
  // For non-Resend URLs, try real fetch (will likely fail in test env, that's fine)
  return originalFetch(input, init);
};

// Test fixtures
const fixtures = {
  orderId: 'ord_test_paypal_proof_001',
  captureId: 'CAPTURE_TEST_001',
  customerEmail: 'testcustomer@example.com',
  domain: 'dignityplumbing.com',
  brandName: 'Dignity Plumbing',
  planId: 'starter-5',
  articleCount: 5,
  amountCents: 4750,
  currency: 'USD',
  targetRegion: 'Global',
  ownerEmail: 'avivashke95@gmail.com',
};

// Set up test DB with fixtures using the wrapped stmt helpers
db.prepare(
  `INSERT INTO orders (id, customer_email, customer_name, domain, brand_name, plan_id, billing_mode, article_count, target_region, currency, amount_cents, status, payment_provider, notes)
   VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`
).run(
  fixtures.orderId,
  fixtures.customerEmail,
  'Test Customer',
  fixtures.domain,
  fixtures.brandName,
  fixtures.planId,
  'payment',
  fixtures.articleCount,
  fixtures.targetRegion,
  fixtures.currency,
  fixtures.amountCents,
  'pending',
  'paypal',
  null
);

// Insert 5 order_articles
const artStmt = db.prepare(
  `INSERT INTO order_articles (id, order_id, position, format_type, title, angle, excerpt, body, target_keywords, publisher_tier, status)
   VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`
);
for (let i = 1; i <= 5; i++) {
  artStmt.run(
    `art_test_${String(i).padStart(3, '0')}`,
    fixtures.orderId,
    i,
    i === 1 ? 'Entity Authority Profile' : i === 2 ? 'Buyer Comparison Guide' : i === 3 ? 'Data & Benchmark Brief' : i === 4 ? 'Answer-Engine FAQ Digest' : 'Regional Market Spotlight',
    `Test article ${i}`,
    `angle ${i}`,
    `excerpt ${i}`,
    `body ${i}`,
    '[]',
    'Tier-1',
    'queued'
  );
}

// Test env: compatible with real markOrderPaidAndNotify
// Provides a DB with .prepare().bind().run() and .prepare().bind().first() matching D1 API
// RESEND_API_KEY is set to a dummy value so the real sendEmail proceeds to fetch
// (which is intercepted by our fetch spy above)
const testEnv = {
  DB: {
    prepare: (sql: string) => {
      const stmt = makeStmt(sql);
      return {
        bind: (...params: any[]) => ({
          run: () => stmt.run(...params),
          first: () => stmt.first(...params),
        }),
      };
    },
  },
  OWNER_EMAIL: fixtures.ownerEmail,
  APP_URL: 'https://cite-signal.com',
  RESEND_API_KEY: 'dummy-key-for-test', // truthy so sendEmail proceeds to fetch (intercepted by spy)
};

// Import the REAL markOrderPaidAndNotify from the routes module
async function runTest() {
  const checkoutModule = await import('./src/routes/checkout');

  // Run markOrderPaidAndNotify - it calls the real sendEmail twice,
  // which calls fetch (intercepted by our spy above)
  await checkoutModule.markOrderPaidAndNotify(testEnv, fixtures.orderId, fixtures.captureId);

  // Assertions
  let pass = 0;
  let fail = 0;

  function assert(condition: boolean, message: string) {
    if (condition) {
      pass++;
      console.log(`PASS: ${message}`);
    } else {
      fail++;
      console.log(`FAIL: ${message}`);
    }
  }

  // A1: order status is in_production
  const order = db.prepare('SELECT status, paypal_capture_id FROM orders WHERE id = ?').get(fixtures.orderId);
  assert(order.status === 'in_production', 'A1 order status is in_production');
  assert(order.paypal_capture_id === 'CAPTURE_TEST_001', 'A1 paypal_capture_id is CAPTURE_TEST_001');

  // A2: order_articles status is writing
  const artCounts = db.prepare('SELECT status, COUNT(*) as cnt FROM order_articles WHERE order_id = ? GROUP BY status').all(fixtures.orderId);
  assert(artCounts.length === 1 && artCounts[0].status === 'writing' && artCounts[0].cnt === 5, 'A2 all 5 articles are writing');

  // A3: activity_feed row inserted
  const actRow = db.prepare('SELECT event_type, domain, article_count FROM activity_feed WHERE domain = ? AND event_type = ? ORDER BY id DESC LIMIT 1').get(fixtures.domain, 'order');
  assert(actRow && actRow.event_type === 'order' && actRow.domain === fixtures.domain && actRow.article_count === 5, 'A3 activity_feed row inserted');

  // A4: owner email subject - assert actual captured value from fetch spy
  // The real function sends owner email with subject: `[CiteSignal PAID ORDER] ${domain} — ${amountText} (${articleCount} articles)`
  assert(capturedEmails.length >= 1, 'A4 sendEmail was called at least once (owner email)');
  if (capturedEmails.length >= 1) {
    const expectedOwnerSubject = `[CiteSignal PAID ORDER] ${fixtures.domain} — ${(fixtures.amountCents / 100).toFixed(2)} ${fixtures.currency} (${fixtures.articleCount} articles)`;
    assert(capturedEmails[0].subject === expectedOwnerSubject, `A4 owner email subject matches: "${capturedEmails[0].subject}"`);
    // Also verify recipient
    const expectedOwnerRecipient = fixtures.ownerEmail;
    assert(capturedEmails[0].to === expectedOwnerRecipient, `A4 owner email recipient matches: "${capturedEmails[0].to}"`);
  }

  // A5: customer email subject - assert actual captured value from fetch spy
  // The real function sends customer email with subject: `Order Confirmed — Your ${articleCount} GEO PR Articles for ${domain}`
  assert(capturedEmails.length >= 2, 'A5 sendEmail was called at least twice (customer email)');
  if (capturedEmails.length >= 2) {
    const expectedCustomerSubject = `Order Confirmed — Your ${fixtures.articleCount} GEO PR Articles for ${fixtures.domain}`;
    assert(capturedEmails[1].subject === expectedCustomerSubject, `A5 customer email subject matches: "${capturedEmails[1].subject}"`);
    // Also verify recipient
    const expectedCustomerRecipient = fixtures.customerEmail;
    assert(capturedEmails[1].to === expectedCustomerRecipient, `A5 customer email recipient matches: "${capturedEmails[1].to}"`);
  }

  // A6: capture idempotency
  await checkoutModule.markOrderPaidAndNotify(testEnv, fixtures.orderId, 'CAPTURE_TEST_002');
  const order2 = db.prepare('SELECT status, paypal_capture_id FROM orders WHERE id = ?').get(fixtures.orderId);
  assert(order2.status === 'in_production', 'A6 status remains in_production');
  assert(order2.paypal_capture_id === 'CAPTURE_TEST_002', 'A6 capture_id overwritten by new non-null value');
  const actCount = db.prepare('SELECT COUNT(*) as cnt FROM activity_feed WHERE domain = ? AND event_type = ?').get(fixtures.domain, 'order');
  assert(actCount.cnt === 2, 'A6 second activity_feed row inserted');

  // Cleanup
  db.prepare('DELETE FROM activity_feed WHERE domain = ? AND event_type = ?').run(fixtures.domain, 'order');
  db.prepare('DELETE FROM order_articles WHERE order_id = ?').run(fixtures.orderId);
  db.prepare('DELETE FROM orders WHERE id = ?').run(fixtures.orderId);

  // Restore original fetch
  globalThis.fetch = originalFetch;

  db.close();
  if (fs.existsSync(DB_PATH)) fs.unlinkSync(DB_PATH);

  console.log(`\nResults: ${pass} passed, ${fail} failed`);
  if (fail > 0) process.exit(1);
  else process.exit(0);
}

runTest().catch((err) => {
  console.error('Test error:', err);
  globalThis.fetch = originalFetch;
  process.exit(1);
});