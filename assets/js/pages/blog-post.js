/* ================================================================
   BLOG-POST.JS — Individual post page logic
   Connects to GET /api/blog/:slug with full fallback for all 5 posts
   ================================================================ */

(function () {
  'use strict';

  const API      = 'http://localhost:3001';
  const BASE_URL = 'https://passeiosdamantiqueira.com.br';

  // ── DOM refs ────────────────────────────────────────────────────
  const $ = (id) => document.getElementById(id);

  const postLoading    = $('postLoading');
  const postContent    = $('postContent');
  const postNotFound   = $('postNotFound');
  const progressBar    = $('readingProgress');
  const backToTopBtn   = $('backToTop');

  // Hero
  const postHeroImg      = $('postHeroImg');
  const postCategory     = $('postCategory');
  const postBreadCat     = $('postBreadcrumbCat');
  const postTitle        = $('postTitle');
  const postAuthorAvatar = $('postAuthorAvatar');
  const postAuthorName   = $('postAuthorName');
  const postDate         = $('postDate');
  const postReadTime     = $('postReadTime');
  const postViews        = $('postViews');

  // Article
  const postBody = $('postBody');
  const postTags = $('postTags');

  // TOC
  const postTocSidebar = $('postTocSidebar');
  const postTocList    = $('postTocList');

  // Inline share
  const shareWhatsApp  = $('shareWhatsApp');
  const shareFacebook  = $('shareFacebook');
  const shareTwitter   = $('shareTwitter');
  const copyLinkBtn    = $('copyLink');
  const copyLinkLabel  = $('copyLinkLabel');

  // Float share
  const shareFloatWA     = $('shareFloatWhatsApp');
  const shareFloatFB     = $('shareFloatFacebook');
  const shareFloatTW     = $('shareFloatTwitter');
  const copyLinkFloat    = $('copyLinkFloat');
  const shareFloatCopied = $('shareFloatCopied');

  // Author bio
  const postAuthorSection = $('postAuthorSection');
  const authorBioAvatar   = $('authorBioAvatar');
  const authorBioName     = $('authorBioName');
  const authorBioBio      = $('authorBioBio');

  // Prev/Next
  const postNav          = $('postNav');
  const postNavPrev      = $('postNavPrev');
  const postNavPrevTitle = $('postNavPrevTitle');
  const postNavNext      = $('postNavNext');
  const postNavNextTitle = $('postNavNextTitle');

  // Related
  const relatedSection = $('relatedSection');
  const relatedGrid    = $('relatedGrid');

  // ── Helpers ─────────────────────────────────────────────────────
  function formatDate(dateStr) {
    if (!dateStr) return '';
    return new Date(dateStr).toLocaleDateString('pt-BR', { year: 'numeric', month: 'long', day: 'numeric' });
  }

  function parseTags(raw) {
    if (!raw) return [];
    if (Array.isArray(raw)) return raw;
    try { return JSON.parse(raw); } catch { return []; }
  }

  function calcReadTime(content, tempo_leitura) {
    if (tempo_leitura) return `${tempo_leitura} min de leitura`;
    const words = (content || '').replace(/<[^>]+>/g, '').trim().split(/\s+/).length;
    return `${Math.max(1, Math.ceil(words / 200))} min de leitura`;
  }

  function imgSrc(post) {
    return post.imagem_destaque || 'assets/images/BannerPasseiosDaMantiqueira.jpg';
  }

  // ── Reading Progress ─────────────────────────────────────────────
  function initReadingProgress() {
    if (!progressBar || !postBody) return;
    const update = () => {
      const start   = postBody.offsetTop;
      const total   = postBody.offsetHeight;
      const scrolled = window.scrollY + window.innerHeight - start;
      const pct     = Math.min(100, Math.max(0, (scrolled / total) * 100));
      progressBar.style.width = pct + '%';
      progressBar.setAttribute('aria-valuenow', Math.round(pct));
    };
    window.addEventListener('scroll', update, { passive: true });
    update();
  }

  // ── Back to Top ──────────────────────────────────────────────────
  function initBackToTop() {
    if (!backToTopBtn) return;
    window.addEventListener('scroll', () => {
      backToTopBtn.classList.toggle('visible', window.scrollY > 400);
    }, { passive: true });
    backToTopBtn.addEventListener('click', () => window.scrollTo({ top: 0, behavior: 'smooth' }));
  }

  // ── Drop Cap ─────────────────────────────────────────────────────
  function applyDropCap() {
    if (!postBody) return;
    const first = postBody.querySelector('p');
    if (first) first.classList.add('drop-cap');
  }

  // ── TOC Generation ───────────────────────────────────────────────
  function buildTOC() {
    if (!postBody || !postTocSidebar || !postTocList) return;
    const headings = Array.from(postBody.querySelectorAll('h2, h3'));
    if (headings.length < 2) return;

    // Assign IDs
    headings.forEach((h, i) => {
      if (!h.id) {
        h.id = `toc-${i}-${h.textContent.trim().toLowerCase().replace(/\s+/g, '-').replace(/[^\w-]/g, '').slice(0, 40)}`;
      }
    });

    postTocList.innerHTML = headings.map((h) => {
      const sub = h.tagName === 'H3';
      return `<a href="#${h.id}" class="toc-link${sub ? ' toc-link--sub' : ''}" data-target="${h.id}">${h.textContent}</a>`;
    }).join('');

    postTocSidebar.hidden = false;
    postTocSidebar.closest('.post-content-grid')?.classList.add('has-toc');

    // Active highlight via IntersectionObserver
    const linkMap = {};
    postTocList.querySelectorAll('.toc-link').forEach((l) => { linkMap[l.dataset.target] = l; });

    let activeId = null;
    const io = new IntersectionObserver((entries) => {
      entries.forEach((entry) => {
        if (entry.isIntersecting) {
          if (activeId && linkMap[activeId]) linkMap[activeId].classList.remove('active');
          activeId = entry.target.id;
          if (linkMap[activeId]) linkMap[activeId].classList.add('active');
        }
      });
    }, { rootMargin: '-10% 0px -70% 0px', threshold: 0 });

    headings.forEach((h) => io.observe(h));

    // Smooth scroll on TOC click
    postTocList.addEventListener('click', (e) => {
      const link = e.target.closest('.toc-link');
      if (!link) return;
      e.preventDefault();
      const target = document.getElementById(link.dataset.target);
      if (target) target.scrollIntoView({ behavior: 'smooth', block: 'start' });
    });
  }

  // ── Share Buttons ────────────────────────────────────────────────
  function initShare(post) {
    const url    = window.location.href;
    const title  = encodeURIComponent(post.titulo);
    const encUrl = encodeURIComponent(url);

    const waHref = `https://api.whatsapp.com/send?text=${title}%20${encUrl}`;
    const fbHref = `https://www.facebook.com/sharer/sharer.php?u=${encUrl}`;
    const twHref = `https://twitter.com/intent/tweet?url=${encUrl}&text=${title}`;

    if (shareWhatsApp) shareWhatsApp.href = waHref;
    if (shareFacebook) shareFacebook.href = fbHref;
    if (shareTwitter)  shareTwitter.href  = twHref;

    if (shareFloatWA) shareFloatWA.href = waHref;
    if (shareFloatFB) shareFloatFB.href = fbHref;
    if (shareFloatTW) shareFloatTW.href = twHref;

    const doCopy = () => {
      navigator.clipboard.writeText(url).then(() => {
        if (copyLinkBtn) copyLinkBtn.classList.add('copied');
        if (copyLinkLabel) copyLinkLabel.textContent = 'Copiado!';
        if (shareFloatCopied) {
          shareFloatCopied.style.opacity = '1';
          setTimeout(() => { shareFloatCopied.style.opacity = '0'; }, 1500);
        }
        setTimeout(() => {
          if (copyLinkBtn) copyLinkBtn.classList.remove('copied');
          if (copyLinkLabel) copyLinkLabel.textContent = 'Copiar link';
        }, 2000);
      }).catch(() => {
        if (copyLinkLabel) { copyLinkLabel.textContent = 'Erro'; setTimeout(() => { copyLinkLabel.textContent = 'Copiar link'; }, 2000); }
      });
    };

    if (copyLinkBtn)   copyLinkBtn.addEventListener('click', doCopy);
    if (copyLinkFloat) copyLinkFloat.addEventListener('click', doCopy);
  }

  // ── Prev/Next Navigation ─────────────────────────────────────────
  async function initNavigation(currentSlug) {
    let posts;
    try {
      const res = await fetch(`${API}/api/blog?limite=50`);
      if (!res.ok) throw new Error();
      const data = await res.json();
      posts = (data.posts || data);
    } catch {
      posts = Object.values(FALLBACK_POSTS).map((p) => ({ slug: p.slug, titulo: p.titulo }));
    }
    setupNav(posts, currentSlug);
  }

  function setupNav(posts, currentSlug) {
    const idx = posts.findIndex((p) => p.slug === currentSlug);
    if (idx === -1 || !postNav) return;

    const prev = posts[idx - 1];
    const next = posts[idx + 1];

    if (!prev && !next) return;
    postNav.hidden = false;

    if (prev && postNavPrev) {
      postNavPrev.hidden = false;
      postNavPrev.href = `blog-post?slug=${encodeURIComponent(prev.slug)}`;
      if (postNavPrevTitle) postNavPrevTitle.textContent = prev.titulo;
    }
    if (next && postNavNext) {
      postNavNext.hidden = false;
      postNavNext.href = `blog-post?slug=${encodeURIComponent(next.slug)}`;
      if (postNavNextTitle) postNavNextTitle.textContent = next.titulo;
    }
  }

  // ── SEO Meta Update ──────────────────────────────────────────────
  function updateSEO(post) {
    const url      = window.location.href;
    const img      = imgSrc(post);
    const date     = post.publicado_em || post.criado_em || '';
    const seoTitle = post.seo_title || post.titulo;
    const seoDesc  = post.seo_descricao || post.resumo || '';
    const fullImg  = img.startsWith('http') ? img : `${BASE_URL}/${img}`;
    const tags     = parseTags(post.tags);

    document.title = `${seoTitle} | Blog Passeios da Mantiqueira`;
    setMeta('metaDescription', 'content', seoDesc);
    setMeta('metaAuthor',      'content', post.autor_nome || 'Passeios da Mantiqueira');
    setMeta('canonicalUrl',    'href',    url);

    setMeta('ogTitle',       'content', seoTitle);
    setMeta('ogDescription', 'content', seoDesc);
    setMeta('ogImage',       'content', fullImg);
    setMeta('ogUrl',         'content', url);
    setMeta('ogSection',     'content', post.categoria?.nome || 'Blog');
    setMeta('ogPublished',   'content', date);

    setMeta('twTitle',       'content', seoTitle);
    setMeta('twDescription', 'content', seoDesc);
    setMeta('twImage',       'content', fullImg);

    const ld = {
      '@context': 'https://schema.org',
      '@type': 'BlogPosting',
      headline: post.titulo,
      description: post.resumo,
      image: fullImg,
      datePublished: date,
      dateModified: post.atualizado_em || date,
      author: { '@type': 'Person', name: post.autor_nome || 'Passeios da Mantiqueira' },
      publisher: {
        '@type': 'Organization',
        name: 'Passeios da Mantiqueira',
        url: BASE_URL,
        logo: { '@type': 'ImageObject', url: `${BASE_URL}/assets/images/logo.png` },
      },
      mainEntityOfPage: { '@type': 'WebPage', '@id': url },
      keywords: tags.join(', '),
      articleSection: post.categoria?.nome || 'Blog',
      inLanguage: 'pt-BR',
      url,
    };
    const ldEl = $('articleJsonLd');
    if (ldEl) ldEl.textContent = JSON.stringify(ld);
  }

  function setMeta(id, attr, value) {
    const el = $(id);
    if (el && value) el.setAttribute(attr, value);
  }

  // ── Render Post ──────────────────────────────────────────────────
  function renderPost(post) {
    const date    = post.publicado_em || post.criado_em;
    const tags    = parseTags(post.tags);
    const readMin = calcReadTime(post.conteudo, post.tempo_leitura);
    const catName = post.categoria?.nome || '';

    // Hero
    if (postHeroImg) { postHeroImg.src = imgSrc(post); postHeroImg.alt = post.imagem_alt || post.titulo; }
    if (postCategory)     postCategory.textContent    = catName;
    if (postBreadCat)     postBreadCat.textContent     = catName || 'Artigo';
    if (postTitle)        postTitle.textContent        = post.titulo;
    if (postAuthorName)   postAuthorName.textContent   = post.autor_nome || 'Redação';
    if (postAuthorAvatar && post.autor_avatar_url) postAuthorAvatar.src = post.autor_avatar_url;
    if (postDate) { postDate.textContent = formatDate(date); postDate.setAttribute('datetime', date || ''); }
    if (postReadTime) postReadTime.textContent = readMin;
    if (postViews)    postViews.textContent    = (post.visualizacoes || 0).toLocaleString('pt-BR');

    // Article body
    if (postBody) {
      const content = post.conteudo || '';
      const isHtml  = /<[a-z][\s\S]*>/i.test(content);
      postBody.innerHTML = isHtml
        ? content
        : content.split(/\n\n+/).map((p) => p.trim()).filter(Boolean).map((p) => `<p>${p.replace(/\n/g, '<br>')}</p>`).join('');
    }

    // Tags
    if (postTags) {
      if (tags.length > 0) {
        postTags.innerHTML = `<span class="post-tags__label">Tags:</span>${tags.map((t) => `<a href="blog?busca=${encodeURIComponent(t)}" class="post-tag">${t}</a>`).join('')}`;
      } else {
        postTags.hidden = true;
      }
    }

    // Author bio
    if (post.autor_nome && post.autor_bio && postAuthorSection) {
      postAuthorSection.hidden = false;
      if (authorBioName) authorBioName.textContent = post.autor_nome;
      if (authorBioBio)  authorBioBio.textContent  = post.autor_bio;
      if (authorBioAvatar && post.autor_avatar_url) authorBioAvatar.src = post.autor_avatar_url;
    }

    // Related posts
    if (post.relacionados?.length > 0 && relatedSection && relatedGrid) {
      relatedSection.hidden = false;
      relatedGrid.innerHTML = post.relacionados.map(renderRelatedCard).join('');
    }

    // Wire share + SEO
    initShare(post);
    updateSEO(post);

    // Reveal content
    if (postLoading)  postLoading.hidden  = true;
    if (postContent)  postContent.hidden  = false;
    if (postNotFound) postNotFound.hidden = true;

    // Post-render: TOC + drop cap need the DOM to be visible
    requestAnimationFrame(() => {
      buildTOC();
      applyDropCap();
      initReadingProgress();
    });

    initBackToTop();
    initNavigation(post.slug);
  }

  function renderRelatedCard(post) {
    const date = post.publicado_em || post.criado_em;
    const url  = `blog-post?slug=${encodeURIComponent(post.slug)}`;
    const fmt  = date ? new Date(date).toLocaleDateString('pt-BR', { day: '2-digit', month: 'short', year: 'numeric' }) : '';
    return `
      <a href="${url}" class="post-card animate-on-scroll" data-animation="fadeInUp" role="listitem" aria-label="Leia: ${post.titulo}">
        <div class="post-card__img-wrap">
          <img src="${post.imagem_destaque || 'assets/images/BannerPasseiosDaMantiqueira.jpg'}"
               alt="${post.imagem_alt || post.titulo}" class="post-card__img" loading="lazy">
          ${post.categoria?.nome ? `<span class="post-card__cat-badge">${post.categoria.nome}</span>` : ''}
        </div>
        <div class="post-card__body">
          <div class="post-card__meta">
            <span><i class="fas fa-calendar-alt" aria-hidden="true"></i><time datetime="${date}">${fmt}</time></span>
          </div>
          <h3 class="post-card__title">${post.titulo}</h3>
          <p class="post-card__excerpt">${post.resumo}</p>
          <span class="post-card__link">Leia mais <i class="fas fa-arrow-right" aria-hidden="true"></i></span>
        </div>
      </a>`;
  }

  // ── Not Found ────────────────────────────────────────────────────
  function showNotFound() {
    if (postLoading)  postLoading.hidden  = true;
    if (postContent)  postContent.hidden  = true;
    if (postNotFound) postNotFound.hidden = false;
    document.title = 'Artigo não encontrado | Blog Passeios da Mantiqueira';
  }

  // ── Fetch ────────────────────────────────────────────────────────
  async function fetchPost(slug) {
    try {
      const res = await fetch(`${API}/api/blog/${encodeURIComponent(slug)}`);
      if (res.status === 404) { showNotFound(); return; }
      if (!res.ok) throw new Error(`HTTP ${res.status}`);
      renderPost(await res.json());
    } catch (err) {
      console.warn('[BlogPost] API indisponível, usando fallback:', err.message);
      tryFallback(slug);
    }
  }

  // ── Fallback Data (all 5 posts) ──────────────────────────────────
  const FALLBACK_POSTS = {
    'guia-trilha-pedra-bau': {
      titulo: 'Guia Completo: Trilha da Pedra do Baú para Iniciantes e Experientes',
      slug: 'guia-trilha-pedra-bau',
      resumo: 'A Pedra do Baú é um dos cartões postais da Serra da Mantiqueira. Confira o guia completo com dicas de segurança, equipamentos e a melhor época para subir.',
      imagem_destaque: 'assets/images/ImagenPasseioTrilhaPedraDoBau.jpeg',
      categoria: { nome: 'Trilhas' },
      autor_nome: 'Yohan Montanhista',
      autor_bio: 'Guia de trilhas certificado com mais de 10 anos de experiência na Mantiqueira. Apaixonado por natureza e ecoturismo responsável.',
      publicado_em: '2025-05-28',
      tempo_leitura: 8,
      tags: JSON.stringify(['Mantiqueira', 'Trilhas', 'Aventura', 'Pedra do Baú', 'São Bento do Sapucaí']),
      visualizacoes: 342,
      relacionados: [],
      conteudo: `<p>A Pedra do Baú é um dos símbolos mais emblemáticos da Serra da Mantiqueira, localizada no município de São Bento do Sapucaí, a cerca de 60 km de Campos do Jordão. Com seus 1950 metros de altitude, oferece uma das vistas mais espetaculares de toda a região serrana.</p>

<h2>Sobre a Trilha</h2>
<p>A trilha para a Pedra do Baú tem aproximadamente 5 km de extensão (ida) e é classificada como de dificuldade <strong>moderada a difícil</strong>. O percurso leva em média 3 horas para subida e 2 horas para descida, com desnível de cerca de 600 metros. O ponto mais técnico fica nos últimos 200 metros, onde é preciso usar os braços para escalar a rocha.</p>

<h2>Como Chegar</h2>
<p>A trilha começa na Fazenda Baú, de acesso pago (R$ 20-30 por pessoa). De Campos do Jordão, siga pela Rodovia SP-123 em direção a São José dos Alpes, depois SP-050 até São Bento do Sapucaí. Há placas indicativas no caminho. O estacionamento na fazenda custa R$ 15.</p>

<h2>O Que Levar</h2>
<p>Para uma experiência segura e confortável, é fundamental levar os itens certos:</p>
<ul>
<li>Água (mínimo 1,5 litro por pessoa)</li>
<li>Lanche energético (frutas, barras de cereal, nuts)</li>
<li>Protetor solar e boné ou chapéu</li>
<li>Calçado com bom amortecimento e tração</li>
<li>Roupas em camadas (pode fazer frio no topo)</li>
<li>Repelente de insetos</li>
<li>Kit de primeiros socorros básico</li>
<li>Bastões de caminhada (opcional, mas ajudam muito na descida)</li>
</ul>

<h2>Melhor Época para Visitar</h2>
<p>A melhor época é entre <strong>abril e setembro</strong>, durante o período de estiagem. Nos meses de verão (dezembro a março), o risco de chuvas e névoa é maior, o que pode tornar a trilha mais perigosa e comprometer a visibilidade no topo. O outono (março-maio) também é excelente, com temperaturas amenas e céu limpo.</p>

<blockquote>"O cume da Pedra do Baú é uma das experiências mais gratificantes que você pode ter na Mantiqueira. A vista compensa cada passo do esforço." — Yohan Montanhista</blockquote>

<h2>Dicas de Segurança</h2>
<p>Nunca suba a Pedra do Baú com tempo nublado ou após chuvas recentes. As rochas ficam escorregadias e extremamente perigosas. Sempre informe alguém sobre seus planos e horário previsto de retorno. Contrate um guia local se for sua primeira vez — o investimento de R$ 80-120 pode fazer toda a diferença.</p>

<h3>Horários Recomendados</h3>
<p>Saia cedo, de preferência às 7h. O ideal é chegar ao topo antes das 11h, para aproveitar o melhor da visibilidade antes que nuvens comecem a se formar. Evite começar a subida após as 14h nos meses de verão.</p>`
    },

    'tour-gastronomico-campos-do-jordao': {
      titulo: 'Tour Gastronômico em Campos do Jordão: Os 10 Melhores Sabores da Serra',
      slug: 'tour-gastronomico-campos-do-jordao',
      resumo: 'Descubra os sabores únicos de Campos do Jordão, da fondue artesanal aos chocolates premiados e queijos da Serra da Mantiqueira.',
      imagem_destaque: 'assets/images/BannerPasseiosDaMantiqueira.jpg',
      categoria: { nome: 'Gastronomia' },
      autor_nome: 'Ana Gastróloga',
      autor_bio: 'Jornalista gastronômica apaixonada pelas especialidades da Serra da Mantiqueira. Escreve sobre culinária regional há 7 anos e colabora com os principais guias de viagem do Brasil.',
      publicado_em: '2025-05-20',
      tempo_leitura: 6,
      tags: JSON.stringify(['Gastronomia', 'Campos do Jordão', 'Fondue', 'Chocolates', 'Restaurantes', 'Queijos']),
      visualizacoes: 289,
      relacionados: [],
      conteudo: `<p>Campos do Jordão não é apenas uma cidade de paisagens deslumbrantes — é também um verdadeiro paraíso gastronômico. A cidade concentra uma diversidade de sabores que vão desde a culinária europeia clássica até as receitas mais tradicionais da roça mineira, tudo temperado pelo ar puro da Serra da Mantiqueira.</p>

<h2>1. A Rainha das Fondues</h2>
<p>Não há como falar de Campos do Jordão sem mencionar a fondue. O clima frio da cidade, especialmente entre junho e agosto, cria o cenário perfeito para este prato aconchegante. Os melhores restaurantes usam queijo gruyère e emmental importados, combinados com vinho branco local. A fondue de chocolate com frutas vermelhas é o encerramento perfeito.</p>

<h2>2. Chocolates Artesanais da Serra</h2>
<p>A região é famosa por suas fábricas de chocolate artesanal. Mais de 30 ateliês de chocolate estão espalhados pela cidade, cada um com suas próprias receitas exclusivas. O chocolate ao leite com recheio de castanha-do-pará é um clássico indispensável. Procure também as versões com ervas da Mantiqueira — são únicas.</p>

<h2>3. Queijos e Embutidos da Mantiqueira</h2>
<p>As queijarias artesanais da Serra da Mantiqueira produzem variedades únicas de queijo curado, queijo colonial e ricota defumada. O queijo meia cura da região ganhou reconhecimento nacional e está presente nas mesas dos melhores restaurantes do país. Vale visitar uma queijaria local para experimentar na fonte.</p>

<h2>4. Trutas do Rio Capivari</h2>
<p>As trutas criadas nas fazendas ao longo do Rio Capivari são uma iguaria especial de Campos do Jordão. Servidas grelhadas com manteiga de ervas, ao molho de alcaparras ou defumadas, as trutas têm sabor delicado e textura incomparável. Uma experiência que não existe em lugar nenhum.</p>

<h2>5. Licores e Vinhos Serranos</h2>
<p>Os licores artesanais da Mantiqueira, feitos com frutas nativas como jabuticaba, amora e araçá, são memoráveis. Há também produtores de vinho em altitude que fazem vinhos com personalidade única — a acidez mais elevada do clima frio produz vinhos elegantes e minerais.</p>

<blockquote>"Cada prato em Campos do Jordão conta uma história de tradição, clima e amor pela boa cozinha da montanha." — Ana Gastróloga</blockquote>

<h2>Onde Fazer o Tour Gastronômico</h2>
<p>O melhor roteiro começa no Capivari, o principal bairro turístico da cidade. Lá você encontra desde botecos tradicionais até restaurantes sofisticados com vista para a Serra. Uma caminhada pela Avenida Macedo Soares já permite experimentar chocolates, queijos e licores em dezenas de lojas especializadas.</p>

<h3>Dica de Ouro: O Festival de Inverno</h3>
<p>O melhor momento para um tour gastronômico é durante o Festival de Inverno (julho), quando a cidade se enche de eventos culinários, degustações e shows gastronômicos. Reserve restaurantes com no mínimo 2 semanas de antecedência nesta época — os melhores lotam em minutos.</p>`
    },

    'historia-passeio-trem-serra': {
      titulo: 'A História do Passeio de Trem pela Serra: Uma Viagem no Tempo',
      slug: 'historia-passeio-trem-serra',
      resumo: 'Conheça a fascinante história da ferrovia que transformou a Serra da Mantiqueira e hoje oferece um dos passeios turísticos mais encantadores do Brasil.',
      imagem_destaque: 'assets/images/BannerPasseiosDaMantiqueira.jpg',
      categoria: { nome: 'Cultura' },
      autor_nome: 'Carlos Historiador',
      autor_bio: 'Historiador especializado na história do Vale do Paraíba e Serra da Mantiqueira. Professor universitário e escritor de guias culturais com 5 livros publicados.',
      publicado_em: '2025-05-15',
      tempo_leitura: 7,
      tags: JSON.stringify(['História', 'Trem', 'Cultura', 'Patrimônio Histórico', 'Campos do Jordão', 'Ferrovia']),
      visualizacoes: 198,
      relacionados: [],
      conteudo: `<p>O passeio de trem pela Serra da Mantiqueira é muito mais do que um simples atrativo turístico — é uma viagem no tempo que nos conecta com a história da industrialização e do desenvolvimento do interior paulista, quando o vapor e o aço venceram as íngremes encostas da Serra.</p>

<h2>As Origens da Ferrovia Serrana</h2>
<p>A ferrovia que liga Pindamonhangaba a Campos do Jordão foi inaugurada em 1914, durante o governo de Altino Arantes. Sua construção foi um feito extraordinário de engenharia, vencendo as íngremes encostas da Serra da Mantiqueira com uma série de curvas sinuosas, túneis escavados na rocha e pontes sobre vales profundos. Centenas de trabalhadores, muitos imigrantes europeus, dedicaram anos de vida a esta obra monumental.</p>

<h2>A Era de Ouro do Turismo Ferroviário</h2>
<p>Entre as décadas de 1920 e 1960, o trem era o único meio de transporte para Campos do Jordão. Famílias inteiras da aristocracia paulistana faziam suas temporadas de inverno chegando de trem, com grandes baús de viagem e criados. As estações eram pontos de encontro social da elite. O Expresso de Campos do Jordão era conhecido como o "Trem dos Artistas", pois intelectuais e pintores brasileiros o usavam regularmente.</p>

<h2>O Trajeto e Suas Maravilhas</h2>
<p>O trajeto de aproximadamente 47 km leva cerca de 1h30 e atravessa paisagens de tirar o fôlego. A locomotiva passa por túneis escavados na rocha viva, viadutos históricos de pedra e ferro, e atravessa áreas de Mata Atlântica preservada. O trecho final, subindo a Serra em múltiplas curvas, é considerado um dos mais belos percursos ferroviários do Brasil.</p>

<h3>Os Pontos de Vista Inesquecíveis</h3>
<p>Durante o trajeto, há vários momentos em que a vista se abre para panoramas de fazer parar o coração. O vale do Rio Capivari visto do alto do viaduto é especialmente impressionante. Nas manhãs frias de inverno, a névoa preenche os vales enquanto o sol começa a dourar os picos da Serra — um espetáculo natural disponível apenas para os passageiros do trem.</p>

<h2>A Restauração e o Turismo Moderno</h2>
<p>Após um período de abandono nas décadas de 1980 e 1990, a ferrovia foi tombada como patrimônio histórico e restaurada para uso turístico. Hoje, o Expresso Turístico realiza viagens aos fins de semana e feriados, transportando turistas que querem reviver a experiência de viajar de trem pela serra em vagões que mantêm o charme original da época.</p>

<blockquote>"Subir a Serra de trem é sentir o que nossos avós sentiram — a maravilha de conquistar a montanha através de vapor e aço." — Carlos Historiador</blockquote>

<h2>Como Planejar seu Passeio</h2>
<p>O trem parte da Estação de Pindamonhangaba, com horários específicos nos finais de semana e feriados. Os ingressos devem ser comprados com antecedência pelo site oficial, especialmente no inverno (junho-agosto), quando a demanda é altíssima. A viagem é indicada para todas as idades e é especialmente encantadora para crianças.</p>`
    },

    'dicas-viagem-mantiqueira': {
      titulo: 'Dicas Essenciais para sua Primeira Viagem à Serra da Mantiqueira',
      slug: 'dicas-viagem-mantiqueira',
      resumo: 'Tudo o que você precisa saber antes de visitar a Serra da Mantiqueira pela primeira vez: quando ir, onde ficar, quanto gastar e o que não deixar de fazer.',
      imagem_destaque: 'assets/images/BannerPasseiosDaMantiqueira.jpg',
      categoria: { nome: 'Dicas' },
      autor_nome: 'Equipe Passeios da Mantiqueira',
      autor_bio: 'A equipe Passeios da Mantiqueira reúne guias certificados, fotógrafos e especialistas locais apaixonados por ecoturismo responsável na região serrana.',
      publicado_em: '2025-05-10',
      tempo_leitura: 5,
      tags: JSON.stringify(['Dicas', 'Viagem', 'Planejamento', 'Serra da Mantiqueira', 'Primeira Visita', 'Campos do Jordão']),
      visualizacoes: 456,
      relacionados: [],
      conteudo: `<p>Visitar a Serra da Mantiqueira pela primeira vez é uma experiência inesquecível — mas um bom planejamento faz toda a diferença entre uma viagem tranquila e uma cheia de imprevistos. Reunimos aqui as dicas mais valiosas para você aproveitar ao máximo.</p>

<h2>Melhor Época para Visitar</h2>
<p>A Serra da Mantiqueira é linda o ano todo, mas cada estação oferece experiências bem diferentes. O <strong>inverno (junho-agosto)</strong> é a época mais popular, com frio intenso (pode chegar a 0°C), neblina nas manhãs e o famoso Festival de Inverno de Campos do Jordão. O <strong>verão (dezembro-fevereiro)</strong> tem chuvas frequentes à tarde, mas a natureza está exuberante e verde — as cachoeiras estão no auge.</p>

<h2>Como Chegar</h2>
<p>A região é acessível de carro pela Rodovia Presidente Dutra (BR-116) ou pela Via Dutra, com saídas para Campos do Jordão via SP-123 — a estrada da Serra é bela e bem sinalizada. De ônibus, há linhas diretas de São Paulo (4 horas, com partidas do Terminal Tietê) e do Rio de Janeiro (6 horas). Para quem prefere aventura e nostalgia, também é possível chegar de trem turístico a partir de Pindamonhangaba.</p>

<h2>Onde se Hospedar</h2>
<p>A região oferece opções para todos os gostos e bolsos. As opções mais populares são:</p>
<ul>
<li><strong>Pousadas românticas</strong> em Alto da Boa Vista: perfeitas para casais, com lareira e vista para a Serra</li>
<li><strong>Hotéis boutique</strong> no Capivari: para quem quer estar no centro da animação</li>
<li><strong>Resorts com área de lazer</strong>: ideais para famílias com crianças</li>
<li><strong>Chalés isolados</strong> na zona rural: para quem busca silêncio e contato com a natureza</li>
</ul>

<h3>Dica de Ouro sobre Reservas</h3>
<p>Reserve com pelo menos 2 meses de antecedência para visitas no inverno. Os melhores estabelecimentos lotam rápido, especialmente nas semanas do Festival de Inverno (julho). No verão, com exceção dos feriados, costuma ser mais fácil encontrar disponibilidade.</p>

<h2>O Que Não Deixar de Fazer</h2>
<p>Entre as experiências verdadeiramente imperdíveis da Mantiqueira estão: trilha da Pedra do Baú (o cartão postal da região), passeio de trem histórico de Pindamonhangaba, degustação de chocolates artesanais e fondues, tour gastronômico no Capivari, visita às cachoeiras escondidas e contemplação dos mirantes naturais ao amanhecer.</p>

<blockquote>"A Mantiqueira tem a capacidade de desacelerar o tempo. Cada visita é uma oportunidade de reconectar com a natureza e consigo mesmo." — Equipe Passeios da Mantiqueira</blockquote>

<h2>Quanto Custa uma Viagem</h2>
<p>O orçamento varia muito dependendo do estilo de viagem. Uma estimativa para um casal por 3 dias inclui: hospedagem (R$ 400-1.500/diária), alimentação (R$ 150-400/dia), passeios (R$ 100-300/pessoa/dia) e transporte (variável). O total médio fica entre <strong>R$ 1.800 e R$ 5.000</strong> para um casal — um investimento que vale cada centavo.</p>`
    },

    'cachoeiras-escondidas-mantiqueira': {
      titulo: 'Cachoeiras Escondidas da Mantiqueira: Os Paraísos Secretos que Poucos Conhecem',
      slug: 'cachoeiras-escondidas-mantiqueira',
      resumo: 'Descubra as cachoeiras mais belas e menos conhecidas da Serra da Mantiqueira — joias escondidas nas matas que poucos turistas têm o privilégio de conhecer.',
      imagem_destaque: 'assets/images/BannerPasseiosDaMantiqueira.jpg',
      categoria: { nome: 'Aventura' },
      autor_nome: 'Yohan Montanhista',
      autor_bio: 'Guia de trilhas certificado com mais de 10 anos de experiência na Mantiqueira. Apaixonado por natureza e ecoturismo responsável.',
      publicado_em: '2025-05-05',
      tempo_leitura: 6,
      tags: JSON.stringify(['Cachoeiras', 'Aventura', 'Natureza', 'Trilhas Secretas', 'Mantiqueira', 'Ecoturismo']),
      visualizacoes: 312,
      relacionados: [],
      conteudo: `<p>A Serra da Mantiqueira é banhada por centenas de cursos d'água que formam cascatas de tirar o fôlego. Enquanto as cachoeiras mais famosas recebem milhares de visitantes nos fins de semana, existem paraísos secretos que poucos turistas conhecem — e que fazem as famosas parecerem pequenas. Aqui, revelamos os segredos melhor guardados da região.</p>

<h2>Cachoeira do Serafim</h2>
<p>Escondida entre as matas fechadas de São Bento do Sapucaí, a Cachoeira do Serafim tem uma queda livre de 35 metros em meio a uma piscina natural de água cristalina e fria. O acesso é feito por uma trilha de 2 km que atravessa mata atlântica primária, com fauna abundante. Perfeita para banho nas manhãs quentes do verão e contemplação nos dias frescos do inverno.</p>

<h2>Véu de Noiva da Mantiqueira</h2>
<p>Esta cachoeira em formato de véu — queda fina e espalhada sobre a rocha musguosa — está localizada nas proximidades de Pindamonhangaba. Com 28 metros de altura, cria um efeito visual único especialmente no início da manhã, quando a luz do sol rasante cria um arco-íris permanente na névoa da queda. Poucos fotógrafos conhecem este spot.</p>

<h2>Cachoeiras do Rancho Fundo</h2>
<p>Um conjunto de três cachoeiras interconectadas, com alturas que variam entre 8 e 22 metros. O local fica numa propriedade particular que oferece serviços de camping e trilhas guiadas. As piscinas naturais entre as quedas formam uma série de bacias com temperatura progressivamente mais fria — uma delícia após a caminhada de acesso.</p>

<h3>Acesso a Cachoeiras em Propriedades Privadas</h3>
<p>Muitas das melhores cachoeiras da Mantiqueira ficam em propriedades particulares. Sempre verifique a situação de acesso antes de partir. A maioria cobra uma taxa de entrada simbólica (R$ 15-40 por pessoa) que contribui diretamente para a manutenção das trilhas e preservação da área. Nunca entre em propriedade privada sem autorização.</p>

<h2>Cachoeira Fumacinha de São Bento</h2>
<p>Uma das mais fotogênicas da região, a Fumacinha tem apenas 12 metros de altura, mas o volume constante de água e a vegetação exuberante ao redor criam uma atmosfera verdadeiramente mística. É especialmente bela nos dias de neblina baixa, quando as névoas se misturam com a espuma da queda formando nuvens ao nível do chão.</p>

<h2>Cânion das Bromélias</h2>
<p>Não é tecnicamente uma cachoeira, mas a série de cascatas que desce pelo Cânion das Bromélias merece menção especial. O percurso de 3 km dentro do cânion passa por dezenas de pequenas quedas d'água, poças de mergulho e uma flora de bromélias e orquídeas que parece de outro mundo. Um dos passeios mais surpreendentes que você pode fazer na Mantiqueira.</p>

<blockquote>"Cada cachoeira na Mantiqueira tem sua própria personalidade. Descobri-las é como encontrar joias escondidas numa floresta encantada." — Yohan Montanhista</blockquote>

<h2>Cuidados e Preservação</h2>
<p>Ao visitar cachoeiras, siga sempre as regras locais: não deixe lixo (leve tudo o que trouxer), não use protetor solar nas piscinas naturais (os químicos prejudicam a vida aquática), respeite as sinalizações de perigo e nunca vá sozinho a lugares remotos. Leve sempre o celular carregado e um mapa offline da região. A preservação dessas maravilhas depende da consciência de cada visitante.</p>`
    }
  };

  function tryFallback(slug) {
    const post = FALLBACK_POSTS[slug];
    if (post) {
      renderPost(post);
    } else {
      showNotFound();
    }
  }

  // ── Init ─────────────────────────────────────────────────────────
  function init() {
    const params = new URLSearchParams(window.location.search);
    const slug   = params.get('slug') || params.get('id');
    if (!slug) { showNotFound(); return; }
    fetchPost(slug);
  }

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', init);
  } else {
    init();
  }
})();
