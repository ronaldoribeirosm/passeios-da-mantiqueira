/* ================================================================
   BLOG.JS — Blog listing page logic
   Connects to GET /api/blog and GET /api/blog/categorias
   ================================================================ */

(function () {
  'use strict';

  const API = 'http://localhost:3001';

  // ── State ──────────────────────────────────────────────────────
  let state = {
    page: 1,
    limit: 8,
    categoria: 'all',
    busca: '',
    sort: 'recentes',
    totalPages: 1,
    totalPosts: 0,
    loading: false,
    categories: [],
    allTags: [],
    allPosts: [],
  };

  // ── DOM refs ───────────────────────────────────────────────────
  const $ = (id) => document.getElementById(id);
  const blogGrid          = $('blogGrid');
  const blogSkeleton      = $('blogSkeleton');
  const blogEmpty         = $('blogEmpty');
  const blogCount         = $('blogCount');
  const blogPagination    = $('blogPagination');
  const blogCategoryFilter = $('blogCategoryFilter');
  const blogFeatured      = $('blogFeaturedSection');
  const sidebarCategories = $('sidebarCategories');
  const sidebarRecent     = $('sidebarRecent');
  const sidebarTags       = $('sidebarTags');
  const blogSearchInput   = $('blogSearchInput');
  const sidebarSearchInput = $('sidebarSearchInput');
  const blogSortSelect    = $('blogSortSelect');
  const blogHeroForm      = $('blogHeroSearchForm');
  const sidebarSearchForm = $('sidebarSearchForm');
  const clearFiltersBtn   = $('clearBlogFilters');
  const backToTopBtn      = $('backToTop');
  const newsletterForm    = $('newsletterForm');

  // ── Helpers ────────────────────────────────────────────────────
  function formatDate(dateStr) {
    if (!dateStr) return '';
    const opts = { year: 'numeric', month: 'long', day: 'numeric' };
    return new Date(dateStr).toLocaleDateString('pt-BR', opts);
  }

  function formatDateShort(dateStr) {
    if (!dateStr) return '';
    const opts = { day: '2-digit', month: 'short', year: 'numeric' };
    return new Date(dateStr).toLocaleDateString('pt-BR', opts);
  }

  function readTime(text, tempo_leitura) {
    if (tempo_leitura) return tempo_leitura + ' min';
    const words = (text || '').trim().split(/\s+/).length;
    return Math.max(1, Math.ceil(words / 200)) + ' min';
  }

  function parseTags(raw) {
    if (!raw) return [];
    if (Array.isArray(raw)) return raw;
    try { return JSON.parse(raw); } catch { return []; }
  }

  function postUrl(post) {
    return `blog-post?slug=${encodeURIComponent(post.slug)}`;
  }

  function placeholderImg() {
    return 'assets/images/BannerPasseiosDaMantiqueira.jpg';
  }

  function imgSrc(post) {
    return post.imagem_destaque || placeholderImg();
  }

  // ── Card renderer ──────────────────────────────────────────────
  function renderPostCard(post, isFeatured = false) {
    const tags = parseTags(post.tags);
    const date = post.publicado_em || post.criado_em;
    const readMin = readTime(post.resumo + post.conteudo, post.tempo_leitura);
    const catName = post.categoria?.nome || '';
    const url = postUrl(post);

    if (isFeatured) {
      return `
        <a href="${url}" class="blog-featured-card animate-on-scroll" data-animation="fadeInUp" aria-label="Leia: ${post.titulo}">
          <div class="blog-featured-card__img-wrap">
            <img
              src="${imgSrc(post)}"
              alt="${post.imagem_alt || post.titulo}"
              class="blog-featured-card__img"
              loading="eager"
            >
            <span class="blog-featured-card__badge">Em Destaque</span>
          </div>
          <div class="blog-featured-card__body">
            <span class="blog-featured-card__cat">${catName}</span>
            <h2 class="blog-featured-card__title">${post.titulo}</h2>
            <p class="blog-featured-card__excerpt">${post.resumo}</p>
            <div class="blog-featured-card__meta">
              ${post.autor_nome ? `<span><i class="fas fa-user" aria-hidden="true"></i> ${post.autor_nome}</span>` : ''}
              <span><i class="fas fa-calendar-alt" aria-hidden="true"></i> <time datetime="${date}">${formatDate(date)}</time></span>
              <span><i class="fas fa-clock" aria-hidden="true"></i> ${readMin} de leitura</span>
            </div>
            <span class="blog-featured-card__cta">
              Ler artigo completo <i class="fas fa-arrow-right" aria-hidden="true"></i>
            </span>
          </div>
        </a>`;
    }

    return `
      <a href="${url}" class="post-card animate-on-scroll" data-animation="fadeInUp" role="listitem" aria-label="Leia: ${post.titulo}">
        <div class="post-card__img-wrap">
          <img
            src="${imgSrc(post)}"
            alt="${post.imagem_alt || post.titulo}"
            class="post-card__img"
            loading="lazy"
          >
          ${catName ? `<span class="post-card__cat-badge">${catName}</span>` : ''}
        </div>
        <div class="post-card__body">
          <div class="post-card__meta">
            ${post.autor_nome ? `<span><i class="fas fa-user" aria-hidden="true"></i> ${post.autor_nome}</span>` : ''}
            <span><i class="fas fa-calendar-alt" aria-hidden="true"></i> <time datetime="${date}">${formatDateShort(date)}</time></span>
            <span><i class="fas fa-clock" aria-hidden="true"></i> ${readMin}</span>
          </div>
          <h2 class="post-card__title">${post.titulo}</h2>
          <p class="post-card__excerpt">${post.resumo}</p>
          <span class="post-card__link">
            Leia mais <i class="fas fa-arrow-right" aria-hidden="true"></i>
          </span>
        </div>
      </a>`;
  }

  // ── Fetch posts ────────────────────────────────────────────────
  async function fetchPosts() {
    if (state.loading) return;
    state.loading = true;

    // Show skeleton
    if (blogSkeleton) blogSkeleton.removeAttribute('hidden');
    if (blogGrid) {
      const existing = blogGrid.querySelectorAll('.post-card');
      existing.forEach((c) => c.remove());
    }
    if (blogEmpty) blogEmpty.hidden = true;
    if (blogCount) blogCount.textContent = 'Carregando...';

    const params = new URLSearchParams({
      pagina: state.page,
      limite: state.limit,
    });
    if (state.categoria !== 'all') params.set('categoria', state.categoria);
    if (state.busca) params.set('busca', state.busca);

    try {
      const res = await fetch(`${API}/api/blog?${params}`);
      if (!res.ok) throw new Error(`HTTP ${res.status}`);
      const data = await res.json();

      state.totalPages = data.paginas || 1;
      state.totalPosts = data.total || 0;
      state.allPosts   = data.posts || [];

      renderPosts(data.posts || [], data.total || 0);
    } catch (err) {
      console.error('[Blog] Erro ao buscar posts:', err);
      renderFallbackPosts();
    } finally {
      state.loading = false;
      if (blogSkeleton) blogSkeleton.hidden = true;
    }
  }

  function renderPosts(posts, total) {
    if (!blogGrid) return;

    // Remove skeletons
    if (blogSkeleton) blogSkeleton.hidden = true;

    // Update count
    const countStr = total === 0
      ? 'Nenhum artigo encontrado'
      : total === 1
        ? '1 artigo encontrado'
        : `${total} artigos encontrados`;
    if (blogCount) blogCount.textContent = countStr;

    if (posts.length === 0) {
      if (blogEmpty) blogEmpty.hidden = false;
      renderPagination(0, 1);
      return;
    }

    // Remove "page 1 + featured" logic: if page 1 and no filter, show first as featured
    const showFeatured = state.page === 1 && state.categoria === 'all' && !state.busca;
    let gridPosts = posts;

    if (showFeatured && posts.length > 0 && blogFeatured) {
      const [featured, ...rest] = posts;
      blogFeatured.innerHTML = renderPostCard(featured, true);
      blogFeatured.hidden = false;
      gridPosts = rest;
    } else if (blogFeatured) {
      blogFeatured.innerHTML = '';
      blogFeatured.hidden = true;
    }

    blogGrid.innerHTML = gridPosts.map((p) => renderPostCard(p)).join('');

    renderPagination(total, state.totalPages);

    // Re-trigger scroll animations for new cards
    requestAnimationFrame(() => {
      blogGrid.querySelectorAll('.animate-on-scroll').forEach((el) => {
        const rect = el.getBoundingClientRect();
        if (rect.top < window.innerHeight - 60) {
          el.classList.add(el.dataset.animation || 'fadeInUp');
          el.style.opacity = '1';
        }
      });
    });
  }

  // Fallback: render data-driven posts when API unavailable
  function renderFallbackPosts() {
    const fallback = [
      {
        id: 1, titulo: 'Guia Completo: Trilha da Pedra do Baú', slug: 'guia-trilha-pedra-bau',
        imagem_destaque: 'assets/images/ImagenPasseioTrilhaPedraDoBau.jpeg',
        categoria: { nome: 'Trilhas' }, autor_nome: 'Yohan Montanhista',
        publicado_em: '2025-05-28', tempo_leitura: 8,
        resumo: 'A Pedra do Baú é um dos cartões postais da Serra da Mantiqueira. Saiba como se preparar, o que esperar e dicas essenciais para uma aventura segura e inesquecível.',
        tags: ['Mantiqueira', 'Trilhas', 'Aventura'],
      },
      {
        id: 2, titulo: 'Sabores da Montanha: Tour Gastronômico em Campos do Jordão', slug: 'tour-gastronomico-campos-do-jordao',
        imagem_destaque: 'assets/images/ImagemTourGastronomico.jpg',
        categoria: { nome: 'Gastronomia' }, autor_nome: 'Ana Gourmet',
        publicado_em: '2025-05-22', tempo_leitura: 6,
        resumo: 'Descubra os restaurantes, chocolaterias e empórios que fazem de Campos do Jordão um destino delicioso. Roteiro com os melhores pontos para degustar.',
        tags: ['Gastronomia', 'Chocolate', 'Restaurantes'],
      },
      {
        id: 3, titulo: 'Viajando no Tempo: O Passeio de Trem na Serra', slug: 'historia-passeio-trem-serra',
        imagem_destaque: 'assets/images/ImagemPasseioTremPasseiosDaSerra.jpg',
        categoria: { nome: 'Cultura' }, autor_nome: 'Carlos Historiador',
        publicado_em: '2025-05-15', tempo_leitura: 5,
        resumo: 'Embarque numa jornada nostálgica pela antiga ferrovia que serpenteia a Mantiqueira. Conheça a história e o charme do tradicional passeio de trem.',
        tags: ['Passeio de Trem', 'História', 'Cultura'],
      },
      {
        id: 4, titulo: '5 Dicas Essenciais para sua Primeira Viagem à Mantiqueira', slug: 'dicas-viagem-mantiqueira',
        imagem_destaque: 'assets/images/BannerPasseiosDaMantiqueira.jpg',
        categoria: { nome: 'Dicas' }, autor_nome: 'Mariana Viajante',
        publicado_em: '2025-05-10', tempo_leitura: 4,
        resumo: 'Planejando sua aventura na serra? Confira nossas dicas sobre o que levar, melhor época para visitar e como aproveitar ao máximo sua estadia.',
        tags: ['Dicas', 'Planejamento', 'Viagem'],
      },
    ];

    state.allPosts = fallback;
    state.totalPages = 1;
    state.totalPosts = fallback.length;
    renderPosts(fallback, fallback.length);

    // Populate sidebar
    populateSidebarFallback(fallback);
  }

  function populateSidebarFallback(posts) {
    const cats = [
      { nome: 'Trilhas', slug: 'trilhas', _count: { posts: 1 } },
      { nome: 'Gastronomia', slug: 'gastronomia', _count: { posts: 1 } },
      { nome: 'Cultura e História', slug: 'cultura', _count: { posts: 1 } },
      { nome: 'Dicas de Viagem', slug: 'dicas', _count: { posts: 1 } },
    ];
    renderCategoryFilter(cats);
    renderSidebarCategories(cats);
    renderSidebarRecent(posts.slice(0, 5));
    const tags = [...new Set(posts.flatMap((p) => parseTags(p.tags)))];
    renderSidebarTags(tags);
  }

  // ── Fetch categories ───────────────────────────────────────────
  async function fetchCategories() {
    try {
      const res = await fetch(`${API}/api/blog/categorias`);
      if (!res.ok) throw new Error();
      const cats = await res.json();
      state.categories = cats;
      renderCategoryFilter(cats);
      renderSidebarCategories(cats);
    } catch {
      // Fallback will be populated when posts fail
    }
  }

  // ── Render category filter tabs ────────────────────────────────
  function renderCategoryFilter(cats) {
    if (!blogCategoryFilter) return;
    const existing = blogCategoryFilter.querySelectorAll('.blog-filter__btn:not([data-slug="all"])');
    existing.forEach((b) => b.remove());

    cats.forEach((cat) => {
      const count = cat._count?.posts || 0;
      const btn = document.createElement('button');
      btn.className = 'blog-filter__btn';
      btn.dataset.slug = cat.slug;
      btn.setAttribute('aria-pressed', 'false');
      btn.setAttribute('role', 'listitem');
      btn.innerHTML = `${cat.nome}<span class="count">(${count})</span>`;
      btn.addEventListener('click', () => selectCategory(cat.slug, btn));
      blogCategoryFilter.appendChild(btn);
    });
  }

  function selectCategory(slug, btn) {
    document.querySelectorAll('.blog-filter__btn').forEach((b) => {
      b.classList.remove('active');
      b.setAttribute('aria-pressed', 'false');
    });
    btn.classList.add('active');
    btn.setAttribute('aria-pressed', 'true');
    state.categoria = slug;
    state.page = 1;
    fetchPosts();
  }

  // ── Render sidebar categories ──────────────────────────────────
  function renderSidebarCategories(cats) {
    if (!sidebarCategories) return;
    const total = cats.reduce((a, c) => a + (c._count?.posts || 0), 0);
    sidebarCategories.innerHTML = `
      <li>
        <a href="#" data-slug="all" class="active" aria-current="true">
          Todas as categorias
          <span class="cat-count">${total}</span>
        </a>
      </li>
      ${cats.map((cat) => `
        <li>
          <a href="#" data-slug="${cat.slug}">
            ${cat.nome}
            <span class="cat-count">${cat._count?.posts || 0}</span>
          </a>
        </li>`).join('')}`;

    sidebarCategories.querySelectorAll('a').forEach((a) => {
      a.addEventListener('click', (e) => {
        e.preventDefault();
        const slug = a.dataset.slug;
        const filterBtn = blogCategoryFilter?.querySelector(`[data-slug="${slug}"]`);
        if (filterBtn) selectCategory(slug, filterBtn);
        sidebarCategories.querySelectorAll('a').forEach((x) => {
          x.classList.remove('active');
          x.removeAttribute('aria-current');
        });
        a.classList.add('active');
        a.setAttribute('aria-current', 'true');
      });
    });
  }

  // ── Render sidebar recent posts ────────────────────────────────
  function renderSidebarRecent(posts) {
    if (!sidebarRecent) return;
    sidebarRecent.innerHTML = posts.slice(0, 5).map((p) => `
      <li class="sidebar-recent-item">
        <img
          src="${imgSrc(p)}"
          alt="${p.imagem_alt || p.titulo}"
          class="sidebar-recent-item__img"
          loading="lazy"
        >
        <div>
          <a href="${postUrl(p)}" class="sidebar-recent-item__title">${p.titulo}</a>
          <div class="sidebar-recent-item__date">
            <time datetime="${p.publicado_em || p.criado_em}">
              ${formatDateShort(p.publicado_em || p.criado_em)}
            </time>
          </div>
        </div>
      </li>`).join('');
  }

  // ── Render sidebar tags ────────────────────────────────────────
  function renderSidebarTags(tags) {
    if (!sidebarTags) return;
    sidebarTags.innerHTML = tags.map((tag) => `
      <button class="sidebar-tag" type="button" data-tag="${tag}">${tag}</button>`).join('');

    sidebarTags.querySelectorAll('.sidebar-tag').forEach((btn) => {
      btn.addEventListener('click', () => {
        state.busca = btn.dataset.tag;
        state.page = 1;
        if (blogSearchInput) blogSearchInput.value = btn.dataset.tag;
        if (sidebarSearchInput) sidebarSearchInput.value = btn.dataset.tag;
        fetchPosts();
      });
    });
  }

  // ── Render pagination ──────────────────────────────────────────
  function renderPagination(total, totalPages) {
    if (!blogPagination) return;
    if (totalPages <= 1) { blogPagination.innerHTML = ''; return; }

    let html = `
      <button class="blog-pag-btn" aria-label="Página anterior" ${state.page <= 1 ? 'disabled' : ''} data-page="${state.page - 1}">
        <i class="fas fa-chevron-left" aria-hidden="true"></i>
      </button>`;

    const maxVisible = 5;
    let start = Math.max(1, state.page - Math.floor(maxVisible / 2));
    let end   = Math.min(totalPages, start + maxVisible - 1);
    if (end - start < maxVisible - 1) start = Math.max(1, end - maxVisible + 1);

    if (start > 1) {
      html += `<button class="blog-pag-btn" data-page="1" aria-label="Página 1">1</button>`;
      if (start > 2) html += `<span style="align-self:center;color:var(--bl-muted)">…</span>`;
    }

    for (let i = start; i <= end; i++) {
      html += `<button class="blog-pag-btn${i === state.page ? ' active' : ''}" data-page="${i}" aria-label="Página ${i}" ${i === state.page ? 'aria-current="page"' : ''}>${i}</button>`;
    }

    if (end < totalPages) {
      if (end < totalPages - 1) html += `<span style="align-self:center;color:var(--bl-muted)">…</span>`;
      html += `<button class="blog-pag-btn" data-page="${totalPages}" aria-label="Última página">${totalPages}</button>`;
    }

    html += `
      <button class="blog-pag-btn" aria-label="Próxima página" ${state.page >= totalPages ? 'disabled' : ''} data-page="${state.page + 1}">
        <i class="fas fa-chevron-right" aria-hidden="true"></i>
      </button>`;

    blogPagination.innerHTML = html;
    blogPagination.querySelectorAll('[data-page]').forEach((btn) => {
      btn.addEventListener('click', () => {
        const p = parseInt(btn.dataset.page);
        if (!isNaN(p) && p !== state.page) {
          state.page = p;
          fetchPosts();
          window.scrollTo({ top: 0, behavior: 'smooth' });
        }
      });
    });
  }

  // ── Event Listeners ────────────────────────────────────────────
  function initEvents() {
    // Hero search
    if (blogHeroForm) {
      blogHeroForm.addEventListener('submit', (e) => {
        e.preventDefault();
        applySearch(blogSearchInput?.value || '');
      });
    }

    // Sidebar search
    if (sidebarSearchForm) {
      sidebarSearchForm.addEventListener('submit', (e) => {
        e.preventDefault();
        applySearch(sidebarSearchInput?.value || '');
      });
    }
    if (sidebarSearchInput) {
      sidebarSearchInput.addEventListener('input', debounce(() => {
        applySearch(sidebarSearchInput.value);
      }, 450));
    }

    // Category filter "all" button
    const allBtn = blogCategoryFilter?.querySelector('[data-slug="all"]');
    if (allBtn) {
      allBtn.addEventListener('click', () => selectCategory('all', allBtn));
    }

    // Sort
    if (blogSortSelect) {
      blogSortSelect.addEventListener('change', () => {
        state.sort = blogSortSelect.value;
        state.page = 1;
        fetchPosts();
      });
    }

    // Clear filters
    if (clearFiltersBtn) {
      clearFiltersBtn.addEventListener('click', () => {
        state.busca = '';
        state.categoria = 'all';
        state.page = 1;
        if (blogSearchInput) blogSearchInput.value = '';
        if (sidebarSearchInput) sidebarSearchInput.value = '';
        const allBtn = blogCategoryFilter?.querySelector('[data-slug="all"]');
        if (allBtn) selectCategory('all', allBtn);
        else fetchPosts();
      });
    }

    // Back to top
    if (backToTopBtn) {
      window.addEventListener('scroll', () => {
        backToTopBtn.classList.toggle('visible', window.scrollY > 400);
      }, { passive: true });
      backToTopBtn.addEventListener('click', () => {
        window.scrollTo({ top: 0, behavior: 'smooth' });
      });
    }

    // Newsletter
    if (newsletterForm) {
      newsletterForm.addEventListener('submit', (e) => {
        e.preventDefault();
        const emailInput = newsletterForm.querySelector('input[type="email"]');
        if (emailInput?.value) {
          const success = document.getElementById('newsletterSuccess');
          if (success) {
            success.style.display = 'block';
            emailInput.value = '';
            setTimeout(() => { success.style.display = 'none'; }, 4000);
          }
        }
      });
    }
  }

  function applySearch(term) {
    state.busca = term.trim().toLowerCase();
    state.page = 1;
    fetchPosts();
  }

  function debounce(fn, delay) {
    let t;
    return (...args) => { clearTimeout(t); t = setTimeout(() => fn(...args), delay); };
  }

  // ── Populate sidebar from fetched posts ────────────────────────
  async function loadSidebarData() {
    try {
      const res = await fetch(`${API}/api/blog?pagina=1&limite=50`);
      if (!res.ok) throw new Error();
      const data = await res.json();
      const posts = data.posts || [];
      renderSidebarRecent(posts);
      const tags = [...new Set(posts.flatMap((p) => parseTags(p.tags)))].slice(0, 20);
      renderSidebarTags(tags);
    } catch {
      // Sidebar populated via fallback in renderFallbackPosts
    }
  }

  // ── Init ───────────────────────────────────────────────────────
  async function init() {
    initEvents();

    // Check URL params (e.g., ?categoria=trilhas&busca=pedra)
    const params = new URLSearchParams(window.location.search);
    if (params.has('categoria')) {
      state.categoria = params.get('categoria');
    }
    if (params.has('busca')) {
      state.busca = params.get('busca');
      if (blogSearchInput) blogSearchInput.value = state.busca;
    }

    // Load in parallel
    await Promise.all([fetchCategories(), loadSidebarData()]);
    await fetchPosts();
  }

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', init);
  } else {
    init();
  }
})();
