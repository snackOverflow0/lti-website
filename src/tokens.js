'use strict';
// One-time review invite links. A link is <payload>.<signature>, both base64url.
// The payload is JSON: { v, n (name), e (email), t (trip), d (travel month), x (expires, unix s), i (nonce) }.
// The signature is HMAC-SHA256 of the payload string with REVIEW_SECRET.
// LTI (traveladvisor.pro) can create the same links: see docs/lti-review-link.php.
const crypto = require('node:crypto');

const b64u = (buf) => Buffer.from(buf).toString('base64').replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
const fromB64u = (s) => Buffer.from(s.replace(/-/g, '+').replace(/_/g, '/'), 'base64');

function sign(payloadB64, secret) {
  return b64u(crypto.createHmac('sha256', secret).update(payloadB64).digest());
}

function createInvite({ name, email, trip, month, days = 120 }, secret) {
  if (!secret) throw new Error('REVIEW_SECRET is not set');
  const payload = {
    v: 1,
    n: String(name || '').trim(),
    e: String(email || '').trim().toLowerCase(),
    t: String(trip || '').trim(),
    d: String(month || '').trim(),
    x: Math.floor(Date.now() / 1000) + days * 86400,
    i: crypto.randomBytes(9).toString('hex'),
  };
  if (!payload.n) throw new Error('Client name is required');
  const p = b64u(JSON.stringify(payload));
  return { token: `${p}.${sign(p, secret)}`, payload };
}

// Returns { ok: true, payload } or { ok: false, reason }.
function verifyInvite(token, secret) {
  if (!secret) return { ok: false, reason: 'not-configured' };
  const parts = String(token || '').split('.');
  if (parts.length !== 2 || !parts[0] || !parts[1]) return { ok: false, reason: 'malformed' };
  const expected = Buffer.from(sign(parts[0], secret));
  const given = Buffer.from(parts[1]);
  if (expected.length !== given.length || !crypto.timingSafeEqual(expected, given)) return { ok: false, reason: 'bad-signature' };
  let payload;
  try { payload = JSON.parse(fromB64u(parts[0]).toString('utf8')); } catch { return { ok: false, reason: 'malformed' }; }
  if (!payload || payload.v !== 1 || !payload.i || !payload.n) return { ok: false, reason: 'malformed' };
  if (typeof payload.x !== 'number' || payload.x * 1000 < Date.now()) return { ok: false, reason: 'expired' };
  return { ok: true, payload };
}

module.exports = { createInvite, verifyInvite };
