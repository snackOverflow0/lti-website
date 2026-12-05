'use strict';
// Team photos: show initials if a photo can't load.
document.querySelectorAll('img[data-initials]').forEach((img) => {
  const swap = () => {
    const d = document.createElement('div');
    d.className = 'initials'; d.textContent = img.dataset.initials; d.setAttribute('aria-hidden', 'true');
    img.replaceWith(d);
  };
  if (img.complete && img.naturalWidth === 0) swap(); else img.addEventListener('error', swap, { once: true });
});

// Inquiry forms: log on our server, then send through FormSubmit to the advisor inbox
// (LTI reads that inbox and creates a lead contact). Without JS the form posts to FormSubmit directly.
document.querySelectorAll('form[data-inquiry]').forEach((form) => {
  form.addEventListener('submit', async (e) => {
    e.preventDefault();
    const status = form.querySelector('.form-status');
    const btn = form.querySelector('button[type="submit"]');
    const data = Object.fromEntries(new FormData(form));
    if (data._honey) return;
    data._subject = `Website inquiry from ${data.name}`;
    data.page = location.pathname;
    btn.disabled = true; status.className = 'form-status'; status.textContent = 'Sending…';
    let logged = false, mailed = false;
    try {
      const r = await fetch('/api/inquiries', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(data) });
      logged = r.ok;
      if (r.status === 400) { const j = await r.json(); throw new Error(j.error || 'Check your name and email.'); }
    } catch (err) { if (err.message && !err.message.includes('fetch')) { status.className = 'form-status is-error'; status.textContent = err.message; btn.disabled = false; return; } }
    try {
      const fs = { ...data }; delete fs.page;
      const r = await fetch(form.action.replace('formsubmit.co/', 'formsubmit.co/ajax/'), { method: 'POST', headers: { 'Content-Type': 'application/json', Accept: 'application/json' }, body: JSON.stringify(fs) });
      mailed = r.ok;
    } catch { /* handled below */ }
    if (logged || mailed) { location.href = '/thanks'; return; }
    status.className = 'form-status is-error';
    status.textContent = 'Your inquiry didn’t send. Check your connection and try again, or call (352) 278-1595.';
    btn.disabled = false;
  });
});

// Admin: copy review link.
document.querySelectorAll('[data-copy]').forEach((b) => b.addEventListener('click', async () => {
  try { await navigator.clipboard.writeText(b.dataset.copy); b.textContent = 'Copied'; }
  catch { const i = document.querySelector('[data-select]'); i.select(); b.textContent = 'Press Ctrl+C to copy'; }
}));
document.querySelectorAll('[data-select]').forEach((i) => i.addEventListener('focus', () => i.select()));
