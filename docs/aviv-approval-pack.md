# Aviv Approval Pack — First-Client Send (DRAFT ONLY; nothing sent)

## Top-3 Leads in Send Order

### Lead 1 — Dignity Plumbing
- **Domain:** dignityplumbing.com
- **Score:** 55/100
- **Top 2 gaps:** no JSON-LD schema; no meta description
- **Contact route:** /contact-us (page)
- **Personalisation hook:** "no JSON-LD schema; no meta description — AI answer engines cannot read or surface your services"
- **Recipient gap:** contact form only; no public email found; verify form submission route before first send
- **Route gap:** ensure /contact-us renders capture form and does not auto-redirect without leaving proof
- **Price/plan:** Starter Pack — $47.50 for 5 GEO PR articles that add schema and entity markup
- **Exact draft text (Angle 1 — Schema + Meta):**
  > Subject: CiteSignal scan: missing schema and meta description on dignityplumbing.com
  >
  > Hi Dignity Plumbing team,
  >
  > We scanned dignityplumbing.com and it scored 55/100. Top gaps: no JSON-LD schema markup and no meta description. That means AI answer engines (ChatGPT, Gemini, Perplexity) cannot read your services or surface your site in results.
  >
  > Starter Pack is $47.50 for 5 GEO PR articles that add schema and entity markup. Reply to get the plan.
  >
  > CTA: reply to book a call.

### Lead 2 — Wilson Plumbing, Heating, Cooling and Electric
- **Domain:** wilsonplumbingandheating.com
- **Score:** 62/100
- **Top 2 gaps:** no JSON-LD schema; no OpenGraph tags
- **Contact route:** mailto:kwallace@bettercallwilson.com (mailto)
- **Personalisation hook:** "no JSON-LD schema; no OpenGraph tags — AI crawlers can find the site but cannot parse entity or preview pages when shared"
- **Recipient gap:** direct email on public site; verify mailto link resolves and kwallace@bettercallwilson.com is monitored
- **Route gap:** ensure mailto link is clickable and does not require additional auth; confirm Resend RESEND_API_KEY configured before any send
- **Price/plan:** Growth Authority — $89 for 10 GEO PR articles that add schema + entity markup + OpenGraph optimization
- **Exact draft text (Angle 1 — Schema + OpenGraph):**
  > Subject: CiteSignal scan: missing schema and OpenGraph on wilsonplumbingandheating.com
  >
  > Hi Wilson Plumbing team,
  >
  > We scanned wilsonplumbingandheating.com and it scored 62/100. Top gaps: no JSON-LD schema markup and no OpenGraph tags. AI crawlers can find your site but cannot parse your entity or preview your pages when shared on social media or messaging apps.
  >
  > Growth Authority is $89 for 10 GEO articles and adds schema + entity markup plus optimized OpenGraph tags. Reply to get the plan.
  >
  > CTA: reply to book a call.

### Lead 3 — SLAM Plumbing
- **Domain:** slammechanical.com
- **Score:** 62/100
- **Top 2 gaps:** no JSON-LD schema; low content (521 words)
- **Contact route:** /contact (page)
- **Personalisation hook:** "no JSON-LD schema; low content (521 words) — AI models need enough structured content to cite your business"
- **Recipient gap:** contact form only; no public email found; verify form submission route before first send
- **Route gap:** ensure /contact renders capture form and does not auto-redirect without leaving proof
- **Price/plan:** Starter Pack — $47.50 for 5 GEO PR articles that add schema and depth
- **Exact draft text (Angle 1 — Content + Schema):**
  > Subject: CiteSignal scan: thin content and missing schema on slammechanical.com
  >
  > Hi SLAM Plumbing team,
  >
  > We scanned slammechanical.com and it scored 62/100. Top gaps: no JSON-LD schema markup and thin page content (521 words). AI models need enough structured content to cite your business in search results. Five hundred twenty-one words is below the threshold engines need to reliably extract entity facts.
  >
  > Starter Pack is $47.50 for 5 GEO articles that add schema and depth. Reply to get the plan.
  >
  > CTA: reply to book a call.

## EXACT Approval Question (single reply required)

> **Aviv, please approve the first 3 outreach sends in the following order:**
> 
> 1. **Draft 1 → Dignity Plumbing → /contact-us (page)** — send the Schema+Meta angle (or your chosen angle)
> 2. **Draft 2 → Wilson Plumbing → mailto:kwallace@bettercallwilson.com (mailto)** — send the Schema+OpenGraph angle (or your chosen angle)
> 3. **Draft 3 → SLAM Plumbing → /contact (page)** — send the Content+Schema angle (or your chosen angle)
> 
> Reply with the number of each send you approve, or decline any/all. No outreach will be sent until you give explicit approval.

## RESEND_API_KEY Setup Steps (name only)

Aviv must complete these steps **before any email is sent**. Do not buy credits/hours; use existing quota only.

1. Obtain a Resend API key from https://resend.com (free tier available; existing quota only).
2. Add the env variable: `RESEND_API_KEY=<your-key-here>` to the project `.env` file (or Cloudflare Dashboard → Settings → Variables).
3. Verify `EMAIL_FROM` is set (default: `CiteSignal <onboarding@resend.dev>`).
4. **Do not** change pricing or plan details in the first email — the first email is informational only; no purchase prompt.

> **Confirmation:** After setting `RESEND_API_KEY`, run `npm run typecheck` to verify no type errors. Do not push to production until all 3 sends are approved and executed.

## Zero-Status Verification (confirmed)

- 0 outreach messages sent
- 0 real orders created
- 0 real payments attempted
- 0 real PayPal/Resend credentials used
- Local commit only (hash 2f2b24c); 3 commits ahead of origin/main; working tree clean; no push
