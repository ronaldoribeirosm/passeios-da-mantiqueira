// guia-painel/js/guia-minhas-reservas.js  v2

const API = '/api';
const auth = new Auth();
function tok() { return auth.getTokenFromStorage(); }
function hdr() { return { 'Authorization': `Bearer ${tok()}` }; }

const STATUS_LABEL = {
    confirmada:             { label: 'Confirmada',           cls: 'confirmada'           },
    pendente_pagamento:     { label: 'Aguardando Pagamento', cls: 'pendente_pagamento'   },
    cancelada_pelo_usuario: { label: 'Canc. pelo Cliente',  cls: 'cancelada_pelo_usuario' },
    cancelada_pelo_guia:    { label: 'Canc. pelo Guia',     cls: 'cancelada_pelo_guia'   },
    concluida:              { label: 'Concluída',            cls: 'concluida'             },
    nao_compareceu:         { label: 'Não Compareceu',       cls: 'nao_compareceu'        },
};

const STATUS_ICON = {
    confirmada:             `<svg fill="none" viewBox="0 0 24 24" stroke="currentColor"><path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M9 12l2 2 4-4m6 2a9 9 0 11-18 0 9 9 0 0118 0z"/></svg>`,
    pendente_pagamento:     `<svg fill="none" viewBox="0 0 24 24" stroke="currentColor"><path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M12 8v4l3 3m6-3a9 9 0 11-18 0 9 9 0 0118 0z"/></svg>`,
    cancelada_pelo_usuario: `<svg fill="none" viewBox="0 0 24 24" stroke="currentColor"><path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M10 14l2-2m0 0l2-2m-2 2l-2-2m2 2l2 2m7-2a9 9 0 11-18 0 9 9 0 0118 0z"/></svg>`,
    cancelada_pelo_guia:    `<svg fill="none" viewBox="0 0 24 24" stroke="currentColor"><path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M10 14l2-2m0 0l2-2m-2 2l-2-2m2 2l2 2m7-2a9 9 0 11-18 0 9 9 0 0118 0z"/></svg>`,
    concluida:              `<svg fill="none" viewBox="0 0 24 24" stroke="currentColor"><path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M5 13l4 4L19 7"/></svg>`,
    nao_compareceu:         `<svg fill="none" viewBox="0 0 24 24" stroke="currentColor"><path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M8.228 9c.549-1.165 2.03-2 3.772-2 2.21 0 4 1.343 4 3 0 1.4-1.278 2.575-3.006 2.907-.542.104-.994.54-.994 1.093m0 3h.01M21 12a9 9 0 11-18 0 9 9 0 0118 0z"/></svg>`,
};

const METODO = { card: 'Cartão de Crédito', pix: 'PIX', boleto: 'Boleto' };

let state = { page: 1, status: 'all', busca: '', dataInicio: '', dataFim: '' };
let meusPasSeios = [];

document.addEventListener('DOMContentLoaded', async () => {
    if (!tok()) { window.location.href = '../login.html'; return; }
    await carregarFiltroPasseios();
    bindFiltros();
    carregar();
    bindModal();
});

/* ── Passeio filter ──────────────────────────────────────── */
async function carregarFiltroPasseios() {
    try {
        const r = await fetch(`${API}/meus-passeios`, { headers: hdr() });
        if (!r.ok) return;
        meusPasSeios = await r.json();
        const sel = document.getElementById('filterGuideBookingPasseio');
        if (sel) {
            meusPasSeios.forEach(p => {
                const opt = document.createElement('option');
                opt.value = p.id; opt.textContent = p.titulo;
                sel.appendChild(opt);
            });
        }
    } catch { /* ignora */ }
}

/* ── Filters ─────────────────────────────────────────────── */
function bindFiltros() {
    document.getElementById('filterGuideBookingPasseio')?.addEventListener('change', () => { state.page = 1; carregar(); });
    document.getElementById('filterGuideBookingStatus')?.addEventListener('change',  () => { state.page = 1; carregar(); });

    let debounce;
    document.getElementById('guideBookingSearch')?.addEventListener('input', function () {
        clearTimeout(debounce);
        debounce = setTimeout(() => { state.busca = this.value.trim(); state.page = 1; carregar(); }, 220);
    });

    const dateInput = document.getElementById('filterGuideBookingDateRange');
    if (dateInput) {
        const wrapper = document.createElement('div');
        wrapper.className = 'date-range-wrapper';
        wrapper.innerHTML = `
            <i class="fas fa-calendar-alt dr-icon"></i>
            <input type="date" id="filterDateInicio" class="date-range-input" title="Data de início">
            <span class="date-range-sep">→</span>
            <input type="date" id="filterDateFim" class="date-range-input dr-fim" title="Data de fim" disabled>
            <button type="button" id="clearDateRange" class="date-range-clear" title="Limpar datas" style="display:none;">
                <i class="fas fa-times"></i>
            </button>
        `;
        dateInput.replaceWith(wrapper);

        const ini = document.getElementById('filterDateInicio');
        const fim = document.getElementById('filterDateFim');
        const clr = document.getElementById('clearDateRange');

        ini.addEventListener('change', function () {
            const val = this.value;
            state.dataInicio = val;
            state.page = 1;
            if (val) {
                fim.min = val;
                if (fim.value && fim.value < val) { fim.value = ''; state.dataFim = ''; }
                fim.disabled = false;
                fim.showPicker?.();
                fim.focus();
            } else {
                fim.disabled = true; fim.value = ''; fim.removeAttribute('min');
                state.dataFim = '';
                if (clr) clr.style.display = 'none';
            }
            carregar();
        });

        fim.addEventListener('change', function () {
            state.dataFim = this.value;
            state.page = 1;
            if (clr) clr.style.display = (ini.value || this.value) ? 'flex' : 'none';
            carregar();
        });

        if (clr) {
            clr.addEventListener('click', () => {
                ini.value = ''; fim.value = ''; fim.disabled = true; fim.removeAttribute('min');
                state.dataInicio = ''; state.dataFim = ''; state.page = 1;
                clr.style.display = 'none';
                carregar();
            });
        }
    }

    document.getElementById('clearGuideBookingFilters')?.addEventListener('click', () => {
        const ps = document.getElementById('filterGuideBookingPasseio');
        const st = document.getElementById('filterGuideBookingStatus');
        const bk = document.getElementById('guideBookingSearch');
        const di = document.getElementById('filterDateInicio');
        const df = document.getElementById('filterDateFim');
        if (ps) ps.value = 'all';
        if (st) st.value = 'all';
        if (bk) bk.value = '';
        if (di) di.value = '';
        if (df) { df.value = ''; df.disabled = true; df.removeAttribute('min'); }
        const clr2 = document.getElementById('clearDateRange');
        if (clr2) clr2.style.display = 'none';
        state = { page: 1, status: 'all', busca: '', dataInicio: '', dataFim: '' };
        carregar();
    });

    document.getElementById('exportGuideBookings')?.addEventListener('click', exportarCSV);
}

/* ── Params ──────────────────────────────────────────────── */
function buildParams(page = state.page) {
    const passeioId = document.getElementById('filterGuideBookingPasseio')?.value || 'all';
    const status    = document.getElementById('filterGuideBookingStatus')?.value  || 'all';
    const params = new URLSearchParams({ page });
    if (status    !== 'all') params.set('status',    status);
    if (passeioId !== 'all') params.set('passeioId', passeioId);
    if (state.busca)         params.set('busca',     state.busca);
    if (state.dataInicio)    params.set('dataInicio', state.dataInicio);
    if (state.dataFim)       params.set('dataFim',    state.dataFim);
    return params;
}

/* ── Load ────────────────────────────────────────────────── */
async function carregar() {
    const params = buildParams();
    setLoading(true);
    try {
        const r = await fetch(`${API}/guia/reservas?${params}`, { headers: hdr() });
        if (r.status === 401 || r.status === 403) { window.location.href = '../login.html'; return; }
        const data = await r.json();
        renderKPIs(data);
        renderLista(data);
    } catch (err) {
        console.error(err);
        mrToast('Erro', 'Não foi possível carregar as reservas.', 'error');
        setLoading(false);
    }
}

/* ── KPIs ────────────────────────────────────────────────── */
function renderKPIs(data) {
    const reservas = data.reservas || [];
    const hoje = new Date().toDateString();
    const hoje7 = new Date(); hoje7.setDate(hoje7.getDate() + 7);

    const confirmadas = reservas.filter(r => r.status === 'confirmada');
    const hojeCount   = confirmadas.filter(r => new Date(r.dataHora).toDateString() === hoje).length;
    const prox7Count  = confirmadas.filter(r => new Date(r.dataHora) <= hoje7).length;
    const pendCount   = reservas.filter(r => r.status === 'pendente_pagamento').length;
    const participantes7 = confirmadas.filter(r => new Date(r.dataHora) <= hoje7).reduce((s, r) => s + (r.participantes || 0), 0);

    setText('kpiBookingsToday',         hojeCount);
    setText('kpiBookingsNext7Days',     prox7Count);
    setText('kpiBookingsPending',       pendCount);
    setText('kpiParticipantsNext7Days', participantes7);
}

/* ── Render list ─────────────────────────────────────────── */
function renderLista(data) {
    const container = document.getElementById('guideBookingsTableBody');
    const empty     = document.getElementById('emptyGuideBookingsStateTable');
    const pagin     = document.querySelector('.guide-bookings-pagination');

    setText('guideBookingsCount', `${data.total || 0} reserva${data.total !== 1 ? 's' : ''}`);
    setLoading(false);

    if (!data.reservas?.length) {
        if (container) container.innerHTML = '';
        if (empty) empty.style.display = 'block';
        if (pagin) pagin.style.display = 'none';
        return;
    }
    if (empty) empty.style.display = 'none';

    container.innerHTML = data.reservas.map((r, i) => buildCard(r, i)).join('');

    // Attach detail button listeners
    container.querySelectorAll('[data-res-detail]').forEach(btn => {
        btn.addEventListener('click', () => {
            const idx = Number(btn.dataset.resDetail);
            openModal(data.reservas[idx]);
        });
    });

    if (pagin) renderPaginacao(pagin, data.page, data.pages);
}

function buildCard(r, idx) {
    const st  = STATUS_LABEL[r.status] || { label: r.status, cls: 'nao_compareceu' };
    const ico = STATUS_ICON[r.status]  || STATUS_ICON.nao_compareceu;
    const dt  = r.dataHora
        ? new Date(r.dataHora).toLocaleString('pt-BR', { day: '2-digit', month: '2-digit', year: 'numeric', hour: '2-digit', minute: '2-digit' })
        : '—';
    const valor = typeof r.valor === 'number' ? `R$ ${r.valor.toFixed(2).replace('.', ',')}` : '—';
    const met   = METODO[r.metodoPagamento] || r.metodoPagamento || '—';

    return `
    <div class="mr-res-card" style="animation-delay:${idx * 40}ms">
        <div class="mr-res-head">
            <span class="mr-res-code">${escHtml(r.codigo || '—')}</span>
            <span class="mr-badge ${st.cls}">${ico}${st.label}</span>
            <span class="mr-res-date">
                <svg fill="none" viewBox="0 0 24 24" stroke="currentColor"><path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M8 7V3m8 4V3m-9 8h10M5 21h14a2 2 0 002-2V7a2 2 0 00-2-2H5a2 2 0 00-2 2v12a2 2 0 002 2z"/></svg>
                ${dt}
            </span>
        </div>
        <div class="mr-res-body">
            <p class="mr-res-tour">${escHtml(r.passeio || '—')}</p>
            <div class="mr-res-meta">
                <span class="mr-res-meta-item">
                    <svg fill="none" viewBox="0 0 24 24" stroke="currentColor"><path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M16 7a4 4 0 11-8 0 4 4 0 018 0zM12 14a7 7 0 00-7 7h14a7 7 0 00-7-7z"/></svg>
                    ${escHtml(r.cliente || '—')}
                </span>
                <span class="mr-res-meta-sep">·</span>
                <span class="mr-res-meta-item">
                    <svg fill="none" viewBox="0 0 24 24" stroke="currentColor"><path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M17 20h5v-2a3 3 0 00-5.356-1.857M17 20H7m10 0v-2c0-.656-.126-1.283-.356-1.857M7 20H2v-2a3 3 0 015.356-1.857M7 20v-2c0-.656.126-1.283.356-1.857m0 0a5.002 5.002 0 019.288 0M15 7a3 3 0 11-6 0 3 3 0 016 0z"/></svg>
                    ${r.participantes || 0} participante${r.participantes !== 1 ? 's' : ''}
                </span>
                <span class="mr-res-meta-sep">·</span>
                <span class="mr-res-meta-item">
                    <svg fill="none" viewBox="0 0 24 24" stroke="currentColor"><path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M3 10h18M7 15h1m4 0h1m-7 4h12a3 3 0 003-3V8a3 3 0 00-3-3H6a3 3 0 00-3 3v8a3 3 0 003 3z"/></svg>
                    ${escHtml(met)}
                </span>
            </div>
        </div>
        <div class="mr-res-foot">
            <span class="mr-res-value">${valor}</span>
            <div class="mr-res-actions">
                <button class="mr-btn mr-btn-outline mr-btn-sm" data-res-detail="${idx}">
                    <svg fill="none" viewBox="0 0 24 24" stroke="currentColor"><path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M15 12a3 3 0 11-6 0 3 3 0 016 0z"/><path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M2.458 12C3.732 7.943 7.523 5 12 5c4.478 0 8.268 2.943 9.542 7-1.274 4.057-5.064 7-9.542 7-4.477 0-8.268-2.943-9.542-7z"/></svg>
                    Ver detalhes
                </button>
            </div>
        </div>
    </div>`;
}

/* ── Pagination ──────────────────────────────────────────── */
function renderPaginacao(container, page, pages) {
    if (!pages || pages <= 1) { container.style.display = 'none'; return; }
    container.style.display = 'flex';
    container.innerHTML = '';

    const prev = mkPageBtn('', page === 1, () => { state.page--; carregar(); }, true, false);
    container.appendChild(prev);

    for (let i = 1; i <= pages; i++) {
        const b = mkPageBtn(i, false, () => { state.page = i; carregar(); }, false, i === page);
        container.appendChild(b);
    }

    const next = mkPageBtn('', page === pages, () => { state.page++; carregar(); }, false, false, true);
    container.appendChild(next);
}

function mkPageBtn(label, disabled, onClick, isPrev, isActive, isNext) {
    const b = document.createElement('button');
    b.className = 'mr-page-btn' + (isActive ? ' active' : '');
    b.disabled  = disabled;
    if (isPrev) {
        b.innerHTML = `<svg fill="none" viewBox="0 0 24 24" stroke="currentColor"><path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M15 19l-7-7 7-7"/></svg>`;
        b.setAttribute('aria-label', 'Página anterior');
    } else if (isNext) {
        b.innerHTML = `<svg fill="none" viewBox="0 0 24 24" stroke="currentColor"><path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M9 5l7 7-7 7"/></svg>`;
        b.setAttribute('aria-label', 'Próxima página');
    } else {
        b.textContent = label;
        b.setAttribute('aria-label', `Página ${label}`);
        if (isActive) b.setAttribute('aria-current', 'page');
    }
    b.addEventListener('click', onClick);
    return b;
}

/* ── Modal ───────────────────────────────────────────────── */
function bindModal() {
    const close = () => {
        const modal = document.getElementById('bookingDetailsModal');
        if (modal) modal.style.display = 'none';
    };
    document.getElementById('mrModalClose')?.addEventListener('click', close);
    document.getElementById('mrModalCloseBtn')?.addEventListener('click', close);
    document.getElementById('mrModalBackdrop')?.addEventListener('click', (e) => {
        if (e.target === e.currentTarget) close();
    });
    document.addEventListener('keydown', (e) => {
        if (e.key === 'Escape') close();
    });
}

function openModal(r) {
    const modal = document.getElementById('bookingDetailsModal');
    if (!modal) return;

    const st   = STATUS_LABEL[r.status] || { label: r.status, cls: 'nao_compareceu' };
    const ico  = STATUS_ICON[r.status]  || STATUS_ICON.nao_compareceu;
    const dt   = r.dataHora ? new Date(r.dataHora).toLocaleString('pt-BR') : '—';
    const valor = typeof r.valor === 'number' ? `R$ ${r.valor.toFixed(2).replace('.', ',')}` : '—';
    const met  = METODO[r.metodoPagamento] || r.metodoPagamento || '—';

    setText('modalBookingTitle', `Detalhes da Reserva`);
    setText('modalBookingCode',  r.codigo || '—');

    const body = document.getElementById('modalBookingDetailsContent');
    if (body) {
        body.innerHTML = `
        <div class="mr-detail-grid">
            <div class="mr-detail-item">
                <p class="mr-detail-label">Código</p>
                <p class="mr-detail-value">${escHtml(r.codigo || '—')}</p>
            </div>
            <div class="mr-detail-item">
                <p class="mr-detail-label">Status</p>
                <p class="mr-detail-value"><span class="mr-badge ${st.cls}">${ico}${st.label}</span></p>
            </div>
            <div class="mr-detail-item">
                <p class="mr-detail-label">Passeio</p>
                <p class="mr-detail-value">${escHtml(r.passeio || '—')}</p>
            </div>
            <div class="mr-detail-item">
                <p class="mr-detail-label">Data do Passeio</p>
                <p class="mr-detail-value">${dt}</p>
            </div>
            <div class="mr-detail-item">
                <p class="mr-detail-label">Cliente</p>
                <p class="mr-detail-value">${escHtml(r.cliente || '—')}</p>
            </div>
            <div class="mr-detail-item">
                <p class="mr-detail-label">E-mail</p>
                <p class="mr-detail-value">${escHtml(r.email || '—')}</p>
            </div>
            <div class="mr-detail-item">
                <p class="mr-detail-label">Participantes</p>
                <p class="mr-detail-value">${r.participantes || 0}</p>
            </div>
            <div class="mr-detail-item">
                <p class="mr-detail-label">Pagamento</p>
                <p class="mr-detail-value">${escHtml(met)}</p>
            </div>
            <div class="mr-detail-item" style="grid-column: 1 / -1;">
                <p class="mr-detail-label">Valor</p>
                <p class="mr-detail-value big">${valor}</p>
            </div>
        </div>`;
    }

    modal.style.display = 'block';
}

/* ── CSV Export ──────────────────────────────────────────── */
async function exportarCSV() {
    const btn = document.getElementById('exportGuideBookings');
    if (btn) {
        btn.disabled = true;
        btn.innerHTML = `<svg class="fa-spin" fill="none" viewBox="0 0 24 24" stroke="currentColor" style="width:14px;height:14px;animation:spin 1s linear infinite"><path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M4 4v5h.582m15.356 2A8.001 8.001 0 004.582 9m0 0H9m11 11v-5h-.581m0 0a8.003 8.003 0 01-15.357-2m15.357 2H15"/></svg> Exportando...`;
    }

    try {
        const params = buildParams(1);
        params.set('all', '1');
        const r = await fetch(`${API}/guia/reservas?${params}`, { headers: hdr() });
        if (!r.ok) throw new Error('Falha ao buscar dados');
        const data = await r.json();
        const reservas = data.reservas || [];

        if (!reservas.length) {
            mrToast('Aviso', 'Nenhuma reserva para exportar com os filtros aplicados.', 'info');
            return;
        }

        const headers = ['Código', 'Data do Passeio', 'Passeio', 'Cliente', 'E-mail', 'Participantes', 'Valor (R$)', 'Status', 'Pagamento'];
        const rows = reservas.map(r => {
            const dt  = r.dataHora ? new Date(r.dataHora).toLocaleString('pt-BR') : '';
            const st  = STATUS_LABEL[r.status]?.label || r.status;
            const met = r.metodoPagamento || '';
            return [
                r.codigo,
                dt,
                r.passeio,
                r.cliente,
                r.email || '',
                r.participantes,
                (r.valor || 0).toFixed(2).replace('.', ','),
                st,
                met
            ].map(v => `"${String(v ?? '').replace(/"/g, '""')}"`).join(';');
        });

        const bom = '﻿';
        const csv = bom + [headers.join(';'), ...rows].join('\r\n');
        const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
        const url  = URL.createObjectURL(blob);
        const a    = document.createElement('a');
        const hoje = new Date().toLocaleDateString('pt-BR').replace(/\//g, '-');
        a.href = url; a.download = `reservas_${hoje}.csv`;
        document.body.appendChild(a); a.click(); document.body.removeChild(a);
        URL.revokeObjectURL(url);
        mrToast('Exportado', 'Arquivo CSV gerado com sucesso.', 'success');
    } catch (e) {
        console.error('Erro ao exportar:', e);
        mrToast('Erro', 'Não foi possível gerar o arquivo CSV.', 'error');
    } finally {
        if (btn) {
            btn.disabled = false;
            btn.innerHTML = `<svg fill="none" viewBox="0 0 24 24" stroke="currentColor"><path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M4 16v1a3 3 0 003 3h10a3 3 0 003-3v-1m-4-4l-4 4m0 0l-4-4m4 4V4"/></svg> Exportar CSV`;
        }
    }
}

/* ── Loading skeleton ────────────────────────────────────── */
function setLoading(on) {
    const container = document.getElementById('guideBookingsTableBody');
    if (!container) return;
    if (on) {
        container.innerHTML = [1,2,3].map(() => `
        <div class="mr-res-card" style="pointer-events:none">
            <div class="mr-res-head" style="border:none">
                <span class="mr-skeleton" style="width:90px;height:20px;"></span>
                <span class="mr-skeleton" style="width:110px;height:20px;margin-left:auto;"></span>
            </div>
            <div class="mr-res-body">
                <div class="mr-skeleton" style="width:60%;height:22px;margin-bottom:.5rem;"></div>
                <div class="mr-skeleton" style="width:80%;height:16px;"></div>
            </div>
            <div class="mr-res-foot">
                <span class="mr-skeleton" style="width:70px;height:22px;"></span>
                <span class="mr-skeleton" style="width:100px;height:32px;border-radius:8px;"></span>
            </div>
        </div>`).join('');
    }
}

/* ── Helpers ─────────────────────────────────────────────── */
function setText(id, val) { const el = document.getElementById(id); if (el) el.textContent = val; }
function escHtml(s) { return String(s).replace(/&/g,'&amp;').replace(/</g,'&lt;').replace(/>/g,'&gt;').replace(/"/g,'&quot;'); }

/* ── Toast ───────────────────────────────────────────────── */
const TOAST_ICONS = {
    success: `<svg fill="none" viewBox="0 0 24 24" stroke="currentColor"><path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M9 12l2 2 4-4m6 2a9 9 0 11-18 0 9 9 0 0118 0z"/></svg>`,
    error:   `<svg fill="none" viewBox="0 0 24 24" stroke="currentColor"><path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M10 14l2-2m0 0l2-2m-2 2l-2-2m2 2l2 2m7-2a9 9 0 11-18 0 9 9 0 0118 0z"/></svg>`,
    info:    `<svg fill="none" viewBox="0 0 24 24" stroke="currentColor"><path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M13 16h-1v-4h-1m1-4h.01M21 12a9 9 0 11-18 0 9 9 0 0118 0z"/></svg>`,
};

function mrToast(title, msg, type = 'info', duration = 4000) {
    const container = document.getElementById('mrToastContainer');
    if (!container) return;
    const el = document.createElement('div');
    el.className = `mr-toast ${type}`;
    el.setAttribute('role', 'alert');
    el.innerHTML = `
        <div class="mr-toast-icon">${TOAST_ICONS[type] || TOAST_ICONS.info}</div>
        <div class="mr-toast-body">
            <p class="mr-toast-title">${escHtml(title)}</p>
            <p class="mr-toast-msg">${escHtml(msg)}</p>
        </div>
        <button class="mr-toast-close" aria-label="Fechar">
            <svg fill="none" viewBox="0 0 24 24" stroke="currentColor"><path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M6 18L18 6M6 6l12 12"/></svg>
        </button>`;
    container.appendChild(el);

    const dismiss = () => {
        el.classList.add('hiding');
        el.addEventListener('animationend', () => el.remove(), { once: true });
    };
    el.querySelector('.mr-toast-close').addEventListener('click', dismiss);
    setTimeout(dismiss, duration);
}

/* CSS spin keyframe (injected once) */
if (!document.getElementById('mrSpinStyle')) {
    const s = document.createElement('style');
    s.id = 'mrSpinStyle';
    s.textContent = '@keyframes spin{from{transform:rotate(0)}to{transform:rotate(360deg)}}';
    document.head.appendChild(s);
}
