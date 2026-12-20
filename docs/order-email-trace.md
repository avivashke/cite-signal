# Order email trace (no live payment run)

This is a static trace of the order email path. No PayPal payment was made and no fake order was created.

Steps:

1. POST /api/checkout creates the order row (status pending), inserts order_articles (status queued), then calls createPayPalOrder. createPayPalOrder gets an access token from PayPal (client credentials) and creates a v2 checkout order with intent CAPTURE. The PayPal order id is stored on the order row (paypal_order_id).
2. PayPal redirects the user to the return URL: /api/paypal/return?order=<orderId>&token=<paypalOrderId>.
3. GET /api/paypal/return reads orderId and paypalOrderId, calls capturePayPalOrder with the PayPal client id and secret (secret names only: PAYPAL_CLIENT_ID, PAYPAL_CLIENT_SECRET) and the PayPal env (live). capturePayPalOrder gets an access token and calls the capture endpoint. If the status is COMPLETED, markOrderPaidAndNotify runs.
4. markOrderPaidAndNotify sets the order status to in_production and stores the capture id (paypal_capture_id). It sets order_articles to status writing. It reads the order row and inserts an activity_feed row (event_type order, article_count). It then sends two emails: one to the owner (env.OWNER_EMAIL) with subject "[CiteSignal PAID ORDER] <domain> — <amount> (<n> articles)", and one to the customer email with subject "Order Confirmed — Your <n> GEO PR Articles for <domain>".
5. sendEmail posts to Resend. It uses RESEND_API_KEY (secret name) and the EMAIL_FROM var for the from address.

Secrets in this path (names only): PAYPAL_CLIENT_ID, PAYPAL_CLIENT_SECRET, RESEND_API_KEY.

Config used (var names only): OWNER_EMAIL, EMAIL_FROM, APP_URL, PAYPAL_ENV (live).

What only a real payment can prove: the actual PayPal capture, the order status change to in_production, the stored paypal_capture_id, order_articles status 'writing', the activity_feed row, and the two emails actually delivered by Resend. Without a real payment, the capture step cannot run, so these steps are verified by code trace only.

Existing orders in the database are 'pending' with paypal_order_id set and paypal_capture_id null, so no order email has been sent yet.

No test script exists in package.json. The typecheck (tsc --noEmit) is the only static check and it passes.
