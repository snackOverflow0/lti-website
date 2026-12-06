'use strict';
const http = require('node:http');
const fs = require('node:fs');
const path = require('node:path');
const crypto = require('node:crypto');
const P = require('./src/pages');
const { createStore } = require('./src/store');
const { createInvite, verifyInvite } = require('./src/tokens');
const { handleChat } = require('./src/chat');

const env = process.env;
const PORT = Number(env.PORT || 3000);
const SITE_URL = (env.SITE_URL || `http://localhost:${PORT}`).replace(/\/$/, '');
const LTI_URL = (env.LTI_URL || 'https://traveladvisor.pro').replace(/\/$/, '');
const AUTO_PUBLISH = env.REVIEWS_AUTO_PUBLISH === 'true';
const store = createStore(env);
const PUBLIC = path.join(__dirname, 'public');
const TYPES = { '.css': 'text/css; charset=utf-8', '.js': 'text/javascript; charset=utf-8', '.svg': 'image/svg+xml', '.png': 'image/png', '.jpg': 'image/jpeg', '.webp': 'image/webp', '.ico': 'image/x-icon', '.txt': 'text/plain; charset=utf-8', '.mp4': 'video/mp4', '.webm': 'video/webm', '.json': 'application/json' };

const SECURITY = {
  'X-Content-Type-Options': 'nosniff',
  'Referrer-Policy': 'strict-origin-when-cross-origin',
  'X-Frame-Options': 'DENY',
  'Permissions-Policy': 'camera=(), microphone=(), geolocation=()',
  'Content-Security-Policy': "default-src 'self'; img-src 'self' data: https://images.unsplash.com https://img1.wsimg.com; style-src 'self' https://fonts.googleapis.com; style-src-attr 'unsafe-inline'; font-src https://fonts.gstatic.com; script-src 'self' 'inline-speculation-rules'; connect-src 'self' https://formsubmit.co; form-action 'self' https://formsubmit.co; frame-ancestors 'none'; base-uri 'self'",
};

function send(res, status, body, headers = {}) {
  res.writeHead(status, { 'Content-Type': 'text/html; charset=utf-8', ...SECURITY, ...headers });
  res.end(body);
}
const redirect = (res, to) => send(res, 303, '', { Location: to });

function readBody(req, limit = 64 * 1024) {
  return new Promise((resolve, reject) => {
    let size = 0; const chunks = [];
    req.on('data', (c) => { size += c.length; if (size > limit) { reject(Object.assign(new Error('too large'), { status: 413 })); req.destroy(); } else chunks.push(c); });
    req.on('end', () => {
      const raw = Buffer.concat(chunks).toString('utf8');
      const type = req.headers['content-type'] || '';
      try { resolve(type.includes('application/json') ? JSON.parse(raw || '{}') : Object.fromEntries(new URLSearchParams(raw))); }
      catch { resolve({}); }
    });
    req.on('error', reject);
  });
}

// Simple in-memory rate limit per IP and bucket.
const hits = new Map();
function limited(req, bucket, max, windowMs) {
  const ip = (req.headers['x-forwarded-for'] || req.socket.remoteAddress || '').split(',')[0].trim();
  const key = `${bucket}:${ip}`; const now = Date.now();
  const arr = (hits.get(key) || []).filter((t) => now - t < windowMs); arr.push(now); hits.set(key, arr);
  return arr.length > max;
}

function adminAuthed(req) {
  const pass = env.ADMIN_PASSWORD;
  if (!pass) return false;
  const h = req.headers.authorization || '';
  if (!h.startsWith('Basic ')) return false;
  const [, given = ''] = Buffer.from(h.slice(6), 'base64').toString('utf8').split(':');
  const a = crypto.createHash('sha256').update(given).digest(); const b = crypto.createHash('sha256').update(pass).digest();
  return crypto.timingSafeEqual(a, b);
}
const askAuth = (res) => send(res, 401, P.messagePage({ base: SITE_URL, title: 'Sign in required', text: 'Enter the admin password to continue.' }), { 'WWW-Authenticate': 'Basic realm="LTI website admin", charset="UTF-8"' });

// Same-origin check for admin POSTs (basic auth is sent automatically, so block cross-site forms).
function sameOrigin(req) {
  const o = req.headers.origin || req.headers.referer || '';
  if (!o) return true;
  try { return new URL(o).host === req.headers.host; } catch { return false; }
}

function serveStatic(req, res, pathname) {
  const file = path.normalize(path.join(PUBLIC, pathname));
  if (!file.startsWith(PUBLIC + path.sep)) return false;
  let stat; try { stat = fs.statSync(file); } catch { return false; }
  if (!stat.isFile()) return false;
  const cache = pathname.startsWith('/img/') || req.url.includes('?v=') ? 'public, max-age=604800' : 'public, max-age=300';
  const headers = { 'Content-Type': TYPES[path.extname(file)] || 'application/octet-stream', 'Cache-Control': cache, 'X-Content-Type-Options': 'nosniff', 'Accept-Ranges': 'bytes' };
  // Byte ranges: Safari won't play <video> without them, and they let browsers seek.
  const m = /^bytes=(\d*)-(\d*)$/.exec(req.headers.range || '');
  if (m && (m[1] || m[2])) {
    let start = m[1] ? Number(m[1]) : Math.max(0, stat.size - Number(m[2]));
    let end = m[1] && m[2] ? Math.min(Number(m[2]), stat.size - 1) : stat.size - 1;
    if (start > end || start >= stat.size) { res.writeHead(416, { 'Content-Range': `bytes */${stat.size}` }); res.end(); return true; }
    res.writeHead(206, { ...headers, 'Content-Range': `bytes ${start}-${end}/${stat.size}`, 'Content-Length': end - start + 1 });
    if (req.method === 'HEAD') { res.end(); return true; }
    fs.createReadStream(file, { start, end }).pipe(res);
    return true;
  }
  res.writeHead(200, { ...headers, 'Content-Length': stat.size });
  if (req.method === 'HEAD') { res.end(); return true; }
  fs.createReadStream(file).pipe(res);
  return true;
}

const clean = (s, max) => String(s ?? '').replace(/[\u0000-\u0008\u000B\u000C\u000E-\u001F]/g, '').trim().slice(0, max);
const notFound = (res) => send(res, 404, P.messagePage({ base: SITE_URL, title: 'Page not found', text: 'That page has moved or never existed. Try our voyages, or get in touch and we will help you find what you need.', link: ['/voyages', 'See voyages'] }));

const INVITE_ERRORS = {
  'not-configured': 'Reviews are not switched on yet. Please contact your advisor.',
  'bad-signature': 'This review link is not valid. Please use the link exactly as it appears in your email, or ask your advisor for a new one.',
  malformed: 'This review link is not valid. Please use the link exactly as it appears in your email, or ask your advisor for a new one.',
  expired: 'This review link has expired. Ask your advisor and they will send you a new one.',
};

async function route(req, res) {
  const url = new URL(req.url, SITE_URL);
  const p = url.pathname.replace(/\/+$/, '') || '/';
  const base = SITE_URL;

  if (req.method === 'GET' || req.method === 'HEAD') {
    if (p.includes('.') && serveStatic(req, res, p)) return;
    switch (p) {
      case '/': return send(res, 200, P.home({ base, reviews: await safeReviews() }));
      case '/voyages': {
        const q = (k) => url.searchParams.get(k) || '';
        const type = ['River', 'Ocean', 'Expedition'].includes(q('type')) ? q('type') : '';
        const region = P.REGIONS.includes(q('region')) ? q('region') : '';
        const month = /^\d{4}-\d{2}$/.test(q('month')) ? q('month') : '';
        return send(res, 200, P.voyagesPage({ base, type, region, month }));
      }
      case '/about': return send(res, 200, P.aboutPage({ base }));
      case '/team': return send(res, 200, P.teamPage({ base }));
      case '/reviews': return send(res, 200, P.reviewsPage({ base, reviews: await safeReviews() }));
      case '/careers': return send(res, 200, P.careersPage({ base, sent: url.searchParams.get('sent') === '1' }));
      case '/faq': return send(res, 200, P.faqPage({ base }));
      case '/contact': return send(res, 200, P.contactPage({ base, voyage: clean(url.searchParams.get('voyage'), 100) }));
      case '/thanks': return send(res, 200, P.messagePage({ base, title: 'Thank you. Your inquiry is on its way.', text: 'An advisor will reply within one business day. If your trip is soon, call us at <a href="tel:+13522781595">(352) 278-1595</a>.', link: ['/voyages', 'Keep browsing voyages'] }));
      case '/healthz': return send(res, 200, JSON.stringify({ ok: true, store: store.kind }), { 'Content-Type': 'application/json' });
      case '/robots.txt': return send(res, 200, `User-agent: *\nDisallow: /admin\nDisallow: /review/\nSitemap: ${base}/sitemap.xml\n`, { 'Content-Type': 'text/plain' });
      case '/sitemap.xml': {
        const urls = ['/', '/voyages', ...P.voyages.map((v) => `/voyages/${v.slug}`), '/reviews', '/about', '/team', '/careers', '/faq', '/contact'];
        return send(res, 200, `<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">${urls.map((u) => `<url><loc>${base}${u}</loc></url>`).join('')}</urlset>`, { 'Content-Type': 'application/xml' });
      }
      case '/admin': {
        if (!adminAuthed(req)) return askAuth(res);
        const [reviews, invites, inquiries] = await Promise.all([store.listReviews(), store.listInvites(), store.listInquiries()]);
        const flash = { published: 'Review published.', hidden: 'Review hidden.' }[url.searchParams.get('done')] || '';
        const newLink = url.searchParams.get('link') && url.searchParams.get('link').startsWith(`${base}/review/`) ? url.searchParams.get('link') : '';
        return send(res, 200, P.adminPage({ base, reviews, invites, inquiries, newLink, storeKind: store.kind, flash }), { 'Cache-Control': 'no-store' });
      }
    }
    let m;
    if ((m = p.match(/^\/voyages\/([a-z0-9-]+)$/))) {
      const v = P.voyages.find((x) => x.slug === m[1]);
      const month = /^\d{4}-\d{2}$/.test(url.searchParams.get('month') || '') ? url.searchParams.get('month') : '';
      return v ? send(res, 200, P.voyagePage({ base, v, ltiBase: LTI_URL, month })) : notFound(res);
    }
    if ((m = p.match(/^\/review\/([A-Za-z0-9_\-.]+)$/))) {
      const check = verifyInvite(m[1], env.REVIEW_SECRET);
      if (!check.ok) return send(res, 400, P.messagePage({ base, title: 'This link can’t be used', text: INVITE_ERRORS[check.reason] }), { 'X-Robots-Tag': 'noindex' });
      if (await store.inviteUsed(check.payload.i)) return send(res, 200, P.messagePage({ base, title: 'Your review is already in', text: 'Thank you. This link has been used, so your review is with us.', link: ['/reviews', 'Read traveler reviews'] }), { 'X-Robots-Tag': 'noindex' });
      return send(res, 200, P.reviewFormPage({ base, payload: check.payload, token: m[1] }), { 'X-Robots-Tag': 'noindex', 'Cache-Control': 'no-store' });
    }
    return notFound(res);
  }

  if (req.method === 'POST') {
    let m;
    if (p === '/api/chat') return handleChat(req, res, { readBody, limited, env });
    if (p === '/api/inquiries') {
      if (limited(req, 'inq', 8, 3600e3)) return send(res, 429, JSON.stringify({ ok: false }), { 'Content-Type': 'application/json' });
      const b = await readBody(req);
      if (b._honey) return send(res, 200, JSON.stringify({ ok: true }), { 'Content-Type': 'application/json' });
      const row = { name: clean(b.name, 120), email: clean(b.email, 160), phone: clean(b.phone, 40), voyage: clean(b.cruiseType, 120), departure: clean(b.departure, 80), message: clean(b.message, 3000), page: clean(b.page, 200) };
      if (!row.name || !/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(row.email)) return send(res, 400, JSON.stringify({ ok: false, error: 'Name and a valid email are required.' }), { 'Content-Type': 'application/json' });
      await store.logInquiry(row);
      if (env.LTI_INQUIRY_WEBHOOK) {
        fetch(env.LTI_INQUIRY_WEBHOOK, { method: 'POST', headers: { 'Content-Type': 'application/json', 'X-Site-Key': env.LTI_INQUIRY_KEY || '' }, body: JSON.stringify({ source: 'luxurytravelinstitute website', ...row }) }).catch((e) => console.error('LTI webhook failed:', e.message));
      }
      return send(res, 200, JSON.stringify({ ok: true }), { 'Content-Type': 'application/json' });
    }
    if ((m = p.match(/^\/review\/([A-Za-z0-9_\-.]+)$/))) {
      if (limited(req, 'rev', 10, 3600e3)) return send(res, 429, P.messagePage({ base, title: 'Too many attempts', text: 'Please wait a few minutes and try again.' }));
      const token = m[1];
      const check = verifyInvite(token, env.REVIEW_SECRET);
      if (!check.ok) return send(res, 400, P.messagePage({ base, title: 'This link can’t be used', text: INVITE_ERRORS[check.reason] }));
      const b = await readBody(req);
      const values = { rating: Number(b.rating), title: clean(b.title, 100), body: clean(b.body, 3000), display_name: clean(b.display_name, 60), trip: clean(b.trip, 100), consent: b.consent === 'yes' };
      let error = '';
      if (!(values.rating >= 1 && values.rating <= 5)) error = 'Choose a rating from 1 to 5 stars.';
      else if (values.body.length < 30) error = 'Write at least 30 characters so other travelers get a feel for your trip.';
      else if (!values.display_name) error = 'Add the name you’d like shown with your review.';
      else if (!values.consent) error = 'Tick the box to let us publish your review.';
      if (error) return send(res, 422, P.reviewFormPage({ base, payload: check.payload, token, error, values }));
      try {
        await store.createReview({
          invite_nonce: check.payload.i, client_name: check.payload.n, client_email: check.payload.e || null,
          display_name: values.display_name, trip: values.trip || check.payload.t || null, travel_month: check.payload.d || null,
          rating: values.rating, title: values.title || null, body: values.body, status: AUTO_PUBLISH ? 'published' : 'pending',
        });
      } catch (e) {
        if (e.code === 'USED') return send(res, 200, P.messagePage({ base, title: 'Your review is already in', text: 'Thank you. This link has been used, so your review is with us.', link: ['/reviews', 'Read traveler reviews'] }));
        throw e;
      }
      return send(res, 200, P.messagePage({ base, title: 'Thank you for your review', text: AUTO_PUBLISH ? 'Your review is now live on our reviews page.' : 'Your review will appear on our website shortly, once our team has added it.', link: ['/reviews', 'Read traveler reviews'] }));
    }
    if (p === '/admin/invite') {
      if (!adminAuthed(req)) return askAuth(res);
      if (!sameOrigin(req)) return send(res, 403, 'Forbidden');
      const b = await readBody(req);
      let created;
      try { created = createInvite({ name: clean(b.name, 120), email: clean(b.email, 160), trip: clean(b.trip, 100), month: clean(b.month, 40) }, env.REVIEW_SECRET); }
      catch (e) { return send(res, 400, P.messagePage({ base, title: 'Couldn’t create the link', text: P.esc(e.message === 'REVIEW_SECRET is not set' ? 'Set REVIEW_SECRET in Render first, then try again.' : e.message), link: ['/admin', 'Back to admin'] })); }
      await store.logInvite({ name: created.payload.n, email: created.payload.e || null, trip: created.payload.t || null, nonce: created.payload.i });
      return redirect(res, `/admin?link=${encodeURIComponent(`${base}/review/${created.token}`)}`);
    }
    if ((m = p.match(/^\/admin\/reviews\/([\w-]+)$/))) {
      if (!adminAuthed(req)) return askAuth(res);
      if (!sameOrigin(req)) return send(res, 403, 'Forbidden');
      const b = await readBody(req);
      if (!['published', 'hidden', 'pending'].includes(b.status)) return redirect(res, '/admin');
      await store.setReviewStatus(m[1], b.status);
      return redirect(res, `/admin?done=${b.status}`);
    }
  }
  return send(res, 405, 'Method not allowed', { 'Content-Type': 'text/plain' });
}

async function safeReviews() {
  try { return await store.listReviews('published'); } catch (e) { console.error('reviews:', e.message); return []; }
}

const server = http.createServer((req, res) => {
  route(req, res).catch((e) => {
    console.error(e);
    if (!res.headersSent) send(res, e.status || 500, P.messagePage({ base: SITE_URL, title: 'Something went wrong', text: 'The page didn’t load. Please try again, or call us at (352) 278-1595.' }));
  });
});

if (require.main === module) {
  server.listen(PORT, () => console.log(`LTI website on ${SITE_URL} (store: ${store.kind})`));
}
module.exports = { server };
