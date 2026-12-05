'use strict';
const fs = require('node:fs');
const path = require('node:path');
const site = require('../content/site.json');
const voyages = require('../content/voyages.json');

// Cache-busting tag for CSS/JS: the deployed commit on Render, otherwise the server start time.
const V = (process.env.RENDER_GIT_COMMIT || String(Date.now())).slice(0, 10);
// LTI logo, built at deploy time by scripts/brand.mjs. Missing locally or if the build couldn't fetch it.
const BRAND = (() => { try { return JSON.parse(fs.readFileSync(path.join(__dirname, '..', 'public', 'img', 'brand', 'brand.json'), 'utf8')); } catch { return null; } })();
const BRAND_V = BRAND ? encodeURIComponent(BRAND.builtAt) : '';
const logoImg = (cls = '') => `<picture><source srcset="/img/brand/lti-logo-light.webp?v=${BRAND_V}" type="image/webp"><img class="${cls}" src="/img/brand/lti-logo-light.png?v=${BRAND_V}" alt="Luxury Travel Institute" width="${BRAND.width}" height="${BRAND.height}"></picture>`;
const esc = (s) => String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const img = (id, w = 1200) => `https://images.unsplash.com/${id}?auto=format&fit=crop&w=${w}&q=70`;
const srcset = (id) => [480, 800, 1200, 1800].map((w) => `${img(id, w)} ${w}w`).join(', ');
const voyageLength = (v) => (v.days ? `${v.days} days` : 'Several sailings');
const route = (v) => (v.from && v.to ? `${v.from} to ${v.to}` : v.line);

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
  ['/team', 'Team'],
  ['/careers', 'Careers'],
  ['/contact', 'Contact'],
];

function layout({ title, description, body, active = '', base = '', bodyClass = '', head = '' }) {
  const fullTitle = title ? `${title} | ${site.name}` : `${site.name} | Luxury river and ocean cruises, Gainesville FL`;
  const desc = description || 'Viking river, ocean and expedition voyages planned by Virtuoso advisors in Gainesville, Florida since 1981.';
  const nav = NAV.map(([href, label]) => `<a href="${href}"${active === href ? ' aria-current="page"' : ''}>${label}</a>`).join('');
  const ld = {
    '@context': 'https://schema.org', '@type': 'TravelAgency', name: site.name, telephone: site.phone, foundingDate: String(site.founded),
    address: { '@type': 'PostalAddress', streetAddress: site.address.line1, addressLocality: site.address.city, addressRegion: site.address.region, postalCode: site.address.postal, addressCountry: 'US' },
    url: base || undefined,
  };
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
<meta name="theme-color" content="#0B1F3A">
<meta name="color-scheme" content="light">
${BRAND ? `<link rel="icon" href="/img/brand/favicon-64.png?v=${BRAND_V}" type="image/png">\n<link rel="apple-touch-icon" href="/img/brand/apple-touch-icon.png?v=${BRAND_V}">` : '<link rel="icon" href="/img/mark.svg" type="image/svg+xml">'}
<link rel="preconnect" href="https://fonts.googleapis.com">
<link rel="preconnect" href="https://fonts.gstatic.com" crossorigin>
<link rel="preconnect" href="https://images.unsplash.com">
<link rel="stylesheet" href="https://fonts.googleapis.com/css2?family=Newsreader:ital,opsz,wght@0,6..72,300..600;1,6..72,300..500&family=Instrument+Sans:wght@400..600&display=swap">
<link rel="stylesheet" href="/css/site.css?v=${V}">
<link rel="stylesheet" href="/js/islands/islands.css?v=${V}">
<link rel="expect" href="#main" blocking="render">
${head}
<script type="speculationrules">${JSON.stringify(SPECULATION)}</script>
<script type="module" src="/js/islands/main.js?v=${V}"></script>
<script type="application/ld+json">${JSON.stringify(ld)}</script>
</head>
<body class="${bodyClass}">
<a class="skip" href="#main">Skip to content</a>
<header class="masthead">
  <div class="masthead__bar">
  <div class="wrap masthead__row">
    ${BRAND ? `<a class="wordmark wordmark--logo" href="/">${logoImg('wordmark__logo')}</a>` : `<a class="wordmark" href="/" aria-label="${esc(site.name)} home">
      <img src="/img/mark.svg" alt="" width="34" height="34">
      <span>Luxury Travel<br>Institute</span>
    </a>`}
    <nav class="nav" aria-label="Main">${nav}</nav>
    <div class="masthead__actions">
      <a class="phone" href="tel:${site.phoneHref}">${esc(site.phone)}</a>
      <a class="btn btn--light" href="/contact">Plan a voyage</a>
    </div>
    <button class="menu-btn" type="button" commandfor="mobile-menu" command="toggle-popover" aria-label="Menu"><span></span><span></span></button>
  </div>
  </div>
  <nav id="mobile-menu" class="menu__panel" popover aria-label="Mobile">${nav}<a href="tel:${site.phoneHref}">Call ${esc(site.phone)}</a></nav>
</header>
<main id="main">
${body}
</main>
<footer class="footer">
  <div class="wrap footer__grid">
    <div>
      ${BRAND ? `<p class="footer__logo">${logoImg()}</p>` : `<p class="footer__name">${esc(site.name)}</p>`}
      <p>${esc(site.address.line1)}<br>${esc(site.address.city)}, ${esc(site.address.region)} ${esc(site.address.postal)}</p>
      <p><a href="tel:${site.phoneHref}">${esc(site.phone)}</a><br><a href="mailto:${esc(site.inquiryEmail)}">${esc(site.inquiryEmail)}</a></p>
    </div>
    <div>
      <p class="footer__head">Travel</p>
      <a href="/voyages">Voyages</a><a href="/reviews">Traveler reviews</a><a href="/faq">Questions</a><a href="/contact">Plan a voyage</a>
    </div>
    <div>
      <p class="footer__head">Company</p>
      <a href="/about">About LTI</a><a href="/team">Our team</a><a href="/careers">Careers and Travel MBA&trade;</a><a href="${esc(site.advisorLogin)}">Advisor sign-in</a>
    </div>
    <div class="footer__note">
      <p>A member of Virtuoso&reg;, the luxury travel network that accepts fewer than 1% of travel agencies.</p>
      <p>&copy; ${new Date().getFullYear()} ${esc(site.name)}. Planning journeys since ${site.founded}.</p>
    </div>
  </div>
</footer>
<script src="/js/site.js?v=${V}" defer></script>
</body>
</html>`;
}

// ---------- shared pieces ----------

function heroRoute() {
  // The Rhine Getaway drawn as a chart line, Basel (south, bottom) up to Amsterdam (north, top).
  const ports = ['Basel', 'Breisach', 'Strasbourg', 'Heidelberg', 'Rüdesheim', 'Koblenz', 'Cologne', 'Kinderdijk', 'Amsterdam'];
  const top = 26, bottom = 494, n = ports.length;
  const pts = ports.map((p, i) => {
    const y = bottom - (i * (bottom - top)) / (n - 1);
    const x = 70 + Math.sin(i * 1.15 + 0.4) * 34 + (i % 3 === 0 ? 8 : 0);
    return { p, x: Math.round(x), y: Math.round(y) };
  });
  let d = `M ${pts[0].x} ${pts[0].y}`;
  for (let i = 1; i < n; i++) {
    const a = pts[i - 1], b = pts[i], my = (a.y + b.y) / 2;
    d += ` C ${a.x} ${my}, ${b.x} ${my}, ${b.x} ${b.y}`;
  }
  const stops = pts.map((s, i) => `
      <g class="stop" style="--i:${i}">
        <circle cx="${s.x}" cy="${s.y}" r="${i === 0 || i === n - 1 ? 6 : 4}"/>
        <text x="${s.x + 22}" y="${s.y + 5}">${esc(s.p)}</text>
      </g>`).join('');
  return `<figure class="route" aria-label="Rhine Getaway route from Basel to Amsterdam, ${n} ports">
    <svg viewBox="0 0 260 520" role="img" aria-hidden="true">
      <path class="route__river" d="${d}"/>
      <path class="route__line" d="${d}" pathLength="1"/>
      ${stops}
    </svg>
    <figcaption><a href="/voyages/rhine-getaway">Rhine Getaway, 8 days</a><span>Basel to Amsterdam with Viking</span></figcaption>
  </figure>`;
}

function voyageCard(v, size = '') {
  return `<article class="voyage ${size}">
    <a href="/voyages/${v.slug}" class="voyage__link">
      <div class="voyage__img" style="view-transition-name: vimg-${v.slug}"><img src="${img(v.image, 900)}" width="900" height="675" srcset="${srcset(v.image)}" sizes="(max-width: 760px) 100vw, 50vw" alt="${esc(v.imageAlt)}" loading="lazy"></div>
      <div class="voyage__text">
        <p class="voyage__meta">${esc(v.type)} cruise<span>${esc(voyageLength(v))}</span></p>
        <h3 style="view-transition-name: vtitle-${v.slug}">${esc(v.title)}</h3>
        <p class="voyage__route">${esc(route(v))}</p>
        <p class="voyage__sum">${esc(v.summary)}</p>
      </div>
    </a>
  </article>`;
}

function stars(n) {
  const k = Math.max(0, Math.min(5, Number(n) || 0));
  return `<span class="stars" aria-label="${k} out of 5">${'<i class="on"></i>'.repeat(k)}${'<i></i>'.repeat(5 - k)}</span>`;
}

function reviewItem(r) {
  return `<figure class="review">
    ${stars(r.rating)}
    ${r.title ? `<p class="review__title">${esc(r.title)}</p>` : ''}
    <blockquote>${esc(r.body).replace(/\n{2,}/g, '</p><p>').replace(/^/, '<p>').replace(/$/, '</p>')}</blockquote>
    <figcaption>
      <span class="review__name">${esc(r.display_name)}</span>
      <span class="verified"><svg viewBox="0 0 16 16" aria-hidden="true"><path d="M8 1l1.9 1.4 2.3-.1.7 2.2 1.9 1.4-.8 2.2.8 2.2-1.9 1.4-.7 2.2-2.3-.1L8 15l-1.9-1.4-2.3.1-.7-2.2L1.2 10.1 2 7.9l-.8-2.2 1.9-1.4.7-2.2 2.3.1z"/><path d="M5.3 8.2l1.8 1.8 3.6-3.7" fill="none"/></svg>Verified LTI traveler${r.trip ? `, ${esc(r.trip)}` : ''}${r.travel_month ? ` (${esc(r.travel_month)})` : ''}</span>
    </figcaption>
  </figure>`;
}

function inquiryForm({ base, voyage = '', heading = 'Tell us about your voyage', note = '' } = {}) {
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
      <div class="field"><label for="f-when">When you'd like to travel</label><input id="f-when" name="departure" placeholder="e.g. Fall 2027"></div>
    </div>
    <div class="field"><label for="f-msg">Anything we should know <span class="opt">optional</span></label><textarea id="f-msg" name="message" rows="4" placeholder="Who's traveling, cabin preferences, celebrations…"></textarea></div>
    <button class="btn btn--solid" type="submit">Send my inquiry</button>
    <p class="form-status" role="status" aria-live="polite"></p>
    <p class="fine">An advisor replies within one business day. We never share your details.</p>
  </form>`;
}

// ---------- pages ----------

const REASONS = [
  { title: 'Virtuoso perks', text: 'LTI belongs to Virtuoso, a network that accepts fewer than 1% of travel agencies. That membership brings amenities like onboard credits and a dedicated onboard host on qualifying sailings.' },
  { title: 'One person, start to finish', text: "Your advisor picks the sailing and cabin with you, arranges flights and travel protection, and checks in before you leave and after you're home." },
  { title: "A back office that's awake", text: "Our 24-hour back office watches your flights and rebooks if an airline cancels, so a delay in Frankfurt doesn't cost you a day on the river." },
];
const HERO_TITLE = "Europe's great rivers, planned by an advisor who knows them.";
const RIBBON_PORTS = ['Amsterdam', 'Cologne', 'Koblenz', 'Rüdesheim', 'Heidelberg', 'Strasbourg', 'Basel', 'Würzburg', 'Nuremberg', 'Passau', 'Melk', 'Vienna', 'Bratislava', 'Budapest', 'Avignon', 'Lyon'];

function home({ base, reviews }) {
  const featured = voyages.filter((v) => v.featured);
  const reviewBlock = reviews.length
    ? `<section class="band band--fog">
        <div class="wrap">
          <div class="section-head"><h2>What our travelers say</h2><a class="more" href="/reviews">All reviews</a></div>
          <p class="lede">Every review here was written by a client who sailed with us, through a private link we send after they're home.</p>
          <div class="reviews">${reviews.slice(0, 3).map(reviewItem).join('')}</div>
        </div>
      </section>`
    : '';
  const body = `
<section class="hero">
  <img class="hero__img" src="${img('photo-1692110899409-21f6d94c1d25', 1800)}" srcset="${srcset('photo-1692110899409-21f6d94c1d25')}" sizes="100vw" alt="" fetchpriority="high">
  <div class="wrap hero__grid">
    <div class="hero__copy">
      ${island('HeroTitle', { text: HERO_TITLE }, `<h1 class="hero-title">${esc(HERO_TITLE)}</h1>`, ' class="hero__title"')}
      <p>Luxury Travel Institute has arranged journeys from Gainesville, Florida since ${site.founded}. We specialize in Viking river, ocean and expedition voyages, and as a Virtuoso member we add perks you won't get booking on your own.</p>
      <div class="hero__cta"><a class="btn btn--light" href="/contact">Plan a voyage</a><a class="btn btn--ghost" href="/voyages">Browse voyages</a></div>
    </div>
    ${heroRoute()}
  </div>
</section>

<section class="ribbon" aria-label="Ports along our river voyages">
  ${island('PortsRibbon', { ports: RIBBON_PORTS }, `<p class="ribbon__static">${RIBBON_PORTS.map(esc).join(' <span aria-hidden="true">&#10022;</span> ')}</p>`)}
</section>

<section class="band band--navy reasons-band">
  <div class="wrap">
    <h2 class="section-title">What an LTI advisor does for you</h2>
    <div class="reasons">
      ${REASONS.map((r) => island('Spotlight', r, `<div class="reason reason--ssr"><h3>${esc(r.title)}</h3><p>${esc(r.text)}</p></div>`)).join('')}
    </div>
  </div>
</section>

<section class="band">
  <div class="wrap">
    <div class="section-head"><h2>Voyages we book most</h2><a class="more" href="/voyages">All voyages</a></div>
    <div class="featured">
      ${voyageCard(featured[0], 'voyage--lead')}
      <div class="featured__side">${featured.slice(1, 3).map((v) => voyageCard(v)).join('')}</div>
    </div>
  </div>
</section>

${reviewBlock}

<section class="band heritage">
  <div class="wrap heritage__grid">
    <div>
      <h2>A family company, in its fifth decade</h2>
      <p>${esc(site.history)}</p>
      <a class="more" href="/about">Our story</a>
    </div>
    <ul class="team-strip">
      ${site.team.map((p) => `<li><img src="${esc(p.photo)}" alt="" loading="lazy" data-initials="${esc(p.name.split(' ').map((w) => w[0]).join(''))}"><span>${esc(p.name)}</span><small>${esc(p.role)}</small></li>`).join('')}
    </ul>
  </div>
</section>

<section class="band band--navy plan-band" id="plan">
  ${island('RiverWaves', {}, '', ' class="plan-band__waves" data-lazy="true" aria-hidden="true"')}
  <div class="wrap plan">
    <div class="plan__copy">
      <h2>Start with a conversation</h2>
      <p>Tell us where you'd like to go and roughly when. An advisor will come back with sailing dates, cabin options and the perks that apply. Nothing is booked until you say so.</p>
      <p class="plan__call">Prefer to talk? Call <a href="tel:${site.phoneHref}">${esc(site.phone)}</a>.</p>
    </div>
    ${inquiryForm({ base, heading: 'Plan a voyage' })}
  </div>
</section>`;
  return layout({ body, base, bodyClass: 'is-home' });
}

function voyagesPage({ base, type }) {
  const types = ['River', 'Ocean', 'Expedition'];
  const list = type ? voyages.filter((v) => v.type === type) : voyages;
  const filters = [['', 'All'], ...types.map((t) => [t, t])]
    .map(([t, label]) => `<a href="/voyages${t ? `?type=${t}` : ''}"${(type || '') === t ? ' aria-current="true"' : ''}>${label}</a>`).join('');
  const body = `
<section class="page-head">
  <div class="wrap">
    <h1>Voyages</h1>
    <p class="lede">The itineraries our advisors book most often. Dates, fares and Virtuoso amenities change by sailing, so ask us for the current options.</p>
    <nav class="filters" aria-label="Filter by cruise type">${filters}</nav>
  </div>
</section>
<section class="band band--tight">
  <div class="wrap grid-voyages">${list.map((v) => voyageCard(v)).join('') || '<p>No voyages of this type yet. <a href="/voyages">See all voyages</a>.</p>'}</div>
</section>`;
  return layout({ title: 'Voyages', description: 'Viking river, ocean and expedition voyages booked by Luxury Travel Institute.', body, active: '/voyages', base });
}

function voyagePage({ base, v, ltiBase }) {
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
      <p class="fine">Ports can change by season and direction of sailing. Your advisor confirms the exact itinerary for your dates.</p>
    </div>
    ${inquiryForm({ base, voyage: v.title, heading: `Ask about ${v.title}`, note: 'We will send current dates, cabin categories and any Virtuoso amenities for this voyage.' })}
  </div>
</section>
${others.length ? `<section class="band band--fog"><div class="wrap"><h2 class="section-title">Similar voyages</h2><div class="grid-voyages grid-voyages--two">${others.map((o) => voyageCard(o)).join('')}</div></div></section>` : ''}`;
  return layout({ title: v.title, description: v.summary, body, active: '/voyages', base, head: `<link rel="preload" as="image" href="${img(v.image, 1800)}" imagesrcset="${srcset(v.image)}" imagesizes="100vw" fetchpriority="high">` });
}

function aboutPage({ base }) {
  const body = `
<section class="page-head"><div class="wrap"><h1>About Luxury Travel Institute</h1><p class="lede">${esc(site.mission)}</p></div></section>
<section class="band band--tight">
  <div class="wrap prose-grid">
    <div class="prose">
      <h2>How it started</h2>
      <p>${esc(site.history)}</p>
      <h2>What we value</h2>
      <ul class="values">${site.values.map((v) => `<li>${esc(v)}</li>`).join('')}</ul>
    </div>
    <aside class="aside-panel">
      <h2>Virtuoso membership</h2>
      <p>LTI is a member of Virtuoso&reg;, the leading luxury network of travel advisors and preferred partners: cruise lines, hotels and tour operators. Fewer than 1% of travel agencies are accepted.</p>
      <ul>${site.virtuosoPerks.map((p) => `<li>${esc(p)}</li>`).join('')}</ul>
    </aside>
  </div>
</section>
<section class="band band--navy"><div class="wrap cta-line"><h2>Ready when you are.</h2><a class="btn btn--light" href="/contact">Plan a voyage</a></div></section>`;
  return layout({ title: 'About', body, active: '/about', base });
}

function teamPage({ base }) {
  const body = `
<section class="page-head"><div class="wrap"><h1>Our team</h1><p class="lede">The people who answer when you call, based at our office in Gainesville.</p></div></section>
<section class="band band--tight"><div class="wrap team">
  ${site.team.map((p) => `<figure class="person"><img src="${esc(p.photo)}" alt="Portrait of ${esc(p.name)}" loading="lazy" data-initials="${esc(p.name.split(' ').map((w) => w[0]).join(''))}"><figcaption><span>${esc(p.name)}</span>${esc(p.role)}</figcaption></figure>`).join('')}
</div></section>`;
  return layout({ title: 'Our team', body, active: '/team', base });
}

function reviewsPage({ base, reviews }) {
  const avg = reviews.length ? (reviews.reduce((s, r) => s + Number(r.rating || 0), 0) / reviews.length).toFixed(1) : null;
  const body = `
<section class="page-head"><div class="wrap">
  <h1>Traveler reviews</h1>
  <p class="lede">Only clients who traveled with LTI can write a review. After each trip we send a private, one-time link, so every review below comes from a real booking.</p>
  ${avg ? `<p class="score">${stars(Math.round(avg))}<span>${avg} average from ${reviews.length} verified review${reviews.length === 1 ? '' : 's'}</span></p>` : ''}
</div></section>
<section class="band band--tight"><div class="wrap">
  ${reviews.length ? `<div class="reviews reviews--wall">${reviews.map(reviewItem).join('')}</div>` : `<div class="empty"><h2>The first reviews are on their way</h2><p>Reviews appear here after our travelers return home and share their voyage. Traveled with us recently? Look for the review link in your welcome-home email, or <a href="/contact">ask your advisor</a> to send it again.</p></div>`}
</div></section>`;
  return layout({ title: 'Traveler reviews', body, active: '/reviews', base });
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
  const apply = (topic) => `<form class="apply" method="post" action="https://formsubmit.co/${esc(site.careersEmail)}" enctype="multipart/form-data">
      <input type="hidden" name="_subject" value="Website application: ${esc(topic)}">
      <input type="hidden" name="_template" value="table"><input type="hidden" name="_captcha" value="false">
      <input type="hidden" name="_next" value="${esc(base)}/careers?sent=1#apply">
      <input type="hidden" name="position" value="${esc(topic)}">
      <input type="text" name="_honey" class="hp" tabindex="-1" autocomplete="off" aria-hidden="true">
      <div class="field-row"><div class="field"><label>Name<input name="name" required autocomplete="name"></label></div><div class="field"><label>Email<input type="email" name="email" required autocomplete="email"></label></div></div>
      <div class="field-row"><div class="field"><label>Phone<input type="tel" name="phone" autocomplete="tel"></label></div><div class="field"><label>Position<select name="position_choice"><option>Travel advisor</option><option>Travel MBA&trade;</option><option>Presenter</option><option>Internship</option><option>Office support role</option></select></label></div></div>
      <div class="field"><label>Resume<input type="file" name="attachment" accept=".pdf,.doc,.docx"></label></div>
      <button class="btn btn--solid" type="submit">Send application</button>
    </form>`;
  const body = `
<section class="page-head"><div class="wrap">
  <h1>Careers at LTI</h1>
  <p class="lede">Work while you see the world. LTI is a 45-year-old family company that trains ambitious people to build careers in luxury travel.</p>
  ${sent ? '<p class="alert alert--ok" role="status">Application sent. We will be in touch soon.</p>' : ''}
  <nav class="filters" aria-label="On this page"><a href="#advisor">Travel advisor</a><a href="#mba">Travel MBA&trade;</a><a href="#presenters">Presenters</a><a href="#internships">Internships</a><a href="#openings">Office roles</a><a href="#apply">Apply</a></nav>
</div></section>

<section class="band band--tight" id="advisor"><div class="wrap prose-grid">
  <div class="prose">
    <h2>Become a travel advisor</h2>
    <p>Start your travel business with LTI. All you need is an internet connection: work from home, on vacation, or anywhere in the world, with our online office to organize clients, dates and commissions.</p>
    <p>Advisors earn 50% of the commission on every booking, including air and insurance. We help generate leads through our presenters, and our 24-hour back office supports you and your clients.</p>
    <h3>Training</h3>
    <p>Classroom and resort-weekend classes, on-the-job and virtual training, 24-hour mentoring, Virtuoso's online course for new advisors, and FAM trips and ship inspections so you can sell from experience.</p>
  </div>
  <aside class="aside-panel"><h2>Advisor questions</h2>${site.faq.filter((f) => f.audience === 'advisors').map((f) => `<details><summary>${esc(f.q)}</summary><p>${esc(f.a)}</p></details>`).join('')}</aside>
</div></section>

<section class="band band--fog" id="mba"><div class="wrap">
  <h2 class="section-title">Travel MBA&trade;</h2>
  <p class="lede">A 6-week guided program that introduces young travel professionals to luxury travel. Classes run Mondays and Wednesdays, 8 to 9 pm. Program cost is $9,789, with full scholarships for university students who qualify.</p>
  <ol class="syllabus">
    <li><span>Week 1</span>Intro to the Luxury Travel Institute and the anatomy of a sale</li>
    <li><span>Week 2</span>Air and insurance bootcamp</li>
    <li><span>Week 3</span>The excursion playbook</li>
    <li><span>Week 4</span>Travel planning and packaging 101</li>
    <li><span>Week 5</span>Vacation variety: exploring different types of travel</li>
    <li><span>Week 6</span>Next steps: starting your career in luxury travel</li>
  </ol>
</div></section>

<section class="band band--tight"><div class="wrap three">
  <div id="presenters"><h2>Presenters</h2><p>Presenters travel to cities across the U.S. to hold seminars and travel shows, sharing our travel products with potential clients and generating leads for our advisors. If you enjoy public speaking and travel, this is the job for you. $400 per presentation, up to $2,800 per week.</p></div>
  <div id="internships"><h2>Internships</h2><p>College students learn the travel industry from the inside: marketing materials, itineraries, destination research, and helping our office manager. Interns observe and assist at seminars and travel shows, and get the chance to travel.</p></div>
  <div id="openings"><h2>Office roles</h2><p>Base $52,000 plus bonuses on entry-level positions: air support specialist, hotel support specialist, shore excursion specialist, document expeditor and commission account specialist. Benefits include health, eye and dental insurance, travel stipends and a matching 401(k).</p></div>
</div></section>

<section class="band band--navy" id="apply"><div class="wrap plan">
  <div class="plan__copy"><h2>Apply</h2><p>Send your details and resume. Andy Bailey's team reviews every application.</p><p>Questions? Email <a href="mailto:${esc(site.careersEmail)}">${esc(site.careersEmail)}</a>.</p></div>
  ${apply('Careers page')}
</div></section>`;
  return layout({ title: 'Careers and Travel MBA', body, active: '/careers', base });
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
  esc, home, voyagesPage, voyagePage, aboutPage, teamPage, reviewsPage, reviewFormPage, messagePage, careersPage, faqPage, contactPage, adminPage, voyages, site,
};
