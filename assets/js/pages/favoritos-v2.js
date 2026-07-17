/* ================================================================
   FAVORITOS-V2.JS — Meus Favoritos
   Passeios da Mantiqueira
   ================================================================ */
(function () {
  'use strict';

  const API = '';
  const PER_PAGE = 12;

  let state = {
    page: 1,
    sortBy: 'recent',
    categoria: '',
    total: 0,
    catsRendered: false,
  };

  let dom = {};

  /* ── Init ──────────────────────────────────────────────────── */
  function init() {
    dom.skeleton   = document.getElementById('fvSkeleton');
    dom.grid       = document.getElementById('fvGrid');
    dom.empty      = document.getElementById('fvEmpty');
    dom.pagination = document.getElementById('fvPagination');
    dom.count      = document.getElementById('fvCount');
    dom.sort       = document.getElementById('fvSort');
    dom.cats       = document.getElementById('fvCats');
    dom.controls   = document.getElementById('fvControls');
    dom.backTop    = document.getElementById('fvBackTop');

    if (dom.sort) {
      dom.sort.addEventListener('change', () => {
        state.sortBy = dom.sort.value;
        state.page   = 1;
        load();
      });
    }

    if (dom.backTop) {
      window.addEventListener('scroll', () => {
        dom.backTop.classList.toggle('visible', window.scrollY > 300);
      }, { passive: true });
      dom.backTop.addEventListener('click', () => {
        window.scrollTo({ top: 0, behavior: 'smooth' });
      });
    }

    load();

    // Cross-tab heartbeat: pesquisa.html favorito changes update hero count in real-time
    if (typeof BroadcastChannel !== "undefined") {
      const favCh = new BroadcastChannel("passeios-favs");
      favCh.addEventListener("message", ({ data }) => {
        if (data?.type !== "fav-change") return;
        state.total = data.total;
        if (dom.count) dom.count.textContent = data.total;
        // Reload list if a card was removed (it may be visible in the current page)
        if (!data.favorited) { state.page = 1; load(); }
      });
    }
  }

  /* ── Load ──────────────────────────────────────────────────── */
  async function load() {
    showSkeleton();

    const params = new URLSearchParams({ page: state.page, sortBy: state.sortBy });
    if (state.categoria) params.set('categoria', state.categoria);

    try {
      const res = await fetch(`${API}/api/favoritos/passeios?${params}`, {
        headers: { Authorization: `Bearer ${getToken()}` },
      });
      if (!res.ok) {
        if (res.status === 401) { window.location.href = 'login.html'; return; }
        throw new Error(res.status);
      }

      const data = await res.json();
      state.total = data.total || 0;

      if (dom.count) dom.count.textContent = state.total;

      hideSkeleton();

      /* No favorites at all (no filter active) */
      if (state.total === 0 && state.page === 1 && !state.categoria) {
        showEmpty('full');
        if (dom.controls) dom.controls.style.display = 'none';
        return;
      }

      if (dom.controls) dom.controls.style.display = '';

      /* Render category pills once */
      if (!state.catsRendered && data.categorias?.length) {
        renderCats(data.categorias);
        state.catsRendered = true;
      }

      /* Render cards */
      renderCards(data.passeios || [], data.total);
      renderPagination(data.page, data.pages);

    } catch (e) {
      hideSkeleton();
      toast('Erro ao carregar favoritos. Tente novamente.', 'error');
    }
  }

  /* ── Visibility helpers ─────────────────────────────────────── */
  function showSkeleton() {
    if (dom.skeleton)   dom.skeleton.style.display   = 'grid';
    if (dom.grid)       { dom.grid.innerHTML = ''; dom.grid.style.display = 'none'; }
    if (dom.empty)      dom.empty.setAttribute('hidden', '');
    if (dom.pagination) dom.pagination.setAttribute('hidden', '');
  }

  function hideSkeleton() {
    if (dom.skeleton) dom.skeleton.style.display = 'none';
  }

  function showEmpty(type) {
    if (dom.grid)      dom.grid.style.display = 'none';
    if (dom.pagination) dom.pagination.setAttribute('hidden', '');

    if (!dom.empty) return;
    dom.empty.removeAttribute('hidden');

    /* Filtered empty vs truly empty */
    const icon   = dom.empty.querySelector('.fv-empty__icon');
    const title  = dom.empty.querySelector('.fv-empty__title');
    const sub    = dom.empty.querySelector('.fv-empty__sub');
    const cta    = dom.empty.querySelector('.fv-empty__cta');

    if (type === 'filtered') {
      if (icon)  icon.innerHTML  = svgSearch();
      if (title) title.textContent = 'Nenhum passeio nesta categoria';
      if (sub)   sub.textContent  = 'Tente outra categoria ou explore todos os seus favoritos.';
      if (cta)   { cta.textContent = 'Ver todos os favoritos'; cta.removeAttribute('href'); cta.addEventListener('click', resetFilter, { once: true }); }
    } else {
      if (icon)  icon.innerHTML  = svgHeart();
      if (title) title.textContent = 'Nenhum favorito ainda';
      if (sub)   sub.textContent  = 'Explore nossos passeios e salve os que quiser viver em breve!';
      if (cta)   { cta.textContent = 'Explorar passeios'; cta.href = 'pesquisa.html'; }
    }
  }

  function resetFilter() {
    state.categoria = '';
    state.page = 1;
    if (dom.cats) dom.cats.querySelectorAll('.fv-cat-pill').forEach(p => {
      p.classList.toggle('active', p.dataset.value === '');
      p.setAttribute('aria-pressed', p.dataset.value === '' ? 'true' : 'false');
    });
    load();
  }

  /* ── Category Pills ─────────────────────────────────────────── */
  function renderCats(cats) {
    if (!dom.cats) return;
    dom.cats.innerHTML = '';

    const all = makeCatPill('Todos', '');
    dom.cats.appendChild(all);

    cats.forEach(cat => dom.cats.appendChild(makeCatPill(cat, cat)));

    /* Activate current */
    updateCatActive();
  }

  function makeCatPill(label, value) {
    const btn = document.createElement('button');
    btn.className  = 'fv-cat-pill';
    btn.type       = 'button';
    btn.textContent = label;
    btn.dataset.value = value;
    btn.setAttribute('role', 'radio');
    btn.setAttribute('aria-pressed', state.categoria === value ? 'true' : 'false');
    if (state.categoria === value) btn.classList.add('active');

    btn.addEventListener('click', () => {
      state.categoria = value;
      state.page      = 1;
      updateCatActive();
      load();
    });
    return btn;
  }

  function updateCatActive() {
    if (!dom.cats) return;
    dom.cats.querySelectorAll('.fv-cat-pill').forEach(p => {
      const active = p.dataset.value === state.categoria;
      p.classList.toggle('active', active);
      p.setAttribute('aria-pressed', active ? 'true' : 'false');
    });
  }

  /* ── Render Cards ───────────────────────────────────────────── */
  function renderCards(passeios, total) {
    if (!dom.grid) return;
    dom.grid.innerHTML = '';

    if (!passeios.length) {
      dom.grid.style.display = 'none';
      showEmpty(state.categoria ? 'filtered' : 'full');
      return;
    }

    dom.grid.style.display = 'grid';
    if (dom.empty) dom.empty.setAttribute('hidden', '');

    passeios.forEach((p, i) => {
      const card = buildCard(p);
      card.style.animationDelay = `${i * 45}ms`;
      dom.grid.appendChild(card);
    });
  }

  function buildCard(p) {
    const article = document.createElement('article');
    article.className = 'fv-card';
    article.setAttribute('role', 'listitem');

    const img     = resolveImage(p.imagem_principal_url);
    const stars   = buildStars(p.rating || 0);
    const price   = formatPrice(p.preco);

    article.innerHTML = `
      <div class="fv-card__img-wrap">
        <img class="fv-card__img" src="${img}" alt="${esc(p.titulo)}" loading="lazy" width="400" height="300">
        ${p.categoria?.nome ? `<span class="fv-card__badge">${esc(p.categoria.nome)}</span>` : ''}
        <button class="fv-card__remove" data-id="${p.id}" aria-label="Remover ${esc(p.titulo)} dos favoritos" type="button">
          ${svgX()}
        </button>
      </div>
      <div class="fv-card__body">
        <div class="fv-card__rating">
          <div class="fv-card__stars" aria-label="${(p.rating || 0).toFixed(1)} de 5 estrelas" aria-hidden="true">${stars}</div>
          <span class="fv-card__rating-text">
            ${p.reviews > 0 ? `${(p.rating || 0).toFixed(1)} (${p.reviews} avaliação${p.reviews > 1 ? 'ões' : ''})` : 'Sem avaliações'}
          </span>
        </div>
        <h2 class="fv-card__title">${esc(p.titulo)}</h2>
        <div class="fv-card__meta">
          ${p.localizacao_geral ? `
          <span class="fv-card__meta-item">
            ${svgPin()}
            ${esc(p.localizacao_geral)}
          </span>` : ''}
          ${p.dificuldade ? `
          <span class="fv-card__meta-item">
            ${svgTrend()}
            ${esc(p.dificuldade)}
          </span>` : ''}
          ${p.duracao_horas ? `
          <span class="fv-card__meta-item">
            ${svgClock()}
            ${p.duracao_horas}h
          </span>` : ''}
        </div>
        <div class="fv-card__footer">
          <div class="fv-card__price-block">
            <span class="fv-card__price-label">a partir de</span>
            <span class="fv-card__price">${price}</span>
          </div>
          <a href="passeio?id=${p.id}" class="fv-btn fv-btn--primary" aria-label="Ver detalhes de ${esc(p.titulo)}">
            Ver detalhes ${svgArrow()}
          </a>
        </div>
      </div>
    `;

    article.querySelector('.fv-card__remove').addEventListener('click', () => {
      removeCard(p.id, article, p.titulo);
    });

    return article;
  }

  /* ── Remove from Favorites ──────────────────────────────────── */
  async function removeCard(id, cardEl, titulo) {
    const btn = cardEl.querySelector('.fv-card__remove');
    if (btn) btn.disabled = true;

    try {
      const res = await fetch(`${API}/api/favoritos/${id}`, {
        method:  'POST',
        headers: { Authorization: `Bearer ${getToken()}` },
      });
      if (!res.ok) throw new Error();

      /* Animate out */
      Object.assign(cardEl.style, {
        transition: 'opacity .22s var(--fv-ease-out), transform .22s var(--fv-ease-out)',
        opacity:    '0',
        transform:  'scale(0.9)',
      });

      setTimeout(() => {
        cardEl.remove();
        state.total = Math.max(0, state.total - 1);
        if (dom.count) dom.count.textContent = state.total;

        /* If grid is now empty, reload to show proper empty state */
        if (dom.grid && !dom.grid.querySelector('.fv-card')) {
          if (state.total === 0) {
            if (dom.controls) dom.controls.style.display = 'none';
            showEmpty('full');
          } else {
            load();
          }
        }
      }, 230);

      toast(`"${titulo}" removido dos favoritos`, 'success');

    } catch {
      if (btn) btn.disabled = false;
      toast('Erro ao remover favorito. Tente novamente.', 'error');
    }
  }

  /* ── Pagination ─────────────────────────────────────────────── */
  function renderPagination(page, pages) {
    if (!dom.pagination) return;
    if (!pages || pages <= 1) { dom.pagination.setAttribute('hidden', ''); return; }

    dom.pagination.removeAttribute('hidden');
    dom.pagination.innerHTML = '';

    const prev = makePageBtn('‹', page - 1, page <= 1, 'Página anterior');
    dom.pagination.appendChild(prev);

    buildRange(page, pages).forEach(r => {
      if (r === '…') {
        const el = document.createElement('button');
        el.className   = 'fv-page-btn fv-page-ellipsis';
        el.textContent = '…';
        el.setAttribute('aria-hidden', 'true');
        dom.pagination.appendChild(el);
      } else {
        const btn = makePageBtn(r, r, false);
        if (r === page) { btn.classList.add('active'); btn.setAttribute('aria-current', 'page'); }
        dom.pagination.appendChild(btn);
      }
    });

    const next = makePageBtn('›', page + 1, page >= pages, 'Próxima página');
    dom.pagination.appendChild(next);
  }

  function makePageBtn(label, target, disabled, ariaLabel) {
    const btn = document.createElement('button');
    btn.type       = 'button';
    btn.className  = 'fv-page-btn';
    btn.textContent = String(label);
    if (ariaLabel) btn.setAttribute('aria-label', ariaLabel);
    if (disabled)  { btn.disabled = true; return btn; }
    btn.addEventListener('click', () => {
      state.page = target;
      load();
      window.scrollTo({ top: 0, behavior: 'smooth' });
    });
    return btn;
  }

  function buildRange(page, pages) {
    if (pages <= 7) return Array.from({ length: pages }, (_, i) => i + 1);
    if (page <= 4)  return [1, 2, 3, 4, 5, '…', pages];
    if (page >= pages - 3) return [1, '…', pages - 4, pages - 3, pages - 2, pages - 1, pages];
    return [1, '…', page - 1, page, page + 1, '…', pages];
  }

  /* ── Toast (Sonner pattern) ─────────────────────────────────── */
  function toast(msg, type = 'info') {
    const region = document.getElementById('fvToastRegion');
    if (!region) return;

    const el = document.createElement('div');
    el.className = `fv-toast fv-toast--${type}`;
    el.setAttribute('role', 'status');
    el.setAttribute('aria-live', 'polite');

    const icon = type === 'success' ? svgCheck() : type === 'error' ? svgAlert() : '';
    el.innerHTML = `${icon}<span>${esc(msg)}</span>`;

    region.appendChild(el);
    requestAnimationFrame(() => requestAnimationFrame(() => el.classList.add('fv-toast--visible')));

    setTimeout(() => {
      el.classList.remove('fv-toast--visible');
      setTimeout(() => el.remove(), 420);
    }, 3500);
  }

  /* ── Helpers ────────────────────────────────────────────────── */
  function buildStars(rating) {
    let html = '';
    for (let i = 1; i <= 5; i++) {
      const filled = i <= Math.floor(rating);
      const half   = !filled && i <= Math.ceil(rating) && (rating % 1) >= .5;
      const fill   = filled ? 'currentColor' : 'none';
      html += `<svg width="12" height="12" viewBox="0 0 24 24" fill="${fill}" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><polygon points="12 2 15.09 8.26 22 9.27 17 14.14 18.18 21.02 12 17.77 5.82 21.02 7 14.14 2 9.27 8.91 8.26 12 2"/></svg>`;
    }
    return html;
  }

  function resolveImage(path) {
    if (!path) return 'assets/images/placeholder-passeio.jpg';
    const n = path.replace(/\\/g, '/');
    if (/^https?:\/\//i.test(n)) return n;
    return `/api/${n.replace(/^\//, '')}`;
  }

  function formatPrice(p) {
    const v = parseFloat(p || 0);
    return `R$ ${v.toFixed(2).replace('.', ',').replace(/\B(?=(\d{3})+(?!\d))/g, '.')}`;
  }

  function getToken() {
    return localStorage.getItem('passeios-da-serra-token') || '';
  }

  function esc(s) {
    return String(s ?? '').replace(/[&<>"']/g, c => (
      { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]
    ));
  }

  /* ── SVG Icons ──────────────────────────────────────────────── */
  function svgX() {
    return `<svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><line x1="18" y1="6" x2="6" y2="18"/><line x1="6" y1="6" x2="18" y2="18"/></svg>`;
  }
  function svgArrow() {
    return `<svg width="11" height="11" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M5 12h14"/><path d="m12 5 7 7-7 7"/></svg>`;
  }
  function svgPin() {
    return `<svg width="11" height="11" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M21 10c0 7-9 13-9 13s-9-6-9-13a9 9 0 0 1 18 0z"/><circle cx="12" cy="10" r="3"/></svg>`;
  }
  function svgTrend() {
    return `<svg width="11" height="11" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><polyline points="23 6 13.5 15.5 8.5 10.5 1 18"/><polyline points="17 6 23 6 23 12"/></svg>`;
  }
  function svgClock() {
    return `<svg width="11" height="11" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><circle cx="12" cy="12" r="10"/><polyline points="12 6 12 12 16 14"/></svg>`;
  }
  function svgHeart() {
    return `<svg width="36" height="36" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M20.84 4.61a5.5 5.5 0 0 0-7.78 0L12 5.67l-1.06-1.06a5.5 5.5 0 0 0-7.78 7.78l1.06 1.06L12 21.23l7.78-7.78 1.06-1.06a5.5 5.5 0 0 0 0-7.78z"/></svg>`;
  }
  function svgSearch() {
    return `<svg width="36" height="36" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><circle cx="11" cy="11" r="8"/><line x1="21" y1="21" x2="16.65" y2="16.65"/></svg>`;
  }
  function svgCheck() {
    return `<svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><polyline points="20 6 9 17 4 12"/></svg>`;
  }
  function svgAlert() {
    return `<svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><circle cx="12" cy="12" r="10"/><line x1="12" y1="8" x2="12" y2="12"/><line x1="12" y1="16" x2="12.01" y2="16"/></svg>`;
  }

  /* ── Bootstrap ──────────────────────────────────────────────── */
  document.addEventListener('DOMContentLoaded', init);
})();
