/* sobre.js v1 — Passeios da Mantiqueira */
(function () {
  'use strict';

  const API_BASE = '/api';

  /* ── Ken Burns hero image ─────────────────────────────────────── */
  const heroImg = document.getElementById('sbHeroImg');
  if (heroImg) {
    if (heroImg.complete) heroImg.classList.add('loaded');
    else heroImg.addEventListener('load', () => heroImg.classList.add('loaded'));
  }

  /* ── Smooth scroll for hero arrow ────────────────────────────── */
  document.querySelectorAll('a[href^="#"]').forEach(a => {
    a.addEventListener('click', e => {
      const target = document.querySelector(a.getAttribute('href'));
      if (!target) return;
      e.preventDefault();
      target.scrollIntoView({ behavior: 'smooth', block: 'start' });
    });
  });

  /* ── Counter animation ───────────────────────────────────────── */
  function animateCounter(el, target, duration) {
    const start = performance.now();
    const startVal = 0;
    function step(now) {
      const p = Math.min((now - start) / duration, 1);
      const ease = 1 - Math.pow(1 - p, 3);
      el.textContent = Math.round(startVal + (target - startVal) * ease);
      if (p < 1) requestAnimationFrame(step);
      else el.textContent = target;
    }
    requestAnimationFrame(step);
  }

  /* ── Fetch stats ──────────────────────────────────────────────── */
  async function loadStats() {
    try {
      const res = await fetch(API_BASE + '/stats/public');
      if (!res.ok) return;
      const data = await res.json();
      if (data.passeios != null) {
        const el = document.getElementById('sbStatPasseios');
        if (el) { el.dataset.target = data.passeios; animateCounter(el, data.passeios, 1400); }
      }
      if (data.guias != null) {
        const el = document.getElementById('sbStatGuias');
        if (el) { el.dataset.target = data.guias; animateCounter(el, data.guias, 1600); }
      }
      if (data.avaliacoes != null) {
        const el = document.getElementById('sbStatAvaliacoes');
        if (el) { el.dataset.target = data.avaliacoes; animateCounter(el, data.avaliacoes, 1800); }
      }
    } catch (_) {}
  }

  /* ── Build star string ───────────────────────────────────────── */
  function starsHTML(nota) {
    const full = Math.min(5, Math.max(0, Math.round(nota)));
    return Array.from({ length: 5 }, (_, i) =>
      `<i class="fa${i < full ? 's' : 'r'} fa-star" aria-hidden="true"></i>`
    ).join('');
  }

  /* ── Fetch testimonials ──────────────────────────────────────── */
  async function loadTestimonials() {
    const grid = document.getElementById('sbTestimonialsGrid');
    if (!grid) return;

    try {
      const res = await fetch(API_BASE + '/avaliacoes/destaque');
      if (!res.ok) throw new Error('api error');
      const list = await res.json();
      if (!list || !list.length) throw new Error('empty');

      grid.innerHTML = '';
      const max = Math.min(list.length, 6);
      for (let i = 0; i < max; i++) {
        const r = list[i];
        const nome = r.usuario?.nome_completo || 'Viajante';
        const inicial = nome.charAt(0).toUpperCase();
        const avatarUrl = r.usuario?.avatar_url;
        const passeioTitulo = r.passeio?.titulo || '';
        const titulo = r.titulo || '';
        const comentario = r.comentario || '';

        const avatarContent = avatarUrl
          ? `<img src="${avatarUrl}" alt="Avatar de ${nome}" loading="lazy">`
          : inicial;

        const card = document.createElement('article');
        card.className = 'sb-testimonial-card sb-animate';
        card.dataset.delay = String((i % 3) + 1);
        card.innerHTML = `
          <div class="sb-testimonial-stars" aria-label="Nota ${r.nota} de 5 estrelas">
            ${starsHTML(r.nota)}
          </div>
          ${titulo ? `<h3 class="sb-testimonial-title">${escHtml(titulo)}</h3>` : ''}
          <p class="sb-testimonial-text">${escHtml(comentario)}</p>
          <footer class="sb-testimonial-footer">
            <div class="sb-testimonial-avatar" aria-hidden="true">${avatarContent}</div>
            <div>
              <p class="sb-testimonial-name">${escHtml(nome)}</p>
              ${passeioTitulo ? `<p class="sb-testimonial-passeio">${escHtml(passeioTitulo)}</p>` : ''}
            </div>
          </footer>`;
        grid.appendChild(card);
      }

      observeAnimations();
    } catch (_) {
      grid.innerHTML = `
        <p style="grid-column:1/-1;text-align:center;font-family:var(--sb-font-body);
           font-style:italic;color:var(--sb-muted);padding:2rem 0;">
          Carregando depoimentos…
        </p>`;
    }
  }

  function escHtml(str) {
    return String(str)
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;');
  }

  /* ── IntersectionObserver — scroll reveal ─────────────────────── */
  function observeAnimations() {
    if (!('IntersectionObserver' in window)) {
      document.querySelectorAll('.sb-animate').forEach(el => el.classList.add('visible'));
      return;
    }
    const io = new IntersectionObserver((entries) => {
      entries.forEach(entry => {
        if (entry.isIntersecting) {
          entry.target.classList.add('visible');
          io.unobserve(entry.target);
        }
      });
    }, { threshold: 0.12 });

    document.querySelectorAll('.sb-animate').forEach(el => io.observe(el));
  }

  /* ── Init ─────────────────────────────────────────────────────── */
  loadStats();
  loadTestimonials();
  observeAnimations();

})();
