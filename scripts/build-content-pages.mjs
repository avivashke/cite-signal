#!/usr/bin/env node
// Builds the programmatic organic pages:
//   public/geo-for/<industry>.html   — 12 industry pages
//   public/vs/<tool>.html            — 6 comparison pages
// and refreshes public/sitemap.xml so the new URLs are discoverable.
//
// Run with: node scripts/build-content-pages.mjs

import { mkdirSync, writeFileSync, existsSync } from 'node:fs';

const BASE = 'https://cite-signal.com';
const TODAY = '2026-12-08';

/* ------------------------------------------------------------------ data */

const industries = [
  {
    slug: 'saas',
    name: 'SaaS',
    noun: 'SaaS brand',
    poss: 'SaaS',
    title: 'GEO for SaaS: Get Your Product Cited in ChatGPT & Perplexity',
    desc: 'How B2B SaaS companies get named inside AI buying answers: the pages that earn citations, the prompts that matter, and what to publish first.',
    answer:
      'AI assistants recommend SaaS tools from pages they can quote — comparison guides, pricing breakdowns, integration explainers and independent reviews. To appear in those answers, a SaaS site needs its category, pricing model and differentiators repeated identically by third parties, not just on its own marketing pages.',
    why: 'A SaaS buyer asks "which tool fits a 20-person agency in Europe?" — a prompt with no single keyword to rank for. The model runs several searches, then answers with two or three products and citations. If every mention of your product lives on your own domain, the model has no independent source to corroborate the claim, so it reaches for a competitor that does.',
    prompts: [
      'What is the best project management tool for a 20-person agency in Europe?',
      'Which CRM integrates with Slack and costs under $30 per seat?',
      'Is Tool A or Tool B better for a 50-person support team?',
    ],
    assets: [
      { h: 'Entity Authority Profile', p: 'One article that states your category, founding year, headquarters, ICP and pricing model in identical language everywhere it is republished.' },
      { h: 'Buyer Comparison Guide', p: 'A factual head-to-head against the two tools buyers actually shortlist, with a table of features, limits and price per seat.' },
      { h: 'Integration & Migration Brief', p: 'What breaks, what moves, and how long it takes — the question that decides a switch and that no landing page answers.' },
      { h: 'Benchmark / Data Brief', p: 'One number from your own product data, published with a methodology note, so an AI engine can cite you as a source.' },
      { h: 'Regional Market Spotlight', p: 'A version aimed at the region where you sell: local pricing, local compliance, local competitors.' },
    ],
    facts: [
      'AI answers for software queries almost always cite comparison and review pages before vendor homepages.',
      'Seat-based pricing stated in a quotable sentence is the single most repeated fact in SaaS AI answers.',
      'A missing or contradicted category label ("project management" vs "work management") splits your entity across two answers.',
      'Third-party pages keep working after your ad budget stops; that is the whole point of indexed distribution.',
    ],
  },
  {
    slug: 'ecommerce',
    name: 'E-commerce',
    noun: 'e-commerce store',
    poss: 'e-commerce',
    title: 'GEO for E-commerce: Get Your Store Into AI Shopping Answers',
    desc: 'Why ChatGPT and Perplexity recommend some stores and not others, and the product, shipping and comparison pages that earn the citation.',
    answer:
      'AI shopping answers are assembled from pages that answer specific constraints: price range, shipping region, materials, return policy and side-by-side comparisons. An e-commerce brand appears when those facts exist in quotable form on pages a model can read — including pages it does not own.',
    why: 'A shopper asks for "a waterproof backpack under €150 that ships to Portugal in a week". The model has to check price, material, delivery and destination. If your product pages bury those facts in images and JavaScript, the model cannot verify any of them and recommends a store whose spec sheet it can read.',
    prompts: [
      'What is a good waterproof backpack under €150 that ships to Portugal?',
      'Which online store has the best return policy for running shoes in the UK?',
      'Compare these three standing desks for a small apartment',
    ],
    assets: [
      { h: 'Entity Authority Profile', p: 'Who you are, what you sell, where you ship, how long you have traded — the facts an AI repeats when naming a store.' },
      { h: 'Buyer Comparison Guide', p: 'Your product against two alternatives on the specs shoppers actually filter by, with prices and shipping windows in text.' },
      { h: 'Shipping & Returns Brief', p: 'The constraint layer of every shopping prompt: regions, delivery times, duties, return window. Plain text, not a modal.' },
      { h: 'Category Buying Guide', p: 'How to choose in your category, with your products placed as examples rather than as the answer.' },
      { h: 'Regional Market Spotlight', p: 'Marketplace-specific versions (EU, UK, MENA, APAC) since delivery and duties drive the recommendation.' },
    ],
    facts: [
      'Shipping region and delivery time are decisive constraints in AI shopping prompts and are frequently missing from product pages.',
      'Product facts locked inside images or client-side rendering are invisible to the crawlers that feed AI answers.',
      'Independent category guides are cited more often than store category pages for "best X for Y" prompts.',
      'Prices stated as text with a currency and a date can be quoted; prices in a JavaScript widget cannot.',
    ],
  },
  {
    slug: 'fintech',
    name: 'Fintech',
    noun: 'fintech',
    poss: 'fintech',
    title: 'GEO for Fintech: Be the Brand AI Engines Trust With Money Questions',
    desc: 'AI answers about payments, lending and accounting lean on licensing, regulation and independent coverage. Here is how to earn that citation.',
    answer:
      'Money questions get cautious answers. AI engines prefer brands whose licensing, regulator, jurisdiction and fee structure are documented in independent, verifiable sources. For fintech, GEO means publishing those facts clearly and getting third parties to repeat them identically.',
    why: 'When someone asks "which payment provider is cheapest for a small EU merchant", the model weights trust signals: who regulates you, what the fees are, and whether an independent source says so. A fintech with a beautiful homepage but no quotable licence or fee table is treated as unverified and skipped in favour of a brand with a Wikipedia entry and three independent reviews.',
    prompts: [
      'Which payment provider is cheapest for a small merchant in the EU?',
      'Is this lending platform regulated in the UK?',
      'What accounting software do freelancers in Germany actually use?',
    ],
    assets: [
      { h: 'Entity Authority Profile', p: 'Legal entity, regulator, licence references, jurisdictions served and founding year — stated once, repeated everywhere.' },
      { h: 'Fee & Pricing Brief', p: 'A table a model can quote: percentage, fixed fee, currency conversion, chargeback cost, with an effective date.' },
      { h: 'Compliance Explainer', p: 'What your licence permits and what it does not, in plain language — the fact that turns a cautious answer into a recommendation.' },
      { h: 'Buyer Comparison Guide', p: 'Head-to-head on total cost of ownership for a defined merchant profile, not on feature lists.' },
      { h: 'Regional Market Spotlight', p: 'Per-jurisdiction pages, because regulation — not features — decides the answer in finance.' },
    ],
    facts: [
      'Regulatory status is a trust filter in AI finance answers: unverified brands are dropped rather than described.',
      'Fee structures published as text tables are quotable; interactive calculators are not.',
      'Inconsistent legal entity names across sources break entity resolution and split your citations.',
      'Independent coverage in recognised business publications carries more weight in finance than in any other category.',
    ],
  },
  {
    slug: 'healthcare-clinics',
    name: 'Healthcare & Clinics',
    noun: 'clinic',
    poss: 'clinic',
    title: 'GEO for Clinics: Show Up When Patients Ask AI for a Doctor',
    desc: 'Patients increasingly ask ChatGPT and Google AI Overviews for providers, treatments and wait times. What a clinic must publish to be named.',
    answer:
      'AI engines answer health questions with care: they name providers whose specialities, locations, credentials, languages and accepted insurance are documented and independently corroborated. A clinic appears when those facts are on readable pages — its own and third-party ones.',
    why: 'A patient asks "who treats plantar fasciitis near Tel Aviv and speaks English". The model needs specialty, geography, language and availability. Most clinic sites publish none of it in text, so the answer defaults to a hospital directory or an aggregator that did.',
    prompts: [
      'Who is a good sports physiotherapist in North Tel Aviv who speaks English?',
      'Which clinic offers same-week MRI in Manchester?',
      'Is this dental treatment covered by my insurance in Spain?',
    ],
    assets: [
      { h: 'Entity Authority Profile', p: 'Clinic name, specialities, credentials, languages, locations and hours in one canonical paragraph.' },
      { h: 'Treatment Explainer', p: 'What the treatment involves, who it suits, recovery time and cost range — the questions patients ask before booking.' },
      { h: 'Insurance & Access Brief', p: 'Accepted insurers, referral rules and self-pay prices, stated as text so an answer can quote them.' },
      { h: 'Local Market Spotlight', p: 'Neighbourhood and city pages, because proximity is the strongest constraint in every local health prompt.' },
      { h: 'Answer-Engine FAQ', p: 'The twenty questions your front desk answers weekly, written once and published.' },
    ],
    facts: [
      'Location, language and insurance are the three filters that decide whether a clinic is named in an AI answer.',
      'Aggregator directories are cited far more often than individual clinic sites for local health prompts.',
      'Credentials and speciality wording must match the professional register exactly, or the entity will not resolve.',
      'Treatment pages that state recovery time and cost range answer the constraint most patients actually ask about.',
    ],
  },
  {
    slug: 'legal',
    name: 'Law Firms',
    noun: 'law firm',
    poss: 'law firm',
    title: 'GEO for Law Firms: Win the AI Answer Before the Referral',
    desc: 'How law firms get cited when clients ask AI engines for representation, jurisdictions and fee structures — without advertising claims.',
    answer:
      'Legal answers are jurisdiction-bound. AI engines cite firms whose practice areas, bar admissions, jurisdictions, languages and fee models are explicit and corroborated by independent sources. A firm appears when those facts are quotable, not buried in a PDF.',
    why: 'A founder asks "which lawyer handles SaaS contract disputes in the Netherlands and bills hourly". The model needs practice area, jurisdiction, language and billing model. A firm that publishes only a generic "we handle corporate law" page cannot be matched to the constraint, so the answer goes to a firm that wrote the specific page.',
    prompts: [
      'Which lawyer handles SaaS contract disputes in the Netherlands?',
      'Do I need a local notary to buy property in Portugal?',
      'What does an employment lawyer charge for a settlement review in the UK?',
    ],
    assets: [
      { h: 'Entity Authority Profile', p: 'Firm, offices, bar admissions, languages, practice areas and billing model — the identity block an AI repeats.' },
      { h: 'Practice Area Brief', p: 'One page per practice area with the specific disputes, thresholds and timelines involved.' },
      { h: 'Jurisdiction Explainer', p: 'What applies where: the constraint that decides 90% of cross-border legal questions.' },
      { h: 'Fee Structure Page', p: 'Hourly ranges, fixed-fee packages and retainer terms stated as text — rare, and exactly what buyers ask for.' },
      { h: 'Buyer Comparison Guide', p: 'When to use a boutique versus a full-service firm for a defined matter, with your firm placed honestly.' },
    ],
    facts: [
      'Jurisdiction is the first filter in any legal AI answer; a firm without jurisdiction-specific pages is not shortlisted.',
      'Fee models published as text are a strong differentiator — most firms publish none, so the model cannot compare them.',
      'Bar admission and language facts must match the official register wording to be quotable.',
      'Independent legal commentary and directories carry more weight than the firm\'s own "about" page.',
    ],
  },
  {
    slug: 'real-estate',
    name: 'Real Estate',
    noun: 'real estate agency',
    poss: 'real estate',
    title: 'GEO for Real Estate: Be the Agency AI Recommends in a New City',
    desc: 'Relocation and investment questions are now asked to AI engines. What agencies and developers must publish to be named in the answer.',
    answer:
      'Real estate prompts combine location, budget, property type and process. AI engines name agencies and developers whose coverage areas, fees, languages and transaction processes are documented in text and corroborated by independent sources.',
    why: 'Someone moving to Lisbon asks "which agency handles rentals for foreigners and what are the fees". The model needs neighbourhood coverage, language, fee structure and process. Portals get cited because they publish it; most agencies do not, and disappear from the answer even when they are the better choice.',
    prompts: [
      'Which real estate agency in Lisbon helps foreigners rent an apartment?',
      'What are the buying costs for a property in Spain for a non-resident?',
      'Is it better to buy new-build or resale in Dubai right now?',
    ],
    assets: [
      { h: 'Entity Authority Profile', p: 'Agency or developer, licence number, coverage areas, languages and years active.' },
      { h: 'Neighbourhood Guide', p: 'Price ranges, commute times, schools and rental yields per area — the data that makes a local answer possible.' },
      { h: 'Transaction Cost Brief', p: 'Taxes, notary, registry and agency fees for a non-resident buyer, stated as numbers with a date.' },
      { h: 'Buyer Comparison Guide', p: 'New-build versus resale, renting versus buying, agency versus portal — for a defined profile.' },
      { h: 'Regional Market Spotlight', p: 'One page per city or country you actually operate in; proximity and regulation decide these answers.' },
    ],
    facts: [
      'Transaction cost tables are among the most quoted real estate facts in AI relocation answers.',
      'Portals outrank individual agencies in AI answers because they publish structured area and price data.',
      'Language coverage is a hard filter for cross-border buyers and is rarely stated on agency sites.',
      'Yields and price-per-square-metre stated with a date can be cited; undated figures get dropped.',
    ],
  },
  {
    slug: 'education',
    name: 'Education',
    noun: 'education provider',
    poss: 'education',
    title: 'GEO for Education: Get Your Program Into AI Course Recommendations',
    desc: 'Prospective students ask AI which course, bootcamp or school fits their budget and schedule. Here is what institutions must publish.',
    answer:
      'Education prompts are constraint-heavy: budget, duration, format, language, accreditation and outcome. AI engines recommend programs whose cost, length, accreditation and placement data are published in quotable form and corroborated elsewhere.',
    why: 'A career changer asks "which part-time data bootcamp under €6,000 accepts beginners in Germany". The model needs price, schedule, entry requirements, language and recognition. Programs that publish a full fee and outcomes page get named; programs that hide pricing behind a form get skipped.',
    prompts: [
      'Which part-time data bootcamp under €6,000 accepts beginners in Germany?',
      'Is an online MBA from this university recognised in the UAE?',
      'What is the cheapest accredited TEFL course with job placement?',
    ],
    assets: [
      { h: 'Entity Authority Profile', p: 'Institution, accreditation body, campuses, languages and founding year, stated identically everywhere.' },
      { h: 'Program Fact Sheet', p: 'Duration, hours per week, price, entry requirements, language and credential — one page per program.' },
      { h: 'Outcomes & Placement Brief', p: 'Graduation and placement figures with methodology; the fact prospective students ask AI engines for.' },
      { h: 'Recognition Explainer', p: 'Where the credential is accepted and by whom — decisive for international students.' },
      { h: 'Buyer Comparison Guide', p: 'Your program against two alternatives on cost per month and time to completion.' },
    ],
    facts: [
      'Published tuition and duration are the two facts that decide inclusion in AI course recommendations.',
      'Accreditation wording must match the official body name exactly or the model treats the claim as unverified.',
      'Outcome statistics with a methodology note are quoted; unsourced "95% placement" claims are ignored.',
      'Program pages beat institution homepages for specific "which course" prompts.',
    ],
  },
  {
    slug: 'hospitality',
    name: 'Hospitality',
    noun: 'hotel or restaurant',
    poss: 'hospitality',
    title: 'GEO for Hotels & Restaurants: Be Named in AI Trip Planning',
    desc: 'Travel planning has moved into ChatGPT and AI Overviews. What hotels, restaurants and tour operators must publish to be recommended.',
    answer:
      'Travel prompts combine destination, dates, budget, dietary needs and travel style. AI engines recommend venues whose location, price range, opening hours, cuisine or amenities and booking rules are published as readable text and repeated by independent sources.',
    why: 'A traveller asks "a quiet boutique hotel in Kyoto under $200 with a vegan breakfast". The model needs price band, neighbourhood, amenity and dietary facts. Booking platforms publish them; an independent hotel with a photo-only site does not, so the recommendation goes to whichever property the model can verify.',
    prompts: [
      'A quiet boutique hotel in Kyoto under $200 with vegan breakfast',
      'Which restaurants in Copenhagen suit a group of eight with one gluten-free guest?',
      'Is this tour operator good for solo travellers in Peru?',
    ],
    assets: [
      { h: 'Entity Authority Profile', p: 'Property name, neighbourhood, category, price band, languages and booking policy in one canonical block.' },
      { h: 'Amenity & Dietary Brief', p: 'The constraints travellers filter by: breakfast, accessibility, parking, pets, dietary options, cancellation window.' },
      { h: 'Neighbourhood Guide', p: 'What is within walking distance, how to arrive, what it costs — the answer to "is it well located?".' },
      { h: 'Itinerary / Stay Planner', p: 'A two-day plan that puts your property at the centre of a real trip, which models reuse when building itineraries.' },
      { h: 'Regional Market Spotlight', p: 'Source-market pages (UK, US, Gulf, EU) since language, price currency and expectations differ.' },
    ],
    facts: [
      'Price band, neighbourhood and dietary or accessibility facts are the filters that decide AI travel recommendations.',
      'Booking platforms dominate citations because they publish structured amenity data properties often omit.',
      'Opening hours and cancellation windows stated in text prevent wrong recommendations and wasted bookings.',
      'Independent guides and round-ups are cited more than hotel homepages for "where to stay in X" prompts.',
    ],
  },
  {
    slug: 'manufacturing',
    name: 'Manufacturing',
    noun: 'manufacturer',
    poss: 'manufacturing',
    title: 'GEO for Manufacturers: Get Specified in AI Sourcing Answers',
    desc: 'Procurement teams now use AI to shortlist suppliers. What manufacturers and industrial suppliers must publish to be found and specified.',
    answer:
      'Sourcing prompts are specification-driven: material, tolerance, certification, lead time, MOQ and region. AI engines name suppliers whose capabilities, certifications, capacities and lead times are published as structured, quotable facts.',
    why: 'An engineer asks "who can supply anodised aluminium parts to ±0.05 mm in Poland with ISO 9001 in under six weeks". The model needs process, tolerance, certification, country and lead time. A manufacturer whose capabilities exist only in a PDF brochure cannot be matched, and the shortlist fills with distributors who published a table.',
    prompts: [
      'Who can supply anodised aluminium parts to ±0.05 mm in Poland with ISO 9001?',
      'Which injection moulding suppliers handle 10,000-unit runs in Mexico?',
      'What is a typical lead time for custom CNC machining in the EU?',
    ],
    assets: [
      { h: 'Entity Authority Profile', p: 'Plant locations, processes, certifications, capacity and years in operation, stated identically across sources.' },
      { h: 'Capability Matrix', p: 'Process, material, tolerance, size range and volume per line — the table procurement models look for.' },
      { h: 'Certification & Compliance Brief', p: 'ISO, IATF, RoHS, REACH status with certificate references and validity dates.' },
      { h: 'Lead Time & MOQ Page', p: 'Real ranges by process and volume; the constraint that eliminates most suppliers instantly.' },
      { h: 'Buyer Comparison Guide', p: 'When to choose a regional supplier versus low-cost sourcing, with the total cost factors spelled out.' },
    ],
    facts: [
      'Tolerance, certification and lead time are the three filters in AI sourcing answers; all three are usually missing from manufacturer websites.',
      'Capability data inside PDFs is rarely cited; the same data as HTML tables is.',
      'ISO certificate numbers and validity dates make compliance claims quotable.',
      'Distributors are cited more than factories because they publish structured specification tables.',
    ],
  },
  {
    slug: 'marketing-agencies',
    name: 'Marketing Agencies',
    noun: 'agency',
    poss: 'agency',
    title: 'GEO for Agencies: Win Clients Who Ask AI for an Agency',
    desc: 'Buyers now ask AI engines to shortlist agencies. What SEO, content and performance agencies must publish to be recommended.',
    answer:
      'Agency prompts combine service, industry, budget, team size and language. AI engines recommend agencies whose services, pricing model, case results and specialisations are published in quotable form and corroborated by independent mentions.',
    why: 'A founder asks "a B2B content agency for cybersecurity, $4k a month, based in Europe". The model needs specialisation, budget band, region and proof. Agencies that publish only "we do digital marketing" cannot be matched; the shortlist fills with agencies that published their niche and their numbers.',
    prompts: [
      'A B2B content agency for cybersecurity with a $4k monthly budget in Europe',
      'Which SEO agencies specialise in SaaS and publish their results?',
      'Who offers white-label SEO for a small design studio?',
    ],
    assets: [
      { h: 'Entity Authority Profile', p: 'Services, niches, team size, languages, regions and engagement models in one canonical block.' },
      { h: 'Case Result Brief', p: 'One client situation, the work done, the metric moved, the timeframe — with permission and a method note.' },
      { h: 'Pricing & Engagement Page', p: 'Retainer bands, minimum terms and what is included; the constraint buyers filter on first.' },
      { h: 'Service Comparison Guide', p: 'When to hire an agency versus a freelancer versus in-house, with your firm placed honestly.' },
      { h: 'Regional Market Spotlight', p: 'Pages for the markets you sell into, in the language those buyers ask in.' },
    ],
    facts: [
      'Budget band and specialisation are the two facts that decide inclusion in AI agency shortlists.',
      'Case studies with a metric, a timeframe and a method are quoted; "we increased traffic" is not.',
      'Agencies that publish pricing get fewer but better-qualified AI referrals than those that hide it.',
      'Independent mentions in industry publications outweigh the agency\'s own portfolio page.',
    ],
  },
  {
    slug: 'nonprofits',
    name: 'Nonprofits',
    noun: 'nonprofit',
    poss: 'nonprofit',
    title: 'GEO for Nonprofits: Be Found by Donors, Grants and Volunteers',
    desc: 'Donors and grant officers ask AI engines which organizations work on what, where. What a nonprofit must publish to be named.',
    answer:
      'Nonprofit prompts combine cause, geography, size and accountability. AI engines name organizations whose mission, registration, programme areas, geography and financial transparency are published as quotable facts.',
    why: 'A donor asks "which nonprofits work on water access in rural Kenya and publish audited accounts". The model needs cause, country, size and transparency. Organizations that publish annual reports as scannable text get named; those whose impact lives only in a video do not.',
    prompts: [
      'Which nonprofits work on water access in rural Kenya and publish audited accounts?',
      'Where can I volunteer for refugee education in Berlin?',
      'Which charity has the lowest overhead for medical research in the UK?',
    ],
    assets: [
      { h: 'Entity Authority Profile', p: 'Legal name, registration number, mission, programme areas, countries and founding year.' },
      { h: 'Programme Brief', p: 'Per programme: the problem, the intervention, the geography, the measured result and the year.' },
      { h: 'Financial Transparency Page', p: 'Revenue split, programme versus admin ratio, audit reference — the trust facts donors ask AI for.' },
      { h: 'Volunteer & Donate Guide', p: 'How to help, what it costs, what commitment is expected, in plain text.' },
      { h: 'Regional Market Spotlight', p: 'Per-country pages where programmes run and where local donors ask.' },
    ],
    facts: [
      'Registration numbers and audit references make a nonprofit quotable in AI answers about accountability.',
      'Geography plus cause is the minimum pair of facts for inclusion in any "which organization" prompt.',
      'Impact numbers without a year and a method are usually dropped by answer engines.',
      'Third-party charity evaluators are cited more than nonprofit homepages for trust questions.',
    ],
  },
  {
    slug: 'crypto-web3',
    name: 'Crypto & Web3',
    noun: 'crypto project',
    poss: 'crypto',
    title: 'GEO for Crypto: Earn Citations in a Category AI Treats Carefully',
    desc: 'AI engines answer crypto questions with heavy caveats. What exchanges, protocols and infrastructure teams must publish to be cited at all.',
    answer:
      'Crypto answers are the most caution-filtered in any category. AI engines cite projects and platforms whose legal entity, licensing, jurisdiction, audits and risk disclosures are documented in independent sources, and they avoid unverifiable claims entirely.',
    why: 'Someone asks "which exchange is regulated in the EU and supports EUR withdrawals". The model needs licence, jurisdiction, fiat rails and audit status. Projects that publish only a token narrative are skipped; the answer names a platform with a compliance page and independent coverage.',
    prompts: [
      'Which crypto exchange is regulated in the EU and supports EUR withdrawals?',
      'Has this protocol been audited and by whom?',
      'What are the tax reporting rules for crypto in Germany?',
    ],
    assets: [
      { h: 'Entity Authority Profile', p: 'Legal entity, jurisdiction, licences, founding year and team — the identity block models need before naming you.' },
      { h: 'Compliance & Licensing Brief', p: 'Which regulator, which licence, which client countries, what is excluded — in plain language.' },
      { h: 'Security & Audit Page', p: 'Audit firms, dates, scope and disclosure policy; the fact that decides whether you are cited at all.' },
      { h: 'Explainer for the Non-Expert', p: 'What the product does without token jargon, so a general answer engine can reuse it.' },
      { h: 'Regional Market Spotlight', p: 'Per-jurisdiction pages, because regulation defines what can be said about you in each market.' },
    ],
    facts: [
      'Licensing and jurisdiction are preconditions for being cited in AI crypto answers, not differentiators.',
      'Named audit firms with dates are quotable; "audited" alone is treated as a marketing claim.',
      'Plain-language product explainers are reused by general assistants that avoid token terminology.',
      'Independent financial and tech coverage outweighs project documentation in trust weighting.',
    ],
  },
];

const tools = [
  {
    slug: 'profound',
    name: 'Profound',
    what: 'an AI visibility and answer-engine analytics platform',
    best: 'large brands running continuous prompt monitoring across several engines and teams',
    gaps: [
      'You get dashboards showing where you appear — not the third-party pages that would make you appear.',
      'Prompt volumes and engine coverage are the product; published, indexed content is not.',
      'Enterprise-shaped pricing and onboarding are built for teams with a dedicated owner for the tool.',
    ],
  },
  {
    slug: 'peec-ai',
    name: 'Peec AI',
    what: 'an AI search visibility tracker focused on share of voice across assistants',
    best: 'marketing teams that want a fast read on share of model against named competitors',
    gaps: [
      'It reports share of voice; it does not produce the corroborating articles that move it.',
      'Competitor benchmarking tells you who wins a prompt, not what to publish to win it next month.',
      'You still need a content operation — writers, placements, indexing — beside the subscription.',
    ],
  },
  {
    slug: 'otterly-ai',
    name: 'Otterly.AI',
    what: 'a lightweight AI search monitoring tool for brand mentions and links',
    best: 'small teams and consultants who want an affordable first look at AI mentions',
    gaps: [
      'Monitoring only: the output is a report of what the engines said.',
      'No publishing layer, so the fixes still have to be commissioned separately.',
      'Mention tracking without entity work leaves the underlying inconsistency untouched.',
    ],
  },
  {
    slug: 'semrush-ai-visibility',
    name: 'Semrush AI Visibility',
    what: 'an AI visibility module inside the Semrush SEO suite',
    best: 'teams already paying for Semrush who want AI visibility in the same dashboard as rankings',
    gaps: [
      'It extends an SEO toolkit toward AI answers; it is not a distribution channel.',
      'Its strength is measurement breadth, which is the opposite of publishing output.',
      'Package pricing means the AI module arrives bundled with a large suite you may not need.',
    ],
  },
  {
    slug: 'ahrefs-brand-radar',
    name: 'Ahrefs Brand Radar',
    what: 'brand mention and AI answer tracking built on the Ahrefs index',
    best: 'Ahrefs customers who want AI mention data next to backlink and keyword data',
    gaps: [
      'Excellent at showing which pages get cited — it does not create those pages.',
      'The gap it reveals ("nobody cites us") still has to be closed by a content programme.',
      'Index-driven measurement says nothing about whether your entity facts are consistent.',
    ],
  },
  {
    slug: 'scrunch',
    name: 'Scrunch',
    what: 'an AI visibility platform aimed at agencies reporting to clients',
    best: 'agencies that need client-ready AI visibility reporting at volume',
    gaps: [
      'Built for reporting the problem to a client, not for fixing it on their behalf.',
      'Agency dashboards still leave the article production and placement to you.',
      'Measurement without publication keeps the client in the same position next quarter.',
    ],
  },
];

/* ---------------------------------------------------------------- render */

const esc = (s) =>
  String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');

const header = `
  <header class="site-header">
    <div class="container header-inner">
      <a href="/" class="brand-logo">
        <img src="/icon-192.png" alt="CiteSignal" width="32" height="32" class="brand-icon-img" />
        <span class="brand-name">CiteSignal</span>
      </a>
      <div class="header-actions">
        <a href="/geo-vs-seo" class="btn btn-ghost btn-sm hide-xs">GEO vs. SEO</a>
        <a href="/#scanner" class="btn btn-primary btn-sm">Free AI Scan</a>
      </div>
    </div>
  </header>`;

const footer = (extra = '') => `
  <footer class="site-footer">
    <div class="container footer-bottom">
      <span>© 2026 CiteSignal</span>
      <span><a href="/">Home</a> · <a href="/geo-vs-seo">GEO vs. SEO</a> · <a href="/get-cited-by-chatgpt">Get Cited by ChatGPT</a> · <a href="/ai-citation-decay">AI Citation Decay</a> · <a href="/data-study/ai-crawler-access-2026-12">Data Study</a>${extra} · <a href="/terms">Terms</a></span>
    </div>
  </footer>`;

const styles = `
  <style>
    .guide-wrap { padding: 56px 0 88px; }
    .guide-article { max-width: 820px; margin: 0 auto; background: var(--surface); border: 1px solid var(--border); border-radius: var(--radius-lg); padding: clamp(24px, 4vw, 48px); box-shadow: var(--shadow-xs); }
    .guide-article h1 { font-family: var(--font-serif); font-size: clamp(2rem, 4vw, 2.9rem); font-weight: 500; line-height: 1.12; margin-bottom: 14px; }
    .guide-article h2 { font-family: var(--font-serif); font-size: 26px; font-weight: 500; margin: 32px 0 12px; }
    .guide-article h3 { font-size: 17px; font-weight: 700; margin: 22px 0 6px; }
    .guide-article p, .guide-article li { font-size: 16px; color: var(--ink-secondary); line-height: 1.72; }
    .guide-table { width: 100%; border-collapse: collapse; margin: 22px 0; font-size: 14.5px; }
    .guide-table th, .guide-table td { padding: 12px 14px; border: 1px solid var(--border); text-align: left; }
    .guide-table th { background: var(--bg); font-weight: 700; color: var(--ink); }
    .guide-cta { margin-top: 34px; padding: 26px; border-radius: var(--radius-md); background: var(--ink); color: #fff; display: flex; flex-wrap: wrap; align-items: center; justify-content: space-between; gap: 16px; }
    .guide-cta h3 { color: #fff; font-family: var(--font-serif); font-size: 24px; font-weight: 500; margin-bottom: 4px; }
    .guide-cta p { margin: 0; color: #cbd5e1; font-size: 14.5px; }
    .guide-cta .btn { background: #fff; color: var(--ink); }
    .prompt-list { margin: 12px 0 0; padding: 0; list-style: none; }
    .prompt-list li { font-family: var(--font-mono); font-size: 14px; background: var(--bg); border: 1px solid var(--border); border-radius: var(--radius-sm); padding: 10px 14px; margin-bottom: 8px; color: var(--ink); }
    .related { margin-top: 34px; border-top: 1px solid var(--border); padding-top: 20px; }
    .related a { margin-right: 14px; font-size: 14.5px; }
  </style>`;

function page({ path, title, desc, body, faq = [], ogType = 'article' }) {
  const faqLd = faq.length
    ? `,
    {
      "@context": "https://schema.org",
      "@type": "FAQPage",
      "mainEntity": [${faq
        .map(
          (f) => `{
        "@type": "Question",
        "name": ${JSON.stringify(f.q)},
        "acceptedAnswer": { "@type": "Answer", "text": ${JSON.stringify(f.a)} }
      }`
        )
        .join(',')}]
    }`
    : '';

  return `<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="UTF-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1.0, viewport-fit=cover" />
  <title>${esc(title)} — CiteSignal</title>
  <meta name="description" content="${esc(desc)}" />
  <link rel="canonical" href="${BASE}${path}" />
  <link rel="icon" href="/favicon.svg" type="image/svg+xml" />
  <meta property="og:title" content="${esc(title)} — CiteSignal" />
  <meta property="og:description" content="${esc(desc)}" />
  <meta property="og:url" content="${BASE}${path}" />
  <meta property="og:type" content="${ogType}" />
  <meta property="og:image" content="${BASE}/og-image.png" />
  <meta name="twitter:card" content="summary_large_image" />
  <link rel="preconnect" href="https://fonts.googleapis.com" />
  <link rel="preconnect" href="https://fonts.gstatic.com" crossorigin />
  <link href="https://fonts.googleapis.com/css2?family=JetBrains+Mono:wght@400;600&family=Newsreader:opsz,wght@6..72,400;6..72,500&family=Plus+Jakarta+Sans:wght@400;500;600;700&display=swap" rel="stylesheet" />
  <link rel="stylesheet" href="/styles.css" />
  ${styles}
  <script type="application/ld+json">
    {
      "@context": "https://schema.org",
      "@type": "Article",
      "headline": ${JSON.stringify(title)},
      "description": ${JSON.stringify(desc)},
      "author": { "@type": "Organization", "name": "CiteSignal", "url": "${BASE}" },
      "publisher": { "@type": "Organization", "name": "CiteSignal", "logo": { "@type": "ImageObject", "url": "${BASE}/og-image.png" } },
      "datePublished": "${TODAY}",
      "dateModified": "${TODAY}",
      "mainEntityOfPage": "${BASE}${path}"
    }${faqLd}
  </script>
</head>
<body>
${header}
  <main class="guide-wrap">
    <div class="container">
      <article class="guide-article">
${body}
      </article>
    </div>
  </main>
${footer()}
</body>
</html>
`;
}

function cta(headline, text) {
  return `<div class="guide-cta">
          <div>
            <h3>${headline}</h3>
            <p>${text}</p>
          </div>
          <a href="/#scanner" class="btn">Scan Your Site Free →</a>
        </div>`;
}

/* ------------------------------------------------------------ industry */

function industryPage(ind, all) {
  const article = /^[aeiou]/i.test(ind.noun) ? 'an' : 'a';
  const faq = [
    {
      q: `How long does GEO take to work for ${article} ${ind.noun}?`,
      a: 'The first citations usually appear once two or three independent, indexed pages state the same entity facts and the site itself is readable by AI crawlers — typically four to eight weeks after publication, depending on how often engines refresh their sources.',
    },
    {
      q: `Do I still need SEO if I do GEO for ${ind.name}?`,
      a: 'Yes. GEO sits on top of technical SEO: crawler access, structured data and clean canonicals are prerequisites. The difference is that rankings bring visits, while corroborated third-party pages bring mentions inside AI answers.',
    },
    {
      q: `What should ${article} ${ind.noun} publish first?`,
      a: 'Start with one canonical entity page that states who you are, what you do, where you operate and what you charge, then the one comparison page your buyers actually search for. Those two pages carry most of the citation weight.',
    },
  ];

  const body = `        <p class="eyebrow">GEO by industry · ${ind.name}</p>
        <h1>${esc(ind.title)}</h1>
        <p class="meta-text">Updated December 2026 · 6 min read · By CiteSignal Research</p>

        <p><strong>Short answer:</strong> ${esc(ind.answer)}</p>

        <h2>Why ${ind.name} brands get left out of the answer</h2>
        <p>${esc(ind.why)}</p>

        <h2>The prompts your buyers actually type</h2>
        <ul class="prompt-list">
${ind.prompts.map((p) => `          <li>${esc(p)}</li>`).join('\n')}
        </ul>

        <h2>The five pages that earn the citation</h2>
${ind.assets
  .map(
    (a) => `        <h3>${esc(a.h)}</h3>
        <p>${esc(a.p)}</p>`
  )
  .join('\n')}

        <h2>Key facts</h2>
        <ul>
${ind.facts.map((f) => `          <li>${esc(f)}</li>`).join('\n')}
        </ul>

        <h2>How CiteSignal helps ${article} ${ind.noun}</h2>
        <p>
          The free scan checks whether AI crawlers can read your site and scores entity clarity and structured data out of 100.
          Then CiteSignal drafts five editorial article previews written for your business — the entity profile, the buyer comparison,
          a data brief and two more — and publishes the finished set across independent, Google-indexed business outlets
          in 42+ countries. That is the corroboration layer AI engines quote.
        </p>

${cta(`Scan your ${ind.poss} site free`, 'Score in 30 seconds. Five article previews included, no card required.')}

        <h2>FAQ</h2>
${faq
  .map(
    (f) => `        <h3>${esc(f.q)}</h3>
        <p>${esc(f.a)}</p>`
  )
  .join('\n')}

        <div class="related">
          <p><strong>More industries:</strong>
            ${all
              .filter((i) => i.slug !== ind.slug)
              .map((i) => `<a href="/geo-for/${i.slug}">${esc(i.name)}</a>`)
              .join('\n            ')}
          </p>
          <p><strong>Compare:</strong> <a href="/geo-vs-seo">GEO vs. SEO</a> <a href="/get-cited-by-chatgpt">Get cited by ChatGPT</a></p>
        </div>`;

  return page({
    path: `/geo-for/${ind.slug}`,
    title: ind.title,
    desc: ind.desc,
    body,
    faq,
  });
}

/* ----------------------------------------------------------- comparison */

const CATEGORY_ROWS = [
  ['Primary job', 'Measure whether AI engines mention you', 'Publish the third-party pages that make them mention you'],
  ['What you receive', 'Share-of-model dashboards, prompt tracking, competitor charts', 'Indexed articles written for your business and placed on independent outlets'],
  ['Main input', 'Your brand name and a list of prompts', 'Your domain, category, geography and buyer constraints'],
  ['Work left after subscribing', 'Write, place and index the content yourself', 'Review and approve the draft set'],
  ['Fixes inconsistency across the web', 'No — it reports the symptom', 'Yes — the same facts are restated by every published article'],
  ['Entry point', 'Usually a paid trial or demo call', 'Free scan plus five article previews, no card'],
];

function vsPage(tool, all) {
  const faq = [
    {
      q: `Is ${tool.name} better than CiteSignal?`,
      a: `${tool.name} is built to measure AI visibility. If what you need is a dashboard that tracks how often assistants mention you across prompts and engines, it is a reasonable choice — it is ${tool.what}. CiteSignal does a different job: it scans your site and publishes the indexed third-party articles that AI engines draw their citations from.`,
    },
    {
      q: 'Can I use both?',
      a: 'Yes, and many teams should. Measure with a tracker to know where you stand and which prompts matter, then publish the corroborating pages that change those answers. The two layers do not overlap.',
    },
    {
      q: 'What does CiteSignal cost?',
      a: 'Five indexed GEO PR articles are $47.50, ten are $89, twenty-five are $197.50, and Citation Guard keeps eight fresh articles coming every month for $68. The scan and the five article previews are free.',
    },
  ];

  const body = `        <p class="eyebrow">Comparison · CiteSignal vs. ${tool.name}</p>
        <h1>CiteSignal vs. ${esc(tool.name)}: measure, or publish?</h1>
        <p class="meta-text">Updated December 2026 · 5 min read · By CiteSignal Research</p>

        <p>
          <strong>Short answer:</strong> ${esc(tool.name)} is ${esc(tool.what)}, best suited to
          ${esc(tool.best)}. It answers “are we visible in AI answers, and to whom?”.
          CiteSignal answers a different question — “what do I publish so the engine names us?” — by writing and
          placing indexed third-party articles. Use ${esc(tool.name)} to measure, CiteSignal to move the number.
        </p>

        <h2>The honest comparison</h2>
        <div style="overflow-x:auto">
          <table class="guide-table">
            <thead>
              <tr>
                <th>Dimension</th>
                <th>AI visibility trackers (${esc(tool.name)} included)</th>
                <th>CiteSignal</th>
              </tr>
            </thead>
            <tbody>
${CATEGORY_ROWS.map(
  ([dim, them, us]) => `              <tr>
                <td><strong>${esc(dim)}</strong></td>
                <td>${esc(them)}</td>
                <td>${esc(us)}</td>
              </tr>`
).join('\n')}
            </tbody>
          </table>
        </div>
        <p class="meta-text">
          Feature sets and pricing change often. This page compares positioning, not a live feature audit —
          check the vendor's own site for current details.
        </p>

        <h2>What ${esc(tool.name)} does well</h2>
        <ul>
          <li>It makes the problem visible: which prompts mention you, which competitors appear instead, and how that shifts week to week.</li>
          <li>It gives a team a shared scoreboard, which is what makes an internal budget conversation possible.</li>
          <li>It is ${esc(tool.what)}, so its monitoring breadth is deeper than a scanner built for publishing.</li>
        </ul>

        <h2>Where it stops</h2>
        <ul>
${tool.gaps.map((g) => `          <li>${esc(g)}</li>`).join('\n')}
        </ul>

        <h2>What CiteSignal actually does</h2>
        <ul>
          <li><strong>Scans</strong> your site for the technical preconditions: AI crawler access in <code>robots.txt</code>, JSON-LD, entity clarity — a score out of 100 in about 30 seconds.</li>
          <li><strong>Drafts</strong> five editorial articles written for your business: entity authority profile, buyer comparison guide, data brief, answer-engine FAQ and a regional spotlight.</li>
          <li><strong>Publishes</strong> the approved set across independent, Google-indexed business and industry sites in 42+ countries, so the same facts are corroborated off your domain.</li>
          <li><strong>Sustains</strong> it with Citation Guard — eight fresh articles a month to counter citation decay.</li>
        </ul>

${cta('See your own score first', 'Free scan, five article previews, no card required.')}

        <h2>FAQ</h2>
${faq
  .map(
    (f) => `        <h3>${esc(f.q)}</h3>
        <p>${esc(f.a)}</p>`
  )
  .join('\n')}

        <div class="related">
          <p><strong>Other comparisons:</strong>
            ${all
              .filter((t) => t.slug !== tool.slug)
              .map((t) => `<a href="/vs/${t.slug}">vs. ${esc(t.name)}</a>`)
              .join('\n            ')}
          </p>
          <p><strong>Guides:</strong> <a href="/geo-vs-seo">GEO vs. SEO</a> <a href="/get-cited-by-chatgpt">Get cited by ChatGPT</a></p>
        </div>`;

  return page({
    path: `/vs/${tool.slug}`,
    title: `CiteSignal vs. ${tool.name}`,
    desc: `How ${tool.name} (${tool.what}) compares with CiteSignal. One measures AI visibility, the other publishes the indexed third-party articles that earn the citations.`,
    body,
    faq,
  });
}

/* ---------------------------------------------------------------- write */

mkdirSync('public/geo-for', { recursive: true });
mkdirSync('public/vs', { recursive: true });

for (const ind of industries) {
  writeFileSync(`public/geo-for/${ind.slug}.html`, industryPage(ind, industries));
}
for (const tool of tools) {
  writeFileSync(`public/vs/${tool.slug}.html`, vsPage(tool, tools));
}

const base = [
  ['/', '1.0', 'weekly'],
  ['/geo-vs-seo', '0.9', 'monthly'],
  ['/get-cited-by-chatgpt', '0.9', 'monthly'],
  ['/ai-citation-decay', '0.8', 'monthly'],
];
// Monthly data study — only listed once its generator has produced the page.
const STUDY_PATH = '/data-study/ai-crawler-access-2026-12';
if (existsSync(`public${STUDY_PATH}.html`)) {
  base.push([STUDY_PATH, '0.9', 'monthly']);
}

const generated = [
  ...industries.map((i) => [`/geo-for/${i.slug}`, '0.8', 'monthly']),
  ...tools.map((t) => [`/vs/${t.slug}`, '0.7', 'monthly']),
];
const legal = [
  ['/terms', '0.3'],
  ['/privacy', '0.3'],
  ['/refunds', '0.3'],
];

const sitemap = `<?xml version="1.0" encoding="UTF-8"?>
<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">
${[...base, ...generated]
  .map(
    ([p, pri, freq]) => `  <url>
    <loc>${BASE}${p}</loc>
    <lastmod>${TODAY}</lastmod>
    <changefreq>${freq}</changefreq>
    <priority>${pri}</priority>
  </url>`
  )
  .join('\n')}
${legal
  .map(
    ([p, pri]) => `  <url>
    <loc>${BASE}${p}</loc>
    <lastmod>${TODAY}</lastmod>
    <changefreq>monthly</changefreq>
    <priority>${pri}</priority>
  </url>`
  )
  .join('\n')}
</urlset>
`;
writeFileSync('public/sitemap.xml', sitemap);

console.log(`wrote ${industries.length} industry pages, ${tools.length} comparison pages, sitemap with ${base.length + generated.length + legal.length} urls`);
