'use strict';
// Storage for reviews, invites and inquiry logs.
// Production: Supabase (Postgres) through its REST API — set SUPABASE_URL and SUPABASE_SERVICE_KEY.
// Local / fallback: a JSON file in DATA_DIR (Render's disk is wiped on each deploy, so use Supabase live).
const fs = require('node:fs');
const path = require('node:path');
const crypto = require('node:crypto');

class FileStore {
  constructor(dir) {
    this.file = path.join(dir, 'lti-site-data.json');
    fs.mkdirSync(dir, { recursive: true });
    if (!fs.existsSync(this.file)) this._save({ reviews: [], invites: [], inquiries: [] });
    this.kind = 'file';
  }
  _load() { return JSON.parse(fs.readFileSync(this.file, 'utf8')); }
  _save(d) { fs.writeFileSync(this.file + '.tmp', JSON.stringify(d, null, 2)); fs.renameSync(this.file + '.tmp', this.file); }
  async listReviews(status) {
    const rows = this._load().reviews.filter((r) => !status || r.status === status);
    return rows.sort((a, b) => b.created_at.localeCompare(a.created_at));
  }
  async inviteUsed(nonce) { return this._load().reviews.some((r) => r.invite_nonce === nonce); }
  async createReview(r) {
    const d = this._load();
    if (d.reviews.some((x) => x.invite_nonce === r.invite_nonce)) { const e = new Error('used'); e.code = 'USED'; throw e; }
    const row = { id: crypto.randomUUID(), created_at: new Date().toISOString(), ...r };
    d.reviews.push(row); this._save(d); return row;
  }
  async setReviewStatus(id, status) {
    const d = this._load(); const r = d.reviews.find((x) => x.id === id);
    if (r) { r.status = status; this._save(d); }
    return r || null;
  }
  async logInvite(row) { const d = this._load(); d.invites.push({ id: crypto.randomUUID(), created_at: new Date().toISOString(), ...row }); this._save(d); }
  async listInvites() { return this._load().invites.sort((a, b) => b.created_at.localeCompare(a.created_at)).slice(0, 100); }
  async logInquiry(row) { const d = this._load(); d.inquiries.push({ id: crypto.randomUUID(), created_at: new Date().toISOString(), ...row }); this._save(d); }
  async listInquiries() { return this._load().inquiries.sort((a, b) => b.created_at.localeCompare(a.created_at)).slice(0, 200); }
}

class SupabaseStore {
  constructor(url, key) { this.url = url.replace(/\/$/, '') + '/rest/v1'; this.key = key; this.kind = 'supabase'; }
  async _req(method, pathq, body, extra = {}) {
    const res = await fetch(`${this.url}/${pathq}`, {
      method,
      headers: { apikey: this.key, Authorization: `Bearer ${this.key}`, 'Content-Type': 'application/json', Prefer: 'return=representation', ...extra },
      body: body ? JSON.stringify(body) : undefined,
    });
    const text = await res.text();
    if (!res.ok) { const e = new Error(`Supabase ${res.status}: ${text.slice(0, 200)}`); if (res.status === 409) e.code = 'USED'; throw e; }
    return text ? JSON.parse(text) : null;
  }
  async listReviews(status) { return this._req('GET', `site_reviews?select=*&order=created_at.desc${status ? `&status=eq.${encodeURIComponent(status)}` : ''}`); }
  async inviteUsed(nonce) { const r = await this._req('GET', `site_reviews?select=id&invite_nonce=eq.${encodeURIComponent(nonce)}`); return r.length > 0; }
  async createReview(r) { const rows = await this._req('POST', 'site_reviews', r); return rows[0]; }
  async setReviewStatus(id, status) { const rows = await this._req('PATCH', `site_reviews?id=eq.${encodeURIComponent(id)}`, { status }); return rows[0] || null; }
  async logInvite(row) { await this._req('POST', 'site_review_invites', row); }
  async listInvites() { return this._req('GET', 'site_review_invites?select=*&order=created_at.desc&limit=100'); }
  async logInquiry(row) { await this._req('POST', 'site_inquiries', row); }
  async listInquiries() { return this._req('GET', 'site_inquiries?select=*&order=created_at.desc&limit=200'); }
}

function createStore(env = process.env) {
  if (env.SUPABASE_URL && env.SUPABASE_SERVICE_KEY) return new SupabaseStore(env.SUPABASE_URL, env.SUPABASE_SERVICE_KEY);
  return new FileStore(env.DATA_DIR || path.join(__dirname, '..', 'data'));
}

module.exports = { createStore, FileStore };
