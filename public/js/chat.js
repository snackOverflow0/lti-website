'use strict';
// Customer service chat: a bubble in the corner that opens a chat panel.
// Replies stream from /api/chat (Claude when configured, built-in answers otherwise).
// If the server can't be reached, it shows the phone number and inquiry form.
(() => {
  if (/^\/(admin|review\/)/.test(location.pathname)) return;

  const STORE = 'lti-chat';
  const PHONE = '(352) 278-1595';
  const PHONE_HREF = 'tel:+13522781595';
  const WELCOME = { role: 'assistant', content: 'Hi! I’m the LTI assistant. Ask me about our voyages, Virtuoso perks, careers, or how to reach an advisor.' };
  const OFFLINE = `I can’t connect right now. Please call us at [${PHONE}](${PHONE_HREF}) or [send an inquiry](/contact), and an advisor will reply within one business day.`;
  const QUICK = ['What river cruises do you offer?', 'What are Virtuoso perks?', 'Talk to an advisor', 'How do I become an advisor?'];
  const STAR = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 1.5l2.2 8.3 8.3 2.2-8.3 2.2-2.2 8.3-2.2-8.3L1.5 12l8.3-2.2z" fill="currentColor"/></svg>';
  const ICON_CHAT = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M4 5.5A2.5 2.5 0 0 1 6.5 3h11A2.5 2.5 0 0 1 20 5.5v8a2.5 2.5 0 0 1-2.5 2.5H10l-4.5 4v-4h0A2.5 2.5 0 0 1 4 13.5z" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linejoin="round"/></svg>';
  const ICON_X = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M6 6l12 12M18 6L6 18" stroke="currentColor" stroke-width="1.8" stroke-linecap="round"/></svg>';
  const ICON_UP = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 19V5M6 11l6-6 6 6" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"/></svg>';
  const ICON_RESET = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M4 12a8 8 0 1 0 2.4-5.7M4 4v4h4" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"/></svg>';

  const load = () => { try { return JSON.parse(sessionStorage.getItem(STORE)) || null; } catch { return null; } };
  const saved = load() || {};
  let messages = Array.isArray(saved.messages) && saved.messages.length ? saved.messages.filter((m) => m && m.content) : [WELCOME];
  if (!messages.length) messages = [WELCOME];
  let busy = false;
  const save = (open) => { try { sessionStorage.setItem(STORE, JSON.stringify({ messages: messages.slice(-30), open })); } catch { /* private mode */ } };

  // ---------- Markup ----------
  const root = document.createElement('div');
  root.className = 'chat';
  root.innerHTML = `
    <section class="chat__panel" id="chat-panel" role="dialog" aria-label="Chat with Luxury Travel Institute" hidden>
      <header class="chat__head">
        <span class="chat__avatar">${STAR}</span>
        <div class="chat__who"><p class="chat__name">Luxury Travel Institute</p><p class="chat__status">Ask about voyages, perks or careers</p></div>
        <button type="button" class="chat__icon" data-reset aria-label="Start over" title="Start over">${ICON_RESET}</button>
        <button type="button" class="chat__icon" data-close aria-label="Close chat">${ICON_X}</button>
      </header>
      <div class="chat__log" aria-live="polite"></div>
      <form class="chat__form">
        <div class="chat__field">
          <textarea rows="1" maxlength="800" placeholder="Ask a question…" aria-label="Your message"></textarea>
          <button type="submit" class="chat__send" aria-label="Send" disabled>${ICON_UP}</button>
        </div>
        <p class="chat__note">AI answers can be wrong. For dates and fares, <a href="/contact">ask an advisor</a>.</p>
      </form>
    </section>
    <button type="button" class="chat__nudge" hidden><strong>Questions about a voyage?</strong><span>Ask us here</span></button>
    <button type="button" class="chat__bubble" aria-controls="chat-panel" aria-expanded="false" aria-label="Open chat">${ICON_CHAT}</button>`;
  document.body.append(root);
  document.body.classList.add('has-chat');

  const panel = root.querySelector('.chat__panel');
  const log = root.querySelector('.chat__log');
  const form = root.querySelector('.chat__form');
  const input = form.querySelector('textarea');
  const sendBtn = form.querySelector('.chat__send');
  const bubble = root.querySelector('.chat__bubble');
  const nudge = root.querySelector('.chat__nudge');

  // ---------- Rendering (links, **bold** and "- " lists, built as DOM, never as HTML) ----------
  const safeHref = (h) => /^(\/(?!\/)|https:\/\/|tel:|mailto:|#)/.test(h);
  function inline(parent, text) {
    for (const part of text.split(/(\[[^\]]+\]\([^)\s]+\)|\*\*[^*]+\*\*)/g)) {
      if (!part) continue;
      const link = part.match(/^\[([^\]]+)\]\(([^)\s]+)\)$/);
      const bold = part.match(/^\*\*([^*]+)\*\*$/);
      if (link && safeHref(link[2])) {
        const a = document.createElement('a');
        a.href = link[2]; a.textContent = link[1];
        if (link[2].startsWith('https://')) { a.target = '_blank'; a.rel = 'noopener'; }
        parent.append(a);
      } else if (bold) {
        const b = document.createElement('strong'); b.textContent = bold[1]; parent.append(b);
      } else parent.append(link ? link[1] : part);
    }
  }
  function rich(el, text) {
    el.replaceChildren();
    for (const block of text.trim().split(/\n{2,}/)) {
      const lines = block.split('\n');
      if (lines.every((l) => /^\s*[-•]\s+/.test(l))) {
        const ul = document.createElement('ul');
        for (const l of lines) { const li = document.createElement('li'); inline(li, l.replace(/^\s*[-•]\s+/, '')); ul.append(li); }
        el.append(ul);
      } else {
        const p = document.createElement('p');
        lines.forEach((l, i) => { if (i) p.append(document.createElement('br')); inline(p, l); });
        el.append(p);
      }
    }
  }
  function bubbleFor(m) {
    const row = document.createElement('div');
    row.className = `chat__msg chat__msg--${m.role}`;
    const b = document.createElement('div');
    b.className = 'chat__text';
    if (m.role === 'user') b.textContent = m.content;
    else if (m.content) rich(b, m.content);
    else b.innerHTML = '<span class="chat__typing" aria-label="Typing"><i></i><i></i><i></i></span>';
    row.append(b);
    return row;
  }
  function render() {
    log.replaceChildren(...messages.map(bubbleFor));
    if (messages.length <= 1) {
      const quick = document.createElement('div');
      quick.className = 'chat__quick';
      for (const q of QUICK) {
        const btn = document.createElement('button');
        btn.type = 'button'; btn.textContent = q;
        btn.addEventListener('click', () => send(q));
        quick.append(btn);
      }
      log.append(quick);
    }
    log.scrollTop = log.scrollHeight;
  }
  function updateLast(text) {
    messages[messages.length - 1].content = text;
    const last = log.lastElementChild && log.lastElementChild.querySelector('.chat__text');
    if (last) { if (text) rich(last, text); log.scrollTop = log.scrollHeight; }
  }

  // ---------- Open / close ----------
  function setOpen(open, focus = true) {
    panel.hidden = !open;
    root.classList.toggle('is-open', open);
    bubble.setAttribute('aria-expanded', String(open));
    bubble.setAttribute('aria-label', open ? 'Close chat' : 'Open chat');
    bubble.innerHTML = open ? ICON_X : ICON_CHAT;
    nudge.hidden = true;
    save(open);
    if (open) { render(); if (focus) setTimeout(() => input.focus(), 60); }
    else if (focus) bubble.focus();
  }
  bubble.addEventListener('click', () => setOpen(panel.hidden));
  nudge.addEventListener('click', () => setOpen(true));
  root.querySelector('[data-close]').addEventListener('click', () => setOpen(false));
  root.querySelector('[data-reset]').addEventListener('click', () => { if (!busy) { messages = [WELCOME]; save(true); render(); input.focus(); } });
  document.addEventListener('keydown', (e) => { if (e.key === 'Escape' && !panel.hidden) setOpen(false); });
  // Links inside the chat move to another page: keep the panel open there, closed on phones.
  log.addEventListener('click', (e) => { if (e.target.closest('a[href^="/"]')) save(!matchMedia('(max-width: 600px)').matches); });

  if (saved.open) setOpen(true, false);
  else if (!sessionStorage.getItem(`${STORE}-nudged`)) {
    setTimeout(() => { if (panel.hidden) { nudge.hidden = false; try { sessionStorage.setItem(`${STORE}-nudged`, '1'); } catch { /* ignore */ } } }, 6000);
  }

  // ---------- Sending ----------
  input.addEventListener('input', () => { sendBtn.disabled = !input.value.trim() || busy; });
  input.addEventListener('keydown', (e) => { if (e.key === 'Enter' && !e.shiftKey) { e.preventDefault(); send(input.value); } });
  form.addEventListener('submit', (e) => { e.preventDefault(); send(input.value); });

  async function send(text) {
    const content = String(text).trim().slice(0, 800);
    if (!content || busy) return;
    busy = true; input.value = ''; sendBtn.disabled = true;
    const history = messages.filter((m) => m !== WELCOME && m.content !== WELCOME.content).concat({ role: 'user', content });
    messages.push({ role: 'user', content }, { role: 'assistant', content: '' });
    render();
    let acc = '';
    try {
      const res = await fetch('/api/chat', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ messages: history }),
        signal: AbortSignal.timeout ? AbortSignal.timeout(60000) : undefined,
      });
      if (!res.body || !(res.headers.get('content-type') || '').startsWith('text/plain') || (!res.ok && res.status !== 429)) throw new Error('offline');
      const reader = res.body.getReader();
      const decoder = new TextDecoder();
      for (;;) {
        const { done, value } = await reader.read();
        if (done) break;
        acc += decoder.decode(value, { stream: true });
        updateLast(acc);
      }
      if (!acc.trim()) throw new Error('empty');
    } catch {
      if (!acc.trim()) updateLast(OFFLINE);
    } finally {
      busy = false;
      sendBtn.disabled = !input.value.trim();
      save(true);
    }
  }
})();
