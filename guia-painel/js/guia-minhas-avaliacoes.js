// guia-painel/js/guia-minhas-avaliacoes.js  v3 — Blog Design

const API = '/api';
const auth = new Auth();
function tok() { return auth.getTokenFromStorage(); }
function hdr() { return { 'Authorization': `Bearer ${tok()}` }; }

let state = { page: 1, passeioId: 'all', nota: 'all', sortBy: 'recent' };

document.addEventListener('DOMContentLoaded', async () => {
    if (!tok()) { window.location.href = '../login.html'; return; }
    await carregarFiltroPasseios();
    bindFiltros();
    bindModal();
    carregar();
});

/* ── Passeio filter ──────────────────────────────────────── */
async function carregarFiltroPasseios() {
    try {
        const r = await fetch(`${API}/meus-passeios`, { headers: hdr() });
        if (!r.ok) return;
        const passeios = await r.json();
        const sel = document.getElementById('filterGuideReviewPasseio');
        if (sel) {
            passeios.forEach(p => {
                const opt = document.createElement('option');
                opt.value = p.id;
                opt.textContent = p.titulo;
                sel.appendChild(opt);
            });
        }
    } catch { /* silently ignore */ }
}

function bindFiltros() {
    document.getElementById('filterGuideReviewPasseio')?.addEventListener('change', () => { state.page = 1; carregar(); });
    document.getElementById('filterGuideReviewRating')?.addEventListener('change',  () => { state.page = 1; carregar(); });
    document.getElementById('filterGuideReviewSort')?.addEventListener('change',   () => { state.page = 1; carregar(); });
}

/* ── Load ────────────────────────────────────────────────── */
async function carregar() {
    state.passeioId = document.getElementById('filterGuideReviewPasseio')?.value || 'all';
    state.nota      = document.getElementById('filterGuideReviewRating')?.value  || 'all';
    state.sortBy    = document.getElementById('filterGuideReviewSort')?.value    || 'recent';

    const params = new URLSearchParams({ page: state.page });
    if (state.passeioId !== 'all') params.set('passeioId', state.passeioId);
    if (state.nota      !== 'all') params.set('nota', state.nota);
    if (state.sortBy && state.sortBy !== 'recent') params.set('sortBy', state.sortBy);

    renderSkeleton();

    try {
        const r = await fetch(`${API}/guia/avaliacoes?${params}`, { headers: hdr() });
        if (r.status === 401 || r.status === 403) { window.location.href = '../login.html'; return; }
        if (!r.ok) throw new Error(`HTTP ${r.status}`);
        const data = await r.json();

        renderKPIs(data);
        renderHeroRating(data.mediaGeral);
        renderDistribuicao(data.distribuicao || []);
        renderCount(data.total);
        renderLista(data);
    } catch (err) {
        console.error('Erro avaliações:', err);
        const container = document.getElementById('guideReviewsListContainer');
        if (container) container.innerHTML = `<div class="ga-empty">
            <svg fill="none" viewBox="0 0 24 24" stroke="currentColor"><circle cx="12" cy="12" r="10" stroke-width="1.5"/><path d="M15 9l-6 6m0-6l6 6" stroke-width="2" stroke-linecap="round"/></svg>
            <h3 class="ga-empty-title">Erro ao carregar</h3>
            <p class="ga-empty-sub"><button onclick="carregar()" style="color:var(--ga-primary);background:none;border:none;cursor:pointer;font-weight:700;text-decoration:underline;font-family:var(--ga-font-ui)">Tentar novamente</button></p>
        </div>`;
        gaToast('Não foi possível carregar as avaliações.', 'error');
    }
}

/* ── Hero rating ─────────────────────────────────────────── */
function renderHeroRating(media) {
    const numEl   = document.getElementById('gaHeroRating');
    const starsEl = document.getElementById('gaHeroStars');
    if (numEl)   numEl.textContent = media ? media : '—';
    if (starsEl) starsEl.innerHTML = media ? renderStars(parseFloat(media), 18, true) : '';
}

/* ── KPIs ────────────────────────────────────────────────── */
function renderKPIs(data) {
    setText('kpiTotalReviews',      data.totalAvaliacoes ?? '—');
    setText('kpi5StarReviews',      data.estrelas5       ?? '—');
    setText('kpiUnansweredReviews', data.semResposta      ?? '—');

    // Satisfaction: % of reviews with nota >= 4
    const sat = data.distribuicao
        ? (() => {
            const total = data.distribuicao.reduce((s, d) => s + d.count, 0);
            const pos   = data.distribuicao.filter(d => d.nota >= 4).reduce((s, d) => s + d.count, 0);
            return total > 0 ? Math.round((pos / total) * 100) : null;
        })()
        : null;
    setText('kpiSatisfacao', sat !== null ? `${sat}%` : '—');

    // Colour the "não respondidas" stat
    const pendEl   = document.getElementById('kpiUnansweredReviews');
    const iconEl   = document.getElementById('gaStatPendenteIcon');
    const pending  = data.semResposta ?? 0;
    if (pendEl) {
        pendEl.className = `ga-stat-value${pending > 0 ? ' warning' : ''}`;
    }
    if (iconEl) {
        iconEl.className = `ga-stat-icon ${pending > 0 ? 'warning' : 'success'}`;
    }
}

function renderCount(total) {
    const el = document.getElementById('gaCount');
    if (el) el.textContent = total ? `${total} avaliação${total !== 1 ? 'ões' : ''}` : '';
}

/* ── Distribution ────────────────────────────────────────── */
function renderDistribuicao(dist) {
    const el = document.getElementById('guideRatingBarsSummary');
    if (!el) return;
    const max = dist.reduce((m, d) => Math.max(m, d.count), 1);

    el.innerHTML = dist.map((d, i) => {
        const pct = max > 0 ? Math.round((d.count / max) * 100) : 0;
        return `
        <div class="ga-dist-row">
            <span class="ga-dist-label">${d.nota}</span>
            <div class="ga-dist-stars">${renderStars(d.nota, 10)}</div>
            <div class="ga-dist-track">
                <div class="ga-dist-fill" style="width:${pct}%;--i:${i}"></div>
            </div>
            <span class="ga-dist-count">${d.count}</span>
        </div>`;
    }).join('');
}

/* ── Review list ─────────────────────────────────────────── */
function renderSkeleton() {
    const container = document.getElementById('guideReviewsListContainer');
    const empty     = document.getElementById('emptyGuideReviewsState');
    const pagin     = document.getElementById('gaReviewsPagination');
    if (empty) empty.style.display = 'none';
    if (pagin) pagin.style.display = 'none';
    if (!container) return;
    container.innerHTML = Array.from({ length: 4 }, () => `
        <div class="ga-skel-card">
            <div style="display:flex;align-items:center;gap:.875rem;margin-bottom:.75rem;">
                <div style="width:44px;height:44px;border-radius:50%;background:var(--ga-border);flex-shrink:0;"></div>
                <div style="flex:1;">
                    <div class="ga-skel-line w50 h8" style="margin-bottom:6px;"></div>
                    <div class="ga-skel-line w70 h8"></div>
                </div>
            </div>
            <div class="ga-skel-line w90" style="margin-bottom:6px;"></div>
            <div class="ga-skel-line w70" style="margin-bottom:6px;"></div>
            <div class="ga-skel-line w50"></div>
        </div>`
    ).join('');
}

function renderLista(data) {
    const container = document.getElementById('guideReviewsListContainer');
    const empty     = document.getElementById('emptyGuideReviewsState');
    const pagin     = document.getElementById('gaReviewsPagination');

    if (!data.avaliacoes?.length) {
        if (container) container.innerHTML = '';
        if (empty)     empty.style.display = 'flex';
        if (pagin)     pagin.style.display = 'none';
        return;
    }
    if (empty) empty.style.display = 'none';

    container.innerHTML = data.avaliacoes.map(a => {
        const avatar = a.avatar
            ? (a.avatar.startsWith('http') ? a.avatar : `/api/${a.avatar}`)
            : '../assets/images/avatar-placeholder.svg';
        const dt = new Date(a.data).toLocaleDateString('pt-BR', { day: '2-digit', month: 'long', year: 'numeric' });
        const responseSection = a.resposta
            ? `<div class="ga-review-response">
                <div class="ga-review-response-icon">
                    <svg fill="none" viewBox="0 0 24 24" stroke="currentColor"><path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M3 10h10a8 8 0 018 8v2M3 10l4-4m-4 4l4 4"/></svg>
                </div>
                <div class="ga-review-response-body">
                    <span class="ga-review-response-label">Sua resposta</span>
                    <p class="ga-review-response-text">${escHtml(a.resposta)}</p>
                </div>
               </div>`
            : `<button class="ga-respond-btn btn-responder-avaliacao"
                   data-id="${a.id}"
                   data-cliente="${escAttr(a.cliente)}"
                   data-nota="${a.nota}"
                   data-comentario="${escAttr(a.comentario || '')}">
                   <svg fill="none" viewBox="0 0 24 24" stroke="currentColor"><path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M3 10h10a8 8 0 018 8v2M3 10l4-4m-4 4l4 4"/></svg>
                   Responder
               </button>`;

        return `<div class="ga-review-card">
            <div class="ga-review-head">
                <img class="ga-review-avatar" src="${avatar}" alt="${escAttr(a.cliente)}"
                     onerror="this.src='../assets/images/avatar-placeholder.svg'">
                <div class="ga-review-meta">
                    <p class="ga-review-client">${escHtml(a.cliente)}</p>
                    <p class="ga-review-sub">${escHtml(a.passeio)} · ${dt}</p>
                </div>
                <div class="ga-stars-wrap" aria-label="${a.nota} estrelas">${renderStars(a.nota, 14)}</div>
            </div>
            <div class="ga-review-body">
                ${a.titulo ? `<h4 class="ga-review-title">${escHtml(a.titulo)}</h4>` : ''}
                <p class="ga-review-comment">${escHtml(a.comentario || '')}</p>
            </div>
            ${responseSection}
        </div>`;
    }).join('');

    // Stagger in
    requestAnimationFrame(() => {
        container.querySelectorAll('.ga-review-card').forEach((c, i) => {
            c.style.transitionDelay = `${i * 40}ms`;
            c.classList.add('ga-in');
        });
    });

    // Respond buttons
    container.querySelectorAll('.btn-responder-avaliacao').forEach(btn => {
        btn.addEventListener('click', function () {
            abrirModalResposta(this.dataset.id, this.dataset.cliente, this.dataset.nota, this.dataset.comentario);
        });
    });

    // Pagination
    renderPaginacao(data.page, data.pages, pagin);
}

/* ── Pagination ──────────────────────────────────────────── */
function renderPaginacao(page, pages, el) {
    if (!el) return;
    if (!pages || pages <= 1) { el.style.display = 'none'; return; }
    el.style.display = 'flex';
    el.innerHTML = '';

    const prev = mkPageBtn('‹', page === 1, () => { state.page--; carregar(); });
    el.appendChild(prev);

    const range = buildRange(page, pages);
    range.forEach(item => {
        if (item === '…') {
            const dot = document.createElement('span');
            dot.className = 'ga-page-dot'; dot.textContent = '…';
            el.appendChild(dot);
        } else {
            const b = mkPageBtn(item, false, () => { state.page = item; carregar(); });
            if (item === page) b.classList.add('ga-page-btn--active');
            el.appendChild(b);
        }
    });

    const next = mkPageBtn('›', page === pages, () => { state.page++; carregar(); });
    el.appendChild(next);
}

function buildRange(page, pages) {
    if (pages <= 7) return Array.from({ length: pages }, (_, i) => i + 1);
    const r = [1];
    if (page > 3) r.push('…');
    for (let i = Math.max(2, page - 1); i <= Math.min(pages - 1, page + 1); i++) r.push(i);
    if (page < pages - 2) r.push('…');
    r.push(pages);
    return r;
}

function mkPageBtn(label, disabled, onClick) {
    const b = document.createElement('button');
    b.innerHTML = String(label);
    b.className = 'ga-page-btn';
    b.disabled  = disabled;
    b.addEventListener('click', onClick);
    return b;
}

/* ── Modal ───────────────────────────────────────────────── */
let _modalAvaliacaoId = null;

function bindModal() {
    document.getElementById('btnFecharModalResposta')?.addEventListener('click', fecharModal);
    document.getElementById('btnCancelarResposta')?.addEventListener('click',    fecharModal);
    document.getElementById('modalResponderAvaliacao')?.addEventListener('click', e => {
        if (e.target === e.currentTarget) fecharModal();
    });
    document.addEventListener('keydown', e => { if (e.key === 'Escape') fecharModal(); });
    document.getElementById('btnEnviarResposta')?.addEventListener('click', async () => {
        const textarea = document.getElementById('modalRespostaTextarea');
        const resposta = textarea?.value.trim();
        if (!resposta) { textarea?.focus(); gaToast('Escreva uma resposta antes de enviar.', 'info'); return; }
        const btn = document.getElementById('btnEnviarResposta');
        if (btn) {
            btn.disabled = true;
            btn.innerHTML = `<svg style="animation:gaSpin 1s linear infinite;width:13px;height:13px" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M21 12a9 9 0 1 1-18 0 9 9 0 0 1 18 0" stroke-linecap="round"/></svg> Enviando…`;
        }
        await enviarResposta(_modalAvaliacaoId, resposta);
        if (btn) {
            btn.disabled = false;
            btn.innerHTML = `<svg fill="none" viewBox="0 0 24 24" stroke="currentColor"><path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M12 19l9 2-9-18-9 18 9-2zm0 0v-8"/></svg> Enviar Resposta`;
        }
    });
}

function abrirModalResposta(avaliacaoId, cliente, nota, comentario) {
    _modalAvaliacaoId = avaliacaoId;
    const modal    = document.getElementById('modalResponderAvaliacao');
    const preview  = document.getElementById('modalReviewPreview');
    const textarea = document.getElementById('modalRespostaTextarea');
    if (!modal) return;

    if (preview) {
        const notaNum = parseInt(nota) || 0;
        preview.innerHTML = `
            <div class="ga-modal-preview-client">
                <span>${escHtml(cliente || 'Cliente')}</span>
                <div style="display:flex;gap:2px;align-items:center;">${renderStars(notaNum, 12)}</div>
            </div>
            <p class="ga-modal-preview-comment">"${escHtml(comentario || '')}"</p>`;
    }
    if (textarea) { textarea.value = ''; }
    modal.classList.add('ga-open');
    document.body.style.overflow = 'hidden';
    requestAnimationFrame(() => textarea?.focus());
}

function fecharModal() {
    const modal = document.getElementById('modalResponderAvaliacao');
    if (modal) modal.classList.remove('ga-open');
    document.body.style.overflow = '';
    _modalAvaliacaoId = null;
}

async function enviarResposta(avaliacaoId, resposta) {
    try {
        const r = await fetch(`${API}/avaliacoes/${avaliacaoId}/resposta`, {
            method:  'PATCH',
            headers: { ...hdr(), 'Content-Type': 'application/json' },
            body:    JSON.stringify({ resposta }),
        });
        if (r.ok) {
            fecharModal();
            gaToast('Resposta publicada com sucesso!', 'success');
            carregar();
        } else {
            const e = await r.json().catch(() => ({}));
            gaToast(e.message || 'Erro ao enviar resposta.', 'error');
        }
    } catch {
        gaToast('Erro de conexão. Tente novamente.', 'error');
    }
}

/* ── Helpers ─────────────────────────────────────────────── */
function renderStars(nota, size = 14, hero = false) {
    return Array.from({ length: 5 }, (_, i) => {
        const filled = i < Math.round(nota);
        const half   = !filled && i < nota;
        const color  = filled || half ? '#F59E0B' : (hero ? 'rgba(255,255,255,.3)' : '#d4dbd6');
        const strokeC = filled || half ? '#F59E0B' : (hero ? 'rgba(255,255,255,.4)' : '#c4cfc8');
        return `<svg width="${size}" height="${size}" viewBox="0 0 24 24" fill="${filled ? color : 'none'}" stroke="${strokeC}" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round">
            <path d="M11.049 2.927c.3-.921 1.603-.921 1.902 0l1.519 4.674a1 1 0 00.95.69h4.915c.969 0 1.371 1.24.588 1.81l-3.976 2.888a1 1 0 00-.363 1.118l1.518 4.674c.3.922-.755 1.688-1.538 1.118l-3.976-2.888a1 1 0 00-1.176 0l-3.976 2.888c-.783.57-1.838-.197-1.538-1.118l1.518-4.674a1 1 0 00-.363-1.118L2.98 8.72c-.783-.57-.38-1.81.588-1.81h4.914a1 1 0 00.951-.69l1.519-4.674z"/>
        </svg>`;
    }).join('');
}

function escHtml(s) {
    return String(s ?? '').replace(/&/g,'&amp;').replace(/</g,'&lt;').replace(/>/g,'&gt;').replace(/"/g,'&quot;');
}
function escAttr(s) {
    return String(s ?? '').replace(/"/g, '&quot;').replace(/'/g, '&#39;');
}
function setText(id, val) {
    const el = document.getElementById(id);
    if (el) el.textContent = String(val);
}

/* ── Toast ───────────────────────────────────────────────── */
const GA_TSVG = {
    success:`<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M22 11.08V12a10 10 0 1 1-5.93-9.14"/><polyline points="22 4 12 14.01 9 11.01"/></svg>`,
    error:  `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><circle cx="12" cy="12" r="10"/><line x1="15" y1="9" x2="9" y2="15"/><line x1="9" y1="9" x2="15" y2="15"/></svg>`,
    info:   `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><circle cx="12" cy="12" r="10"/><line x1="12" y1="8" x2="12" y2="12"/><line x1="12" y1="16" x2="12.01" y2="16"/></svg>`,
};
function gaToast(msg, type = 'info', ms = 4500) {
    const area = document.getElementById('gaToastArea');
    if (!area) return;
    const el = document.createElement('div');
    el.className = `ga-toast ga-toast--${type}`;
    el.setAttribute('role', 'alert');
    el.innerHTML = `${GA_TSVG[type] || GA_TSVG.info}<span>${escHtml(msg)}</span>`;
    area.appendChild(el);
    requestAnimationFrame(() => requestAnimationFrame(() => el.classList.add('ga-show')));
    setTimeout(() => {
        el.classList.remove('ga-show');
        el.classList.add('ga-hide');
        el.addEventListener('transitionend', () => el.remove(), { once: true });
    }, ms);
}
