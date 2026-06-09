(function () {
    'use strict';

    const API = 'http://localhost:3001';
    let guiaId = null;

    // ── Init ──────────────────────────────────────────────────────────────────
    function init() {
        const params = new URLSearchParams(window.location.search);
        guiaId = params.get('id');

        if (!guiaId || isNaN(Number(guiaId))) {
            // No id in URL — try to resolve from the logged-in guide's own profile
            resolveOwnGuiaId();
            return;
        }

        loadGuia();
        initShareBtn();
        initCopyLink();
    }

    // If no ?id= given, check if logged-in user is a guide and redirect to their profile
    async function resolveOwnGuiaId() {
        const token = localStorage.getItem('passeios-da-serra-token');
        if (!token) { showNotFound(); return; }

        try {
            const res = await fetch(`${API}/api/guia/perfil`, {
                headers: { Authorization: `Bearer ${token}` },
            });
            if (!res.ok) { showNotFound(); return; }
            const d = await res.json();
            if (d.id) {
                // Redirect to the canonical URL with ?id= so sharing works
                const newUrl = `${window.location.pathname}?id=${d.id}`;
                window.history.replaceState(null, '', newUrl);
                guiaId = String(d.id);
                loadGuia();
                initShareBtn();
                initCopyLink();
            } else {
                showNotFound();
            }
        } catch {
            showNotFound();
        }
    }

    // ── Fetch ─────────────────────────────────────────────────────────────────
    async function loadGuia() {
        try {
            const res = await fetch(`${API}/api/guias/${guiaId}`);
            if (res.status === 404) { showNotFound(); return; }
            if (!res.ok) throw new Error('Erro ' + res.status);
            const data = await res.json();
            renderGuia(data);
        } catch (err) {
            console.error('perfil-guia:', err);
            toast('Erro ao carregar perfil do guia. Tente novamente.');
        }
    }

    // ── Render orchestrator ───────────────────────────────────────────────────
    function renderGuia(d) {
        renderHero(d);
        renderStats(d);
        renderAbout(d);
        renderInfoList(d);
        renderTours(d.passeios || []);
        renderReviews(d.avaliacoes || [], d.media_nota, d.total_avaliacoes);
        updateShareUrls(d.nome_publico || 'Guia');
    }

    // ── Hero ──────────────────────────────────────────────────────────────────
    function renderHero(d) {
        // Banner background
        if (d.banner_url) {
            const banner = document.getElementById('pgBanner');
            if (banner) {
                banner.style.backgroundImage = `url('${resolveImg(d.banner_url, '')}')`;
                banner.style.backgroundSize = 'cover';
                banner.style.backgroundPosition = 'center';
            }
        }

        // Avatar
        if (d.avatar_url) {
            const av = document.getElementById('pgAvatar');
            if (av) av.src = resolveImg(d.avatar_url, 'assets/images/avatar-placeholder.svg');
        }

        // Verified badge
        if (d.status_verificacao === 'verificado' || d.status_verificacao === 'aprovado') {
            const badge = document.getElementById('pgVerifiedBadge');
            if (badge) badge.hidden = false;
        }

        // Names
        const firstName = (d.nome_publico || '').split(' ')[0] || 'Guia';
        setText('pgName', d.nome_publico || 'Guia');
        setText('pgFirstName', firstName);
        setText('pgFirstNameTours', firstName);

        // Page title
        if (d.nome_publico) document.title = `${d.nome_publico} — Passeios da Mantiqueira`;

        // Tagline
        if (d.tagline) setText('pgTagline', d.tagline);

        // Rating row
        if (d.media_nota && d.total_avaliacoes > 0) {
            const row = document.getElementById('pgRatingRow');
            if (row) row.hidden = false;
            renderStars('pgStars', d.media_nota, 'empty');
            const n = d.total_avaliacoes;
            setText('pgRatingText', `${Number(d.media_nota).toFixed(1)} (${n} ${n === 1 ? 'avaliação' : 'avaliações'})`);
        }
    }

    // ── Stats bar ─────────────────────────────────────────────────────────────
    function renderStats(d) {
        setText('pgStatPasseios', d.total_passeios ?? '—');
        setText('pgStatAvaliacoes', d.total_avaliacoes ?? '—');
        setText('pgStatNota', d.media_nota ? Number(d.media_nota).toFixed(1) : '—');
        if (d.criado_em) setText('pgStatMembro', formatMesAno(d.criado_em));
    }

    // ── About section ─────────────────────────────────────────────────────────
    function renderAbout(d) {
        const bioEl = document.getElementById('pgBio');
        if (bioEl) {
            if (d.bio_publica) {
                bioEl.innerHTML = d.bio_publica
                    .split('\n')
                    .filter(l => l.trim())
                    .map(l => `<p>${escapeHtml(l)}</p>`)
                    .join('');
            } else {
                bioEl.innerHTML = '<p style="color:#aaa;font-style:italic">Este guia ainda não adicionou uma biografia.</p>';
            }
        }

        const credEl = document.getElementById('pgCredentials');
        if (!credEl) return;
        const chips = [];
        if (d.numero_cadastur) {
            chips.push(chip('fa-id-badge', `CADASTUR ${escapeHtml(d.numero_cadastur)}`));
        }
        if (Array.isArray(d.idiomas) && d.idiomas.length > 0) {
            d.idiomas.forEach(lang => chips.push(chip('fa-language', escapeHtml(lang))));
        }
        credEl.innerHTML = chips.join('');
    }

    function chip(icon, text) {
        return `<span class="pg-credential"><i class="fas ${icon}"></i> ${text}</span>`;
    }

    // ── Sidebar info ──────────────────────────────────────────────────────────
    function renderInfoList(d) {
        const cadasturLi = document.getElementById('pgInfoCadastur');
        if (cadasturLi && d.numero_cadastur) {
            cadasturLi.querySelector('span').textContent = `CADASTUR: ${d.numero_cadastur}`;
            cadasturLi.hidden = false;
        }

        const idiomasLi = document.getElementById('pgInfoIdiomas');
        if (idiomasLi && Array.isArray(d.idiomas) && d.idiomas.length > 0) {
            idiomasLi.querySelector('span').textContent = d.idiomas.join(', ');
            idiomasLi.hidden = false;
        }

        const statusLi = document.getElementById('pgInfoStatus');
        if (statusLi && (d.status_verificacao === 'verificado' || d.status_verificacao === 'aprovado')) {
            statusLi.querySelector('span').textContent = 'Guia Verificado';
            statusLi.hidden = false;
        }
    }

    // ── Tours grid ────────────────────────────────────────────────────────────
    function renderTours(passeios) {
        const skeleton = document.getElementById('pgToursSkeleton');
        const grid = document.getElementById('pgToursGrid');
        const empty = document.getElementById('pgToursEmpty');

        if (skeleton) skeleton.hidden = true;
        if (!grid) return;

        if (!passeios.length) {
            if (empty) empty.hidden = false;
            return;
        }

        const diffLabels = {
            facil: 'Fácil',
            moderado: 'Moderado',
            dificil: 'Difícil',
            muito_dificil: 'Muito Difícil',
        };

        grid.innerHTML = passeios.map(p => {
            const imgSrc = resolveImg(p.imagem_principal_url, 'assets/images/placeholder-tour.svg');
            const nota = p.media_nota ? Number(p.media_nota).toFixed(1) : null;
            const diff = p.dificuldade || 'facil';
            const diffLabel = diffLabels[diff] || diff;
            const preco = p.preco != null ? formatBRL(p.preco) : '—';

            return `
<a class="pg-tour-card" href="passeio?id=${p.id}">
    <img class="pg-tour-img" src="${imgSrc}" alt="${escapeHtml(p.titulo)}" loading="lazy"
         width="320" height="180" onerror="this.src='assets/images/placeholder-tour.svg'">
    <div class="pg-tour-body">
        <p class="pg-tour-title">${escapeHtml(p.titulo)}</p>
        <div class="pg-tour-meta">
            ${nota ? `<span class="pg-tour-rating"><i class="fas fa-star"></i> ${nota}</span>` : '<span></span>'}
            <span class="pg-tour-price">${preco}</span>
        </div>
        <span class="pg-tour-diff pg-diff-${escapeHtml(diff)}">${escapeHtml(diffLabel)}</span>
    </div>
</a>`;
        }).join('');
    }

    // ── Reviews ───────────────────────────────────────────────────────────────
    function renderReviews(avaliacoes, mediaNota, totalAvaliacoes) {
        const skeleton = document.getElementById('pgReviewsSkeleton');
        const list = document.getElementById('pgReviewsList');
        const empty = document.getElementById('pgReviewsEmpty');
        const summary = document.getElementById('pgReviewsSummary');

        if (skeleton) skeleton.hidden = true;
        if (!list) return;

        if (!avaliacoes.length) {
            if (empty) empty.hidden = false;
            return;
        }

        // Summary row
        if (summary && mediaNota && totalAvaliacoes > 0) {
            summary.hidden = false;
            renderStars('pgSummaryStars', mediaNota, 'empty');
            const n = totalAvaliacoes;
            setText('pgSummaryText', `${Number(mediaNota).toFixed(1)} de 5 · ${n} ${n === 1 ? 'avaliação' : 'avaliações'}`);
        }

        list.innerHTML = avaliacoes.map(a => {
            const authorName = a.usuario?.nome_completo || 'Usuário';
            const avatarSrc = resolveImg(a.usuario?.avatar_url, 'assets/images/avatar-placeholder.svg');
            const date = a.data_avaliacao ? formatDate(a.data_avaliacao) : '';
            const starsHtml = buildStarsHtml(a.nota || 0, 'empty');
            const passeioTitle = a.passeio?.titulo || '';

            return `
<div class="pg-review-card">
    <div class="pg-review-header">
        <img class="pg-review-avatar" src="${avatarSrc}" alt="${escapeHtml(authorName)}"
             loading="lazy" width="38" height="38"
             onerror="this.src='assets/images/avatar-placeholder.svg'">
        <div class="pg-review-meta">
            <p class="pg-review-author">${escapeHtml(authorName)}</p>
            <div class="pg-review-sub">
                <div class="pg-review-stars">${starsHtml}</div>
                <span class="pg-review-date">${date}</span>
            </div>
            ${passeioTitle ? `<p class="pg-review-passeio">${escapeHtml(passeioTitle)}</p>` : ''}
        </div>
    </div>
    ${a.titulo ? `<p class="pg-review-title">${escapeHtml(a.titulo)}</p>` : ''}
    ${a.comentario ? `<p class="pg-review-comment">${escapeHtml(a.comentario)}</p>` : ''}
</div>`;
        }).join('');
    }

    // ── Stars ─────────────────────────────────────────────────────────────────
    function renderStars(containerId, nota, emptyClass) {
        const el = document.getElementById(containerId);
        if (el) el.innerHTML = buildStarsHtml(nota, emptyClass);
    }

    function buildStarsHtml(nota, emptyClass) {
        const filled = Math.round(Number(nota));
        let html = '';
        for (let i = 1; i <= 5; i++) {
            html += i <= filled
                ? '<i class="fas fa-star"></i>'
                : `<i class="fas fa-star ${emptyClass}"></i>`;
        }
        return html;
    }

    // ── Share ─────────────────────────────────────────────────────────────────
    function initShareBtn() {
        document.getElementById('pgBtnShare')?.addEventListener('click', () => {
            if (navigator.share) {
                navigator.share({ url: window.location.href }).catch(() => {});
            } else {
                copyToClipboard();
            }
        });
    }

    function updateShareUrls(nomeGuia) {
        const url = encodeURIComponent(window.location.href);
        const text = encodeURIComponent(`Conheça o guia ${nomeGuia} no Passeios da Mantiqueira!`);

        const fb = document.getElementById('pgShareFacebook');
        if (fb) fb.href = `https://www.facebook.com/sharer/sharer.php?u=${url}`;

        const wa = document.getElementById('pgShareWhatsapp');
        if (wa) wa.href = `https://wa.me/?text=${text}%20${url}`;

        const tw = document.getElementById('pgShareTwitter');
        if (tw) tw.href = `https://twitter.com/intent/tweet?url=${url}&text=${text}`;
    }

    function initCopyLink() {
        document.getElementById('pgCopyLink')?.addEventListener('click', copyToClipboard);
    }

    function copyToClipboard() {
        navigator.clipboard.writeText(window.location.href).then(() => {
            const status = document.getElementById('pgCopyStatus');
            if (status) {
                status.textContent = 'Link copiado!';
                setTimeout(() => { status.textContent = ''; }, 2500);
            }
            toast('Link do perfil copiado!');
        }).catch(() => {
            toast('Não foi possível copiar o link.');
        });
    }

    // ── Not found ─────────────────────────────────────────────────────────────
    function showNotFound() {
        const hero = document.getElementById('pgHero');
        const statsBar = document.querySelector('.pg-stats-bar');
        const bodyWrap = document.querySelector('.pg-body-wrap');
        const notFound = document.getElementById('pgNotFound');

        if (hero) hero.hidden = true;
        if (statsBar) statsBar.hidden = true;
        if (bodyWrap) bodyWrap.hidden = true;
        if (notFound) notFound.hidden = false;
    }

    // ── Toast ─────────────────────────────────────────────────────────────────
    function toast(msg) {
        const el = document.getElementById('pgToast');
        if (!el) return;
        el.textContent = msg;
        el.hidden = false;
        clearTimeout(el._timer);
        el._timer = setTimeout(() => { el.hidden = true; }, 3200);
    }

    // ── Utils ─────────────────────────────────────────────────────────────────
    function setText(id, value) {
        const el = document.getElementById(id);
        if (el) el.textContent = value;
    }

    function formatBRL(value) {
        return new Intl.NumberFormat('pt-BR', { style: 'currency', currency: 'BRL' }).format(value);
    }

    function formatDate(dateStr) {
        return new Date(dateStr).toLocaleDateString('pt-BR', {
            day: '2-digit', month: 'short', year: 'numeric',
        });
    }

    function formatMesAno(dateStr) {
        return new Date(dateStr).toLocaleDateString('pt-BR', {
            month: 'long', year: 'numeric',
        });
    }

    const ESC_MAP = { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' };
    function escapeHtml(str) {
        return String(str ?? '').replace(/[&<>"']/g, c => ESC_MAP[c]);
    }

    // Resolve image paths: frontend assets start with "../", uploads come from the backend
    function resolveImg(path, fallback) {
        if (!path) return fallback;
        const p = path.replace(/\\/g, '/');
        if (/^https?:\/\//i.test(p)) return p;
        if (p.startsWith('../')) return p.slice(3); // strip leading "../" → frontend asset
        return `${API}/${p.replace(/^\//, '')}`; // backend file
    }

    // ── Boot ──────────────────────────────────────────────────────────────────
    if (document.readyState === 'loading') {
        document.addEventListener('DOMContentLoaded', init);
    } else {
        init();
    }

}());
