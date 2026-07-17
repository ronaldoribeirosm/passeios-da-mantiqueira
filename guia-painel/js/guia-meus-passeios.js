/* guia-meus-passeios.js v2 — blog design system */

document.addEventListener('DOMContentLoaded', function () {

    const gridEl       = document.getElementById('myToursTableBody');
    const countEl      = document.getElementById('myToursCount');
    const emptyEl      = document.getElementById('emptyMyToursStateTable');
    const emptyText    = document.getElementById('mpEmptyText');
    const emptyCreateBtn = document.getElementById('mpEmptyCreateBtn');
    const paginationEl = document.querySelector('.guide-tours-pagination');
    const searchInput  = document.getElementById('searchMyToursInput');
    const statusFilter = document.getElementById('filterMyToursStatus');
    const catFilter    = document.getElementById('filterMyToursCategory');

    const API  = '/api';
    const auth = new Auth();
    const tok  = () => auth.getTokenFromStorage?.() || localStorage.getItem('passeios-da-serra-token');
    const hdrs = (json) => {
        const h = { Authorization: `Bearer ${tok()}` };
        if (json) h['Content-Type'] = 'application/json';
        return h;
    };

    let allTours    = [];
    let currentPage = 1;
    const PER_PAGE  = 9;

    const STATUS_MAP = { ativo: 'active', pendente_aprovacao: 'pending', inativo: 'inactive', rascunho: 'draft' };
    const STATUS_LBL = { active: 'Ativo', pending: 'Pendente', inactive: 'Inativo', draft: 'Rascunho' };

    /* ── Toast ─────────────────────────────────────────────── */
    const toastWrap = document.getElementById('mpToastContainer');
    function toast(type, title, msg, ms = 4200) {
        if (!toastWrap) return;
        const icons = {
            success: '<svg fill="none" viewBox="0 0 24 24" stroke="currentColor"><path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M9 12l2 2 4-4m6 2a9 9 0 11-18 0 9 9 0 0118 0z"/></svg>',
            error:   '<svg fill="none" viewBox="0 0 24 24" stroke="currentColor"><path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M10 14l2-2m0 0l2-2m-2 2l-2-2m2 2l2 2m7-2a9 9 0 11-18 0 9 9 0 0118 0z"/></svg>',
            warning: '<svg fill="none" viewBox="0 0 24 24" stroke="currentColor"><path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M12 9v2m0 4h.01M10.29 3.86L1.82 18a2 2 0 001.71 3h16.94a2 2 0 001.71-3L13.71 3.86a2 2 0 00-3.42 0z"/></svg>',
            info:    '<svg fill="none" viewBox="0 0 24 24" stroke="currentColor"><path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M13 16h-1v-4h-1m1-4h.01M21 12a9 9 0 11-18 0 9 9 0 0118 0z"/></svg>'
        };
        const el = document.createElement('div');
        el.className = `mp-toast ${type}`;
        el.innerHTML = `
            <div class="mp-toast-icon">${icons[type] || icons.info}</div>
            <div class="mp-toast-body">
                <div class="mp-toast-title">${title}</div>
                ${msg ? `<div class="mp-toast-msg">${msg}</div>` : ''}
            </div>
            <button class="mp-toast-close" aria-label="Fechar">
                <svg fill="none" viewBox="0 0 24 24" stroke="currentColor"><path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M6 18L18 6M6 6l12 12"/></svg>
            </button>`;
        const dismiss = () => {
            el.classList.add('hiding');
            el.addEventListener('animationend', () => el.remove(), { once: true });
        };
        el.querySelector('.mp-toast-close').addEventListener('click', dismiss);
        toastWrap.appendChild(el);
        if (ms > 0) setTimeout(dismiss, ms);
    }

    /* ── Confirm modal ─────────────────────────────────────── */
    function confirm(title, body, onOk) {
        const bd = document.createElement('div');
        bd.className = 'mp-modal-backdrop';
        bd.innerHTML = `
            <div class="mp-modal" role="dialog" aria-modal="true" aria-labelledby="mpModalTitle">
                <div class="mp-modal-icon">
                    <svg fill="none" viewBox="0 0 24 24" stroke="currentColor"><path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M19 7l-.867 12.142A2 2 0 0116.138 21H7.862a2 2 0 01-1.995-1.858L5 7m5 4v6m4-6v6m1-10V4a1 1 0 00-1-1h-4a1 1 0 00-1 1v3M4 7h16"/></svg>
                </div>
                <h2 class="mp-modal-title" id="mpModalTitle">${title}</h2>
                <p class="mp-modal-body">${body}</p>
                <div class="mp-modal-actions">
                    <button class="mp-btn mp-btn-ghost mp-btn-sm" id="mpModalCancel">Cancelar</button>
                    <button class="mp-btn mp-btn-danger mp-btn-sm" id="mpModalOk">Excluir</button>
                </div>
            </div>`;
        document.body.appendChild(bd);
        bd.querySelector('#mpModalCancel').addEventListener('click', () => bd.remove());
        bd.querySelector('#mpModalOk').addEventListener('click', () => { bd.remove(); onOk(); });
        bd.addEventListener('click', e => { if (e.target === bd) bd.remove(); });
        document.addEventListener('keydown', function esc(e) {
            if (e.key === 'Escape') { bd.remove(); document.removeEventListener('keydown', esc); }
        });
    }

    /* ── Stats ─────────────────────────────────────────────── */
    function updateStats(tours) {
        const ativos    = tours.filter(t => t.status === 'active').length;
        const pendentes = tours.filter(t => t.status === 'pending' || t.status === 'draft').length;
        const ratings   = tours.filter(t => t.rating != null).map(t => +t.rating);
        const avg       = ratings.length ? (ratings.reduce((a, b) => a + b, 0) / ratings.length).toFixed(1) : null;
        setText('statTotal',    tours.length);
        setText('statAtivos',   ativos);
        setText('statRating',   avg ? `${avg} ★` : '—');
        setText('statPendentes', pendentes);
    }
    function setText(id, v) { const el = document.getElementById(id); if (el) el.textContent = v; }

    /* ── Skeletons ──────────────────────────────────────────── */
    function renderSkeletons(n = 6) {
        if (!gridEl) return;
        gridEl.innerHTML = Array.from({ length: n }).map(() => `
            <div class="mp-tour-card mp-skel">
                <div class="mp-card-img-wrap"></div>
                <div class="mp-card-body" style="gap:.75rem;padding-top:1rem;">
                    <div class="mp-skeleton" style="height:16px;width:65%;"></div>
                    <div class="mp-skeleton" style="height:12px;width:88%;"></div>
                    <div class="mp-skeleton" style="height:12px;width:55%;"></div>
                    <div class="mp-skeleton" style="height:34px;border-radius:8px;margin-top:auto;"></div>
                </div>
            </div>`).join('');
    }

    /* ── Fetch ──────────────────────────────────────────────── */
    async function fetchMyTours() {
        renderSkeletons();
        let data = [];
        // Try endpoints in order (the original JS had a double /api/api bug)
        const endpoints = [`${API}/meus-passeios`, `${API}/guia/passeios`, `${API}/guia/meus-passeios`];
        for (const url of endpoints) {
            try {
                const res = await fetch(url, { headers: hdrs() });
                if (res.status === 401 || res.status === 403) { window.location.href = '../login.html'; return; }
                if (res.ok) { data = await res.json(); break; }
            } catch (_) { /* try next */ }
        }
        const list = Array.isArray(data) ? data : (data.passeios || data.data || []);
        allTours = list.map(t => ({
            id:           t.id,
            title:        t.titulo || t.title || 'Sem título',
            desc:         t.descricao_curta || t.descricao || '',
            category:     t.categoria?.slug || (t.categoria?.nome || '').toLowerCase().replace(/\s/g, '-'),
            categoryLabel:t.categoria?.nome || '',
            price:        parseFloat(t.preco || 0),
            status:       STATUS_MAP[t.status] || t.status || 'draft',
            rating:       t.avaliacao_media ?? t.rating ?? null,
            mainImage:    t.imagem_principal_url || null,
            duracao:      t.duracao_horas || null
        }));
        updateStats(allTours);
        currentPage = 1;
        render();
    }

    /* ── Render ─────────────────────────────────────────────── */
    function render() {
        if (!gridEl) return;
        let filtered = [...allTours];
        const q = (searchInput?.value || '').toLowerCase().trim();
        if (q) filtered = filtered.filter(t => t.title.toLowerCase().includes(q) || t.desc.toLowerCase().includes(q));
        if (statusFilter?.value !== 'all') filtered = filtered.filter(t => t.status === statusFilter.value);
        if (catFilter?.value !== 'all')    filtered = filtered.filter(t => t.category === catFilter.value);

        if (countEl) countEl.textContent = `${filtered.length} passeio${filtered.length !== 1 ? 's' : ''}`;

        const totalPages = Math.ceil(filtered.length / PER_PAGE);
        const page       = filtered.slice((currentPage - 1) * PER_PAGE, currentPage * PER_PAGE);

        gridEl.innerHTML = '';

        if (page.length === 0) {
            emptyEl && (emptyEl.style.display = 'block');
            if (emptyText) emptyText.textContent = (q || statusFilter?.value !== 'all' || catFilter?.value !== 'all')
                ? 'Nenhum passeio encontrado para os filtros selecionados.'
                : 'Clique em "Criar Novo Passeio" para começar a compartilhar suas aventuras na Mantiqueira.';
            if (emptyCreateBtn) emptyCreateBtn.style.display = (q || statusFilter?.value !== 'all' || catFilter?.value !== 'all') ? 'none' : '';
            if (paginationEl) paginationEl.style.display = 'none';
        } else {
            emptyEl && (emptyEl.style.display = 'none');
            page.forEach((tour, i) => {
                const wrap = document.createElement('div');
                wrap.innerHTML = buildCard(tour);
                const card = wrap.firstElementChild;
                card.style.animationDelay = `${i * 40}ms`;
                gridEl.appendChild(card);
            });
            renderPagination(totalPages);
            if (paginationEl) paginationEl.style.display = totalPages > 1 ? 'flex' : 'none';
        }
    }

    /* ── Build card ─────────────────────────────────────────── */
    function buildCard(t) {
        const img = t.mainImage
            ? `${API}/${t.mainImage.replace(/\\/g, '/')}`
            : '../assets/images/placeholder-passeio.svg';

        const price = t.price.toLocaleString('pt-BR', { style: 'currency', currency: 'BRL' });

        const ratingHtml = t.rating != null
            ? `<span class="mp-card-meta-item">
                <svg fill="#C49A6C" viewBox="0 0 24 24"><path d="M11.049 2.927c.3-.921 1.603-.921 1.902 0l1.519 4.674a1 1 0 00.95.69h4.915c.969 0 1.371 1.24.588 1.81l-3.976 2.888a1 1 0 00-.363 1.118l1.518 4.674c.3.922-.755 1.688-1.538 1.118l-3.976-2.888a1 1 0 00-1.176 0l-3.976 2.888c-.783.57-1.838-.197-1.538-1.118l1.518-4.674a1 1 0 00-.363-1.118l-3.976-2.888c-.784-.57-.38-1.81.588-1.81h4.914a1 1 0 00.951-.69l1.519-4.674z"/></svg>
                ${parseFloat(t.rating).toFixed(1)}</span>` : '';

        const duracaoHtml = t.duracao
            ? `<span class="mp-card-meta-item">
                <svg fill="none" viewBox="0 0 24 24" stroke="currentColor"><path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M12 8v4l3 3m6-3a9 9 0 11-18 0 9 9 0 0118 0z"/></svg>
                ${t.duracao}h</span>` : '';

        const isOn   = t.status === 'active' || t.status === 'pending';
        const togTip = isOn ? 'Desativar passeio' : 'Ativar passeio';
        const togSvg = isOn
            ? '<svg fill="none" viewBox="0 0 24 24" stroke="currentColor"><path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M18.364 18.364A9 9 0 005.636 5.636m12.728 12.728A9 9 0 015.636 5.636m12.728 12.728L5.636 5.636"/></svg>'
            : '<svg fill="none" viewBox="0 0 24 24" stroke="currentColor"><path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M9 12l2 2 4-4m6 2a9 9 0 11-18 0 9 9 0 0118 0z"/></svg>';

        return `
        <article class="mp-tour-card" data-tour-id="${t.id}">
            <div class="mp-card-img-wrap">
                <img class="mp-card-img" src="${img}" alt="${escHtml(t.title)}" loading="lazy"
                     onerror="this.src='../assets/images/placeholder-passeio.svg'">
                ${t.categoryLabel ? `<span class="mp-card-category-pill">${escHtml(t.categoryLabel)}</span>` : ''}
                <span class="mp-card-status-pill ${t.status}">${STATUS_LBL[t.status] || t.status}</span>
            </div>
            <div class="mp-card-body">
                <h3 class="mp-card-title">${escHtml(t.title)}</h3>
                ${t.desc ? `<p class="mp-card-desc">${escHtml(t.desc)}</p>` : ''}
                <div class="mp-card-meta">
                    ${ratingHtml}${duracaoHtml}
                    <span class="mp-card-price">${price}</span>
                </div>
                <div class="mp-card-actions">
                    <a href="../passeio?id=${t.id}" target="_blank" rel="noopener"
                       class="mp-btn mp-btn-outline mp-btn-sm" title="Ver no site">
                        <svg fill="none" viewBox="0 0 24 24" stroke="currentColor"><path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M15 12a3 3 0 11-6 0 3 3 0 016 0z"/><path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M2.458 12C3.732 7.943 7.523 5 12 5c4.478 0 8.268 2.943 9.542 7-1.274 4.057-5.064 7-9.542 7-4.477 0-8.268-2.943-9.542-7z"/></svg>
                        Ver
                    </a>
                    <a href="../criar-passeio.html?edit=${t.id}"
                       class="mp-btn mp-btn-outline mp-btn-sm" title="Editar passeio">
                        <svg fill="none" viewBox="0 0 24 24" stroke="currentColor"><path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M11 5H6a2 2 0 00-2 2v11a2 2 0 002 2h11a2 2 0 002-2v-5m-1.414-9.414a2 2 0 112.828 2.828L11.828 15H9v-2.828l8.586-8.586z"/></svg>
                        Editar
                    </a>
                    <button class="mp-btn mp-btn-ghost mp-btn-sm mp-btn-icon-only btn-toggle-status"
                            data-tour-id="${t.id}" data-current-status="${t.status}"
                            title="${togTip}" aria-label="${togTip}">${togSvg}</button>
                    <button class="mp-btn mp-btn-danger mp-btn-sm mp-btn-icon-only btn-delete-tour"
                            data-tour-id="${t.id}" title="Excluir passeio" aria-label="Excluir passeio">
                        <svg fill="none" viewBox="0 0 24 24" stroke="currentColor"><path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M19 7l-.867 12.142A2 2 0 0116.138 21H7.862a2 2 0 01-1.995-1.858L5 7m5 4v6m4-6v6m1-10V4a1 1 0 00-1-1h-4a1 1 0 00-1 1v3M4 7h16"/></svg>
                    </button>
                </div>
            </div>
        </article>`;
    }

    function escHtml(s) {
        return String(s).replace(/&/g,'&amp;').replace(/</g,'&lt;').replace(/>/g,'&gt;').replace(/"/g,'&quot;');
    }

    /* ── Pagination ─────────────────────────────────────────── */
    function renderPagination(total) {
        if (!paginationEl || total <= 1) return;
        paginationEl.innerHTML = '';

        const mkBtn = (label, page, disabled, active) => {
            const b = document.createElement('button');
            b.className = `mp-page-btn${active ? ' active' : ''}`;
            b.innerHTML = label;
            b.disabled  = disabled;
            if (active) b.setAttribute('aria-current', 'page');
            if (!disabled && !active) b.addEventListener('click', () => { currentPage = page; render(); paginationEl.scrollIntoView({ behavior: 'smooth', block: 'nearest' }); });
            return b;
        };

        paginationEl.appendChild(mkBtn('<svg fill="none" viewBox="0 0 24 24" stroke="currentColor"><path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M15 19l-7-7 7-7"/></svg>', currentPage - 1, currentPage === 1, false));

        let s = Math.max(1, currentPage - 2), e = Math.min(total, s + 4);
        if (e - s < 4) s = Math.max(1, e - 4);
        for (let i = s; i <= e; i++) paginationEl.appendChild(mkBtn(i, i, false, i === currentPage));

        paginationEl.appendChild(mkBtn('<svg fill="none" viewBox="0 0 24 24" stroke="currentColor"><path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M9 5l7 7-7 7"/></svg>', currentPage + 1, currentPage === total, false));
    }

    /* ── Category filter ────────────────────────────────────── */
    async function loadCategories() {
        if (!catFilter) return;
        try {
            for (const url of [`${API}/categorias`, `${API}/passeios/categorias`]) {
                const res = await fetch(url);
                if (res.ok) {
                    const d = await res.json();
                    const list = Array.isArray(d) ? d : (d.categorias || d.data || []);
                    if (list.length) {
                        list.forEach(c => {
                            const o = document.createElement('option');
                            o.value = c.slug || (c.nome || '').toLowerCase().replace(/\s/g, '-');
                            o.textContent = c.nome || c.label || c;
                            catFilter.appendChild(o);
                        });
                        return;
                    }
                }
            }
        } catch (_) {}
        // Fallback categories
        [['aventura','Aventura'],['cultural','Cultural'],['gastronomia','Gastronomia'],['natureza','Natureza'],['familia','Família']].forEach(([v,l]) => {
            const o = document.createElement('option');
            o.value = v; o.textContent = l;
            catFilter.appendChild(o);
        });
    }

    /* ── Event delegation ───────────────────────────────────── */
    gridEl?.addEventListener('click', async function (e) {

        const toggleBtn = e.target.closest('.btn-toggle-status');
        if (toggleBtn) {
            const id   = toggleBtn.dataset.tourId;
            const tour = allTours.find(t => String(t.id) === id);
            if (!tour) return;

            const next      = tour.status === 'active' ? 'inactive' : 'active';
            const apiStatus = next === 'active' ? 'ativo' : 'inativo';
            toggleBtn.disabled = true;

            try {
                const res = await fetch(`${API}/passeios/${id}`, {
                    method: 'PATCH',
                    headers: hdrs(true),
                    body: JSON.stringify({ status: apiStatus })
                });
                if (res.ok) {
                    tour.status = next;
                    toast('success', 'Status atualizado', `"${tour.title}" agora está ${next === 'active' ? 'ativo' : 'inativo'}.`);
                } else if (res.status === 404 || res.status === 405) {
                    // Try PUT if PATCH not supported
                    const res2 = await fetch(`${API}/passeios/${id}/status`, {
                        method: 'PUT',
                        headers: hdrs(true),
                        body: JSON.stringify({ status: apiStatus })
                    });
                    tour.status = next;
                    toast(res2.ok ? 'success' : 'info', 'Status atualizado', `"${tour.title}" ${next === 'active' ? 'ativado' : 'desativado'}.`);
                } else {
                    tour.status = next;
                    toast('info', 'Atualizado localmente', 'A sincronização com o servidor pode levar alguns instantes.');
                }
            } catch (_) {
                tour.status = next;
                toast('warning', 'Salvo localmente', 'Não foi possível sincronizar com o servidor.');
            }
            updateStats(allTours);
            render();
        }

        const deleteBtn = e.target.closest('.btn-delete-tour');
        if (deleteBtn) {
            const id   = deleteBtn.dataset.tourId;
            const tour = allTours.find(t => String(t.id) === id);
            if (!tour) return;

            confirm(
                'Excluir passeio?',
                `Tem certeza que deseja excluir <strong>"${escHtml(tour.title)}"</strong>?<br>Esta ação não pode ser desfeita.`,
                async () => {
                    try {
                        const res = await fetch(`${API}/passeios/${id}`, { method: 'DELETE', headers: hdrs() });
                        allTours = allTours.filter(t => String(t.id) !== id);
                        updateStats(allTours);
                        toast(res.ok || res.status === 204 ? 'success' : 'info', 'Passeio excluído', `"${tour.title}" foi removido.`);
                    } catch (_) {
                        allTours = allTours.filter(t => String(t.id) !== id);
                        updateStats(allTours);
                        toast('warning', 'Removido localmente', 'Não foi possível confirmar com o servidor.');
                    }
                    currentPage = 1;
                    render();
                }
            );
        }
    });

    /* ── Filters ────────────────────────────────────────────── */
    let debTimer;
    searchInput?.addEventListener('input', () => {
        clearTimeout(debTimer);
        debTimer = setTimeout(() => { currentPage = 1; render(); }, 220);
    });
    statusFilter?.addEventListener('change', () => { currentPage = 1; render(); });
    catFilter?.addEventListener('change',    () => { currentPage = 1; render(); });

    /* ── Init ───────────────────────────────────────────────── */
    loadCategories();
    fetchMyTours();
});
