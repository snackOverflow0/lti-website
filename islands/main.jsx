// Mounts React islands into the server-rendered page.
// Each island is a <div data-island="Name" data-props='{...}'> whose children are the no-JS fallback.
// Islands load in their own chunks; heavy ones wait until they scroll near the viewport.
import { createRoot } from 'react-dom/client';

const registry = {
  HeroTitle: () => import('./HeroTitle.jsx'),
  PortsRibbon: () => import('./PortsRibbon.jsx'),
  Spotlight: () => import('./Spotlight.jsx'),
  RiverWaves: () => import('./RiverWaves.jsx'),
};

async function mount(el) {
  const load = registry[el.dataset.island];
  if (!load || el.dataset.mounted) return;
  el.dataset.mounted = '1';
  let props = {};
  try { props = JSON.parse(el.dataset.props || '{}'); } catch { /* keep defaults */ }
  try {
    const { default: Island } = await load();
    createRoot(el).render(<Island {...props} />);
    el.classList.add('is-hydrated');
  } catch (err) {
    console.error('[islands]', el.dataset.island, err);
    el.classList.add('is-failed'); // fallback markup stays visible
  }
}

const lazy = new IntersectionObserver((entries) => {
  for (const e of entries) if (e.isIntersecting) { lazy.unobserve(e.target); mount(e.target); }
}, { rootMargin: '300px 0px' });

for (const el of document.querySelectorAll('[data-island]')) {
  if (el.dataset.lazy === 'true') lazy.observe(el); else mount(el);
}

// Invoker commands (commandfor/command) for the mobile menu: polyfill only where missing.
if (!('commandForElement' in HTMLButtonElement.prototype)) {
  import('invokers-polyfill');
}
