'use strict';
const fs = require('node:fs');
const path = require('node:path');
const site = require('../content/site.json');
const voyages = require('../content/voyages.json');

// Cache-busting tag for CSS/JS: the deployed commit on Render, otherwise the server start time.
const V = (process.env.RENDER_GIT_COMMIT || String(Date.now())).slice(0, 10);
const readJson = (...p) => { try { return JSON.parse(fs.readFileSync(path.join(__dirname, '..', 'public', ...p), 'utf8')); } catch { return null; } };
// LTI logo and hero video, built/downloaded at deploy time (scripts/brand.mjs, scripts/media.mjs).
const BRAND = readJson('img', 'brand', 'brand.json');
const BRAND_V = BRAND ? encodeURIComponent(BRAND.builtAt) : '';
const MEDIA = readJson('video', 'media.json');
const logoImg = (variant = 'light', cls = '') => `<picture><source srcset="/img/brand/lti-logo-${variant}.webp?v=${BRAND_V}" type="image/webp"><img class="${cls}" src="/img/brand/lti-logo-${variant}.png?v=${BRAND_V}" alt="Luxury Travel Institute" width="${BRAND.width}" height="${BRAND.height}"></picture>`;
const esc = (s) => String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const img = (id, w = 1200) => `https://images.unsplash.com/${id}?auto=format&fit=crop&w=${w}&q=70`;
const srcset = (id) => [480, 800, 1200, 1800].map((w) => `${img(id, w)} ${w}w`).join(', ');
const voyageLength = (v) => (v.days ? `${v.days} days` : 'Several sailings');
const route = (v) => (v.from && v.to ? `${v.from} to ${v.to}` : v.line);

const ICON = {
  arrow: '<svg viewBox="0 0 16 16" aria-hidden="true"><path d="M5 11 11 5M6 5h5v5" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round"/></svg>',
  left: '<svg viewBox="0 0 16 16" aria-hidden="true"><path d="M10 3 5 8l5 5" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round"/></svg>',
  right: '<svg viewBox="0 0 16 16" aria-hidden="true"><path d="m6 3 5 5-5 5" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round"/></svg>',
  up: '<svg viewBox="0 0 16 16" aria-hidden="true"><path d="M8 13V3M3.5 7.5 8 3l4.5 4.5" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round"/></svg>',
  phone: '<svg viewBox="0 0 20 20" aria-hidden="true"><path d="M6.6 2.5 4.4 3.1c-.9.3-1.5 1.2-1.3 2.2.9 5.5 5.1 9.8 10.6 10.7 1 .2 1.9-.4 2.2-1.3l.6-2.2-3.4-1.6-1.6 1.6c-1.9-.8-3.4-2.3-4.2-4.2L8.9 6.7 7.3 3.3" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linejoin="round"/></svg>',
  star: '<svg viewBox="0 0 16 16" aria-hidden="true"><path fill="currentColor" d="M8 1.5 9.9 6h4.6l-3.7 2.8 1.4 4.6L8 10.6l-4.2 2.8 1.4-4.6L1.5 6h4.6z"/></svg>',
  pin: '<svg viewBox="0 0 20 20" aria-hidden="true"><path d="M3 15c3-1 4-4 7-4s4 3 7 2M3 9c3-1 4-4 7-4s4 3 7 2" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round"/></svg>',
  cal: '<svg viewBox="0 0 20 20" aria-hidden="true"><rect x="3" y="4.5" width="14" height="12" rx="2" fill="none" stroke="currentColor" stroke-width="1.5"/><path d="M3 8.5h14M7 3v3M13 3v3" stroke="currentColor" stroke-width="1.5" stroke-linecap="round"/></svg>',
  ship: '<svg viewBox="0 0 20 20" aria-hidden="true"><path d="M3 12h14l-2 4H5zM6 12V7h8v5M10 4v3" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linejoin="round" stroke-linecap="round"/></svg>',
  pause: '<svg class="i-pause" viewBox="0 0 16 16" aria-hidden="true"><path d="M5 3v10M11 3v10" stroke="currentColor" stroke-width="2" stroke-linecap="round"/></svg>',
  play: '<svg class="i-play" viewBox="0 0 16 16" aria-hidden="true"><path fill="currentColor" d="M5 3.2v9.6c0 .4.4.6.7.4l7.2-4.8c.3-.2.3-.6 0-.8L5.7 2.8c-.3-.2-.7 0-.7.4z"/></svg>',
};

// Prerender same-origin pages when a visitor hovers or starts to click a link (Speculation Rules API).
const SPECULATION = {
  prerender: [{
    where: { and: [
      { href_matches: '/*' },
      { not: { href_matches: '/admin' } }, { not: { href_matches: '/admin/*' } },
      { not: { href_matches: '/review/*' } }, { not: { href_matches: '/api/*' } },
      { not: { href_matches: '/thanks' } },
    ] },
    eagerness: 'moderate',
  }],
};

const island = (name, props, fallback, extra = '') => `<div data-island="${name}" data-props="${esc(JSON.stringify(props))}"${extra}>${fallback}</div>`;

const NAV = [
  ['/voyages', 'Voyages'],
  ['/reviews', 'Reviews'],
  ['/about', 'About'],
  ['/careers', 'Careers'],
];
const MOBILE_NAV = [...NAV, ['/team', 'Our team'], ['/faq', 'Questions'], ['/contact', 'Contact']];

function layout({ title, description, body, active = '', base = '', bodyClass = '', head = '' }) {
  const fullTitle = title ? `${title} | ${site.name}` : `${site.name} | Luxury river and ocean cruises, Gainesville FL`;
  const desc = description || 'Viking river, ocean and expedition voyages planned by Virtuoso advisors in Gainesville, Florida since 1981.';
  const link = ([href, label]) => `<a href="${href}"${active === href ? ' aria-current="page"' : ''}>${label}</a>`;
  const ld = {
    '@context': 'https://schema.org', '@type': 'TravelAgency', name: site.name, telephone: site.phone, foundingDate: String(site.founded),
    address: { '@type': 'PostalAddress', streetAddress: site.address.line1, addressLocality: site.address.city, addressRegion: site.address.region, postalCode: site.address.postal, addressCountry: 'US' },
    url: base || undefined,
  };
  const brand = BRAND
    ? `<a class="brand" href="/">${logoImg('light', 'brand__light')}${logoImg('dark', 'brand__dark')}</a>`
    : `<a class="brand brand--text" href="/">Luxury Travel<br>Institute</a>`;
  return `<!doctype html>
<html lang="en">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>${esc(fullTitle)}</title>
<meta name="description" content="${esc(desc)}">
<meta property="og:title" content="${esc(fullTitle)}">
<meta property="og:description" content="${esc(desc)}">
<meta property="og:type" content="website">
<meta name="theme-color" content="#061429">
<meta name="color-scheme" content="light">
${BRAND ? `<link rel="icon" href="/img/brand/favicon-64.png?v=${BRAND_V}" type="image/png">\n<link rel="apple-touch-icon" href="/img/brand/apple-touch-icon.png?v=${BRAND_V}">` : '<link rel="icon" href="/img/mark.svg" type="image/svg+xml">'}
<link rel="preconnect" href="https://fonts.googleapis.com">
<link rel="preconnect" href="https://fonts.gstatic.com" crossorigin>
<link rel="preconnect" href="https://images.unsplash.com">
<link rel="stylesheet" href="https://fonts.googleapis.com/css2?family=Newsreader:ital,opsz,wght@1,6..72,400&family=Instrument+Sans:wght@400..600&display=swap">
<link rel="stylesheet" href="/css/site.css?v=${V}">
<link rel="stylesheet" href="/js/islands/islands.css?v=${V}">
<link rel="expect" href="#main" blocking="render">
${head}
<script type="speculationrules">${JSON.stringify(SPECULATION)}</script>
<script type="module" src="/js/islands/main.js?v=${V}"></script>
<script type="application/ld+json">${JSON.stringify(ld)}</script>
</head>
<body class="${bodyClass}" id="top">
<a class="skip" href="#main">Skip to content</a>
<header class="masthead">
  <div class="masthead__bar">
  <div class="masthead__row">
    <nav class="nav" aria-label="Main">${NAV.map(link).join('')}</nav>
    <button class="menu-btn" type="button" commandfor="mobile-menu" command="toggle-popover" aria-label="Menu"><span></span><span></span></button>
    ${brand}
    <div class="masthead__actions">
      <a class="icon-link" href="tel:${site.phoneHref}" aria-label="Call ${esc(site.phone)}">${ICON.phone}</a>
      <a class="pill pill--help" href="/faq">Need help?</a>
      <a class="pill pill--cta" href="/contact">Plan a voyage</a>
    </div>
  </div>
  </div>
  <nav id="mobile-menu" class="menu__panel" popover aria-label="Mobile">${MOBILE_NAV.map(link).join('')}<a href="tel:${site.phoneHref}">Call ${esc(site.phone)}</a><a class="pill pill--navy" href="/contact">Plan a voyage</a></nav>
</header>
<main id="main">
${body}
</main>
<footer class="footer">
  <div class="wrap">
    ${BRAND ? `<p class="footer__logo">${logoImg('light')}</p>` : `<p class="footer__name">${esc(site.name)}</p>`}
    <div class="footer__grid">
      <div>
        <p class="footer__head">Contact us</p>
        <p class="footer__desc">Our advisors answer by phone and email, and reply to every inquiry within one business day.</p>
        <div class="footer__pills">
          <a class="pill" href="tel:${site.phoneHref}">${esc(site.phone)} ${ICON.phone}</a>
          <a class="pill" href="mailto:${esc(site.inquiryEmail)}">Email an advisor ${ICON.arrow}</a>
          <a class="pill" href="/contact">Plan a voyage ${ICON.arrow}</a>
        </div>
      </div>
      <div>
        <p class="footer__head">Travel with us</p>
        <p class="footer__desc">Viking river, ocean and expedition voyages, with Virtuoso perks where they apply.</p>
        <div class="footer__pills">
          <a class="pill" href="/voyages">Voyages ${ICON.arrow}</a>
          <a class="pill" href="/reviews">Traveler reviews ${ICON.arrow}</a>
          <a class="pill" href="/faq">Questions ${ICON.arrow}</a>
        </div>
      </div>
      <div>
        <p class="footer__head">Visit us</p>
        <p class="footer__desc">${esc(site.address.line1)}<br>${esc(site.address.city)}, ${esc(site.address.region)} ${esc(site.address.postal)}</p>
        <div class="footer__pills">
          <a class="pill" href="${esc(site.address.mapsUrl)}" target="_blank" rel="noopener">Get directions ${ICON.arrow}</a>
          <a class="pill" href="/about">About LTI ${ICON.arrow}</a>
          <a class="pill" href="/team">Our team ${ICON.arrow}</a>
        </div>
      </div>
      <div>
        <p class="footer__head">Work with LTI</p>
        <p class="footer__desc">Become an advisor, join the Travel MBA&trade;, or sign in to the LTI back office.</p>
        <div class="footer__pills">
          <a class="pill" href="/careers">Careers ${ICON.arrow}</a>
          <a class="pill" href="/careers#mba">Travel MBA&trade; ${ICON.arrow}</a>
          <a class="pill" href="${esc(site.advisorLogin)}">Advisor sign-in ${ICON.arrow}</a>
        </div>
      </div>
    </div>
    <div class="footer__bottom">
      <p>&copy; ${new Date().getFullYear()} ${esc(site.name)}. Planning journeys since ${site.founded}.</p>
      <p>A member of Virtuoso&reg;, the luxury travel network that accepts fewer than 1% of travel agencies.</p>
    </div>
  </div>
</footer>
<a class="pill to-top" href="#top">${ICON.up} Back to top</a>
<script src="/js/site.js?v=${V}" defer></script>
<script src="/js/chat.js?v=${V}" defer></script>
</body>
</html>`;
}

// ---------- shared pieces ----------

const REGIONS = [...new Set(voyages.flatMap((v) => v.regions || []))];
const TYPES = [['River', 'River cruise'], ['Ocean', 'Ocean cruise'], ['Expedition', 'Expedition']];
function months(count = 24) {
  const out = []; const d = new Date(); d.setUTCDate(1);
  for (let i = 1; i <= count; i++) {
    const m = new Date(Date.UTC(d.getUTCFullYear(), d.getUTCMonth() + i, 1));
    out.push([m.toISOString().slice(0, 7), m.toLocaleString('en-US', { month: 'long', year: 'numeric', timeZone: 'UTC' })]);
  }
  return out;
}
const monthLabel = (ym) => (months(36).find(([v]) => v === ym) || [])[1] || '';

// "Where? When? How?" search, Ponant-style. A plain GET form to /voyages, so it works without JavaScript.
function searchBar({ region = '', month = '', type = '', light = false } = {}) {
  const opt = (value, label, current) => `<option value="${esc(value)}"${value === current ? ' selected' : ''}>${esc(label)}</option>`;
  return `<form class="search${light ? ' search--light' : ''}" action="/voyages" method="get" role="search" aria-label="Find a voyage">
    <label class="search__field"><span class="search__icon">${ICON.pin}</span><span class="search__text"><span class="search__label">Where?</span>
      <select name="region">${opt('', 'Any river or region', region)}${REGIONS.map((r) => opt(r, r, region)).join('')}</select></span></label>
    <label class="search__field"><span class="search__icon">${ICON.cal}</span><span class="search__text"><span class="search__label">When?</span>
      <select name="month">${opt('', 'Any month', month)}${months().map(([v, l]) => opt(v, l, month)).join('')}</select></span></label>
    <label class="search__field"><span class="search__icon">${ICON.ship}</span><span class="search__text"><span class="search__label">How?</span>
      <select name="type">${opt('', 'Any kind of cruise', type)}${TYPES.map(([v, l]) => opt(v, l, type)).join('')}</select></span></label>
    <button class="pill pill--white" type="submit">Find your voyage</button>
  </form>`;
}

function carouselUi({ label, dots = true, count = false }) {
  return `<div class="carousel__ui">
    ${dots ? `<div class="dots" role="group" aria-label="${esc(label)}: choose a slide"></div>` : ''}${count ? '<p class="count" aria-hidden="true"></p>' : ''}
    <div class="carousel__buttons"><button class="round" type="button" data-prev aria-label="Previous">${ICON.left}</button><button class="round" type="button" data-next aria-label="Next">${ICON.right}</button></div>
  </div>`;
}

function voyageCard(v, { month = '' } = {}) {
  const href = `/voyages/${v.slug}${month ? `?month=${encodeURIComponent(month)}` : ''}`;
  const routeLine = v.from && v.to
    ? `<p class="vcard__route"><span>From <b>${esc(v.from)}</b></span><span class="vcard__dots" aria-hidden="true"></span><span>To <b>${esc(v.to)}</b></span></p>`
    : `<p class="vcard__route"><span>Calls at <b>${esc((v.highlights || []).slice(0, 2).join(', '))}</b></span></p>`;
  return `<article class="vcard">
    <a class="vcard__media" href="${href}" style="view-transition-name: vimg-${v.slug}">
      <img src="${img(v.image, 900)}" srcset="${srcset(v.image)}" sizes="(max-width: 640px) 90vw, 420px" width="900" height="563" alt="${esc(v.imageAlt)}" loading="lazy">
      <h3 class="vcard__title" style="view-transition-name: vtitle-${v.slug}">${esc(v.title)}</h3>
    </a>
    <div class="vcard__body">
      ${routeLine}
      <p class="vcard__ship"><b>${esc(voyageLength(v))}</b> with <b>${esc(v.line)}</b></p>
      <ul class="tags"><li>${esc(v.type)} cruise</li>${(v.regions || []).slice(0, 2).map((r) => `<li>${esc(r)}</li>`).join('')}<li>Virtuoso perks</li></ul>
      <div class="vcard__foot"><small>Dates and fares<br>from your advisor</small><a class="pill pill--navy" href="${href}" aria-label="Discover ${esc(v.title)}">Discover ${ICON.arrow}</a></div>
    </div>
  </article>`;
}

function stars(n) {
  const k = Math.max(0, Math.min(5, Number(n) || 0));
  return `<span class="stars" aria-label="${k} out of 5">${'<i class="on"></i>'.repeat(k)}${'<i></i>'.repeat(5 - k)}</span>`;
}

const VERIFIED_ICON = '<svg viewBox="0 0 16 16" aria-hidden="true"><path d="M8 1l1.9 1.4 2.3-.1.7 2.2 1.9 1.4-.8 2.2.8 2.2-1.9 1.4-.7 2.2-2.3-.1L8 15l-1.9-1.4-2.3.1-.7-2.2L1.2 10.1 2 7.9l-.8-2.2 1.9-1.4.7-2.2 2.3.1z"/><path d="M5.3 8.2l1.8 1.8 3.6-3.7" fill="none"/></svg>';
const paras = (t) => esc(t).replace(/\n{2,}/g, '</p><p>').replace(/^/, '<p>').replace(/$/, '</p>');

function reviewItem(r) {
  return `<figure class="review">
    ${stars(r.rating)}
    ${r.title ? `<p class="review__title">${esc(r.title)}</p>` : ''}
    <blockquote>${paras(r.body)}</blockquote>
    <figcaption>
      <span class="review__name">${esc(r.display_name)}</span>
      <span class="verified">${VERIFIED_ICON}Verified LTI traveler${r.trip ? `, ${esc(r.trip)}` : ''}${r.travel_month ? ` (${esc(r.travel_month)})` : ''}</span>
    </figcaption>
  </figure>`;
}

function inquiryForm({ base, voyage = '', heading = 'Tell us about your voyage', note = '', departure = '' } = {}) {
  const options = ['Not sure yet', ...voyages.map((v) => v.title)];
  return `<form class="inquiry" method="post" action="https://formsubmit.co/${esc(site.inquiryEmail)}" data-inquiry>
    <h2 class="inquiry__head">${esc(heading)}</h2>
    ${note ? `<p class="inquiry__note">${esc(note)}</p>` : ''}
    <input type="hidden" name="_subject" value="Website inquiry">
    <input type="hidden" name="_template" value="table">
    <input type="hidden" name="_captcha" value="false">
    <input type="hidden" name="_next" value="${esc(base)}/thanks">
    <input type="text" name="_honey" class="hp" tabindex="-1" autocomplete="off" aria-hidden="true">
    <input type="hidden" name="source" value="luxurytravelinstitute website">
    <div class="field"><label for="f-name">Your name</label><input id="f-name" name="name" required autocomplete="name" data-error="f-name-err"><p id="f-name-err" class="error-msg"><span role="img" aria-label="Error">!</span> Enter your name so your advisor knows who to reply to.</p></div>
    <div class="field-row">
      <div class="field"><label for="f-email">Email</label><input id="f-email" name="email" type="email" required autocomplete="email" data-error="f-email-err"><p id="f-email-err" class="error-msg"><span role="img" aria-label="Error">!</span> Enter an email address in the format you@example.com.</p></div>
      <div class="field"><label for="f-phone">Phone <span class="opt">optional</span></label><input id="f-phone" name="phone" type="tel" autocomplete="tel"></div>
    </div>
    <div class="field-row">
      <div class="field"><label for="f-voyage">Voyage you're considering</label>
        <select id="f-voyage" name="cruiseType" class="brand-select"><button type="button"><selectedcontent></selectedcontent></button>${options.map((o) => `<option${o === voyage ? ' selected' : ''}>${esc(o)}</option>`).join('')}</select></div>
      <div class="field"><label for="f-when">When you'd like to travel</label><input id="f-when" name="departure" placeholder="e.g. Fall 2027" value="${esc(departure)}"></div>
    </div>
    <div class="field"><label for="f-msg">Anything we should know <span class="opt">optional</span></label><textarea id="f-msg" name="message" rows="4" placeholder="Who's traveling, cabin preferences, celebrations…"></textarea></div>
    <button class="btn btn--solid" type="submit">Send my inquiry</button>
    <p class="form-status" role="status" aria-live="polite"></p>
    <p class="fine">An advisor replies within one business day. We never share your details.</p>
  </form>`;
}

// ---------- pages ----------

const REASONS = [
  { title: 'Virtuoso perks', text: 'LTI belongs to Virtuoso, a network that accepts fewer than 1% of travel agencies. That brings amenities like onboard credits and a dedicated onboard host on qualifying sailings.', image: 'photo-1712309405552-309c389a44cd', alt: 'A cruise ship at sea at sunset', link: ['/about', 'About Virtuoso'] },
  { title: 'One advisor, start to finish', text: "Your advisor picks the sailing and cabin with you, arranges flights and travel protection, and checks in before you leave and after you're home.", image: 'photo-1541343672885-9be56236302a', alt: 'The Hungarian Parliament on the Danube in Budapest', link: ['/team', 'Meet the team'] },
  { title: "A back office that's awake", text: "Our 24-hour back office watches your flights and rebooks if an airline cancels, so a delay in Frankfurt doesn't cost you a day on the river.", image: 'photo-1640265225639-6cc10eddae74', alt: 'An aerial view of a river winding through a city', link: ['/faq', 'How it works'] },
];
const HERO_TITLE = "Europe's great rivers, planned by an advisor who knows them.";
const RIBBON_PORTS = ['Amsterdam', 'Cologne', 'Koblenz', 'Rüdesheim', 'Heidelberg', 'Strasbourg', 'Basel', 'Würzburg', 'Nuremberg', 'Passau', 'Melk', 'Vienna', 'Bratislava', 'Budapest', 'Avignon', 'Lyon'];
const HERO_POSTER = 'photo-1541343672885-9be56236302a';

function heroMedia() {
  if (MEDIA && MEDIA.files && MEDIA.files.length) {
    const sources = MEDIA.files.map((f) => `<source src="/video/${esc(f.file)}?v=${encodeURIComponent(MEDIA.builtAt)}" type="video/mp4"${f.media ? ` media="${esc(f.media)}"` : ''}>`).join('');
    return `<video class="hero__media" muted loop playsinline preload="metadata" poster="${img(HERO_POSTER, 1800)}" data-hero-video aria-hidden="true">${sources}</video>
  <button class="hero__pause" type="button" aria-pressed="true" aria-label="Background video paused. Play" data-hero-toggle hidden>${ICON.pause}${ICON.play}</button>`;
  }
  return `<img class="hero__media" src="${img(HERO_POSTER, 1800)}" srcset="${srcset(HERO_POSTER)}" sizes="100vw" alt="" fetchpriority="high">`;
}

function home({ base, reviews }) {
  const featured = voyages.filter((v) => v.featured);
  const testimonials = reviews.length
    ? `<div class="testimonials__quotes carousel" data-carousel data-label="Traveler reviews">
        <div class="carousel__track" tabindex="0" aria-label="Traveler reviews">
          ${reviews.slice(0, 6).map((r) => `<figure class="tquote">
            <p class="tquote__name">${esc(r.display_name)} ${stars(r.rating)}</p>
            <blockquote>${paras(r.body)}</blockquote>
            <figcaption class="verified">${VERIFIED_ICON}Verified LTI traveler${r.trip ? `, ${esc(r.trip)}` : ''}</figcaption>
          </figure>`).join('')}
        </div>
        ${carouselUi({ label: 'Traveler reviews', dots: false, count: true })}
      </div>`
    : `<div class="testimonials__empty">
        <p>Only clients who sailed with us can write a review here, through a private link we send once they're home. The first reviews will appear soon.</p>
        <a class="pill pill--outline" href="/reviews">How reviews work ${ICON.arrow}</a>
      </div>`;

  const body = `
<section class="hero" aria-label="Welcome">
  ${heroMedia()}
  <div class="hero__content">
    ${island('HeroTitle', { text: HERO_TITLE }, `<h1 class="hero-title">${esc(HERO_TITLE)}</h1>`, ' class="hero__title"')}
    <p class="hero__sub">Viking river, ocean and expedition voyages, arranged by Virtuoso advisors in Gainesville, Florida since ${site.founded}.</p>
  </div>
  <div class="hero__search">${searchBar()}</div>
</section>

<section class="band discover-band" aria-labelledby="discover-h">
  <div class="head-center wrap"><p class="eyebrow">The voyages we know best</p><h2 id="discover-h">Discover</h2></div>
  <div class="discover carousel on-dark" data-carousel data-label="Featured voyages">
    <div class="carousel__track" tabindex="0" aria-label="Featured voyages">
      ${featured.map((v) => `<article class="slide">
        <img src="${img(v.image, 1800)}" srcset="${srcset(v.image)}" sizes="100vw" alt="" loading="lazy">
        <div class="glass-card">
          <img class="glass-card__img" src="${img(v.image, 800)}" alt="${esc(v.imageAlt)}" loading="lazy">
          <h3>${esc(v.title)}</h3>
          <p class="route-line">${esc(voyageLength(v))}, ${esc(route(v))}</p>
          <p>${esc(v.summary)}</p>
          <a class="pill pill--white" href="/voyages/${v.slug}">Discover ${ICON.arrow}</a>
        </div>
      </article>`).join('')}
    </div>
    ${carouselUi({ label: 'Featured voyages' })}
  </div>
</section>

<section class="band band--tight" aria-labelledby="why-h">
  <div class="head-center wrap"><p class="eyebrow">Why book with an advisor</p><h2 id="why-h">Traveling with LTI</h2><a class="pill pill--outline" href="/about">Our story ${ICON.arrow}</a></div>
  <div class="wrap split carousel" data-carousel data-label="Reasons to book with LTI">
    <div class="carousel__track" tabindex="0" aria-label="Reasons to book with LTI">
      ${REASONS.map((r) => `<article class="split-slide">
        <div class="split-slide__text"><h3>${esc(r.title)}</h3><p>${esc(r.text)}</p><a class="pill pill--outline" href="${r.link[0]}">${esc(r.link[1])} ${ICON.arrow}</a></div>
        <img src="${img(r.image, 1200)}" srcset="${srcset(r.image)}" sizes="(max-width: 860px) 100vw, 50vw" alt="${esc(r.alt)}" loading="lazy">
      </article>`).join('')}
    </div>
    ${carouselUi({ label: 'Reasons to book with LTI' })}
  </div>
</section>

<section class="ribbon" aria-label="Ports along our river voyages">
  ${island('PortsRibbon', { ports: RIBBON_PORTS, color: '#0B1F3A' }, `<p class="ribbon__static">${RIBBON_PORTS.map(esc).join(' <span aria-hidden="true">&#10022;</span> ')}</p>`)}
</section>

<section class="band band--tint" aria-labelledby="next-h">
  <div class="head-center wrap"><p class="eyebrow">River, ocean and expedition</p><h2 id="next-h">Where will you sail next?</h2></div>
  <div class="wrap cards carousel" data-carousel data-label="Voyages">
    ${carouselUi({ label: 'Voyages', dots: false })}
    <div class="carousel__track" tabindex="0" aria-label="Voyages">${voyages.map((v) => voyageCard(v)).join('')}</div>
  </div>
  <p class="head-center" style="margin-bottom:0"><a class="pill pill--outline" href="/voyages">All voyages ${ICON.arrow}</a></p>
</section>

<section class="band" aria-labelledby="t-h">
  <div class="wrap testimonials">
    <div><p class="eyebrow">Testimonials</p><h2 id="t-h">Our travelers share their stories</h2></div>
    ${testimonials}
  </div>
</section>

<section class="band band--tint heritage" aria-labelledby="h-h">
  <div class="wrap heritage__grid">
    <div>
      <p class="eyebrow" style="margin-left:0">Since ${site.founded}</p>
      <h2 id="h-h">A family company, in its fifth decade</h2>
      <p>${esc(site.history)}</p>
      <a class="pill pill--outline" href="/about">Our story ${ICON.arrow}</a>
    </div>
    <ul class="team-strip">
      ${site.team.map((p) => `<li><img src="${esc(p.photo)}" alt="" loading="lazy" data-initials="${esc(p.name.split(' ').map((w) => w[0]).join(''))}"><span>${esc(p.name)}</span><small>${esc(p.role)}</small></li>`).join('')}
    </ul>
  </div>
</section>

<section class="band" id="plan" aria-labelledby="plan-h">
  <div class="head-center wrap"><p class="eyebrow">Plan a voyage</p><h2 id="plan-h">Start with a conversation</h2><p class="lede">Tell us where you'd like to go and roughly when. An advisor will come back with sailing dates, cabin options and the perks that apply. Nothing is booked until you say so.</p></div>
  <div class="wrap" style="max-width:760px">${inquiryForm({ base, heading: 'Your inquiry' })}</div>
</section>`;
  return layout({ body, base, bodyClass: 'is-home has-hero', head: MEDIA ? '' : `<link rel="preload" as="image" href="${img(HERO_POSTER, 1800)}" imagesrcset="${srcset(HERO_POSTER)}" imagesizes="100vw" fetchpriority="high">` });
}

function voyagesPage({ base, type = '', region = '', month = '' }) {
  const list = voyages.filter((v) => (!type || v.type === type) && (!region || (v.regions || []).includes(region)));
  const parts = [type && TYPES.find(([t]) => t === type)?.[1], region, month && monthLabel(month)].filter(Boolean);
  const summary = parts.length
    ? `${list.length} voyage${list.length === 1 ? '' : 's'} for ${esc(parts.join(', '))}${month ? '. Your advisor confirms which sailings depart that month' : ''}. <a href="/voyages">Show all voyages</a>`
    : `All ${list.length} voyages our advisors book most often. Dates, fares and Virtuoso amenities change by sailing, so ask us for the current options.`;
  const body = `
<section class="page-head">
  <div class="wrap head-center">
    <p class="eyebrow">River, ocean and expedition</p>
    <h1>Voyages</h1>
  </div>
  <div class="wrap" style="display:flex;justify-content:center">${searchBar({ type, region, month, light: true })}</div>
  <p class="wrap results-note" style="text-align:center" role="status">${summary}</p>
</section>
<section class="band band--tight">
  <div class="wrap grid-voyages">${list.map((v) => voyageCard(v, { month })).join('') || `<div class="empty"><h2>No voyages match those choices</h2><p>Try another river or kind of cruise, or <a href="/contact">ask an advisor</a>: we book many sailings that aren't listed here.</p></div>`}</div>
</section>`;
  return layout({ title: 'Voyages', description: 'Viking river, ocean and expedition voyages booked by Luxury Travel Institute.', body, active: '/voyages', base });
}

function voyagePage({ base, v, ltiBase, month = '' }) {
  const others = voyages.filter((o) => o.slug !== v.slug && o.type === v.type).slice(0, 2);
  const stopsList = v.ports
    ? `<h2 class="sub">Ports along the way</h2><ol class="ports">${v.ports.map((p) => `<li>${esc(p)}</li>`).join('')}</ol>`
    : `<h2 class="sub">Highlights</h2><ul class="highlights">${(v.highlights || []).map((h) => `<li>${esc(h)}</li>`).join('')}</ul>`;
  const full = v.ltiShareToken ? `<p><a class="btn btn--outline" href="${esc(ltiBase)}/itinerary.html#${esc(v.ltiShareToken)}" target="_blank" rel="noopener">Day-by-day itinerary</a></p>` : '';
  const body = `
<section class="voyage-hero">
  <img src="${img(v.image, 1800)}" srcset="${srcset(v.image)}" sizes="100vw" alt="${esc(v.imageAlt)}" fetchpriority="high" width="1800" height="1200" style="view-transition-name: vimg-${v.slug}">
  <div class="wrap voyage-hero__text">
    <p class="crumbs"><a href="/voyages">Voyages</a></p>
    <h1 style="view-transition-name: vtitle-${v.slug}">${esc(v.title)}</h1>
    <p>${esc(v.line)}<br>${esc(voyageLength(v))}${v.from ? `, ${esc(route(v))}` : ''}</p>
  </div>
</section>
<section class="band">
  <div class="wrap voyage-detail">
    <div>
      <p class="lede">${esc(v.summary)}</p>
      ${stopsList}
      ${full}
      <p><a class="pill pill--navy" href="#f-name">Ask about dates ${ICON.arrow}</a></p>
      <p class="fine">Ports can change by season and direction of sailing. Your advisor confirms the exact itinerary for your dates.</p>
    </div>
    ${inquiryForm({ base, voyage: v.title, heading: `Ask about ${v.title}`, note: 'We will send current dates, cabin categories and any Virtuoso amenities for this voyage.', departure: monthLabel(month) })}
  </div>
</section>
${others.length ? `<section class="band band--tint"><div class="wrap"><h2 class="section-title">Similar voyages</h2><div class="grid-voyages grid-voyages--two">${others.map((o) => voyageCard(o)).join('')}</div></div></section>` : ''}`;
  return layout({ title: v.title, description: v.summary, body, active: '/voyages', base, head: `<link rel="preload" as="image" href="${img(v.image, 1800)}" imagesrcset="${srcset(v.image)}" imagesizes="100vw" fetchpriority="high">` });
}

// Photo hero for inner pages: the transparent header sits on it, like the home video.
function pageHero({ eyebrow = '', title, lede = '', image, alt = '', ctas = '', small = false }) {
  return `<section class="phero${small ? ' phero--small' : ''}">
  <img class="phero__img" src="${img(image, 1800)}" srcset="${srcset(image)}" sizes="100vw" alt="${esc(alt)}" fetchpriority="high">
  <div class="phero__content">
    ${eyebrow ? `<p class="phero__eyebrow">${esc(eyebrow)}</p>` : ''}
    <h1>${title}</h1>
    ${lede ? `<p class="phero__lede">${lede}</p>` : ''}
    ${ctas ? `<div class="phero__ctas">${ctas}</div>` : ''}
  </div>
</section>`;
}
const heroPreload = (image) => `<link rel="preload" as="image" href="${img(image, 1800)}" imagesrcset="${srcset(image)}" imagesizes="100vw" fetchpriority="high">`;
const CHECK = '<svg viewBox="0 0 16 16" aria-hidden="true"><path d="m3.5 8.5 3 3 6-7" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"/></svg>';

function aboutPage({ base }) {
  const HERO = 'photo-1692110899409-21f6d94c1d25';
  const story = [
    ['1981', 'Spring break trips', 'Andy Bailey starts LTI as a University of Florida student, selling spring break trips to his classmates.'],
    ['Next', 'Summer in Europe', 'As his college years drift behind him, the trips grow into summers traveling through Europe.'],
    ['Then', 'Honeymoons', 'Couples start trusting LTI with the most important trip of their lives.'],
    ['Today', 'Rivers and oceans', 'Viking river, ocean and expedition voyages, booked as a Virtuoso member with perks for every client.'],
    ['Always', 'New advisors', 'LTI trains young, ambitious people to build careers in luxury travel through the Travel MBA&trade;.'],
  ];
  const body = `
${pageHero({ eyebrow: 'About us', title: 'A family company, planning journeys since 1981', lede: esc(site.mission), image: HERO, alt: 'A castle above the Rhine' })}

<section class="band" aria-labelledby="story-h">
  <div class="head-center wrap"><p class="eyebrow">Our story</p><h2 id="story-h">From spring break to the Danube</h2></div>
  <div class="wrap">
    <ol class="timeline">
      ${story.map(([when, title, text]) => `<li><span class="timeline__when">${when}</span><h3>${title}</h3><p>${text}</p></li>`).join('')}
    </ol>
  </div>
</section>

<section class="values-band on-dark" aria-labelledby="values-h">
  <div class="wrap">
    <p class="eyebrow">What we value</p>
    <h2 id="values-h" class="sr">What we value</h2>
    <ul class="values-big">${site.values.map((v) => `<li>${esc(v)}</li>`).join('')}</ul>
  </div>
</section>

<section class="band" aria-labelledby="virtuoso-h">
  <div class="wrap split-static">
    <div>
      <p class="eyebrow" style="margin-left:0">Virtuoso&reg; member</p>
      <h2 id="virtuoso-h">Fewer than 1% of agencies get in</h2>
      <p class="lede">Virtuoso is the leading luxury network of travel advisors and preferred partners: cruise lines, hotels and tour operators. Membership opens doors for our clients:</p>
      <ul class="checks">${site.virtuosoPerks.map((p) => `<li>${CHECK}<span>${esc(p)}</span></li>`).join('')}</ul>
      <a class="pill pill--navy" href="/contact">Ask about perks for your sailing ${ICON.arrow}</a>
    </div>
    <img src="${img('photo-1712309405552-309c389a44cd', 1200)}" srcset="${srcset('photo-1712309405552-309c389a44cd')}" sizes="(max-width: 860px) 100vw, 50vw" alt="A cruise ship at sea at sunset" loading="lazy">
  </div>
</section>

<section class="band band--tint" aria-labelledby="team-h">
  <div class="head-center wrap"><p class="eyebrow">Gainesville, Florida</p><h2 id="team-h">The people who answer when you call</h2></div>
  <div class="wrap team team--cards">
    ${site.team.map((p) => `<figure class="person"><img src="${esc(p.photo)}" alt="Portrait of ${esc(p.name)}" loading="lazy" data-initials="${esc(p.name.split(' ').map((w) => w[0]).join(''))}"><figcaption><span>${esc(p.name)}</span>${esc(p.role)}</figcaption></figure>`).join('')}
  </div>
  <p class="head-center" style="margin:2.5rem auto 0"><a class="pill pill--outline" href="/team">Meet the team ${ICON.arrow}</a></p>
</section>

${ctaBand({ title: 'Ready when you are', text: 'Tell us where you would like to go. An advisor replies within one business day.', image: 'photo-1541343672885-9be56236302a' })}`;
  return layout({ title: 'About', body, active: '/about', base, bodyClass: 'has-hero', head: heroPreload(HERO) });
}

// Full-bleed photo with a frosted card, used to close pages.
function ctaBand({ title, text, image, href = '/contact', label = 'Plan a voyage' }) {
  return `<section class="cta-band on-dark">
  <img src="${img(image, 1800)}" srcset="${srcset(image)}" sizes="100vw" alt="" loading="lazy">
  <div class="glass-card glass-card--cta"><h2>${esc(title)}</h2><p>${esc(text)}</p><a class="pill pill--white" href="${href}">${esc(label)} ${ICON.arrow}</a></div>
</section>`;
}

function teamPage({ base }) {
  const body = `
<section class="page-head"><div class="wrap head-center"><p class="eyebrow">Gainesville, Florida</p><h1>Our team</h1><p class="lede">The people who answer when you call, based at our office on Newberry Road.</p></div></section>
<section class="band band--tight"><div class="wrap team team--cards">
  ${site.team.map((p) => `<figure class="person"><img src="${esc(p.photo)}" alt="Portrait of ${esc(p.name)}" loading="lazy" data-initials="${esc(p.name.split(' ').map((w) => w[0]).join(''))}"><figcaption><span>${esc(p.name)}</span>${esc(p.role)}</figcaption></figure>`).join('')}
</div></section>
${ctaBand({ title: 'Talk to an advisor', text: `Call ${site.phone} or send us a note. We reply within one business day.`, image: 'photo-1512470876302-972faa2aa9a4' })}`;
  return layout({ title: 'Our team', body, active: '/team', base });
}

function reviewsPage({ base, reviews }) {
  const HERO = 'photo-1541343672885-9be56236302a';
  const avg = reviews.length ? (reviews.reduce((s, r) => s + Number(r.rating || 0), 0) / reviews.length).toFixed(1) : null;
  const steps = [
    ['You sail with LTI', 'Every reviewer booked a voyage through one of our advisors.'],
    ['We send a private link', 'After you are home, we email a one-time link that only works for your booking.'],
    ['Your review goes live', 'Our team checks it and publishes it here, marked as a verified LTI traveler.'],
  ];
  const wall = reviews.length
    ? `<div class="wrap">
        <p class="score">${stars(Math.round(avg))}<span><b>${avg}</b> average from ${reviews.length} verified review${reviews.length === 1 ? '' : 's'}</span></p>
        <div class="reviews reviews--wall">${reviews.map(reviewItem).join('')}</div>
      </div>`
    : `<div class="wrap empty-card">
        <div class="empty-card__quote" aria-hidden="true">&ldquo;</div>
        <h2>The first reviews are on their way</h2>
        <p>Reviews appear here after our travelers return home and share their voyage. Traveled with us recently? Look for the review link in your welcome-home email, or ask your advisor to send it again.</p>
        <div class="phero__ctas" style="justify-content:center"><a class="pill pill--navy" href="/contact">Ask your advisor ${ICON.arrow}</a><a class="pill pill--outline" href="/voyages">Browse voyages ${ICON.arrow}</a></div>
      </div>`;
  const body = `
${pageHero({ eyebrow: 'Testimonials', title: 'Traveler reviews', lede: 'Only clients who traveled with LTI can write a review, so every word here comes from a real booking.', image: HERO, alt: 'The Hungarian Parliament on the Danube in Budapest' })}

<section class="band band--tight" aria-labelledby="how-h">
  <div class="head-center wrap"><p class="eyebrow">Verified, every one</p><h2 id="how-h">How our reviews work</h2></div>
  <ol class="wrap steps">
    ${steps.map(([t, d], i) => `<li><span class="steps__n">${i + 1}</span><h3>${t}</h3><p>${d}</p></li>`).join('')}
  </ol>
</section>

<section class="band band--tint" aria-label="Reviews">
  ${wall}
</section>

${ctaBand({ title: 'Your next voyage starts here', text: 'Tell us where you would like to go, and an advisor will come back with dates, cabins and perks.', image: 'photo-1788341974829-1ef27a3a5976' })}`;
  return layout({ title: 'Traveler reviews', body, active: '/reviews', base, bodyClass: 'has-hero', head: heroPreload(HERO) });
}

function reviewFormPage({ base, payload, token, error = '', values = {} }) {
  const first = String(payload.n).split(/\s+/)[0];
  const parts = String(payload.n).trim().split(/\s+/);
  const suggested = parts.length > 1 ? `${parts[0]} ${parts[parts.length - 1][0]}.` : parts[0];
  const val = (k, d = '') => esc(values[k] ?? d);
  const rating = Number(values.rating || 0);
  const body = `
<section class="page-head page-head--narrow"><div class="wrap">
  <h1>Welcome home, ${esc(first)}.</h1>
  <p class="lede">Thank you for traveling with us${payload.t ? ` on ${esc(payload.t)}` : ''}. Your review helps other travelers, and it helps us get better. This link works once.</p>
</div></section>
<section class="band band--tight"><div class="wrap narrow">
  <form class="review-form" method="post" action="/review/${esc(token)}">
    ${error ? `<p class="alert" role="alert">${esc(error)}</p>` : ''}
    <fieldset class="rating">
      <legend>Your overall rating</legend>
      <div class="rating__stars">
        ${[5, 4, 3, 2, 1].map((n) => `<input type="radio" id="r${n}" name="rating" value="${n}"${rating === n ? ' checked' : ''} required><label for="r${n}" title="${n} out of 5"><span class="sr">${n} out of 5</span></label>`).join('')}
      </div>
    </fieldset>
    <div class="field"><label for="rv-title">Sum it up in a line <span class="opt">optional</span></label><input id="rv-title" name="title" maxlength="100" value="${val('title')}"></div>
    <div class="field"><label for="rv-body">Your review</label><textarea id="rv-body" name="body" rows="7" minlength="30" maxlength="3000" required placeholder="What stood out? How did your advisor help?">${val('body')}</textarea></div>
    <div class="field-row">
      <div class="field"><label for="rv-name">Name shown with your review</label><input id="rv-name" name="display_name" maxlength="60" required value="${val('display_name', suggested)}"></div>
      <div class="field"><label for="rv-trip">Voyage</label><input id="rv-trip" name="trip" maxlength="100" value="${val('trip', payload.t)}"></div>
    </div>
    <label class="check"><input type="checkbox" name="consent" value="yes" required${values.consent ? ' checked' : ''}> LTI may publish this review on its website.</label>
    <button class="btn btn--solid" type="submit">Send my review</button>
  </form>
</div></section>`;
  return layout({ title: 'Write a review', body, base });
}

function messagePage({ base, title, text, link = ['/', 'Back to the home page'] }) {
  const body = `<section class="page-head page-head--narrow message"><div class="wrap"><h1>${esc(title)}</h1><p class="lede">${text}</p><p><a class="btn btn--solid" href="${link[0]}">${esc(link[1])}</a></p></div></section>`;
  return layout({ title, body, base });
}

function careersPage({ base, sent }) {
  const HERO = 'photo-1752884991294-cd424478903a';
  const apply = `<form class="apply" method="post" action="https://formsubmit.co/${esc(site.careersEmail)}" enctype="multipart/form-data">
      <h2 class="inquiry__head">Apply</h2>
      <input type="hidden" name="_subject" value="Website application: Careers page">
      <input type="hidden" name="_template" value="table"><input type="hidden" name="_captcha" value="false">
      <input type="hidden" name="_next" value="${esc(base)}/careers?sent=1#apply">
      <input type="hidden" name="position" value="Careers page">
      <input type="text" name="_honey" class="hp" tabindex="-1" autocomplete="off" aria-hidden="true">
      <div class="field-row"><div class="field"><label>Name<input name="name" required autocomplete="name"></label></div><div class="field"><label>Email<input type="email" name="email" required autocomplete="email"></label></div></div>
      <div class="field-row"><div class="field"><label>Phone<input type="tel" name="phone" autocomplete="tel"></label></div><div class="field"><label>Position<select name="position_choice"><option>Travel advisor</option><option>Travel MBA&trade;</option><option>Presenter</option><option>Internship</option><option>Office support role</option></select></label></div></div>
      <div class="field"><label>Resume<input type="file" name="attachment" accept=".pdf,.doc,.docx"></label></div>
      <button class="btn btn--solid" type="submit">Send application</button>
    </form>`;
  const paths = [
    { id: 'advisor', title: 'Travel advisor', text: 'Run your own luxury travel business from anywhere, with LTI behind you.', tags: ['Work remotely', '50% commission'], image: 'photo-1712309405552-309c389a44cd', alt: 'A cruise ship at sea at sunset' },
    { id: 'mba', title: 'Travel MBA&trade;', text: 'A 6-week guided program that starts your career in luxury travel.', tags: ['6 weeks', 'Scholarships'], image: 'photo-1512470876302-972faa2aa9a4', alt: 'An Amsterdam canal lined with historic buildings' },
    { id: 'presenters', title: 'Presenters', text: 'Travel the U.S. presenting seminars and travel shows that bring in clients.', tags: ['$400 per presentation'], image: 'photo-1541343672885-9be56236302a', alt: 'The Hungarian Parliament on the Danube' },
    { id: 'internships', title: 'Internships', text: 'College students learn the travel industry from the inside, and get to travel.', tags: ['College students'], image: 'photo-1640265225639-6cc10eddae74', alt: 'An aerial view of a river winding through a city' },
  ];
  const perks = [
    ['Work from anywhere', 'All you need is an internet connection. Your phone is your office, and our online back office keeps clients, dates and commissions organized.'],
    ['50% of every commission', 'On every booking, including air and travel insurance.'],
    ['Leads from our presenters', 'LTI presenters hold seminars across the U.S. to bring in clients for our advisors.'],
    ['A 24-hour back office', 'Forward the phone and head to the beach: our team supports you and your clients around the clock.'],
    ['Training that never stops', 'Classroom and resort-weekend classes, virtual training, 24-hour mentoring, Virtuoso courses, FAM trips and ship inspections.'],
  ];
  const weeks = ['Intro to the Luxury Travel Institute and the anatomy of a sale', 'Air and insurance bootcamp', 'The excursion playbook', 'Travel planning and packaging 101', 'Vacation variety: exploring different types of travel', 'Next steps: starting your career in luxury travel'];
  const roles = [
    ['Air support specialist', 'Help advisors and clients plan the best air for each trip, work with airlines and consolidators, and rebook during cancellations.'],
    ['Hotel support specialist', 'Plan the right accommodations, negotiate rates with hotels and resorts, and run site inspections.'],
    ['Shore excursion specialist', 'Arrange meaningful shore excursions, negotiate contracts and check quality on the ground.'],
    ['Document expeditor', 'Collect trip details, print documents and send each client their travel package and gifts.'],
    ['Commission account specialist', 'Track commissions for our independent travel advisors.'],
  ];
  const benefits = ['Full health, eye and dental insurance', 'Travel stipends and allowances', 'Bucket-list bonuses', 'Matching 401(k)', 'Wellness program and retreats', 'Meals by our executive chef', 'The chance to travel'];
  const body = `
${pageHero({ eyebrow: 'Careers at LTI', title: 'Work while you see the world', lede: 'Join a family company that has trained ambitious people for careers in luxury travel since 1981.', image: HERO, alt: 'A harbor filled with yachts', ctas: `<a class="pill pill--white" href="#apply">Apply now ${ICON.arrow}</a><a class="pill pill--light" href="#mba">Travel MBA&trade; ${ICON.arrow}</a>` })}
${sent ? `<div class="wrap" style="margin-top:2rem"><p class="alert alert--ok" role="status">Application sent. We will be in touch soon.</p></div>` : ''}

<section class="band" aria-labelledby="paths-h">
  <div class="head-center wrap"><p class="eyebrow">Four ways in</p><h2 id="paths-h">Find your path</h2></div>
  <div class="wrap grid-paths">
    ${paths.map((p) => `<article class="vcard">
      <a class="vcard__media" href="#${p.id}-detail"><img src="${img(p.image, 800)}" srcset="${srcset(p.image)}" sizes="(max-width: 640px) 90vw, 320px" alt="${esc(p.alt)}" loading="lazy"><h3 class="vcard__title">${p.title}</h3></a>
      <div class="vcard__body"><p class="vcard__sum">${p.text}</p><ul class="tags">${p.tags.map((t) => `<li>${esc(t)}</li>`).join('')}</ul>
      <div class="vcard__foot"><span></span><a class="pill pill--navy" href="#${p.id}-detail" aria-label="Learn more: ${p.title.replace(/&trade;/, '')}">Learn more ${ICON.arrow}</a></div></div>
    </article>`).join('')}
  </div>
</section>

<section class="band band--tint" id="advisor-detail" aria-labelledby="adv-h">
  <div class="wrap split-static">
    <div>
      <p class="eyebrow" style="margin-left:0">Travel advisor</p>
      <h2 id="adv-h">Start your travel business with LTI</h2>
      <ul class="perks">${perks.map(([t, d]) => `<li>${CHECK}<div><b>${t}</b><span>${d}</span></div></li>`).join('')}</ul>
      <a class="pill pill--navy" href="#apply">Apply to be an advisor ${ICON.arrow}</a>
    </div>
    <img src="${img('photo-1696537380062-e6275d9a3c8e', 1200)}" srcset="${srcset('photo-1696537380062-e6275d9a3c8e')}" sizes="(max-width: 860px) 100vw, 50vw" alt="A cruise ship in a fjord" loading="lazy">
  </div>
</section>

<section class="band band--navy on-dark" id="mba-detail" aria-labelledby="mba-h">
  <div class="wrap">
    <div class="mba-head">
      <div><p class="eyebrow" style="margin-left:0;color:#B9C7D6" id="mba">Travel MBA&trade;</p><h2 id="mba-h">Six weeks to a career in luxury travel</h2></div>
      <ul class="tags tags--dark"><li>Mondays and Wednesdays, 8 to 9 pm</li><li>$9,789</li><li>Full scholarships for university students who qualify</li></ul>
    </div>
    <ol class="weeks">${weeks.map((w, i) => `<li><span>Week ${i + 1}</span><p>${w}</p></li>`).join('')}</ol>
    <p style="margin-top:2.5rem"><a class="pill pill--white" href="#apply">Apply for the Travel MBA&trade; ${ICON.arrow}</a></p>
  </div>
</section>

<section class="band" aria-labelledby="more-h">
  <div class="head-center wrap"><p class="eyebrow">More roles</p><h2 id="more-h">On the road and in the office</h2></div>
  <div class="wrap duo">
    <article class="duo__card" id="presenters-detail">
      <h3>Presenters</h3>
      <p>While our advisors look after clients, presenters travel to cities across the U.S., holding seminars and travel shows several times a week. You share our travel products and your own stories from the road, and generate leads for every advisor. If you enjoy public speaking and travel, this is the job for you.</p>
      <ul class="tags"><li>$400 per presentation</li><li>Up to $2,800 per week</li></ul>
    </article>
    <article class="duo__card" id="internships-detail">
      <h3>Internships</h3>
      <p>Interns create marketing materials and itineraries, research destinations, help our office manager, and observe and assist at seminars and travel shows. Most importantly, interns get the opportunity to travel.</p>
      <ul class="tags"><li>For college students</li></ul>
    </article>
  </div>
  <div class="wrap roles" id="openings">
    <div class="roles__head"><h3>Office roles in Gainesville</h3><ul class="tags"><li class="tag--strong">Base $52,000 + bonuses</li><li>Entry level</li></ul></div>
    <ul class="roles__list">${roles.map(([t, d]) => `<li><b>${t}</b><span>${d}</span></li>`).join('')}</ul>
    <p class="roles__benefits-label">Benefits</p>
    <ul class="tags">${benefits.map((b) => `<li>${esc(b)}</li>`).join('')}</ul>
  </div>
</section>

<section class="band band--tint" aria-labelledby="faq-h">
  <div class="wrap faq-grid">
    <div><p class="eyebrow" style="margin-left:0">For advisors</p><h2 id="faq-h">Questions we hear most</h2><p class="lede">Something else? Email <a href="mailto:${esc(site.careersEmail)}">${esc(site.careersEmail)}</a>.</p></div>
    <div>${site.faq.filter((f) => f.audience === 'advisors').map((f) => `<details><summary>${esc(f.q)}</summary><p>${esc(f.a)}</p></details>`).join('')}</div>
  </div>
</section>

<section class="band" id="apply" aria-label="Apply">
  <div class="wrap split-static split-static--form">
    <div>
      <p class="eyebrow" style="margin-left:0">Join our team</p>
      <h2>Send us your application</h2>
      <p class="lede">Tell us a little about yourself and attach your resume. Andy Bailey's team reviews every application.</p>
      <img src="${img(HERO, 1200)}" srcset="${srcset(HERO)}" sizes="(max-width: 860px) 100vw, 45vw" alt="" loading="lazy">
    </div>
    ${apply}
  </div>
</section>`;
  return layout({ title: 'Careers and Travel MBA', body, active: '/careers', base, bodyClass: 'has-hero', head: heroPreload(HERO) });
}

function faqPage({ base }) {
  const group = (items) => items.map((f) => `<details><summary>${esc(f.q)}</summary><p>${esc(f.a)}</p></details>`).join('');
  const body = `
<section class="page-head"><div class="wrap"><h1>Questions</h1><p class="lede">Can't find your answer? Call <a href="tel:${site.phoneHref}">${esc(site.phone)}</a> or <a href="/contact">send us a note</a>.</p></div></section>
<section class="band band--tight"><div class="wrap faq-grid">
  <div><h2>For travelers</h2>${group(site.faq.filter((f) => !f.audience))}</div>
  <div><h2>For advisors</h2>${group(site.faq.filter((f) => f.audience === 'advisors'))}</div>
</div></section>`;
  return layout({ title: 'Questions', body, base });
}

function contactPage({ base, voyage }) {
  const body = `
<section class="page-head"><div class="wrap"><h1>Plan a voyage</h1><p class="lede">Tell us a little about the trip you have in mind. An advisor replies within one business day.</p></div></section>
<section class="band band--tight"><div class="wrap plan">
  ${inquiryForm({ base, voyage, heading: 'Your inquiry' })}
  <aside class="contact-card">
    <h2>Visit or call</h2>
    <p>${esc(site.address.line1)}<br>${esc(site.address.city)}, ${esc(site.address.region)} ${esc(site.address.postal)}</p>
    <p><a href="${esc(site.address.mapsUrl)}" target="_blank" rel="noopener">Get directions</a></p>
    <p><a class="big-phone" href="tel:${site.phoneHref}">${esc(site.phone)}</a></p>
    <p><a href="mailto:${esc(site.inquiryEmail)}">${esc(site.inquiryEmail)}</a></p>
  </aside>
</div></section>`;
  return layout({ title: 'Plan a voyage', body, active: '/contact', base });
}

function adminPage({ base, reviews, invites, inquiries, newLink, storeKind, flash }) {
  const fmt = (s) => new Date(s).toLocaleString('en-US', { timeZone: 'America/New_York', dateStyle: 'medium', timeStyle: 'short' });
  const body = `
<section class="page-head page-head--narrow"><div class="wrap">
  <h1>Website admin</h1>
  <p class="lede">Send review links, publish reviews and see website inquiries.</p>
  ${storeKind === 'file' ? '<p class="alert">Data is saved on the server disk, which is wiped on every deploy. Add SUPABASE_URL and SUPABASE_SERVICE_KEY in Render to keep it.</p>' : ''}
  ${flash ? `<p class="alert alert--ok" role="status">${esc(flash)}</p>` : ''}
</div></section>
<section class="band band--tight"><div class="wrap admin">
  <div class="admin__block">
    <h2>Create a review link</h2>
    <p>Send this to a client after their trip. It works once and expires in 120 days.</p>
    <form method="post" action="/admin/invite" class="admin-form">
      <div class="field-row"><div class="field"><label>Client name<input name="name" required></label></div><div class="field"><label>Client email<input type="email" name="email"></label></div></div>
      <div class="field-row"><div class="field"><label>Voyage<input name="trip" list="voyage-list" placeholder="Rhine Getaway"></label></div><div class="field"><label>Travel month<input name="month" placeholder="Oct 2026"></label></div></div>
      <datalist id="voyage-list">${voyages.map((v) => `<option value="${esc(v.title)}">`).join('')}</datalist>
      <button class="btn btn--solid" type="submit">Create link</button>
    </form>
    ${newLink ? `<div class="newlink"><label>Review link<input readonly value="${esc(newLink)}" data-select></label><button class="btn btn--outline" type="button" data-copy="${esc(newLink)}">Copy link</button></div>` : ''}
  </div>
  <div class="admin__block">
    <h2>Reviews</h2>
    ${reviews.length ? `<table class="table"><thead><tr><th>Date</th><th>Client</th><th>Rating</th><th>Review</th><th>Status</th><th></th></tr></thead><tbody>
    ${reviews.map((r) => `<tr><td>${fmt(r.created_at)}</td><td>${esc(r.display_name)}<br><small>${esc(r.client_email || '')}</small></td><td>${esc(r.rating)}/5</td><td class="t-wrap"><b>${esc(r.title || '')}</b> ${esc(String(r.body).slice(0, 220))}${String(r.body).length > 220 ? '…' : ''}</td><td><span class="tag tag--${esc(r.status)}">${esc(r.status)}</span></td>
    <td><form method="post" action="/admin/reviews/${esc(r.id)}">${r.status !== 'published' ? '<button name="status" value="published" class="btn btn--small">Publish</button>' : ''}${r.status !== 'hidden' ? '<button name="status" value="hidden" class="btn btn--small btn--quiet">Hide</button>' : ''}</form></td></tr>`).join('')}
    </tbody></table>` : '<p>No reviews yet.</p>'}
  </div>
  <div class="admin__block">
    <h2>Website inquiries</h2>
    <p>Each inquiry is also emailed to ${esc(site.inquiryEmail)}, where LTI turns it into a lead contact.</p>
    ${inquiries.length ? `<table class="table"><thead><tr><th>Date</th><th>Name</th><th>Contact</th><th>Voyage</th><th>When</th><th>Message</th></tr></thead><tbody>
    ${inquiries.map((q) => `<tr><td>${fmt(q.created_at)}</td><td>${esc(q.name)}</td><td>${esc(q.email)}<br>${esc(q.phone || '')}</td><td>${esc(q.voyage || '')}</td><td>${esc(q.departure || '')}</td><td class="t-wrap">${esc(q.message || '')}</td></tr>`).join('')}
    </tbody></table>` : '<p>No inquiries yet.</p>'}
  </div>
  <div class="admin__block">
    <h2>Recent review links</h2>
    ${invites.length ? `<table class="table"><thead><tr><th>Created</th><th>Client</th><th>Voyage</th><th>Used</th></tr></thead><tbody>
    ${invites.map((i) => `<tr><td>${fmt(i.created_at)}</td><td>${esc(i.name)}<br><small>${esc(i.email || '')}</small></td><td>${esc(i.trip || '')}</td><td>${reviews.some((r) => r.invite_nonce === i.nonce) ? 'Yes' : 'Not yet'}</td></tr>`).join('')}
    </tbody></table>` : '<p>No links created yet.</p>'}
  </div>
</div></section>`;
  return layout({ title: 'Admin', body, base, bodyClass: 'is-admin' });
}

module.exports = {
  esc, REGIONS, home, voyagesPage, voyagePage, aboutPage, teamPage, reviewsPage, reviewFormPage, messagePage, careersPage, faqPage, contactPage, adminPage, voyages, site,
};
