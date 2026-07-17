'use strict';

(function () {
  const API = '';

  // ── Image URL resolver ──────────────────────────────────────────────────
  function resolveImg(path) {
    if (!path) return 'assets/images/BannerPasseiosDaMantiqueira.jpg';
    const p = path.replace(/\\/g, '/');
    if (/^https?:\/\//i.test(p)) return p;
    // API returns "../assets/images/..." relative to backend — strip the "../"
    return p.replace(/^\.\.\//, '');
  }

  // ── DOM refs ─────────────────────────────────────────────────────────────
  const grid          = document.getElementById('epGrid');
  const countEl       = document.getElementById('epResultsCount');
  const chipsEl       = document.getElementById('epChips');
  const sortSelect    = document.getElementById('epSortBy');
  const priceSlider   = document.getElementById('epPriceSlider');
  const priceMax      = document.getElementById('epPriceMax');
  const searchInput   = document.getElementById('epSearchInput');
  const searchForm    = document.getElementById('epSearchForm');
  const clearBtn      = document.getElementById('epClearBtn');
  const filterToggle  = document.getElementById('epFilterToggle');
  const filterPanel   = document.getElementById('epFilters');
  const filterOverlay = document.getElementById('epFiltersOverlay');
  const filterBadge   = document.getElementById('epFilterCount');
  const applyBtn      = document.getElementById('epApplyFilters');
  const catListEl     = document.getElementById('epCatList');
  const viewGridBtn   = document.getElementById('epViewGrid');
  const viewListBtn   = document.getElementById('epViewList');

  let allTours    = [];
  let catInputs   = [];
  let viewMode    = 'grid'; // 'grid' | 'list'

  const diffInputs = () => document.querySelectorAll('input[name="difficulty"]');
  const durInputs  = () => document.querySelectorAll('input[name="duration"]');
  const ratInputs  = () => document.querySelectorAll('input[name="rating"]');

  const DIFF_LABELS = { facil: 'Fácil', moderado: 'Moderado', dificil: 'Difícil' };
  const DUR_LABELS  = { curto: 'Até 2h', medio: '2h – 6h', longo: 'Mais de 6h' };

  // ── Stars HTML ──────────────────────────────────────────────────────────
  function starsHTML(rating) {
    let h = '';
    for (let i = 1; i <= 5; i++) {
      if (i <= Math.floor(rating))   h += '<i class="fas fa-star"></i>';
      else if (i === Math.ceil(rating) && rating % 1 >= 0.4)
                                     h += '<i class="fas fa-star-half-alt"></i>';
      else                           h += '<i class="far fa-star empty"></i>';
    }
    return h;
  }

  // ── Favorites ────────────────────────────────────────────────────────────
  const FAV_KEY = 'favorite_tours_ids';
  const FAV_CH  = typeof BroadcastChannel !== 'undefined' ? new BroadcastChannel('passeios-favs') : null;

  function getToken() { return localStorage.getItem('passeios-da-serra-token') || ''; }
  function getFavs()  { try { return JSON.parse(localStorage.getItem(FAV_KEY)) || []; } catch { return []; } }
  function setFavs(ids) { localStorage.setItem(FAV_KEY, JSON.stringify(ids)); }
  function isFav(id)  { return getFavs().includes(String(id)); }

  // Sync localStorage from API so heart states are accurate after login/other-tab changes
  async function syncFavsFromAPI() {
    const token = getToken();
    if (!token) return;
    try {
      const r = await fetch('/api/favoritos', { headers: { Authorization: 'Bearer ' + token } });
      if (r.ok) setFavs((await r.json()).map(String));
    } catch {}
  }

  // ── Card HTML ─────────────────────────────────────────────────────────────
  function cardHTML(tour) {
    const img     = resolveImg(tour.imagem_principal_url);
    const rating  = tour.rating || 0;
    const reviews = tour.reviews || 0;
    const dif     = tour.dificuldade || '';
    const dur     = tour.duracao_horas ? `${tour.duracao_horas}h` : '';
    const loc     = tour.localizacao_geral || '';
    const price   = parseFloat(tour.preco || 0).toFixed(2).replace('.', ',');
    const cat     = tour.categoria?.nome || '';
    const favNow  = isFav(tour.id);

    const starsRow = rating > 0
      ? `<div class="ep-stars-row">
           <div class="ep-stars" aria-label="Avaliação ${rating.toFixed(1)} de 5">${starsHTML(rating)}</div>
           <span class="ep-rating-num">${rating.toFixed(1)}</span>
           <span class="ep-review-count">(${reviews})</span>
         </div>`
      : `<div class="ep-stars-row"><span class="ep-no-rating">Sem avaliações</span></div>`;

    const diffBadge = dif
      ? `<span class="ep-badge-diff ${dif}" aria-label="Dificuldade: ${DIFF_LABELS[dif] || dif}">${DIFF_LABELS[dif] || dif}</span>`
      : '';

    const durMeta = dur
      ? `<span class="ep-meta-item"><i class="fas fa-clock" aria-hidden="true"></i>${dur}</span>` : '';

    return `
      <article class="ep-card" data-id="${tour.id}" role="listitem">
        <a href="passeio?id=${tour.id}" class="ep-card-img" tabindex="-1" aria-hidden="true">
          <img src="${img}" alt="${tour.titulo}" loading="lazy"
               onerror="this.src='assets/images/BannerPasseiosDaMantiqueira.jpg'">
          ${cat ? `<span class="ep-badge-cat">${cat}</span>` : ''}
          ${diffBadge}
          <button class="ep-fav-btn ${favNow ? 'active' : ''}" data-id="${tour.id}"
                  aria-label="${favNow ? 'Remover dos favoritos' : 'Adicionar aos favoritos'}"
                  type="button">
            <i class="${favNow ? 'fas' : 'far'} fa-heart" aria-hidden="true"></i>
          </button>
        </a>
        <div class="ep-card-body">
          <h3 class="ep-card-title">
            <a href="passeio?id=${tour.id}">${tour.titulo}</a>
          </h3>
          ${loc ? `<p class="ep-card-location"><i class="fas fa-map-marker-alt" aria-hidden="true"></i>${loc}</p>` : ''}
          ${starsRow}
          <p class="ep-card-desc">${tour.descricao_curta || ''}</p>
          <div class="ep-card-footer">
            <div class="ep-card-meta">${durMeta}</div>
            <div class="ep-card-price-cta">
              <span class="ep-price">R$ ${price}<span>/pessoa</span></span>
              <a href="passeio?id=${tour.id}" class="ep-cta-btn">
                Ver <i class="fas fa-arrow-right" aria-hidden="true"></i>
              </a>
            </div>
          </div>
        </div>
      </article>`;
  }

  // ── Skeletons ─────────────────────────────────────────────────────────────
  function showSkeletons(n = 6) {
    if (!grid) return;
    grid.innerHTML = Array.from({ length: n }, () => `
      <div class="ep-skeleton ep-card visible" aria-hidden="true">
        <div class="ep-skel-img"></div>
        <div class="ep-skel-body">
          <div class="ep-skel-line med"></div>
          <div class="ep-skel-line short"></div>
          <div class="ep-skel-line"></div>
          <div class="ep-skel-line tall"></div>
        </div>
      </div>`).join('');
  }

  // ── Render ────────────────────────────────────────────────────────────────
  function renderTours(tours) {
    if (countEl) countEl.textContent = tours.length;
    if (!grid) return;

    if (!tours.length) {
      grid.innerHTML = `
        <div class="ep-empty">
          <div class="ep-empty-icon"><i class="fas fa-binoculars" aria-hidden="true"></i></div>
          <h3>Nenhum passeio encontrado</h3>
          <p>Tente ajustar os filtros ou buscar por outro termo.</p>
          <button class="ep-empty-cta" type="button" id="epEmptyClear">
            <i class="fas fa-times" aria-hidden="true"></i> Limpar filtros
          </button>
        </div>`;
      document.getElementById('epEmptyClear')?.addEventListener('click', clearAllFilters);
      return;
    }

    grid.innerHTML = tours.map(cardHTML).join('');

    // Stagger entrance
    grid.querySelectorAll('.ep-card').forEach((card, i) => {
      setTimeout(() => card.classList.add('visible'), 30 + i * 40);
    });

    // Fav handlers
    grid.querySelectorAll('.ep-fav-btn').forEach(btn => {
      btn.addEventListener('click', async e => {
        e.preventDefault();
        e.stopPropagation();
        const id  = btn.dataset.id;
        const s   = String(id);
        const was = btn.classList.contains('active');

        const setUI = (on) => {
          btn.classList.toggle('active', on);
          btn.querySelector('i').className = on ? 'fas fa-heart' : 'far fa-heart';
          btn.setAttribute('aria-label', on ? 'Remover dos favoritos' : 'Adicionar aos favoritos');
        };

        // Optimistic update
        setUI(!was);
        setFavs(was ? getFavs().filter(x => x !== s) : [...getFavs(), s]);

        const token = getToken();
        if (!token) return;

        try {
          const r = await fetch('/api/favoritos/' + id, {
            method: 'POST',
            headers: { Authorization: 'Bearer ' + token },
          });
          if (!r.ok) throw new Error(r.status);
          const { favorited, total } = await r.json();
          FAV_CH?.postMessage({ type: 'fav-change', favorited, total });
        } catch {
          // Revert on error
          setUI(was);
          setFavs(was ? [...getFavs(), s] : getFavs().filter(x => x !== s));
        }
      });
    });
  }

  // ── Active chips ──────────────────────────────────────────────────────────
  function renderChips() {
    if (!chipsEl) return;
    const chips = [];

    const q = searchInput?.value.trim();
    if (q) chips.push({ label: `"${q}"`, remove: () => { searchInput.value = ''; applyFilters(); }});

    catInputs.filter(c => c.checked).forEach(c => {
      const label = c.dataset.label || c.value;
      chips.push({ label, remove: () => { c.checked = false; applyFilters(); }});
    });

    const diff = document.querySelector('input[name="difficulty"]:checked')?.value;
    if (diff) chips.push({
      label: DIFF_LABELS[diff] || diff,
      remove: () => { document.querySelector('input[name="difficulty"][value=""]').checked = true; applyFilters(); }
    });

    const dur = document.querySelector('input[name="duration"]:checked')?.value;
    if (dur) chips.push({
      label: DUR_LABELS[dur] || dur,
      remove: () => { document.querySelector('input[name="duration"][value=""]').checked = true; applyFilters(); }
    });

    const maxP = parseInt(priceSlider?.value || 500);
    if (maxP < 500) chips.push({
      label: `Até R$ ${maxP}`,
      remove: () => { if (priceSlider) { priceSlider.value = 500; if (priceMax) priceMax.textContent = 'R$ 500+'; } applyFilters(); }
    });

    const minR = parseFloat(document.querySelector('input[name="rating"]:checked')?.value || '0');
    if (minR > 0) chips.push({
      label: `${minR}★+`,
      remove: () => { document.querySelector('input[name="rating"][value="0"]').checked = true; applyFilters(); }
    });

    chipsEl.innerHTML = chips.map((c, i) => `
      <span class="ep-chip" data-idx="${i}">
        ${c.label}
        <button type="button" aria-label="Remover filtro: ${c.label}">
          <i class="fas fa-times" aria-hidden="true"></i>
        </button>
      </span>`).join('');

    chipsEl.querySelectorAll('.ep-chip').forEach((el, i) => {
      el.querySelector('button').addEventListener('click', chips[i].remove);
    });

    // Badge on mobile toggle button
    if (filterBadge) {
      filterBadge.textContent = chips.length;
      filterBadge.hidden = chips.length === 0;
    }
  }

  // ── Apply filters & sort ──────────────────────────────────────────────────
  function applyFilters() {
    let result = [...allTours];

    // Text search
    const q = searchInput?.value.trim().toLowerCase();
    if (q) result = result.filter(t =>
      t.titulo?.toLowerCase().includes(q) ||
      t.descricao_curta?.toLowerCase().includes(q) ||
      t.localizacao_geral?.toLowerCase().includes(q) ||
      t.categoria?.nome?.toLowerCase().includes(q)
    );

    // Category
    const cats = catInputs.filter(c => c.checked).map(c => c.value);
    if (cats.length) result = result.filter(t => cats.includes(t.categoria?.slug));

    // Difficulty
    const diff = document.querySelector('input[name="difficulty"]:checked')?.value;
    if (diff) result = result.filter(t => t.dificuldade === diff);

    // Duration
    const dur = document.querySelector('input[name="duration"]:checked')?.value;
    if (dur) result = result.filter(t => {
      const h = parseFloat(t.duracao_horas || 0);
      if (dur === 'curto')  return h <= 2;
      if (dur === 'medio')  return h > 2 && h <= 6;
      if (dur === 'longo')  return h > 6;
      return true;
    });

    // Price
    const maxP = parseInt(priceSlider?.value || 500);
    if (maxP < 500) result = result.filter(t => parseFloat(t.preco) <= maxP);

    // Rating
    const minR = parseFloat(document.querySelector('input[name="rating"]:checked')?.value || '0');
    if (minR > 0) result = result.filter(t => (t.rating || 0) >= minR);

    // Sort
    const sort = sortSelect?.value || 'relevance';
    if (sort === 'price-asc')  result.sort((a, b) => parseFloat(a.preco) - parseFloat(b.preco));
    else if (sort === 'price-desc') result.sort((a, b) => parseFloat(b.preco) - parseFloat(a.preco));
    else if (sort === 'rating') result.sort((a, b) => (b.rating || 0) - (a.rating || 0));
    else if (sort === 'newest') result.sort((a, b) => new Date(b.criado_em) - new Date(a.criado_em));
    else result.sort((a, b) => (b.rating || 0) - (a.rating || 0)); // default

    renderChips();
    renderTours(result);
  }

  // ── Clear all ─────────────────────────────────────────────────────────────
  function clearAllFilters() {
    catInputs.forEach(c => { c.checked = false; });
    const allDiff = document.querySelector('input[name="difficulty"][value=""]');
    if (allDiff) allDiff.checked = true;
    const allDur = document.querySelector('input[name="duration"][value=""]');
    if (allDur) allDur.checked = true;
    if (priceSlider) { priceSlider.value = 500; if (priceMax) priceMax.textContent = 'R$ 500+'; }
    const allRat = document.querySelector('input[name="rating"][value="0"]');
    if (allRat) allRat.checked = true;
    if (sortSelect) sortSelect.value = 'relevance';
    if (searchInput) searchInput.value = '';
    applyFilters();
  }

  // ── Build category checkboxes from API ────────────────────────────────────
  async function loadCategories() {
    try {
      const res = await fetch('/api/categorias');
      if (!res.ok) throw new Error('fail');
      const cats = await res.json();

      // Pre-selected category from URL (?categoria=slug)
      const urlCat = new URLSearchParams(window.location.search).get('categoria');

      if (!catListEl) return;
      catListEl.innerHTML = cats.map(c => `
        <label class="ep-check-label">
          <span class="ep-cat-icon"><i class="${c.icone || 'fas fa-tag'}" aria-hidden="true"></i></span>
          <span>${c.nome}</span>
          <span class="ep-cat-count">${c.total}</span>
          <input type="checkbox" name="category" value="${c.slug}"
                 data-label="${c.nome}"
                 ${urlCat === c.slug ? 'checked' : ''}>
          <span class="ep-checkmark" aria-hidden="true"></span>
        </label>`).join('');

      // Collect inputs after building
      catInputs = Array.from(document.querySelectorAll('input[name="category"]'));
      catInputs.forEach(el => el.addEventListener('change', applyFilters));

    } catch {
      // Fallback: hardcoded if API fails
      if (catListEl) catListEl.innerHTML = `
        <p style="font-size:.8rem;color:var(--ep-text-3);padding:.25rem .5rem;">
          <i class="fas fa-exclamation-circle"></i> Categorias indisponíveis
        </p>`;
    }
  }

  // ── Fetch all passeios ────────────────────────────────────────────────────
  async function fetchTours() {
    showSkeletons(6);
    try {
      const res = await fetch('/api/passeios');
      if (!res.ok) throw new Error(`Erro ${res.status}`);
      allTours = await res.json();
      applyFilters();
    } catch (err) {
      if (grid) grid.innerHTML = `
        <div class="ep-empty" style="grid-column:1/-1">
          <div class="ep-empty-icon">
            <i class="fas fa-exclamation-triangle" aria-hidden="true"></i>
          </div>
          <h3>Erro ao carregar passeios</h3>
          <p>Verifique sua conexão e tente novamente.</p>
          <button class="ep-empty-cta" type="button" onclick="location.reload()">
            <i class="fas fa-redo" aria-hidden="true"></i> Tentar novamente
          </button>
        </div>`;
    }
  }

  // ── View toggle ───────────────────────────────────────────────────────────
  function setView(mode) {
    viewMode = mode;
    grid?.classList.toggle('list-view', mode === 'list');
    viewGridBtn?.classList.toggle('active', mode === 'grid');
    viewListBtn?.classList.toggle('active', mode === 'list');
    viewGridBtn?.setAttribute('aria-pressed', String(mode === 'grid'));
    viewListBtn?.setAttribute('aria-pressed', String(mode === 'list'));
  }

  viewGridBtn?.addEventListener('click', () => setView('grid'));
  viewListBtn?.addEventListener('click', () => setView('list'));

  // ── Mobile filter panel ────────────────────────────────────────────────────
  function openFilters() {
    filterPanel?.classList.add('open');
    filterOverlay?.classList.add('active');
    document.body.classList.add('no-scroll');
    filterToggle?.setAttribute('aria-expanded', 'true');
  }
  function closeFilters() {
    filterPanel?.classList.remove('open');
    filterOverlay?.classList.remove('active');
    document.body.classList.remove('no-scroll');
    filterToggle?.setAttribute('aria-expanded', 'false');
  }

  filterToggle?.addEventListener('click', openFilters);
  filterOverlay?.addEventListener('click', closeFilters);
  applyBtn?.addEventListener('click', closeFilters);
  document.addEventListener('keydown', e => {
    if (e.key === 'Escape' && filterPanel?.classList.contains('open')) closeFilters();
  });

  // ── Event wiring ──────────────────────────────────────────────────────────
  diffInputs().forEach(el => el.addEventListener('change', applyFilters));
  durInputs().forEach(el => el.addEventListener('change', applyFilters));
  ratInputs().forEach(el => el.addEventListener('change', applyFilters));
  sortSelect?.addEventListener('change', applyFilters);
  clearBtn?.addEventListener('click', clearAllFilters);

  priceSlider?.addEventListener('input', () => {
    const v = parseInt(priceSlider.value);
    if (priceMax) priceMax.textContent = v >= 500 ? 'R$ 500+' : `R$ ${v}`;
  });
  priceSlider?.addEventListener('change', applyFilters);

  searchForm?.addEventListener('submit', e => { e.preventDefault(); applyFilters(); });
  searchInput?.addEventListener('input', () => {
    clearTimeout(searchInput._t);
    searchInput._t = setTimeout(applyFilters, 280);
  });

  // ── URL params ────────────────────────────────────────────────────────────
  const urlParams = new URLSearchParams(window.location.search);
  const urlQ = urlParams.get('q');
  if (urlQ && searchInput) searchInput.value = urlQ;

  // ── Init ──────────────────────────────────────────────────────────────────
  syncFavsFromAPI();
  // Load categories and tours in parallel
  Promise.all([loadCategories(), fetchTours()]).then(() => {
    applyFilters();
  });

})();
