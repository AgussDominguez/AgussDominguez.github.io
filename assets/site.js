// site.js — portafolio: toggle claro/oscuro, selector de idioma
// y el botón "Copiar para IA".
// Sin dependencias, sin cookies, sin requests. El modo inicial lo fija un
// script inline en <head> (antes del paint); acá solo se cambia y se guarda.
(function () {
  'use strict';
  var KEY = 'portafolio-mode';
  var root = document.documentElement;
  var media = window.matchMedia ? window.matchMedia('(prefers-color-scheme: dark)') : null;

  function stored() {
    try {
      var m = localStorage.getItem(KEY);
      return m === 'light' || m === 'dark' ? m : null;
    } catch (e) {
      return null;
    }
  }
  function current() {
    return root.getAttribute('data-mode') === 'dark' ? 'dark' : 'light';
  }
  function sync() {
    var dark = current() === 'dark';
    var buttons = document.querySelectorAll('[data-mode-toggle]');
    for (var i = 0; i < buttons.length; i++) buttons[i].setAttribute('aria-pressed', dark ? 'true' : 'false');
  }
  function set(mode, persist) {
    root.setAttribute('data-mode', mode);
    if (persist) {
      try {
        localStorage.setItem(KEY, mode);
      } catch (e) {}
    }
    sync();
  }

  if (!root.getAttribute('data-mode')) set(media && media.matches ? 'dark' : 'light', false);
  sync();

  // "Copiar para IA": copia el perfil en markdown embebido en la página (sin requests).
  function aiProfile() {
    var el = document.getElementById('ai-profile');
    if (!el) return '';
    return el.textContent.replace(/<\\\/(script)/gi, '</$1').replace(/<\\!--/g, '<!--').trim() + '\n';
  }
  function copyFallback(text) {
    var ta = document.createElement('textarea');
    ta.value = text;
    ta.setAttribute('readonly', '');
    ta.style.position = 'fixed';
    ta.style.top = '0';
    ta.style.left = '0';
    ta.style.opacity = '0';
    document.body.appendChild(ta);
    ta.select();
    var ok = false;
    try {
      ok = document.execCommand('copy');
    } catch (e) {}
    document.body.removeChild(ta);
    return ok;
  }
  function copied(btn) {
    var label = btn.querySelector('[data-copy-ai-label]');
    var status = btn.parentNode.querySelector('[data-copy-ai-status]');
    if (!label) return;
    if (!btn.getAttribute('data-label')) btn.setAttribute('data-label', label.textContent);
    label.textContent = btn.getAttribute('data-copied');
    btn.classList.add('is-copied');
    if (status) status.textContent = btn.getAttribute('data-copied');
    clearTimeout(btn._copyTimer);
    btn._copyTimer = setTimeout(function () {
      label.textContent = btn.getAttribute('data-label');
      btn.classList.remove('is-copied');
      if (status) status.textContent = '';
    }, 2000);
  }
  function copyAi(btn) {
    var text = aiProfile();
    if (!text) return;
    var done = function () { copied(btn); };
    var fallback = function () { if (copyFallback(text)) done(); };
    if (navigator.clipboard && navigator.clipboard.writeText && window.isSecureContext) {
      navigator.clipboard.writeText(text).then(done, fallback);
    } else fallback();
  }

  document.addEventListener('click', function (ev) {
    var btn = ev.target.closest && ev.target.closest('[data-mode-toggle]');
    if (btn) {
      set(current() === 'dark' ? 'light' : 'dark', true);
      return;
    }
    var ai = ev.target.closest && ev.target.closest('[data-copy-ai]');
    if (ai) {
      copyAi(ai);
      return;
    }
    // Selector de idioma: conserva la sección (#ancla) al cambiar de idioma.
    var link = ev.target.closest && ev.target.closest('a.lang__link');
    if (link && location.hash && !link.hasAttribute('aria-current')) link.setAttribute('href', link.getAttribute('href').split('#')[0] + location.hash);
  });

  // Si la persona nunca eligió, sigue al sistema.
  if (media) {
    var onChange = function (e) {
      if (!stored()) set(e.matches ? 'dark' : 'light', false);
    };
    if (media.addEventListener) media.addEventListener('change', onChange);
    else if (media.addListener) media.addListener(onChange);
  }
})();

// Project media viewer: the video plays once when visible; tabs switch to screenshots or replay.
document.querySelectorAll('[data-viewer]').forEach((viewer) => {
  const slides = [...viewer.querySelector('.viewer__stage').children];
  const tabs = [...viewer.querySelectorAll('.viewer__tab')];
  const video = viewer.querySelector('video');
  const calm = matchMedia('(prefers-reduced-motion: reduce)').matches;
  let seen = false;
  tabs.forEach((tab, i) => tab.addEventListener('click', () => {
    slides.forEach((s, n) => { s.hidden = n !== i; });
    tabs.forEach((t, n) => t.setAttribute('aria-pressed', String(n === i)));
    if (!video) return;
    if (slides[i] === video) { video.currentTime = 0; video.play().catch(() => {}); } else video.pause();
  }));
  if (!video || calm || !('IntersectionObserver' in window)) return;
  new IntersectionObserver(([e]) => {
    if (video.hidden) return;
    if (!e.isIntersecting) video.pause();
    else if (!seen) { seen = true; video.play().catch(() => {}); }
    else if (!video.ended) video.play().catch(() => {});
  }, { threshold: 0.5 }).observe(viewer);
});

// Recommendations carousel: arrows plus "read more" for long quotes. Quotes stay verbatim.
document.querySelectorAll('.quotes').forEach((track) => {
  const es = document.documentElement.lang.startsWith('es');
  const cards = [...track.children];
  cards.forEach((card) => {
    const text = card.querySelector('.quote__text');
    if (!text || text.textContent.trim().length < 320) return;
    card.classList.add('is-clamped');
    const more = document.createElement('button');
    more.type = 'button';
    more.className = 'quote__more';
    const label = () => { const c = card.classList.contains('is-clamped'); more.textContent = c ? (es ? 'Leer más' : 'Read more') : (es ? 'Leer menos' : 'Read less'); more.setAttribute('aria-expanded', String(!c)); };
    more.addEventListener('click', () => { card.classList.toggle('is-clamped'); label(); });
    label();
    text.after(more);
  });
  const nav = document.createElement('div');
  nav.className = 'carousel__nav';
  const [prev, next] = [[-1, '←', es ? 'Anterior' : 'Previous'], [1, '→', es ? 'Siguiente' : 'Next']].map(([dir, sign, aria]) => {
    const b = document.createElement('button');
    b.type = 'button'; b.className = 'carousel__btn'; b.textContent = sign; b.setAttribute('aria-label', aria);
    b.addEventListener('click', () => track.scrollBy({ left: dir * (cards[0].offsetWidth + 20), behavior: 'smooth' }));
    nav.append(b);
    return b;
  });
  track.after(nav);
  const sync = () => { prev.disabled = track.scrollLeft < 8; next.disabled = track.scrollLeft > track.scrollWidth - track.clientWidth - 8; };
  track.addEventListener('scroll', sync, { passive: true });
  addEventListener('resize', sync);
  sync();
});

// One-time scroll reveal. Content is visible without JS and with reduced motion.
if ('IntersectionObserver' in window && !matchMedia('(prefers-reduced-motion: reduce)').matches) {
  const io = new IntersectionObserver((entries) => {
    entries.filter((e) => e.isIntersecting).forEach((e, i) => {
      const el = e.target;
      el.style.setProperty('--delay', `${Math.min(i, 5) * 50}ms`);
      el.classList.add('is-in');
      io.unobserve(el);
      el.addEventListener('transitionend', () => { el.classList.remove('reveal', 'is-in'); el.style.removeProperty('--delay'); }, { once: true });
    });
  }, { rootMargin: '0px 0px -8% 0px' });
  document.querySelectorAll('.section__head, .prose, .fact, .xp > *, .project, .stack__item, .skills__group, .edu__item, .quotes, .contact').forEach((el) => { el.classList.add('reveal'); io.observe(el); });
}
