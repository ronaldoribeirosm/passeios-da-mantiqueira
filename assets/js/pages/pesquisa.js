'use strict';

(function () {
  const API = (window.API_BASE_URL || 'http://localhost:3001').replace(/\/$/, '');

  function resolveMediaUrl(path) {
    if (!path) return 'assets/images/BannerPasseiosDaMantiqueira.jpg';
    const p = path.replace(/\\/g, '/');
    if (/^https?:\/\//i.test(p)) return p;
    if (p.startsWith('../assets/')) return p.replace('../', '');
    if (p.startsWith('assets/')) return p;
    return `${API}/${p.replace(/^\//, '')}`;
  }

  // ── DOM refs ──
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

  const catInputs  = document.querySelectorAll('input[name="category"]');
  const diffInputs = document.querySelectorAll('input[name="difficulty"]');
  const ratInputs  = document.querySelectorAll('input[name="rating"]');

  let allTours = [];

  // ── Helpers ──
  function buildStarsHTML(rating) {
    let html = '';
    for (let i = 1; i <= 5; i++) {
      if (i <= Math.floor(rating)) {
        html += '<i class="fas fa-star"></i>';
      } else if (i === Math.ceil(rating) && rating % 1 >= 0.4) {
        html += '<i class="fas fa-star-half-alt"></i>';
      } else {
        html += '<i class="far fa-star empty"></i>';
      }
    }
    return html;
  }

  const DIFF_LABELS = { facil: 'Fácil', moderado: 'Moderado', dificil: 'Difícil' };
  const CAT_LABELS  = {
    'trilha-caminhada':  'Trilha / Caminhada',
    'gastronomia':       'Gastronomia',
    'esportes-aventura': 'Esportes / Aventura',
    'contemplacao':      'Contemplação',
    'natureza':          'Natureza',
    'aventura':          'Aventura'
  };

  // ── Favorites ──
  function getFavs() {
    try { return JSON.parse(localStorage.getItem('favorite_tours_ids')) || []; } catch { return []; }
  }
  function isFav(id) { return getFavs().includes(String(id)); }
  function toggleFav(id) {
    let favs = getFavs();
    const s = String(id);
    favs = favs.includes(s) ? favs.filter(x => x !== s) : [...favs, s];
    localStorage.setItem('favorite_tours_ids', JSON.stringify(favs));
  }

  // ── Card HTML ──
  function cardHTML(tour) {
    const img     = resolveMediaUrl(tour.imagem_principal_url);
    const rating  = tour.rating || 0;
    const reviews = tour.reviews || 0;
    const dif     = tour.dificuldade || '';
    const dur     = tour.duracao_horas ? `${tour.duracao_horas}h` : '';
    const loc     = tour.localizacao_geral || '';
    const price   = parseFloat(tour.preco).toFixed(2).replace('.', ',');
    const cat     = tour.categoria?.nome || '';
    const favActive = isFav(tour.id) ? 'active' : '';
    const favIcon   = isFav(tour.id) ? 'fas' : 'far';

    const starsRow = rating > 0
      ? `<div class="ep-stars-row">
           <div class="ep-stars" aria-label="Avaliação ${rating.toFixed(1)} de 5">${buildStarsHTML(rating)}</div>
           <span class="ep-rating-num">${rating.toFixed(1)}</span>
           <span class="ep-review-count">(${reviews} avaliações)</span>
         </div>`
      : `<div class="ep-stars-row"><span class="ep-no-rating">Sem avaliações ainda</span></div>`;

    const diffBadge = dif
      ? `<span class="ep-badge-diff ${dif}">${DIFF_LABELS[dif] || dif}</span>` : '';

    const durMeta = dur
      ? `<span class="ep-meta-item"><i class="fas fa-clock" aria-hidden="true"></i>${dur}</span>` : '';

    return `
      <article class="ep-card" data-id="${tour.id}">
        <a href="passeio?id=${tour.id}" class="ep-card-img" tabindex="-1" aria-hidden="true">
          <img src="${img}" alt="${tour.titulo}" loading="lazy"
               onerror="this.src='assets/images/BannerPasseiosDaMantiqueira.jpg'">
          ${cat ? `<span class="ep-badge-cat">${cat}</span>` : ''}
          ${diffBadge}
          <button class="ep-fav-btn ${favActive}" data-id="${tour.id}"
                  aria-label="${favActive ? 'Remover dos' : 'Adicionar aos'} favoritos"
                  type="button">
            <i class="${favIcon} fa-heart" aria-hidden="true"></i>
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

  // ── Skeleton placeholders ──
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

  // ── Render with stagger entrance ──
  function renderTours(tours) {
    if (countEl) countEl.textContent = tours.length;
    if (!grid) return;

    if (tours.length === 0) {
      grid.innerHTML = `
        <div class="ep-empty">
          <div class="ep-empty-icon"><i class="fas fa-binoculars" aria-hidden="true"></i></div>
          <h3>Nenhum passeio encontrado</h3>
          <p>Tente ajustar os filtros ou buscar por outro termo.</p>
        </div>`;
      return;
    }

    grid.innerHTML = tours.map(cardHTML).join('');

    // stagger: each card becomes visible 40ms after the previous
    grid.querySelectorAll('.ep-card').forEach((card, i) => {
      setTimeout(() => card.classList.add('visible'), 40 + i * 40);
    });

    // fav button handlers
    grid.querySelectorAll('.ep-fav-btn').forEach(btn => {
      btn.addEventListener('click', e => {
        e.preventDefault();
        e.stopPropagation();
        const id = btn.dataset.id;
        toggleFav(id);
        btn.classList.toggle('active');
        const icon = btn.querySelector('i');
        icon.className = btn.classList.contains('active') ? 'fas fa-heart' : 'far fa-heart';
        btn.setAttribute('aria-label',
          btn.classList.contains('active') ? 'Remover dos favoritos' : 'Adicionar aos favoritos');
      });
    });
  }

  // ── Filter chips ──
  function renderChips() {
    if (!chipsEl) return;
    const chips = [];

    const q = searchInput?.value.trim();
    if (q) {
      chips.push({
        label: `"${q}"`,
        remove: () => { if (searchInput) searchInput.value = ''; applyFilters(); }
      });
    }

    Array.from(catInputs).filter(c => c.checked).forEach(c => {
      chips.push({
        label: CAT_LABELS[c.value] || c.value,
        remove: () => { c.checked = false; applyFilters(); }
      });
    });

    const diff = document.querySelector('input[name="difficulty"]:checked')?.value;
    if (diff) {
      chips.push({
        label: DIFF_LABELS[diff] || diff,
        remove: () => {
          const allDiff = document.querySelector('input[name="difficulty"][value=""]');
          if (allDiff) allDiff.checked = true;
          applyFilters();
        }
      });
    }

    const maxP = parseInt(priceSlider?.value || 500);
    if (maxP < 500) {
      chips.push({
        label: `Até R$ ${maxP}`,
        remove: () => {
          if (priceSlider) { priceSlider.value = 500; if (priceMax) priceMax.textContent = 'R$ 500+'; }
          applyFilters();
        }
      });
    }

    const minR = parseFloat(document.querySelector('input[name="rating"]:checked')?.value || '0');
    if (minR > 0) {
      chips.push({
        label: `${minR}★ ou mais`,
        remove: () => {
          const allRat = document.querySelector('input[name="rating"][value="0"]');
          if (allRat) allRat.checked = true;
          applyFilters();
        }
      });
    }

    chipsEl.innerHTML = chips.map((c, i) => `
      <span class="ep-chip" data-idx="${i}">
        ${c.label}
        <button type="button" aria-label="Remover filtro ${c.label}">
          <i class="fas fa-times" aria-hidden="true"></i>
        </button>
      </span>`).join('');

    chipsEl.querySelectorAll('.ep-chip').forEach((el, i) => {
      el.querySelector('button').addEventListener('click', chips[i].remove);
    });

    // badge on mobile filter button
    if (filterBadge) {
      filterBadge.textContent = chips.length;
      filterBadge.style.display = chips.length > 0 ? 'inline' : 'none';
    }
    if (filterToggle) {
      filterToggle.setAttribute('aria-expanded', String(filterPanel?.classList.contains('open') || false));
    }
  }

  // ── Apply all filters & sort ──
  function applyFilters() {
    let result = [...allTours];

    const q = searchInput?.value.trim().toLowerCase();
    if (q) {
      result = result.filter(t =>
        t.titulo?.toLowerCase().includes(q) ||
        t.descricao_curta?.toLowerCase().includes(q) ||
        t.localizacao_geral?.toLowerCase().includes(q) ||
        t.categoria?.nome?.toLowerCase().includes(q)
      );
    }

    const cats = Array.from(catInputs).filter(c => c.checked).map(c => c.value);
    if (cats.length) result = result.filter(t => cats.includes(t.categoria?.slug));

    const diff = document.querySelector('input[name="difficulty"]:checked')?.value;
    if (diff) result = result.filter(t => t.dificuldade === diff);

    const maxP = parseInt(priceSlider?.value || 500);
    if (maxP < 500) result = result.filter(t => parseFloat(t.preco) <= maxP);

    const minR = parseFloat(document.querySelector('input[name="rating"]:checked')?.value || '0');
    if (minR > 0) result = result.filter(t => (t.rating || 0) >= minR);

    const sort = sortSelect?.value || 'relevance';
    if (sort === 'price-asc')  result.sort((a, b) => parseFloat(a.preco) - parseFloat(b.preco));
    else if (sort === 'price-desc') result.sort((a, b) => parseFloat(b.preco) - parseFloat(a.preco));
    else result.sort((a, b) => (b.rating || 0) - (a.rating || 0));

    renderChips();
    renderTours(result);
  }

  // ── Fetch ──
  async function fetchTours() {
    showSkeletons(6);
    try {
      const res = await fetch(`${API}/api/passeios`);
      if (!res.ok) throw new Error(`Erro ${res.status}`);
      allTours = await res.json();
      applyFilters();
    } catch (err) {
      if (grid) grid.innerHTML = `
        <div class="ep-empty" style="grid-column:1/-1">
          <div class="ep-empty-icon"><i class="fas fa-exclamation-triangle" aria-hidden="true"></i></div>
          <h3>Erro ao carregar passeios</h3>
          <p>Verifique sua conexão e tente novamente. (${err.message})</p>
        </div>`;
    }
  }

  // ── Event wiring ──
  catInputs.forEach(el => el.addEventListener('change', applyFilters));
  diffInputs.forEach(el => el.addEventListener('change', applyFilters));
  ratInputs.forEach(el => el.addEventListener('change', applyFilters));
  sortSelect?.addEventListener('change', applyFilters);

  priceSlider?.addEventListener('input', () => {
    const v = parseInt(priceSlider.value);
    if (priceMax) priceMax.textContent = v >= 500 ? 'R$ 500+' : `R$ ${v}`;
  });
  priceSlider?.addEventListener('change', applyFilters);

  searchForm?.addEventListener('submit', e => { e.preventDefault(); applyFilters(); });
  searchInput?.addEventListener('input', () => {
    clearTimeout(searchInput._t);
    searchInput._t = setTimeout(applyFilters, 300);
  });

  clearBtn?.addEventListener('click', () => {
    catInputs.forEach(c => { c.checked = false; });
    const allDiff = document.querySelector('input[name="difficulty"][value=""]');
    if (allDiff) allDiff.checked = true;
    if (priceSlider) { priceSlider.value = 500; if (priceMax) priceMax.textContent = 'R$ 500+'; }
    const allRat = document.querySelector('input[name="rating"][value="0"]');
    if (allRat) allRat.checked = true;
    if (sortSelect) sortSelect.value = 'relevance';
    if (searchInput) searchInput.value = '';
    applyFilters();
  });

  // Mobile filter panel
  const openFilters = () => {
    filterPanel?.classList.add('open');
    filterOverlay?.classList.add('active');
    document.body.classList.add('no-scroll');
    filterToggle?.setAttribute('aria-expanded', 'true');
  };
  const closeFilters = () => {
    filterPanel?.classList.remove('open');
    filterOverlay?.classList.remove('active');
    document.body.classList.remove('no-scroll');
    filterToggle?.setAttribute('aria-expanded', 'false');
  };

  filterToggle?.addEventListener('click', openFilters);
  filterOverlay?.addEventListener('click', closeFilters);
  applyBtn?.addEventListener('click', closeFilters);

  // ── URL query param from hero search on home ──
  const urlQ = new URLSearchParams(window.location.search).get('q');
  if (urlQ && searchInput) searchInput.value = urlQ;

  fetchTours();
})();
