(() => {
  const state = {
    currency: 'USD',
    currencies: {
      USD: { symbol: '$', multiplier: 1.0, label: 'USD ($)' },
      EUR: { symbol: '€', multiplier: 0.92, label: 'EUR (€)' },
      GBP: { symbol: '£', multiplier: 0.79, label: 'GBP (£)' },
    },
    plans: [],
    paypalConfigured: false,
    paypalEnv: 'live',
    currentScan: null,
    activeArticleIndex: 0,
    selectedPlanId: 'growth-10',
    activityType: 'all',
    activityPage: 1,
    activityTotalPages: 1,
  };

  const HISTORY_KEY = 'citesignal_scan_history_v1';

  // Campaign attribution: remember the first UTM set seen in this visit and
  // attach it to every scan, so channels can be compared later in D1.
  const UTM_KEY = 'citesignal_utm_v1';
  function captureUtm() {
    try {
      if (sessionStorage.getItem(UTM_KEY)) return;
      const params = new URLSearchParams(window.location.search);
      const utm = {
        source: params.get('utm_source') || '',
        medium: params.get('utm_medium') || '',
        campaign: params.get('utm_campaign') || '',
      };
      if (!utm.source && !utm.medium && !utm.campaign) return;
      sessionStorage.setItem(UTM_KEY, JSON.stringify(utm));
    } catch {
      // Attribution is best-effort only.
    }
  }
  function getUtm() {
    try {
      return JSON.parse(sessionStorage.getItem(UTM_KEY) || '{}');
    } catch {
      return {};
    }
  }
  function utmPayload() {
    const utm = getUtm();
    return {
      utmSource: utm.source || '',
      utmMedium: utm.medium || '',
      utmCampaign: utm.campaign || '',
    };
  }
  captureUtm();

  // Utilities
  const $ = (id) => document.getElementById(id);

  function convertCents(usdCents) {
    const rate = state.currencies[state.currency]?.multiplier || 1;
    return Math.round((usdCents * rate) / 10) * 10;
  }

  function formatMoney(usdCents) {
    const sym = state.currencies[state.currency]?.symbol || '$';
    const cents = convertCents(usdCents);
    const str = (cents / 100).toFixed(2);
    return `${sym}${str.endsWith('.00') ? str.slice(0, -3) : str}`;
  }

  function formatRawCents(cents, currency) {
    const sym = state.currencies[currency]?.symbol || '$';
    const str = (Number(cents || 0) / 100).toFixed(2);
    return `${sym}${str.endsWith('.00') ? str.slice(0, -3) : str}`;
  }

  function escapeHtml(str) {
    return String(str || '')
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;');
  }

  function loadHistory() {
    try {
      return JSON.parse(localStorage.getItem(HISTORY_KEY) || '[]');
    } catch {
      return [];
    }
  }

  function saveToHistory(scan) {
    const existing = loadHistory().filter((item) => item.domain !== scan.domain);
    existing.unshift({
      id: scan.id,
      domain: scan.domain,
      brandName: scan.brandName,
      geoScore: scan.geoScore,
      region: scan.region,
      createdAt: scan.createdAt,
    });
    localStorage.setItem(HISTORY_KEY, JSON.stringify(existing.slice(0, 12)));
    renderHistory();
  }

  function renderHistory() {
    const items = loadHistory();
    $('history-count').textContent = String(items.length);
    $('clear-history-btn').classList.toggle('hidden', items.length === 0);

    const listEl = $('history-list');
    if (items.length === 0) {
      listEl.innerHTML = '<span class="meta-text">No websites scanned yet.</span>';
      return;
    }

    listEl.innerHTML = items
      .map(
        (item) => `
          <button type="button" class="history-chip" data-scan-id="${escapeHtml(item.id)}" data-domain="${escapeHtml(item.domain)}">
            <span>${escapeHtml(item.domain)}</span>
            <span class="meta-text">${item.geoScore}/100</span>
          </button>
        `
      )
      .join('');

    listEl.querySelectorAll('.history-chip').forEach((btn) => {
      btn.addEventListener('click', async () => {
        const scanId = btn.getAttribute('data-scan-id');
        const domain = btn.getAttribute('data-domain');
        try {
          const res = await fetch(`/api/scans/${encodeURIComponent(scanId)}`);
          if (res.ok) {
            const data = await res.json();
            renderScanResult(data);
            $('scan-results-section').scrollIntoView({ behavior: 'smooth', block: 'start' });
            return;
          }
        } catch {
          // Fallback to fresh scan
        }
        $('domain-input').value = domain;
        $('scan-form').requestSubmit();
      });
    });
  }

  // Plans & Pricing
  async function loadPlans() {
    const res = await fetch('/api/plans');
    if (!res.ok) return;
    const data = await res.json();
    state.plans = data.plans || [];
    state.currencies = data.currencies || state.currencies;
    state.paypalConfigured = Boolean(data.paypalConfigured);
    state.paypalEnv = data.paypalEnv || 'live';
    renderPricing();
  }

  function renderPricing() {
    const grid = $('pricing-grid');
    if (!grid || state.plans.length === 0) return;

    const currencyMeta = state.currencies[state.currency] || state.currencies.USD;
    $('pricing-currency-label').textContent = currencyMeta.label;
    $('hero-unit-price').textContent = formatMoney(950);

    grid.innerHTML = state.plans
      .map((plan) => {
        const isSub = plan.billingMode === 'subscription';
        const periodLabel = isSub ? '/ month' : 'one-time';
        const unitLabel = `${formatMoney(plan.unitPriceUsdCents)} per article · ${plan.articleCount} articles`;
        return `
          <article class="pricing-card ${plan.popular ? 'popular' : ''}">
            ${plan.badge ? `<span class="plan-badge">${escapeHtml(plan.badge)}</span>` : ''}
            <h3>${escapeHtml(plan.name)}</h3>
            <p class="plan-tagline">${escapeHtml(plan.tagline)}</p>
            <div class="plan-price-row">
              <strong class="plan-price">${formatMoney(plan.totalUsdCents)}</strong>
              <span class="plan-period">${periodLabel}</span>
            </div>
            <div class="plan-unit">${unitLabel}</div>
            <ul class="plan-features">
              ${plan.features.map((f) => `<li>${escapeHtml(f)}</li>`).join('')}
            </ul>
            <button
              type="button"
              class="btn ${plan.popular ? 'btn-primary' : 'btn-secondary'}"
              data-choose-plan="${escapeHtml(plan.id)}"
            >
              ${isSub ? 'Start Monthly Plan' : `Order ${plan.articleCount} Articles`}
            </button>
          </article>
        `;
      })
      .join('');

    grid.querySelectorAll('[data-choose-plan]').forEach((btn) => {
      btn.addEventListener('click', () => {
        openCheckoutModal(btn.getAttribute('data-choose-plan'));
      });
    });
  }

  // Website Scanner
  async function handleScanSubmit(e) {
    e.preventDefault();
    const domain = $('domain-input').value.trim();
    const region = $('region-select').value;
    const errorEl = $('scan-error');
    const progressEl = $('scan-progress');
    const fillEl = $('progress-bar-fill');
    const progressText = $('scan-progress-text');
    const submitBtn = $('scan-submit-btn');

    errorEl.classList.add('hidden');
    if (!domain) {
      errorEl.textContent = 'Please enter your website domain (for example, yourbusiness.com).';
      errorEl.classList.remove('hidden');
      return;
    }

    submitBtn.disabled = true;
    progressEl.classList.remove('hidden');
    fillEl.style.width = '22%';
    progressText.textContent = 'Reading your website the way Google, ChatGPT, and Perplexity do…';

    const t1 = setTimeout(() => {
      fillEl.style.width = '58%';
      progressText.textContent = 'Inspecting robots.txt AI crawlers & structured entity signals…';
    }, 600);

    const t2 = setTimeout(() => {
      fillEl.style.width = '84%';
      progressText.textContent = 'Drafting 5 GEO-optimized PR article previews for your brand…';
    }, 1300);

    try {
      const res = await fetch('/api/scan', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ domain, region, ...utmPayload() }),
      });

      const data = await res.json();
      if (!res.ok) {
        throw new Error(data.error || 'Could not scan that website.');
      }

      fillEl.style.width = '100%';
      setTimeout(() => {
        progressEl.classList.add('hidden');
        renderScanResult(data);
        saveToHistory(data);
        loadActivity();
        loadStats();
        $('scan-results-section').scrollIntoView({ behavior: 'smooth', block: 'start' });
      }, 250);
    } catch (err) {
      progressEl.classList.add('hidden');
      errorEl.textContent = err.message || 'Scan failed. Please check the domain and try again.';
      errorEl.classList.remove('hidden');
    } finally {
      clearTimeout(t1);
      clearTimeout(t2);
      submitBtn.disabled = false;
    }
  }

  function renderScanResult(scan) {
    state.currentScan = scan;
    state.activeArticleIndex = 0;

    const section = $('scan-results-section');
    section.classList.remove('hidden');

    $('studio-brand-heading').textContent = `${scan.brandName} (${scan.domain}) — ${scan.industry}`;
    $('studio-brand-summary').textContent = scan.summary;
    $('studio-geo-score').textContent = String(scan.geoScore);

    const reportLinkEl = $('report-share-link');
    if (reportLinkEl) reportLinkEl.href = `${window.location.origin}/r/${scan.id}`;
    const emailFormEl = $('report-email-form');
    if (emailFormEl) emailFormEl.reset();
    const emailStatusEl = $('report-email-status');
    if (emailStatusEl) {
      emailStatusEl.textContent = '';
      emailStatusEl.classList.remove('alert-error');
    }

    // Breakdown bars
    const breakdown = scan.scoreBreakdown || {
      entityClarity: Math.min(100, scan.geoScore + 14),
      structuredData: scan.signals?.hasJsonLd ? 75 : 22,
      aiCrawlerAccess: 100,
      thirdPartyCorroboration: 28,
    };

    const bars = [
      { label: 'Entity Clarity', val: breakdown.entityClarity },
      { label: 'Structured Schema', val: breakdown.structuredData },
      { label: 'AI Crawler Access', val: breakdown.aiCrawlerAccess },
      { label: '3rd-Party Citations', val: breakdown.thirdPartyCorroboration },
    ];

    $('score-bars').innerHTML = bars
      .map(
        (b) => `
          <div class="score-bar-row">
            <span>${b.label}</span>
            <div class="score-bar-bg"><div class="score-bar-val" style="width:${b.val}%"></div></div>
            <strong style="font-family:var(--font-mono);text-align:right">${b.val}</strong>
          </div>
        `
      )
      .join('');

    // Crawlers
    const c = scan.crawlerStatus || {};
    const bots = [
      ['GPTBot', c.gptBot],
      ['PerplexityBot', c.perplexityBot],
      ['ClaudeBot', c.claudeBot],
      ['Google-Extended', c.googleExtended],
    ];

    $('crawler-list').innerHTML = bots
      .map(
        ([name, status]) => `
          <div class="crawler-pill">
            <span>${name}</span>
            <span class="${status === 'blocked' ? 'status-blocked' : 'status-allowed'}">
              ${status === 'blocked' ? 'Blocked' : 'Allowed'}
            </span>
          </div>
        `
      )
      .join('');

    const schemas = scan.signals?.schemaTypes || [];
    $('schema-summary').textContent = schemas.length
      ? `Detected JSON-LD Schema: ${schemas.join(', ')}`
      : 'No JSON-LD Organization schema detected on homepage — third-party entity articles will help bridge this gap.';

    renderArticleTabs();
    renderActiveArticle();
  }

  function renderArticleTabs() {
    const previews = state.currentScan?.previews || [];
    const tabsEl = $('article-tabs');
    tabsEl.innerHTML = previews
      .map(
        (art, idx) => `
          <button
            type="button"
            role="tab"
            aria-selected="${idx === state.activeArticleIndex}"
            class="article-tab ${idx === state.activeArticleIndex ? 'active' : ''}"
            data-art-idx="${idx}"
          >
            ${idx + 1}. ${escapeHtml(art.formatType)}
          </button>
        `
      )
      .join('');

    tabsEl.querySelectorAll('.article-tab').forEach((btn) => {
      btn.addEventListener('click', () => {
        state.activeArticleIndex = Number(btn.getAttribute('data-art-idx'));
        renderArticleTabs();
        renderActiveArticle();
      });
    });
  }

  function renderActiveArticle() {
    const art = state.currentScan?.previews?.[state.activeArticleIndex];
    if (!art) return;

    $('active-article-badge').textContent = art.badge;
    $('active-article-tier').textContent = `Target Outlet: ${art.publisherTier}`;
    $('active-article-words').textContent = `~${art.estimatedWordCount} words`;
    $('article-title-input').value = art.title;
    $('article-body-input').value = art.body;
    $('active-article-reason').textContent = art.aiCitationReason;
    $('active-article-keywords').innerHTML = (art.targetKeywords || [])
      .map((kw) => `<span class="kw-chip">${escapeHtml(kw)}</span>`)
      .join('');
  }

  // Persist live edits inside the Article Preview Studio
  $('article-title-input').addEventListener('input', (e) => {
    const art = state.currentScan?.previews?.[state.activeArticleIndex];
    if (art) art.title = e.target.value;
  });

  $('article-body-input').addEventListener('input', (e) => {
    const art = state.currentScan?.previews?.[state.activeArticleIndex];
    if (art) art.body = e.target.value;
  });

  // Checkout Modal
  function openCheckoutModal(planId) {
    state.selectedPlanId = planId || 'growth-10';
    const plan = state.plans.find((p) => p.id === state.selectedPlanId) || state.plans[0];
    if (!plan) return;

    const domainVal = state.currentScan?.domain || $('domain-input').value.trim() || '';
    const regionVal = state.currentScan?.region || $('region-select').value || 'Global';

    $('checkout-domain').value = domainVal;
    $('checkout-region').value = regionVal;
    $('checkout-error').classList.add('hidden');

    const period = plan.billingMode === 'subscription' ? '/ month' : 'one-time';
    $('checkout-summary-box').innerHTML = `
      <div>
        <strong>${escapeHtml(plan.name)}</strong>
        <div class="meta-text">${plan.articleCount} GEO PR articles · ${formatMoney(plan.unitPriceUsdCents)}/article</div>
      </div>
      <div style="text-align:right">
        <strong style="font-family:var(--font-mono);font-size:20px">${formatMoney(plan.totalUsdCents)}</strong>
        <div class="meta-text">${period}</div>
      </div>
    `;

    $('checkout-paddle-note').textContent = state.paypalConfigured
      ? 'Pay securely with Credit/Debit Card or PayPal (no PayPal account required). Instant Order Portal tracking.'
      : 'Demo Mode active (connect PAYPAL_CLIENT_ID & PAYPAL_CLIENT_SECRET in Cloudflare for live payments).';

    $('checkout-modal').classList.remove('hidden');
  }

  async function handleCheckoutSubmit(e) {
    e.preventDefault();
    const errEl = $('checkout-error');
    const submitBtn = $('checkout-submit-btn');
    errEl.classList.add('hidden');
    submitBtn.disabled = true;
    submitBtn.textContent = 'Redirecting to secure payment…';

    try {
      const customerEmail = $('checkout-email').value.trim();
      const payload = {
        planId: state.selectedPlanId,
        currency: state.currency,
        domain: $('checkout-domain').value.trim(),
        targetRegion: $('checkout-region').value,
        customerName: $('checkout-name').value.trim(),
        customerEmail,
        notes: $('checkout-notes').value.trim(),
        scanId: state.currentScan?.id || undefined,
        brandName: state.currentScan?.brandName || undefined,
        customPreviews: state.currentScan?.previews || undefined,
      };

      const res = await fetch('/api/checkout', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload),
      });
      const data = await res.json();
      if (!res.ok) {
        throw new Error(data.error || 'Unable to start checkout.');
      }

      if (data.checkoutUrl) {
        window.location.href = data.checkoutUrl;
        return;
      }

      throw new Error('Payment link was not returned. Please try again.');
    } catch (err) {
      errEl.textContent = err.message || 'Checkout failed.';
      errEl.classList.remove('hidden');
      submitBtn.disabled = false;
      submitBtn.textContent = 'Proceed to Payment';
    }
  }

  // Customer Order Portal
  function openOrdersModal(prefillQuery, successBanner) {
    $('orders-error').classList.add('hidden');
    if (successBanner) {
      $('orders-banner').textContent = successBanner;
      $('orders-banner').classList.remove('hidden');
    } else {
      $('orders-banner').classList.add('hidden');
    }
    $('orders-modal').classList.remove('hidden');

    if (prefillQuery) {
      $('order-lookup-input').value = prefillQuery;
      lookupOrder(prefillQuery);
    }
  }

  async function lookupOrder(query) {
    const trimmed = query.trim();
    const errEl = $('orders-error');
    const contentEl = $('orders-content');
    errEl.classList.add('hidden');
    contentEl.innerHTML = '<p class="empty-state">Loading order status from Cloudflare D1…</p>';

    try {
      if (trimmed.includes('@')) {
        const res = await fetch(`/api/orders?email=${encodeURIComponent(trimmed)}`);
        const data = await res.json();
        if (!res.ok) throw new Error(data.error || 'Lookup failed.');
        const orders = data.orders || [];
        if (orders.length === 0) {
          contentEl.innerHTML = '<p class="empty-state">No orders found for that email address.</p>';
          return;
        }
        contentEl.innerHTML = orders
          .map(
            (o) => `
              <div class="order-card">
                <div class="order-card-head">
                  <div>
                    <strong>${escapeHtml(o.domain)}</strong> · <span class="meta-text">${escapeHtml(o.id)}</span>
                    <div class="meta-text">${o.article_count} articles · ${escapeHtml(o.target_region)} · ${formatRawCents(o.amount_cents, o.currency)}</div>
                  </div>
                  <button type="button" class="btn btn-ghost btn-sm" data-open-order="${escapeHtml(o.id)}">
                    Inspect articles →
                  </button>
                </div>
              </div>
            `
          )
          .join('');

        contentEl.querySelectorAll('[data-open-order]').forEach((btn) => {
          btn.addEventListener('click', () => lookupOrder(btn.getAttribute('data-open-order')));
        });
      } else {
        const res = await fetch(`/api/orders/${encodeURIComponent(trimmed)}`);
        const data = await res.json();
        if (!res.ok) throw new Error(data.error || 'Order not found.');
        const { order, articles } = data;

        contentEl.innerHTML = `
          <div class="order-card">
            <div class="order-card-head">
              <div>
                <strong>${escapeHtml(order.brand_name)} (${escapeHtml(order.domain)})</strong>
                <div class="meta-text">
                  Order ${escapeHtml(order.id)} · ${order.article_count} articles · ${escapeHtml(order.target_region)} ·
                  ${formatRawCents(order.amount_cents, order.currency)}
                </div>
              </div>
              <span class="pill-tag">${escapeHtml(String(order.status).replace('_', ' ').toUpperCase())}</span>
            </div>

            ${articles
              .map(
                (a) => `
                  <div class="order-article-row">
                    <div class="order-article-title">${a.position}. ${escapeHtml(a.title)}</div>
                    <div class="meta-text" style="margin-bottom:8px">
                      ${escapeHtml(a.format_type)} · ${escapeHtml(a.publisher_tier)} · Status: <strong>${escapeHtml(a.status)}</strong>
                      ${a.published_url ? ` · <a href="${escapeHtml(a.published_url)}" target="_blank" rel="noopener">View live article ↗</a>` : ''}
                    </div>
                    <div class="engine-checks">
                      <span class="engine-pill ${a.indexed_google ? 'verified' : ''}">Google ${a.indexed_google ? '✓' : 'Pending'}</span>
                      <span class="engine-pill ${a.cited_chatgpt ? 'verified' : ''}">ChatGPT ${a.cited_chatgpt ? '✓' : 'Pending'}</span>
                      <span class="engine-pill ${a.cited_gemini ? 'verified' : ''}">Gemini ${a.cited_gemini ? '✓' : 'Pending'}</span>
                      <span class="engine-pill ${a.cited_perplexity ? 'verified' : ''}">Perplexity ${a.cited_perplexity ? '✓' : 'Pending'}</span>
                    </div>
                  </div>
                `
              )
              .join('')}
          </div>
        `;
      }
    } catch (err) {
      contentEl.innerHTML = '';
      errEl.textContent = err.message || 'Could not load order.';
      errEl.classList.remove('hidden');
    }
  }

  // Live Network Activity & Stats
  async function loadStats() {
    try {
      const res = await fetch('/api/stats');
      if (!res.ok) return;
      const data = await res.json();
      $('stat-articles').textContent = Number(data.articlesPublished || 0).toLocaleString();
      $('stat-clients').textContent = Number(data.clientsServed || 0).toLocaleString();
      $('stat-industries').textContent = String(data.industriesCovered || 118);
      $('stat-countries').textContent = String(data.countriesServed || 42);
    } catch {
      // Keep defaults
    }
  }

  async function loadActivity() {
    try {
      const res = await fetch(
        `/api/activity?type=${encodeURIComponent(state.activityType)}&page=${state.activityPage}&limit=6`
      );
      if (!res.ok) return;
      const data = await res.json();
      state.activityTotalPages = data.totalPages || 1;

      const listEl = $('activity-list');
      if (!data.items || data.items.length === 0) {
        listEl.innerHTML = '<p class="empty-state">No activity yet for this filter.</p>';
      } else {
        listEl.innerHTML = data.items
          .map(
            (item) => `
              <div class="activity-row">
                <span class="activity-domain">${escapeHtml(item.domain)}</span>
                <span class="activity-industry">${escapeHtml(item.industry)}</span>
                <span class="activity-location">${escapeHtml(item.country_code)} · ${escapeHtml(item.location_label)}</span>
                <span class="activity-count">${item.article_count} articles</span>
              </div>
            `
          )
          .join('');
      }

      $('activity-page-info').textContent = `Page ${state.activityPage} of ${state.activityTotalPages}`;
      $('activity-prev').disabled = state.activityPage <= 1;
      $('activity-next').disabled = state.activityPage >= state.activityTotalPages;
    } catch {
      // Ignore transient network errors
    }
  }

  function currentReportUrl() {
    return state.currentScan ? `${window.location.origin}/r/${state.currentScan.id}` : window.location.href;
  }

  async function handleReportEmailSubmit(e) {
    e.preventDefault();
    if (!state.currentScan) return;

    const statusEl = $('report-email-status');
    const inputEl = $('report-email-input');
    const btn = $('report-email-btn');
    const email = inputEl.value.trim();

    statusEl.classList.remove('alert-error');
    if (!/^[^@\s]+@[^@\s]+\.[a-z]{2,}$/i.test(email)) {
      statusEl.classList.add('alert-error');
      statusEl.textContent = 'Enter a valid email address.';
      return;
    }

    btn.disabled = true;
    statusEl.textContent = 'Sending…';

    try {
      const res = await fetch('/api/report/email', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ scanId: state.currentScan.id, email, source: 'results' }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Could not send the report.');
      statusEl.textContent = data.emailed
        ? `Sent to ${email}. Check your inbox.`
        : `Saved. Your report link: ${data.link}`;
      trackEvent('report_email', 'results');
    } catch (err) {
      statusEl.classList.add('alert-error');
      statusEl.textContent = err.message || 'Could not send the report.';
    } finally {
      btn.disabled = false;
    }
  }

  async function copyReportLink() {
    const statusEl = $('report-email-status');
    try {
      await navigator.clipboard.writeText(currentReportUrl());
      if (statusEl) {
        statusEl.classList.remove('alert-error');
        statusEl.textContent = 'Report link copied.';
      }
    } catch {
      window.prompt('Copy this report link:', currentReportUrl());
    }
  }

  async function handleReportShare() {
    const scan = state.currentScan;
    if (!scan) return;
    const text = `${scan.brandName} scores ${scan.geoScore}/100 on AI visibility. Free check:`;
    try {
      if (navigator.share) {
        await navigator.share({ title: 'CiteSignal AI visibility report', text, url: currentReportUrl() });
        trackEvent('report_share', 'native');
        return;
      }
    } catch {
      return;
    }
    await copyReportLink();
  }

  // Wire up events
  $('scan-form').addEventListener('submit', handleScanSubmit);
  $('checkout-form').addEventListener('submit', handleCheckoutSubmit);
  $('order-lookup-form').addEventListener('submit', (e) => {
    e.preventDefault();
    lookupOrder($('order-lookup-input').value);
  });

  $('publish-scanned-btn').addEventListener('click', () => openCheckoutModal('growth-10'));

  const reportEmailForm = $('report-email-form');
  if (reportEmailForm) reportEmailForm.addEventListener('submit', handleReportEmailSubmit);
  const reportShareBtn = $('report-share-btn');
  if (reportShareBtn) reportShareBtn.addEventListener('click', handleReportShare);
  const reportCopyBtn = $('report-copy-btn');
  if (reportCopyBtn) reportCopyBtn.addEventListener('click', copyReportLink);
  const reportPrintBtn = $('report-print-btn');
  if (reportPrintBtn) reportPrintBtn.addEventListener('click', () => window.print());
  $('open-orders-btn').addEventListener('click', () => openOrdersModal());
  $('footer-orders-btn').addEventListener('click', () => openOrdersModal());

  $('currency-select').addEventListener('change', (e) => {
    state.currency = e.target.value;
    renderPricing();
  });

  $('toggle-history-btn').addEventListener('click', () => {
    $('history-panel').classList.toggle('hidden');
  });

  $('clear-history-btn').addEventListener('click', () => {
    localStorage.removeItem(HISTORY_KEY);
    renderHistory();
  });

  document.querySelectorAll('[data-close-modal]').forEach((btn) => {
    btn.addEventListener('click', () => {
      $(btn.getAttribute('data-close-modal')).classList.add('hidden');
    });
  });

  document.querySelectorAll('.modal-backdrop').forEach((backdrop) => {
    backdrop.addEventListener('click', (e) => {
      if (e.target === backdrop) backdrop.classList.add('hidden');
    });
  });

  document.querySelectorAll('.filter-tab').forEach((tab) => {
    tab.addEventListener('click', () => {
      document.querySelectorAll('.filter-tab').forEach((t) => t.classList.remove('active'));
      tab.classList.add('active');
      state.activityType = tab.getAttribute('data-type');
      state.activityPage = 1;
      loadActivity();
    });
  });

  $('activity-prev').addEventListener('click', () => {
    if (state.activityPage > 1) {
      state.activityPage -= 1;
      loadActivity();
    }
  });

  $('activity-next').addEventListener('click', () => {
    if (state.activityPage < state.activityTotalPages) {
      state.activityPage += 1;
      loadActivity();
    }
  });

  // Handle post-checkout redirect (?checkout=success&order=ord_...)
  const params = new URLSearchParams(window.location.search);
  const checkoutStatus = params.get('checkout');
  const orderId = params.get('order');
  if (checkoutStatus === 'success' && orderId) {
    const isDemo = params.get('demo') === '1';
    openOrdersModal(
      orderId,
      isDemo
        ? `Order ${orderId} confirmed (Sandbox Mode)! Your articles are now queued in production.`
        : `Payment received! Order ${orderId} is now in production and tracked below.`
    );
  }

  // Lightweight Analytics Tracker (stored in Cloudflare D1 for Daily Digest)
  function trackEvent(eventType, label) {
    try {
      const payload = JSON.stringify({
        eventType,
        label: label || '',
        path: window.location.pathname,
        referrer: document.referrer || '',
      });
      if (navigator.sendBeacon) {
        navigator.sendBeacon('/api/track', new Blob([payload], { type: 'application/json' }));
      } else {
        fetch('/api/track', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: payload,
          keepalive: true,
        });
      }
    } catch {
      // Never block UI on analytics
    }
  }

  // Load public WhatsApp & contact config + wire in-page WhatsApp Chat Bubble Widget
  let whatsappNumber = '972586735953';

  function buildWhatsAppUrl(text) {
    return `https://wa.me/${whatsappNumber}?text=${encodeURIComponent(text)}`;
  }

  async function loadPublicConfig() {
    try {
      const res = await fetch('/api/public-config');
      if (!res.ok) return;
      const cfg = await res.json();
      if (cfg.whatsappNumber) {
        whatsappNumber = cfg.whatsappNumber;
      }
      const extLink = $('wa-open-external');
      if (extLink) {
        extLink.href = buildWhatsAppUrl('Hi CiteSignal team, I have a question about AI Visibility & PR articles.');
      }
    } catch {
      // Keep default WhatsApp number
    }
  }

  const waToggleBtn = $('whatsapp-float-btn');
  const waWidget = $('wa-chat-widget');
  const waCloseBtn = $('wa-widget-close');
  const waForm = $('wa-chat-form');
  const waInput = $('wa-chat-input');
  const waMessages = $('wa-chat-messages');

  function toggleWaWidget(forceState) {
    if (!waWidget || !waToggleBtn) return;
    const willOpen = forceState !== undefined ? forceState : waWidget.classList.contains('hidden');
    waWidget.classList.toggle('hidden', !willOpen);
    waToggleBtn.setAttribute('aria-expanded', String(willOpen));
    if (willOpen) {
      trackEvent('whatsapp_click', 'Open In-Page Chat Widget');
      waInput?.focus();
    }
  }

  if (waToggleBtn) {
    waToggleBtn.addEventListener('click', () => toggleWaWidget());
  }
  if (waCloseBtn) {
    waCloseBtn.addEventListener('click', () => toggleWaWidget(false));
  }

  function appendWaBubble(text, isOutgoing) {
    if (!waMessages) return;
    const div = document.createElement('div');
    div.className = `wa-bubble ${isOutgoing ? 'wa-bubble-out' : 'wa-bubble-in'}`;
    div.textContent = text;
    waMessages.appendChild(div);
    waMessages.scrollTop = waMessages.scrollHeight;
  }

  async function sendInPageChatMessage(text) {
    const clean = text.trim();
    if (!clean) return;
    appendWaBubble(clean, true);
    if (waInput) waInput.value = '';
    trackEvent('whatsapp_click', 'Sent Chat Bubble Message');

    const extLink = $('wa-open-external');
    if (extLink) extLink.href = buildWhatsAppUrl(clean);

    // Save message to D1 & alert owner email while keeping user on the page
    try {
      await fetch('/api/contact', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          name: 'Website Chat Visitor',
          email: 'chat-visitor@cite-signal.com',
          domain: state.currentScan?.domain || '',
          message: `[WhatsApp Bubble] ${clean}`,
        }),
      });
    } catch {
      // Non-blocking
    }

    const replyDiv = document.createElement('div');
    replyDiv.className = 'wa-bubble wa-bubble-in';
    replyDiv.innerHTML = `Got it! We received your message right here. Want an instant live WhatsApp reply? <a href="${escapeHtml(buildWhatsAppUrl(clean))}" target="_blank" rel="noopener noreferrer" style="color:#075e54;font-weight:700">Continue in WhatsApp ↗</a>`;
    waMessages.appendChild(replyDiv);
    waMessages.scrollTop = waMessages.scrollHeight;
  }

  if (waForm) {
    waForm.addEventListener('submit', (e) => {
      e.preventDefault();
      sendInPageChatMessage(waInput?.value || '');
    });
  }

  document.querySelectorAll('[data-wa-quick]').forEach((chip) => {
    chip.addEventListener('click', () => {
      sendInPageChatMessage(chip.getAttribute('data-wa-quick') || '');
    });
  });

  // Track button clicks
  document.addEventListener('click', (e) => {
    if (e.target.closest('#whatsapp-float-btn')) return;
    const btn = e.target.closest('button, a.btn');
    if (btn) {
      const label = (btn.textContent || btn.getAttribute('aria-label') || '').trim().slice(0, 80);
      if (label) trackEvent('click', label);
    }
  });

  // Contact Form Submission
  const contactForm = $('contact-form');
  if (contactForm) {
    contactForm.addEventListener('submit', async (e) => {
      e.preventDefault();
      const btn = $('contact-submit-btn');
      const okEl = $('contact-success');
      const errEl = $('contact-error');
      okEl.classList.add('hidden');
      errEl.classList.add('hidden');
      btn.disabled = true;
      btn.textContent = 'Sending…';

      try {
        const res = await fetch('/api/contact', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            name: $('contact-name').value.trim(),
            email: $('contact-email').value.trim(),
            domain: $('contact-domain').value.trim(),
            message: $('contact-message').value.trim(),
          }),
        });
        const data = await res.json();
        if (!res.ok) throw new Error(data.error || 'Could not send message.');
        okEl.textContent = 'Message sent! Our team will reply to your email shortly.';
        okEl.classList.remove('hidden');
        contactForm.reset();
      } catch (err) {
        errEl.textContent = err.message || 'Could not send message.';
        errEl.classList.remove('hidden');
      } finally {
        btn.disabled = false;
        btn.textContent = 'Send message';
      }
    });
  }

  // Mobile Navigation Drawer
  const mobileMenuBtn = $('mobile-menu-btn');
  const mobileDrawer = $('mobile-nav-drawer');
  if (mobileMenuBtn && mobileDrawer) {
    mobileMenuBtn.addEventListener('click', () => {
      const open = mobileDrawer.classList.toggle('hidden');
      mobileMenuBtn.setAttribute('aria-expanded', String(!open));
    });
    mobileDrawer.querySelectorAll('a, button').forEach((el) => {
      el.addEventListener('click', () => {
        mobileDrawer.classList.add('hidden');
        mobileMenuBtn.setAttribute('aria-expanded', 'false');
      });
    });
  }

  const mobileOrdersBtn = $('mobile-orders-btn');
  if (mobileOrdersBtn) {
    mobileOrdersBtn.addEventListener('click', () => openOrdersModal());
  }

  // PWA Service Worker & Mobile Install App Experience (Android + iOS)
  let deferredInstallPrompt = null;
  const isStandalone =
    window.matchMedia('(display-mode: standalone)').matches || window.navigator.standalone === true;
  const isIos = /iphone|ipad|ipod/i.test(window.navigator.userAgent);
  const isMobileViewport = window.matchMedia('(max-width: 900px)').matches;
  const installDismissed = localStorage.getItem('citesignal_install_dismissed') === '1';

  if ('serviceWorker' in navigator) {
    window.addEventListener('load', () => {
      navigator.serviceWorker.register('/sw.js').catch(() => {});
    });
  }

  function showInstallUi() {
    if (isStandalone) return;
    const headerBtn = $('header-install-btn');
    if (headerBtn) headerBtn.classList.remove('hidden');
    if (isMobileViewport && !installDismissed) {
      const bar = $('mobile-install-bar');
      if (bar) {
        bar.classList.remove('hidden');
        document.body.classList.add('has-install-bar');
      }
    }
  }

  window.addEventListener('beforeinstallprompt', (e) => {
    e.preventDefault();
    deferredInstallPrompt = e;
    showInstallUi();
  });

  window.addEventListener('appinstalled', () => {
    deferredInstallPrompt = null;
    $('mobile-install-bar')?.classList.add('hidden');
    $('header-install-btn')?.classList.add('hidden');
    document.body.classList.remove('has-install-bar');
    trackEvent('click', 'PWA Installed');
  });

  // Show install bar on mobile Safari (iOS) or mobile browsers even before prompt fires
  if (!isStandalone && (isIos || isMobileViewport)) {
    showInstallUi();
  }

  document.querySelectorAll('.install-trigger').forEach((btn) => {
    btn.addEventListener('click', async () => {
      trackEvent('click', 'Install Mobile App');
      if (deferredInstallPrompt) {
        deferredInstallPrompt.prompt();
        await deferredInstallPrompt.userChoice;
        deferredInstallPrompt = null;
        return;
      }
      if (isIos) {
        $('ios-install-modal')?.classList.remove('hidden');
        return;
      }
      $('ios-install-modal')?.classList.remove('hidden');
    });
  });

  const dismissBarBtn = $('dismiss-install-bar');
  if (dismissBarBtn) {
    dismissBarBtn.addEventListener('click', () => {
      $('mobile-install-bar')?.classList.add('hidden');
      document.body.classList.remove('has-install-bar');
      localStorage.setItem('citesignal_install_dismissed', '1');
    });
  }

  // Initial boot
  renderHistory();
  loadPlans();
  loadStats();
  loadActivity();
  loadPublicConfig();
  trackEvent('pageview', document.title);
})();
