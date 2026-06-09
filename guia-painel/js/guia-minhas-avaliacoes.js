// guia-painel/js/guia-minhas-avaliacoes.js

const API = 'http://localhost:3001/api';
const auth = new Auth();
function tok() { return auth.getTokenFromStorage(); }
function hdr() { return { 'Authorization': `Bearer ${tok()}` }; }

let state = { page: 1, passeioId: 'all', nota: 'all' };

document.addEventListener('DOMContentLoaded', async () => {
    if (!tok()) { window.location.href = '../login.html'; return; }
    await carregarFiltroPasseios();
    bindFiltros();
    carregar();
});

async function carregarFiltroPasseios() {
    try {
        const r = await fetch(`${API}/meus-passeios`, { headers: hdr() });
        if (!r.ok) return;
        const passeios = await r.json();
        const sel = document.getElementById('filterGuideReviewPasseio');
        if (sel) {
            passeios.forEach(p => {
                const opt = document.createElement('option');
                opt.value = p.id; opt.textContent = p.titulo;
                sel.appendChild(opt);
            });
        }
    } catch { /* ignora */ }
}

function bindFiltros() {
    document.getElementById('filterGuideReviewPasseio')?.addEventListener('change', () => { state.page = 1; carregar(); });
    document.getElementById('filterGuideReviewRating')?.addEventListener('change',  () => { state.page = 1; carregar(); });
}

async function carregar() {
    state.passeioId = document.getElementById('filterGuideReviewPasseio')?.value || 'all';
    state.nota      = document.getElementById('filterGuideReviewRating')?.value  || 'all';

    const params = new URLSearchParams({ page: state.page });
    if (state.passeioId !== 'all') params.set('passeioId', state.passeioId);
    if (state.nota      !== 'all') params.set('nota', state.nota);

    const container = document.getElementById('guideReviewsListContainer');
    if (container) container.innerHTML = '<div style="text-align:center;padding:2rem;color:#888;"><i class="fas fa-spinner fa-spin"></i> Carregando avaliações...</div>';

    try {
        const r = await fetch(`${API}/guia/avaliacoes?${params}`, { headers: hdr() });
        if (r.status === 401 || r.status === 403) { window.location.href = '../login.html'; return; }
        const data = await r.json();

        renderKPIs(data);
        renderDistribuicao(data.distribuicao || []);
        renderLista(data);
    } catch (err) {
        console.error('Erro avaliações:', err);
        if (container) container.innerHTML = '<p style="color:#c62828;text-align:center;">Erro ao carregar avaliações.</p>';
    }
}

function renderKPIs(data) {
    const mediaEl = document.getElementById('kpiAvgRating');
    if (mediaEl) {
        mediaEl.innerHTML = data.mediaGeral
            ? `${data.mediaGeral} <i class="fas fa-star" style="color:#FFD700;font-size:1rem;"></i>`
            : '—';
    }
    setText('kpiTotalReviews',        data.totalAvaliacoes ?? '—');
    setText('kpi5StarReviews',        data.estrelas5 ?? 0);
    setText('kpiUnansweredReviews',   data.semResposta ?? 0);
}

function renderDistribuicao(dist) {
    const el = document.getElementById('guideRatingBarsSummary');
    if (!el) return;
    const max = dist.reduce((m, d) => Math.max(m, d.count), 1);
    el.innerHTML = dist.map(d => {
        const pct = max > 0 ? Math.round((d.count / max) * 100) : 0;
        const stars = '★'.repeat(d.nota) + '☆'.repeat(5 - d.nota);
        return `
        <div style="display:flex;align-items:center;gap:8px;margin-bottom:6px;">
            <span style="min-width:20px;font-size:.8rem;color:#555;">${d.nota}</span>
            <span style="color:#FFD700;font-size:.75rem;">${stars}</span>
            <div style="flex:1;background:#eee;border-radius:4px;height:8px;overflow:hidden;">
                <div style="width:${pct}%;background:#FFD700;height:100%;border-radius:4px;transition:width .4s ease;"></div>
            </div>
            <span style="min-width:20px;font-size:.8rem;text-align:right;color:#555;">${d.count}</span>
        </div>`;
    }).join('');
}

function renderLista(data) {
    const container = document.getElementById('guideReviewsListContainer');
    const empty     = document.getElementById('emptyGuideReviewsState');
    const pagin     = document.querySelector('.guide-reviews-pagination');

    if (!data.avaliacoes?.length) {
        if (container) container.innerHTML = '';
        if (empty) empty.style.display = 'block';
        if (pagin) pagin.style.display = 'none';
        return;
    }
    if (empty) empty.style.display = 'none';

    container.innerHTML = data.avaliacoes.map(a => {
        const estrelas = '★'.repeat(a.nota) + '☆'.repeat(5 - a.nota);
        const avatar = a.avatar
            ? `http://localhost:3001/${a.avatar}`
            : '../assets/images/avatar-placeholder.svg';
        const dt = new Date(a.data).toLocaleDateString('pt-BR', { day: '2-digit', month: 'long', year: 'numeric' });
        return `
        <div class="review-card guide-review-card" style="background:#fff;border:1px solid #eee;border-radius:10px;padding:1.25rem;margin-bottom:1rem;">
            <div style="display:flex;align-items:center;gap:.75rem;margin-bottom:.75rem;">
                <img src="${avatar}" alt="${a.cliente}" style="width:44px;height:44px;border-radius:50%;object-fit:cover;border:2px solid #e8f5e9;"
                     onerror="this.src='../assets/images/avatar-placeholder.svg'">
                <div style="flex:1;">
                    <div style="font-weight:600;font-size:.95rem;">${a.cliente}</div>
                    <div style="font-size:.8rem;color:#888;">${dt} · ${a.passeio}</div>
                </div>
                <div style="color:#FFD700;font-size:1.1rem;letter-spacing:2px;">${estrelas}</div>
            </div>
            ${a.titulo ? `<div style="font-weight:600;margin-bottom:.4rem;">${a.titulo}</div>` : ''}
            <p style="color:#555;font-size:.9rem;margin:0 0 .75rem;">${a.comentario || ''}</p>
            ${a.resposta
                ? `<div style="background:#f5f5f5;border-left:3px solid #388e3c;padding:.6rem .9rem;border-radius:0 6px 6px 0;font-size:.85rem;">
                       <strong style="color:#388e3c;display:block;margin-bottom:4px;"><i class="fas fa-reply"></i> Sua resposta</strong>
                       ${a.resposta}
                   </div>`
                : `<button class="btn btn-sm btn-outline btn-responder-avaliacao" data-id="${a.id}" data-cliente="${a.cliente}" data-comentario="${(a.comentario||'').replace(/"/g,'&quot;')}" style="font-size:.8rem;">
                       <i class="fas fa-reply"></i> Responder
                   </button>`
            }
        </div>`;
    }).join('');

    // Paginação
    const pages = data.pages || 1;
    if (pagin) {
        if (pages <= 1) { pagin.style.display = 'none'; }
        else {
            pagin.style.display = 'flex'; pagin.innerHTML = '';
            const prev = mkBtn('<i class="fas fa-chevron-left"></i>', state.page === 1, () => { state.page--; carregar(); });
            pagin.appendChild(prev);
            for (let i = 1; i <= pages; i++) {
                const b = mkBtn(i, false, () => { state.page = i; carregar(); });
                b.classList.add(i === state.page ? 'btn-primary' : 'btn-outline');
                pagin.appendChild(b);
            }
            const next = mkBtn('<i class="fas fa-chevron-right"></i>', state.page === pages, () => { state.page++; carregar(); });
            pagin.appendChild(next);
        }
    }

    // Botões "Responder" — abre modal
    container.querySelectorAll('.btn-responder-avaliacao').forEach(btn => {
        btn.addEventListener('click', function () {
            abrirModalResposta(this.dataset.id, this.dataset.cliente, this.dataset.comentario);
        });
    });
}

// ── Modal de resposta ─────────────────────────────────────────────────────────
let _modalAvaliacaoId = null;

function abrirModalResposta(avaliacaoId, cliente, comentario) {
    _modalAvaliacaoId = avaliacaoId;
    const modal = document.getElementById('modalResponderAvaliacao');
    const preview = document.getElementById('modalReviewPreview');
    const textarea = document.getElementById('modalRespostaTextarea');
    if (!modal) return;
    if (preview) preview.innerHTML = `<strong>${cliente || 'Cliente'}</strong><br><em>"${comentario || ''}"</em>`;
    if (textarea) { textarea.value = ''; textarea.focus(); }
    modal.style.display = 'flex';
    document.body.style.overflow = 'hidden';
}

function fecharModalResposta() {
    const modal = document.getElementById('modalResponderAvaliacao');
    if (modal) modal.style.display = 'none';
    document.body.style.overflow = '';
    _modalAvaliacaoId = null;
}

document.addEventListener('DOMContentLoaded', () => {
    document.getElementById('btnFecharModalResposta')?.addEventListener('click', fecharModalResposta);
    document.getElementById('btnCancelarResposta')?.addEventListener('click', fecharModalResposta);
    document.getElementById('modalResponderAvaliacao')?.addEventListener('click', e => {
        if (e.target === e.currentTarget) fecharModalResposta();
    });
    document.getElementById('btnEnviarResposta')?.addEventListener('click', async () => {
        const textarea = document.getElementById('modalRespostaTextarea');
        const resposta = textarea?.value.trim();
        if (!resposta) { textarea?.focus(); return; }
        const btn = document.getElementById('btnEnviarResposta');
        btn.disabled = true;
        btn.innerHTML = '<i class="fas fa-spinner fa-spin"></i> Enviando...';
        await enviarResposta(_modalAvaliacaoId, resposta);
        btn.disabled = false;
        btn.innerHTML = '<i class="fas fa-paper-plane"></i> Enviar Resposta';
    });
});

async function enviarResposta(avaliacaoId, resposta) {
    try {
        const r = await fetch(`${API}/avaliacoes/${avaliacaoId}/resposta`, {
            method: 'PATCH',
            headers: { ...hdr(), 'Content-Type': 'application/json' },
            body: JSON.stringify({ resposta }),
        });
        if (r.ok) {
            fecharModalResposta();
            carregar();
        } else {
            const e = await r.json();
            alert(e.message || 'Erro ao enviar resposta.');
        }
    } catch {
        alert('Erro de conexão.');
    }
}

function mkBtn(label, disabled, onClick) {
    const b = document.createElement('button');
    b.innerHTML = String(label); b.className = 'btn btn-sm';
    b.disabled = disabled;
    b.addEventListener('click', onClick);
    return b;
}
function setText(id, val) {
    const el = document.getElementById(id);
    if (el) el.textContent = val;
}
