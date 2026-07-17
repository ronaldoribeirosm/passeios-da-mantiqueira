/* ================================================================
   COOKIES.JS — Política de Cookies page
   Features: reading progress, TOC highlight, preferences API,
             accept/reject all, save with feedback
   ================================================================ */

const CK = (() => {
  const PREFS_KEY    = 'pm_cookie_prefs';
  const CONSENT_KEY  = 'pm_cookie_consent';
  const API_BASE     = '/api';
  const DEFAULTS     = { performance: true, functionality: true, marketing: false };

  /* ── Helpers ─────────────────────────────────────────────── */
  function getToken() {
    return localStorage.getItem('passeios-da-serra-token') || null;
  }

  function loadStoredPrefs() {
    try { return JSON.parse(localStorage.getItem(PREFS_KEY)) || {}; }
    catch { return {}; }
  }

  /* ── Reading progress bar ────────────────────────────────── */
  function initProgress() {
    const bar     = document.getElementById('readingProgress');
    const article = document.getElementById('ckArticle');
    if (!bar || !article) return;

    window.addEventListener('scroll', () => {
      const { top, height } = article.getBoundingClientRect();
      const ratio = Math.max(0, Math.min(1, -top / (height - window.innerHeight)));
      bar.style.width = (ratio * 100) + '%';
    }, { passive: true });
  }

  /* ── Back to top ─────────────────────────────────────────── */
  function initBackToTop() {
    const btn = document.getElementById('backToTop');
    if (!btn) return;
    window.addEventListener('scroll', () => {
      btn.classList.toggle('visible', window.scrollY > 420);
    }, { passive: true });
    btn.addEventListener('click', () => window.scrollTo({ top: 0, behavior: 'smooth' }));
  }

  /* ── TOC navigation + active highlight ──────────────────── */
  function initToc() {
    const links    = Array.from(document.querySelectorAll('.ck-toc__link'));
    const sections = Array.from(document.querySelectorAll('.ck-section'));
    if (!links.length) return;

    links.forEach(link => {
      link.addEventListener('click', e => {
        e.preventDefault();
        const id = link.getAttribute('href').slice(1);
        const el = document.getElementById(id);
        if (!el) return;
        const y = el.getBoundingClientRect().top + window.scrollY - 84;
        window.scrollTo({ top: y, behavior: 'smooth' });
        history.pushState(null, null, '#' + id);
      });
    });

    const highlight = () => {
      const offset = window.scrollY + 150;
      let active = '';
      sections.forEach(s => { if (s.offsetTop <= offset) active = s.id; });
      links.forEach(l => l.classList.toggle('active', l.getAttribute('href') === '#' + active));
    };

    window.addEventListener('scroll', highlight, { passive: true });
    highlight();
  }

  /* ── Apply prefs to toggles ──────────────────────────────── */
  function applyPrefs(prefs) {
    const merged = { ...DEFAULTS, ...prefs };
    document.querySelectorAll('.ck-toggle__input[data-cookie-type]').forEach(el => {
      el.checked = !!merged[el.dataset.cookieType];
    });
  }

  /* ── Read current toggle state ───────────────────────────── */
  function readToggles() {
    const prefs = {};
    document.querySelectorAll('.ck-toggle__input[data-cookie-type]').forEach(el => {
      prefs[el.dataset.cookieType] = el.checked;
    });
    return prefs;
  }

  /* ── Persist preferences ─────────────────────────────────── */
  async function persistPrefs(prefs) {
    /* Always write localStorage */
    localStorage.setItem(PREFS_KEY, JSON.stringify(prefs));
    localStorage.setItem(CONSENT_KEY, prefs.marketing ? 'accepted' : 'rejected');

    /* If logged in → register marketing consent in the backend */
    const token = getToken();
    if (!token) return;

    try {
      await fetch(`${API_BASE}/consentimento`, {
        method:  'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify({
          tipo_consentimento: 'COMUNICACOES_MARKETING',
          status:             prefs.marketing,
          versao:             '1.0',
        }),
      });
    } catch {
      /* localStorage already saved — silent fail is fine */
    }
  }

  /* ── Accept / Reject all ─────────────────────────────────── */
  function initBulkActions() {
    document.getElementById('ckAcceptAll')?.addEventListener('click', () => {
      document.querySelectorAll('.ck-toggle__input[data-cookie-type]').forEach(el => {
        el.checked = true;
      });
    });
    document.getElementById('ckRejectAll')?.addEventListener('click', () => {
      document.querySelectorAll('.ck-toggle__input[data-cookie-type]').forEach(el => {
        el.checked = false;
      });
    });
  }

  /* ── Save button ─────────────────────────────────────────── */
  function initSaveButton() {
    const btn  = document.getElementById('ckSaveBtn');
    const note = document.getElementById('ckSaveNote');
    if (!btn) return;

    btn.addEventListener('click', async () => {
      btn.setAttribute('data-state', 'loading');
      btn.disabled = true;

      const prefs = readToggles();
      await persistPrefs(prefs);

      /* Simulate a brief async delay for perceived feedback */
      await new Promise(r => setTimeout(r, 550));

      btn.setAttribute('data-state', 'ok');
      if (note) note.textContent = 'Suas preferências foram salvas com sucesso.';

      setTimeout(() => {
        btn.removeAttribute('data-state');
        btn.disabled = false;
        if (note) note.textContent = '';
      }, 2800);
    });
  }

  /* ── Init ────────────────────────────────────────────────── */
  function init() {
    initProgress();
    initBackToTop();
    initToc();
    applyPrefs(loadStoredPrefs());
    initBulkActions();
    initSaveButton();
  }

  return { init };
})();

document.addEventListener('DOMContentLoaded', CK.init);
