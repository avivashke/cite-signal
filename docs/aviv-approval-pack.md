# Aviv Outreach Approval Pack — Readiness (DRAFT ONLY; nothing sent)

Status: **DRAFT ONLY**. No outreach has been sent. No orders exist. No payments attempted. Nothing will be sent until Aviv gives the single approval word defined in section 8.

Last updated: 2026-12-21 (scheduled check 13:58 Asia/Jerusalem).

## 1. Guardrails (unchanged)

- Existing quota only. No credits/hours bought, no upgrades, no spending.
- No sending outreach without explicit approval from Aviv.
- No fake or real PayPal orders or payments.
- Drafts only. Nothing published beyond the already-approved deploy.
- No push/deploy from this chat. Antigravity owns the push/deploy sequence.
- Secrets referenced by environment variable name only. Values are never written here.

## 2. Zero-status verification (evidence)

Checked against the local D1 database (`.wrangler/state/v3/d1/...sqlite`) on 2026-12-21:

| Check | Result | Evidence |
|---|---|---|
| orders table row count | 0 | `SELECT COUNT(*) FROM orders` → 0 |
| contact_messages row count | 0 | `SELECT COUNT(*) FROM contact_messages` → 0 |
| scans row count | 0 | `SELECT COUNT(*) FROM scans` → 0 |
| marketing_leads row count | 0 | `SELECT COUNT(*) FROM marketing_leads` → 0 |
| marketing_drafts row count | 0 | `SELECT COUNT(*) FROM marketing_drafts` → 0 |
| approval_queue row count | 0 | `SELECT COUNT(*) FROM approval_queue` → 0 |
| outreach send log / table | none exists | No outreach table in schema; no send function invoked |
| Draft status | all DRAFT/UNSENT | `docs/outreach-drafts.md`, `docs/aviv-approval-pack.md` (this file) |
| outreach_sent (effective) | 0 | No send code path called; drafts remain in docs only |

Environment (names only, values not read):
- `RESEND_API_KEY` — secret name present on deployed worker (value not verified); no `.dev.vars` file locally, so local sends would no-op with error "RESEND_API_KEY secret is not configured yet."
- `EMAIL_FROM` = `CiteSignal <onboarding@resend.dev>` (shared Resend onboarding domain, not a verified custom domain).
- `PAYPAL_ENV` = `live`; `PAYPAL_CLIENT_ID`, `PAYPAL_CLIENT_SECRET` secret names present on deployed worker.

## 3. Sending prerequisites (by env name only)

Before any email-based send (Wilson route), all of these must be true:
1. `RESEND_API_KEY` value verified (currently name-only).
2. A test send to Aviv's own inbox succeeds and lands in inbox (not spam), because `EMAIL_FROM` uses the shared `onboarding@resend.dev` domain.
3. `ADMIN_SECRET` not needed for outreach.

For form-based sends (Dignity, SLAM), no email infra is needed, but the form route must be verified (section 6).

## 4. Fresh lead-scan count (qualified leads by tier)

Source: `docs/lead-scan-table.md` — 20 plumbing domains scanned via live `POST /api/scan`. Table published 2026-12-20; ranks 6-10 re-verified live 2026-12-20. No new scans or contact attempts were made for this pack.

Definition of "qualified lead": a lead with a reachable public contact route (mailto or contact page). `C. V. Wenger Inc.` (cvwenger.com, score 80) is excluded because its public contact route is "none found".

| Metric | Count |
|---|---|
| Total domains scanned | 20 |
| Qualified leads (reachable route) | 19 |
| Excluded (no route found) | 1 (C. V. Wenger, cvwenger.com) |
| High tier (score >= 70) qualified | 14 |
| Medium tier (score 40-69) qualified | 5 |
| Low tier (score < 40) qualified | 0 |

Route-type split among the 19 qualified leads:
- mailto (direct email): 7 (Korrect, Roto-Rooter, The Plumber, Courtesy, Prospector, Wilson, Hot Water Guys)
- page/form (/contact, /contact-us, full URL): 12 (Mendel, Bannister, Midway, M&M, Omaha Drain, Aussie Plumber, John Padilla, Mother Modern, Kinsey, Dignity, SLAM, Godwin)

First-send set (lowest scores first, then mailto before page) = ranks 1-3 below:
1. Dignity Plumbing — 55 — /contact-us (page)
2. Wilson Plumbing, Heating, Cooling and Electric — 62 — mailto:kwallace@bettercallwilson.com
3. SLAM Plumbing — 62 — /contact (page)

## 5. Current send set (3 drafts)

### Draft 1 — Dignity Plumbing
- **Recipient/route:** contact form at `https://dignityplumbing.com/contact-us` (page; no public email found).
- **Subject:** `CiteSignal scan: missing schema and meta description on dignityplumbing.com`
- **Full draft text:**
  > Hi Dignity Plumbing team,
  >
  > We scanned dignityplumbing.com and it scored 55/100. Top gaps: no JSON-LD schema markup and no meta description. That means AI answer engines (ChatGPT, Gemini, Perplexity) cannot read your services or surface your site in results.
  >
  > Starter Pack is $47.50 for 5 GEO PR articles that add schema and entity markup. Reply to get the plan.
  >
  > CTA: reply to book a call.
- **Scan evidence:** geoScore 55/100. Top 2 gaps: no JSON-LD schema; no meta description. Priority: Medium. Scan date: not recorded per lead; lead-scan table (ranks 1-3, incl. Dignity) published 2026-12-20 in commit 7c7554f (2026-12-21 00:23 +0200); no per-lead timestamp exists in repo. Re-scan before send to confirm gaps persist.
- **Suppression/opt-out handling:** If Dignity replies with "no", "unsubscribe", "stop", "remove me", or "not interested", mark the lead opted-out in `marketing_leads` (status = `opted_out`), record the date, and do not re-contact. One follow-up (the bump variant in `docs/outreach-drafts.md`) is allowed only with a separate Aviv approval and only after 7 days with no reply.
- **Approval word:** `SEND 1` (see section 8).
- **Readiness:** Draft text ready. Route verified to render a contact form (read-only, 2026-12-21) — see section 6.1. Send NOT ready — form submission + Turnstile captcha not yet tested; per-lead scan date not recorded.

### Draft 2 — Wilson Plumbing, Heating, Cooling and Electric
- **Recipient/route:** direct email `kwallace@bettercallwilson.com` via `mailto:` link on the public site.
- **Subject:** `CiteSignal scan: missing schema and OpenGraph on wilsonplumbingandheating.com`
- **Full draft text:**
  > Hi Wilson Plumbing team,
  >
  > We scanned wilsonplumbingandheating.com and it scored 62/100. Top gaps: no JSON-LD schema markup and no OpenGraph tags. AI crawlers can find your site but cannot parse your entity or preview your pages when shared on social media or messaging apps.
  >
  > Growth Authority is $89 for 10 GEO articles and adds schema + entity markup plus optimized OpenGraph tags. Reply to get the plan.
  >
  > CTA: reply to book a call.
- **Scan evidence:** geoScore 62/100. Top 2 gaps: no JSON-LD schema; no OpenGraph tags. Priority: Medium. Scan date: not recorded per lead; lead-scan table (ranks 1-3, incl. Wilson) published 2026-12-20 in commit 7c7554f (2026-12-21 00:23 +0200); no per-lead timestamp exists in repo. Re-scan before send to confirm gaps persist.
- **Suppression/opt-out handling:** Same as Draft 1. Additionally, because this route uses email (`RESEND_API_KEY`), the lead's email must be added to a suppression list before any future send, and any bounce or "unsubscribe" reply must set `marketing_leads.status = 'opted_out'` (or `'bounced'`) and block re-sends.
- **Approval word:** `SEND 2` (see section 8).
- **Readiness:** Draft text ready (Growth Authority wording harmonised with `docs/outreach-drafts.md`); send NOT ready — Resend infra blockers only (see section 6 item 2).

### Draft 3 — SLAM Plumbing
- **Recipient/route:** contact form at `https://slammechanical.com/contact` (page; no public email found).
- **Subject:** `CiteSignal scan: thin content and missing schema on slammechanical.com`
- **Full draft text:**
  > Hi SLAM Plumbing team,
  >
  > We scanned slammechanical.com and it scored 62/100. Top gaps: no JSON-LD schema markup and thin page content (521 words). AI models need enough structured content to cite your business in search results. Five hundred twenty-one words is below the threshold engines need to reliably extract entity facts.
  >
  > Starter Pack is $47.50 for 5 GEO articles that add schema and depth. Reply to get the plan.
  >
  > CTA: reply to book a call.
- **Scan evidence:** geoScore 62/100. Top 2 gaps: no JSON-LD schema; low content (wordCount 521). Priority: Medium. Scan date: not recorded per lead; lead-scan table (ranks 1-3, incl. SLAM) published 2026-12-20 in commit 7c7554f (2026-12-21 00:23 +0200); no per-lead timestamp exists in repo. Re-scan before send to confirm gaps persist.
- **Suppression/opt-out handling:** Same as Draft 1. Form-based: track submission manually; if no reply in 7 days, one follow-up (bump variant) only with separate Aviv approval.
- **Approval word:** `SEND 3` (see section 8).
- **Readiness:** Draft text ready. Route verified to load a Jotform contact form (read-only, 2026-12-21) — see section 6.1. Send NOT ready — JS-rendered form submission not yet tested; per-lead scan date not recorded.

## 6. Drafts NOT ready — and why

None of the three drafts is send-ready today. Reasons:

### 6.1 Route verification (read-only, no submit, 2026-12-21)

Checked each form route with a single HTTP GET (follow redirects). No form was submitted, no data entered.

| Draft | Route requested | HTTP status | Final URL | Redirects | Form found in HTML? | Notes |
|---|---|---|---|---|---|---|
| 1 (Dignity) | `https://dignityplumbing.com/contact-us` | 200 | `https://www.dignityplumbing.com/contact-us` | 1 (non-www → www) | Yes — Webflow form (`wf-form-Get-In-Touch-Form`) with First Name, Last Name, Email, Phone, Address, Promo Code, New Customer (select), Message (textarea), Submit | Cloudflare Turnstile captcha present (`data-turnstile-sitekey`); form method=get. Page title "Contact Us". Manual browser submission + captcha solve still needed; not submitted. |
| 2 (Wilson) | `https://www.wilsonplumbingandheating.com/contact-us` | 200 | `https://www.wilsonplumbingandheating.com/contact-us` | 0 | Yes — Webflow form (`email-form`) with Name, Phone, Email, Message (textarea), Submit | Cloudflare Turnstile captcha present (`data-turnstile-sitekey=0x4AAAAAAAQTptj2So4dx43e`); form method=get. Page also contains `mailto:kwallace@bettercallwilson.com` and `mailto:Service@BetterCallWilson.com`. MX records exist (Google Workspace). No submission made. |
| 3 (SLAM) | `https://slammechanical.com/contact` | 200 | `https://slammechanical.com/contact` | 0 | No static `<form>`; page embeds a Jotform form via JS (`https://form.jotform.com/jsform/241756208892061`, HTTP 200) plus a phone number `tel:+17702435729` | Form is JavaScript-rendered (Jotform iframe); requires a browser to render and submit. No mailto. Page title "Slam Mechanical - Plumbing and HVAC | Contact". Not submitted. |

Conclusion: all three routes resolve (HTTP 200). Dignity renders a Webflow form + Turnstile; Wilson renders a Webflow form + Turnstile AND exposes `mailto:kwallace@bettercallwilson.com` (MX verified, Google Workspace); SLAM embeds a Jotform form via JS. None was submitted. All three still need a manual browser submission / test send before send.

### Field map: Dignity Webflow vs Draft 1
- **Form fields found:** First Name (required), Last Name (required), Email Address (required), Phone Number (required), Address (required), Promo Code (required), Are You A New Customer (required select: Yes/No), Message (textarea "How can we help you?")
- **Draft text mentions:** scan score (55/100), top gaps (no JSON-LD schema, no meta description), Starter Pack $47.50 for 5 GEO PR articles, CTA: reply to book a call.
- **Field coverage:** Draft does NOT fill any individual form field. It references the scan gaps generically. The form requires First Name, Last Name, Email, Phone, Address, Promo Code, New Customer — none of which appear in the draft text. Only the Message field can carry the draft body.
- **Flag:** Form fields unfilled by draft. Draft text is generic gap description; no personalisation of form fields. Promo Code is required but has no promo code in the draft — flag as blocker. Turnstile captcha must be solved manually.

### Field map: SLAM Jotform vs Draft 3
- **Form fields found (from Jotform view):** Name (full name), Email, Phone Number, Address, Message (textarea), Who Are You Contacting? (dropdown, options not visible in static HTML), Submit
- **Draft text mentions:** scan score (62/100), top gaps (no JSON-LD schema, thin content 521 words), Starter Pack $47.50 for 5 GEO PR articles, CTA: reply to book a call.
- **Field coverage:** Draft does NOT fill any individual form field. It references the scan gaps generically. The form requires Name, Email, Message — none of which appear in the draft text. Only the Message field can carry the draft body.
- **Flag:** Form fields unfilled by draft. Draft text is generic gap description; no personalisation of form fields. "Who Are You Contacting?" dropdown options unknown (likely department/person) — cannot select without rendering; flag as blocker. Form is JS-rendered (Jotform iframe) — requires browser with JS.

### Field map: Wilson Webflow form (alternative route) vs Draft 2
- **Form fields found:** Name, Phone, Email, Message (textarea), Submit + Turnstile
- **Draft text mentions:** scan score (62/100), top gaps (no JSON-LD schema, no OpenGraph tags), Growth Authority $89 for 10 GEO articles, CTA: reply to book a call.
- **Field coverage:** Draft does NOT fill any individual form field. Draft 2 route is mailto (email), not form; form is an alternative only.
- **Flag:** Form fields unfilled by draft. Draft text is generic gap description; no personalisation of form fields. Primary route is email (mailto:kwallace@bettercallwilson.com); form is secondary.

1. **Draft 1 (Dignity) — NOT send-ready.** Route is a contact form, not an email; there is no direct email address on the public site. Route now verified to render a capture form (section 6.1): HTTP 200, final URL `https://www.dignityplumbing.com/contact-us`, Webflow form with fields + Cloudflare Turnstile. Form submission itself is still untested (captcha must be solved in a browser); the form was not submitted. No `RESEND_API_KEY` needed. Also the per-lead scan date is not recorded (batch scan 2026-12-20; no per-lead timestamp in repo); gaps must be re-confirmed before sending. **Field-ready flag: PARTIAL — form fields unfilled.** Draft text describes gaps generically but does not populate any required form field (First Name, Last Name, Email, Phone, Address, Promo Code, New Customer). Draft body can only go into the Message field. Promo Code is required but has no promo code in the draft — flag as blocker. Turnstile captcha must be solved manually.

2. **Draft 2 (Wilson) — NOT send-ready (infra only; text final).** Text: harmonised — the Growth Authority offer sentence now reads identically in `docs/outreach-drafts.md` and this pack: "Growth Authority is $89 for 10 GEO articles and adds schema + entity markup plus optimized OpenGraph tags." Draft 2 text is final. Remaining blockers are infrastructure only: `RESEND_API_KEY` value is not verified (name-only check); no `.dev.vars` file exists locally, so a local send would no-op. `EMAIL_FROM` uses the shared Resend onboarding domain, so deliverability to inbox is unverified and a test send to Aviv's own inbox is required first.

3. **Draft 3 (SLAM) — NOT send-ready.** Route is a contact form (`/contact`), no public email. Route now verified to load a contact form (section 6.1): HTTP 200, final URL `https://slammechanical.com/contact`, Jotform embedded form (JS-rendered iframe, Jotform id 241756208892061) + phone `+1 770-243-5729`. Form submission itself is still untested (requires a browser with JS); the form was not submitted. Per-lead scan date not recorded (batch scan 2026-12-20; no per-lead timestamp in repo). **Field-ready flag: PARTIAL — form fields unfilled.** Draft text describes gaps generically but does not populate any required form field (Name, Email, Message, Phone, Address, Who Are You Contacting?). Form is JS-rendered via Jotform iframe — requires browser with JS before submission. The draft body can only go into the Message field. "Who Are You Contacting?" dropdown options unknown (likely department/person) — cannot select without rendering; flag as blocker.

Additional not-ready items (not drafts, but blockers for any send):
- Follow-up/bump variants and objection-reply skeletons in `docs/outreach-drafts.md` are templates only; they must not be sent without a separate approval.
- No suppression table is populated yet (`marketing_leads` is empty); the opt-out process in section 7 is manual until a send pipeline exists.

## 7. Suppression and opt-out handling (process)

Until an automated send pipeline exists, suppression is handled manually:

1. Keep one suppression list (a simple table or spreadsheet) keyed by email address and domain. Mirror it into `marketing_leads` with `status = 'opted_out'` or `'bounced'` when a DB row exists.
2. Before any send, check the recipient against the suppression list. If present, do not send.
3. On any reply containing "unsubscribe", "stop", "remove", "no thanks", "not interested", or "don't contact": add to suppression list, record date and source, and close the thread.
4. For form-based outreach (Dignity, SLAM): record the submission date and the form used; if no reply in 7 days, one follow-up is allowed only with separate Aviv approval, then mark dormant.
5. Do not re-contact a suppressed lead, even with a new angle or new draft.
6. Transactional emails (order confirmations, daily digest to owner) are separate from outreach and must not be used as an outreach channel.

## 8. Single approval word

Aviv authorises sending by replying with the single word **SEND** followed by the draft numbers he approves, for example:

- `SEND 1` — send Draft 1 only.
- `SEND 2` — send Draft 2 only.
- `SEND 1 2 3` — send all three in order.
- `SEND 1 3` — send Drafts 1 and 3 only.

Any reply that does not contain the word `SEND` (including "yes", "ok", "go", "approve", or silence) does **not** authorise a send. A reply containing "decline", "no", or "hold" keeps all drafts unsent. No other wording is treated as authorisation.

## 9. What happens after approval (manual, no auto-send)

1. Re-scan each approved domain to confirm the gaps still exist (record the new score and date).
2. For email routes (Wilson): verify `RESEND_API_KEY` value and run one test send to Aviv's inbox; confirm inbox delivery.
3. For form routes (Dignity, SLAM): open the form, paste the draft, submit manually, record submission date.
4. Record the send in `marketing_leads` (status → `sent`, `sent_at` timestamp) and in `approval_queue` (status → `approved`, reviewer = Aviv).
5. Wait 7 days. If no reply, the follow-up bump is allowed only with a new `SEND` approval.
6. On any opt-out signal, follow section 7.

## 10. Conditions to become send-ready

- Draft 1 (Dignity): route verified to render a form (read-only, 2026-12-21, section 6.1); still need to submit the form in a browser (solve Turnstile), record submission date, and record per-lead scan date; then ready. **Field-ready status: Partially ready — draft text describes gaps but does not fill form fields; browser submission with Turnstile solve still needed.**
- Draft 2 (Wilson): Growth Authority wording harmonised (aeab392) — draft text is final; remaining: verify `RESEND_API_KEY` value; run a test send to Aviv's inbox; then ready. (Antigravity is re-checking Resend DNS; no change here.)
- Draft 3 (SLAM): route verified to load a Jotform form (read-only, 2026-12-21, section 6.1); still need to render and submit in a browser with JS, record submission date, and record per-lead scan date; then ready. **Field-ready status: Partially ready — draft text describes gaps but does not fill form fields; browser JS submission still needed.**

Until those conditions are met, all three drafts stay DRAFT/UNSENT.

---

## 11. Follow-up / bump variants (approval-ready, DRAFT/UNSENT)

Approval-ready (filled-in) versions of the bump variants. Each is a separate send requiring its own `SEND` approval. Do not send without Aviv approval.

### Follow-up to Draft 1 — Dignity Plumbing (dignityplumbing.com)

Subject: Re: CiteSignal scan: missing schema and meta description on dignityplumbing.com

Hi Dignity Plumbing team,

Following up on my earlier note about the CiteSignal scan of dignityplumbing.com (score 55/100 — no JSON-LD schema and no meta description). AI answer engines still cannot read or surface your services without that markup.

If you'd like, I can send a 5-article Starter Pack plan ($47.50) that adds schema and entity markup. Just reply and I'll share the plan.

CTA: reply to get the plan.

Route: /contact-us (page). Send only after Draft 1 has had 7 days with no reply.

### Follow-up to Draft 2 — Wilson Plumbing, Heating, Cooling and Electric (wilsonplumbingandheating.com)

Subject: Re: CiteSignal scan: missing schema and OpenGraph on wilsonplumbingandheating.com

Hi Wilson Plumbing team,

Following up on the CiteSignal scan of wilsonplumbingandheating.com (score 62/100 — no JSON-LD schema and no OpenGraph tags). AI crawlers can find the site but cannot parse the entity or preview pages when shared.

If you'd like, I can send a 10-article Growth Authority plan ($89) that adds schema + entity markup plus optimized OpenGraph tags. Just reply and I'll share the plan.

CTA: reply to get the plan.

Route: mailto:kwallace@bettercallwilson.com. Send only after Draft 2 has had 7 days with no reply.

### Follow-up to Draft 3 — SLAM Plumbing (slammechanical.com)

Subject: Re: CiteSignal scan: thin content and missing schema on slammechanical.com

Hi SLAM Plumbing team,

Following up on the CiteSignal scan of slammechanical.com (score 62/100 — no JSON-LD schema and thin page content (521 words)). AI models need enough structured content to cite your business.

If you'd like, I can send a 5-article Starter Pack plan ($47.50) that adds schema and depth. Just reply and I'll share the plan.

CTA: reply to get the plan.

Route: /contact (page). Send only after Draft 3 has had 7 days with no reply.

---

## 12. Objection-reply skeletons (approval-ready, DRAFT/UNSENT)

Filled-in versions per draft. Reusable templates; fill bracketed fields per lead. Do not send without Aviv approval.

### Objection: "Not interested" (all drafts)

Subject: Re: [original subject]

Hi [Business] team,

Understood — thanks for letting me know. I'll close this out.

If anything changes and you want the scan findings or a plan later, just reply and I'll pick it back up.

Best,
[Sender]

### Objection: "Send info" — Draft 1 (Dignity)

Subject: Re: CiteSignal scan: missing schema and meta description on dignityplumbing.com

Hi Dignity Plumbing team,

Thanks for asking. Here is the short summary:

- Your site scored 55/100 on the CiteSignal scan.
- Top gaps: no JSON-LD schema; no meta description.
- Recommended plan: Starter Pack — $47.50 for 5 GEO PR articles that add schema and entity markup.
- Delivery: articles drafted, reviewed, and submitted for indexing; you receive live indexed links.

Would you like me to send the full plan or book a short call?

CTA: reply with "plan" or "call".

### Objection: "Send info" — Draft 2 (Wilson)

Subject: Re: CiteSignal scan: missing schema and OpenGraph on wilsonplumbingandheating.com

Hi Wilson Plumbing team,

Thanks for asking. Here is the short summary:

- Your site scored 62/100 on the CiteSignal scan.
- Top gaps: no JSON-LD schema; no OpenGraph tags.
- Recommended plan: Growth Authority — $89 for 10 GEO PR articles that add schema + entity markup plus optimized OpenGraph tags.
- Delivery: articles drafted, reviewed, and submitted for indexing; you receive live indexed links.

Would you like me to send the full plan or book a short call?

CTA: reply with "plan" or "call".

### Objection: "Send info" — Draft 3 (SLAM)

Subject: Re: CiteSignal scan: thin content and missing schema on slammechanical.com

Hi SLAM Plumbing team,

Thanks for asking. Here is the short summary:

- Your site scored 62/100 on the CiteSignal scan.
- Top gaps: no JSON-LD schema; low content (521 words).
- Recommended plan: Starter Pack — $47.50 for 5 GEO PR articles that add schema and depth.
- Delivery: articles drafted, reviewed, and submitted for indexing; you receive live indexed links.

Would you like me to send the full plan or book a short call?

CTA: reply with "plan" or "call".

### Objection: "Price?" (all drafts)

Subject: Re: [original subject]

Hi [Business] team,

Thanks for asking. Pricing is per plan, not per article:

- Starter Pack: $47.50 for 5 GEO PR articles.
- Growth Authority: $89 for 10 GEO PR articles.

Both include schema and entity markup plus indexed PR distribution. The best fit depends on how many articles you want and your target region.

Would you like me to recommend one based on your scan?

CTA: reply with your target region and I'll recommend a plan.

---
Evidence snapshot (2026-12-21, 13:18): orders=0, contact_messages=0, scans=0, marketing_leads=0, marketing_drafts=0, approval_queue=0, no outreach table, no send invoked. Route check: Dignity /contact-us → 200 → https://www.dignityplumbing.com/contact-us (Webflow form + Turnstile); Wilson /contact-us → 200 → https://www.wilsonplumbingandheating.com/contact-us (Webflow form + Turnstile, mailto:kwallace@bettercallwilson.com, MX verified Google Workspace); SLAM /contact → 200 (Jotform embedded). Field maps: Dignity Webflow fields (First Name, Last Name, Email, Phone, Address, Promo Code, New Customer, Message) not filled by draft; SLAM Jotform fields (Name, Email, Message, Phone, Address, Who Are You Contacting?) not filled by draft; Wilson form fields (Name, Phone, Email, Message) not filled by draft. Secrets referenced by name only.