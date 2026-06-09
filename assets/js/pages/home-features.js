/* ================================================================
   HOME-FEATURES.JS — Homepage dynamic content
   Connects to: /api/stats/public, /api/passeios,
                /api/avaliacoes/destaque, /api/blog
   ================================================================ */
(function () {
    'use strict';

    const API = (window.API_BASE_URL || 'http://localhost:3001').replace(/\/$/, '');

    // ── Helpers ───────────────────────────────────────────────────
    const ESC_MAP = { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' };
    function esc(s) { return String(s ?? '').replace(/[&<>"']/g, c => ESC_MAP[c]); }

    function brl(v) {
        return new Intl.NumberFormat('pt-BR', { style: 'currency', currency: 'BRL' }).format(v);
    }

    function stars(nota) {
        const filled = Math.min(5, Math.max(0, Math.round(nota || 0)));
        let html = '';
        for (let i = 1; i <= 5; i++) {
            html += `<i class="fa${i <= filled ? 's' : 'r'} fa-star" aria-hidden="true"></i>`;
        }
        return html;
    }

    function resolveImg(path, fallback = 'assets/images/BannerPasseiosDaMantiqueira.jpg') {
        if (!path) return fallback;
        const p = path.replace(/\\/g, '/');
        if (/^https?:\/\//i.test(p)) return p;
        if (p.startsWith('../assets/') || p.startsWith('assets/')) return p.replace(/^\.\.\//, '');
        return `${API}/${p.replace(/^\//, '')}`;
    }

    // ── Animated number counter ───────────────────────────────────
    function animateCount(el, target, duration = 1400) {
        const suffix = el.dataset.suffix || '';
        const start = performance.now();
        function step(ts) {
            const progress = Math.min((ts - start) / duration, 1);
            const ease = 1 - Math.pow(1 - progress, 3);
            el.textContent = Math.floor(ease * target).toLocaleString('pt-BR') + suffix;
            if (progress < 1) requestAnimationFrame(step);
            else el.textContent = target.toLocaleString('pt-BR') + suffix;
        }
        requestAnimationFrame(step);
    }

    // ── Platform stats ────────────────────────────────────────────
    async function loadStats() {
        const statIds = ['homeStatPasseios', 'homeStatGuias', 'homeStatReviews'];
        const hasStats = statIds.some(id => document.getElementById(id));
        if (!hasStats) return;

        try {
            const res = await fetch(`${API}/api/stats/public`);
            if (!res.ok) return;
            const d = await res.json();

            const map = {
                homeStatPasseios: d.passeios || 0,
                homeStatGuias:    d.guias    || 0,
                homeStatReviews:  d.avaliacoes || 0,
            };

            const obs = new IntersectionObserver((entries, observer) => {
                entries.forEach(entry => {
                    if (!entry.isIntersecting) return;
                    observer.unobserve(entry.target);
                    const id = entry.target.id;
                    animateCount(entry.target, map[id]);
                });
            }, { threshold: 0.6 });

            statIds.forEach(id => {
                const el = document.getElementById(id);
                if (!el) return;
                el.textContent = '0';
                obs.observe(el);
            });
        } catch { /* non-critical */ }
    }

    // ── Featured passeios ─────────────────────────────────────────
    async function loadFeaturedTours() {
        const track = document.getElementById('featuredToursTrack');
        if (!track) return;

        const diffLabels = {
            facil:        'Fácil',
            moderado:     'Moderado',
            dificil:      'Difícil',
            muito_dificil: 'Muito Difícil',
        };

        try {
            const res = await fetch(`${API}/api/passeios`);
            if (!res.ok) throw new Error(`HTTP ${res.status}`);
            const all = await res.json();

            // Top 6 by rating then by review count
            const featured = all
                .filter(t => t.status === 'ativo')
                .sort((a, b) =>
                    (b.rating || 0) - (a.rating || 0) ||
                    (b.reviews || 0) - (a.reviews || 0)
                )
                .slice(0, 6);

            if (!featured.length) {
                track.innerHTML = '<p class="home-empty">Nenhum passeio disponível no momento.</p>';
                hidePrevNext();
                return;
            }

            track.innerHTML = featured.map(t => {
                const img   = resolveImg(t.imagem_principal_url);
                const nota  = t.rating ? Number(t.rating).toFixed(1) : null;
                const rev   = t.reviews || 0;
                const diff  = t.dificuldade || null;
                const preco = t.preco != null ? brl(t.preco) : null;
                const cat   = t.categoria?.nome || '';

                return `
<a class="passeio-card home-tour-card" href="passeio?id=${t.id}" aria-label="${esc(t.titulo)}">
    <div class="card-image" style="background-image:url('${img}')">
        ${cat  ? `<span class="card-badge">${esc(cat)}</span>` : ''}
        ${diff ? `<span class="home-diff-badge home-diff-${esc(diff)}">${esc(diffLabels[diff] || diff)}</span>` : ''}
    </div>
    <div class="card-content">
        <h3 class="home-tour-title">${esc(t.titulo)}</h3>
        ${nota ? `
        <div class="card-rating">
            <div class="home-stars" aria-label="Avaliação ${nota} de 5 estrelas">${stars(t.rating)}</div>
            <span class="rating-text">${nota} (${rev})</span>
        </div>` : ''}
        ${t.descricao_curta ? `<p class="card-description">${esc(t.descricao_curta)}</p>` : ''}
        <div class="card-footer">
            ${preco ? `<span class="card-price">${preco}</span>` : '<span></span>'}
            <span class="btn btn-primary btn-sm">Ver detalhes</span>
        </div>
    </div>
</a>`;
            }).join('');

            // Init carousel now that real cards are in the DOM
            if (typeof Carousel === 'function') {
                new Carousel('.passeios-carousel .carousel-container', {
                    slidesToShow: 3,
                    slidesToScroll: 1,
                    infinite: featured.length > 3,
                    responsive: [
                        { breakpoint: 1024, settings: { slidesToShow: 2, infinite: featured.length > 2 } },
                        { breakpoint: 768,  settings: { slidesToShow: 1, infinite: featured.length > 1 } },
                    ],
                });
            }
        } catch (err) {
            console.error('home-features: tours error', err);
            track.innerHTML = '<p class="home-empty">Não foi possível carregar os passeios. Tente novamente.</p>';
            hidePrevNext();
        }
    }

    function hidePrevNext() {
        const prev = document.querySelector('.passeios-carousel .carousel-prev');
        const next = document.querySelector('.passeios-carousel .carousel-next');
        if (prev) prev.hidden = true;
        if (next) next.hidden = true;
    }

    // ── Testimonials ──────────────────────────────────────────────
    async function loadTestimonials() {
        const container = document.getElementById('testimonialsContainer');
        if (!container) return;

        try {
            const res = await fetch(`${API}/api/avaliacoes/destaque`);
            if (!res.ok) throw new Error(`HTTP ${res.status}`);
            const reviews = await res.json();

            if (!reviews.length) {
                container.innerHTML = '<p class="home-empty" style="flex:1">Seja o primeiro a avaliar um passeio!</p>';
                return;
            }

            container.innerHTML = reviews.map(r => {
                const avatar = resolveImg(r.usuario?.avatar_url, 'assets/images/ImagemUsuario.jpg');
                const nome   = esc(r.usuario?.nome_completo || 'Viajante');
                const tour   = r.passeio?.titulo ? esc(r.passeio.titulo) : '';
                const texto  = esc(r.comentario || r.titulo || 'Experiência incrível!');

                return `
<div class="testimonial animate-on-scroll" data-animation="slideUp">
    <div class="testimonial-content">
        <div class="testimonial-rating">${stars(r.nota)}</div>
        ${tour ? `<p class="testimonial-tour"><i class="fas fa-map-marker-alt" aria-hidden="true"></i> ${tour}</p>` : ''}
        <p class="testimonial-text">"${texto}"</p>
    </div>
    <div class="testimonial-author">
        <img src="${avatar}" alt="${nome}" width="44" height="44" loading="lazy"
             onerror="this.src='assets/images/ImagemUsuario.jpg'">
        <div><h4>${nome}</h4></div>
    </div>
</div>`;
            }).join('');

            if (typeof window.initTestimonialsCarousel === 'function') {
                window.initTestimonialsCarousel();
            }
        } catch {
            // Static fallback so the section never looks broken
            container.innerHTML = `
<div class="testimonial">
    <div class="testimonial-content">
        <div class="testimonial-rating">${stars(5)}</div>
        <p class="testimonial-text">"A trilha da Pedra do Baú foi uma das experiências mais incríveis da minha vida!"</p>
    </div>
    <div class="testimonial-author">
        <img src="assets/images/ImagemUsuario.jpg" alt="Ana Silva" width="44" height="44">
        <div><h4>Ana Silva</h4></div>
    </div>
</div>
<div class="testimonial">
    <div class="testimonial-content">
        <div class="testimonial-rating">${stars(5)}</div>
        <p class="testimonial-text">"O tour gastronômico superou todas as expectativas. Recomendo muito!"</p>
    </div>
    <div class="testimonial-author">
        <img src="assets/images/ImagemUsuario.jpg" alt="Carlos Mendes" width="44" height="44">
        <div><h4>Carlos Mendes</h4></div>
    </div>
</div>`;
            if (typeof window.initTestimonialsCarousel === 'function') {
                window.initTestimonialsCarousel();
            }
        }
    }

    // ── Blog preview ──────────────────────────────────────────────
    async function loadBlogPreviews() {
        const section   = document.getElementById('latestBlogSection');
        const container = document.getElementById('latestBlogPostsContainer');
        if (!section || !container) return;

        try {
            const res = await fetch(`${API}/api/blog?limite=3`);
            if (!res.ok) throw new Error(`HTTP ${res.status}`);
            const data  = await res.json();
            const posts = Array.isArray(data) ? data : (data.posts || []);

            if (!posts.length) { section.hidden = true; return; }

            const fmt = d => new Date(d).toLocaleDateString('pt-BR', {
                day: '2-digit', month: 'short', year: 'numeric',
            });

            container.innerHTML = posts.slice(0, 3).map(p => {
                const img = resolveImg(p.imagem_destaque, 'assets/images/BannerPasseiosDaMantiqueira.jpg');
                const date = p.publicado_em || p.criado_em;

                return `
<a href="blog-post?slug=${encodeURIComponent(p.slug)}" class="blog-preview-card" aria-label="${esc(p.titulo)}">
    <img src="${img}" alt="${esc(p.titulo)}" loading="lazy" width="380" height="180"
         onerror="this.src='assets/images/BannerPasseiosDaMantiqueira.jpg'">
    <div class="blog-preview-content">
        ${p.categoria?.nome ? `<span class="post-category">${esc(p.categoria.nome)}</span>` : ''}
        <h4>${esc(p.titulo)}</h4>
        ${p.resumo ? `<p class="post-excerpt">${esc(p.resumo)}</p>` : ''}
        ${date ? `<span class="post-date">${fmt(date)}</span>` : ''}
    </div>
</a>`;
            }).join('');

            section.hidden = false;
        } catch {
            section.hidden = true;
        }
    }

    // ── Category counts ───────────────────────────────────────────
    async function loadCategoryCounts() {
        try {
            const res = await fetch(`${API}/api/passeios`);
            if (!res.ok) return;
            const tours = await res.json();

            // Build count map by category slug
            const counts = {};
            tours.forEach(t => {
                const slug = t.categoria?.slug;
                if (slug) counts[slug] = (counts[slug] || 0) + 1;
            });

            document.querySelectorAll('[data-cat-slug]').forEach(el => {
                const slug = el.dataset.catSlug;
                const count = counts[slug];
                if (count == null) return;
                let chip = el.querySelector('.category-count');
                if (!chip) {
                    chip = document.createElement('span');
                    chip.className = 'category-count';
                    el.appendChild(chip);
                }
                chip.textContent = count === 1 ? '1 passeio' : `${count} passeios`;
            });
        } catch { /* non-critical */ }
    }

    // ── Hero CTA: show "Meu Perfil" if already logged in ─────────
    function updateHeroCTA() {
        const token = localStorage.getItem('passeios-da-serra-token');
        const btn   = document.getElementById('heroCriarContaBtn');
        if (btn && token) {
            btn.textContent = 'Meu Perfil';
            btn.href = 'perfil.html';
            btn.classList.remove('pulse');
        }
    }

    // ── Hero search form ──────────────────────────────────────────
    function initHeroSearch() {
        const form = document.getElementById('heroSearchForm');
        if (!form) return;
        form.addEventListener('submit', e => {
            e.preventDefault();
            const q = document.getElementById('heroSearchInput')?.value.trim() || '';
            window.location.href = q
                ? `pesquisa.html?q=${encodeURIComponent(q)}`
                : 'pesquisa.html';
        });
    }

    // ── Boot ──────────────────────────────────────────────────────
    document.addEventListener('DOMContentLoaded', () => {
        initHeroSearch();
        updateHeroCTA();
        loadStats();
        loadFeaturedTours();
        loadTestimonials();
        loadBlogPreviews();
        loadCategoryCounts();
    });

}());
