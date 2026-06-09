// guia-painel/js/guia-minhas-reservas.js

const API = 'http://localhost:3001/api';
const auth = new Auth();
function tok() { return auth.getTokenFromStorage(); }
function hdr() { return { 'Authorization': `Bearer ${tok()}` }; }

const STATUS_LABEL = {
    confirmada:             { label: 'Confirmada',           cls: 'badge-status-active'   },
    pendente_pagamento:     { label: 'Aguardando Pagamento', cls: 'badge-status-pending'  },
    cancelada_pelo_usuario: { label: 'Canc. pelo Cliente',  cls: 'badge-status-inactive' },
    cancelada_pelo_guia:    { label: 'Canc. pelo Guia',     cls: 'badge-status-inactive' },
    concluida:              { label: 'Concluída',            cls: 'badge-status-success'  },
    nao_compareceu:         { label: 'Não Compareceu',       cls: 'badge-status-draft'    },
};
const METODO = { card: 'Cartão', pix: 'PIX', boleto: 'Boleto' };

let state = { page: 1, status: 'all', busca: '', dataInicio: '', dataFim: '' };
let meusPsSeios = [];
let todasReservas = [];   // cache para o CSV (busca sem paginação)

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
        meusPsSeios = await r.json();
        const sel = document.getElementById('filterGuideBookingPasseio');
        if (sel) {
            meusPsSeios.forEach(p => {
                const opt = document.createElement('option');
                opt.value = p.id; opt.textContent = p.titulo;
                sel.appendChild(opt);
            });
        }
    } catch { /* ignora */ }
}

function bindFiltros() {
    document.getElementById('filterGuideBookingPasseio')?.addEventListener('change', () => { state.page = 1; carregar(); });
    document.getElementById('filterGuideBookingStatus')?.addEventListener('change',  () => { state.page = 1; carregar(); });
    document.getElementById('guideBookingSearch')?.addEventListener('input', function () {
        state.busca = this.value.trim();
        state.page = 1;
        carregar();
    });

    // Filtro de data — substitui o input de texto por dois date pickers encadeados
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
                // bloqueia datas anteriores ao dia selecionado no "fim"
                fim.min = val;
                // se "fim" já tiver um valor anterior ao novo início, limpa
                if (fim.value && fim.value < val) {
                    fim.value = '';
                    state.dataFim = '';
                }
                fim.disabled = false;
                // abre o picker do fim automaticamente
                fim.showPicker?.();
                fim.focus();
            } else {
                fim.disabled = true;
                fim.value = '';
                fim.removeAttribute('min');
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
                ini.value = '';
                fim.value = '';
                fim.disabled = true;
                fim.removeAttribute('min');
                state.dataInicio = '';
                state.dataFim = '';
                state.page = 1;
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

async function carregar() {
    const params = buildParams();

    setLoading(true);
    try {
        const r = await fetch(`${API}/guia/reservas?${params}`, { headers: hdr() });
        if (r.status === 401 || r.status === 403) { window.location.href = '../login.html'; return; }
        const data = await r.json();
        todasReservas = data.reservas || [];
        renderTabela(data);
        renderKPIs(data);
    } catch (err) {
        console.error(err);
        document.getElementById('guideBookingsTableBody').innerHTML =
            '<tr><td colspan="8" class="text-center" style="color:#c62828;">Erro ao carregar reservas.</td></tr>';
    } finally {
        setLoading(false);
    }
}

function renderKPIs(data) {
    const reservas = data.reservas || [];
    const hoje = new Date().toDateString();
    const hoje7 = new Date(); hoje7.setDate(hoje7.getDate() + 7);

    const confirmadas = reservas.filter(r => r.status === 'confirmada');
    const hojeCount   = confirmadas.filter(r => new Date(r.dataHora).toDateString() === hoje).length;
    const prox7Count  = confirmadas.filter(r => new Date(r.dataHora) <= hoje7).length;
    const pendCount   = (data.total || 0) - (reservas.filter(r => r.status !== 'pendente_pagamento').length);

    setText('kpiBookingsToday',        hojeCount);
    setText('kpiBookingsNext7Days',    prox7Count);
    setText('kpiBookingsPending',      pendCount);
    setText('kpiParticipantsNext7Days', confirmadas.filter(r => new Date(r.dataHora) <= hoje7).reduce((s, r) => s + r.participantes, 0));
}

function renderTabela(data) {
    const tbody  = document.getElementById('guideBookingsTableBody');
    const count  = document.getElementById('guideBookingsCount');
    const empty  = document.getElementById('emptyGuideBookingsStateTable');
    const pagin  = document.querySelector('.guide-bookings-pagination');

    setText('guideBookingsCount', `${data.total || 0} reservas`);

    if (!data.reservas?.length) {
        if (tbody) tbody.innerHTML = '';
        if (empty) empty.style.display = 'flex';
        if (pagin) pagin.style.display = 'none';
        return;
    }
    if (empty) empty.style.display = 'none';

    tbody.innerHTML = data.reservas.map(r => {
        const st = STATUS_LABEL[r.status] || { label: r.status, cls: 'badge-status-draft' };
        const dt = r.dataHora ? new Date(r.dataHora).toLocaleString('pt-BR', { day: '2-digit', month: '2-digit', year: 'numeric', hour: '2-digit', minute: '2-digit' }) : '—';
        const met = METODO[r.metodoPagamento] || r.metodoPagamento || '—';
        return `
        <tr>
            <td><code style="font-size:.8rem;">${r.codigo}</code></td>
            <td>${r.passeio}</td>
            <td>${dt}</td>
            <td>${r.cliente}</td>
            <td>${r.participantes}</td>
            <td>R$ ${r.valor.toFixed(2).replace('.', ',')}</td>
            <td><span class="badge ${st.cls}">${st.label}</span></td>
            <td>${met}</td>
        </tr>`;
    }).join('');

    // Paginação
    if (pagin) renderPaginacao(pagin, data.page, data.pages);
}

function renderPaginacao(container, page, pages) {
    if (pages <= 1) { container.style.display = 'none'; return; }
    container.style.display = 'flex';
    container.innerHTML = '';

    const prev = mkBtn('<i class="fas fa-chevron-left"></i>', page === 1, () => { state.page--; carregar(); });
    container.appendChild(prev);

    for (let i = 1; i <= pages; i++) {
        const b = mkBtn(i, false, () => { state.page = i; carregar(); });
        if (i === page) b.classList.add('btn-primary');
        else b.classList.add('btn-outline');
        container.appendChild(b);
    }

    const next = mkBtn('<i class="fas fa-chevron-right"></i>', page === pages, () => { state.page++; carregar(); });
    container.appendChild(next);
}

function mkBtn(label, disabled, onClick) {
    const b = document.createElement('button');
    b.innerHTML = label; b.className = 'btn btn-sm';
    b.disabled = disabled;
    b.addEventListener('click', onClick);
    return b;
}

async function exportarCSV() {
    const btn = document.getElementById('exportGuideBookings');
    if (btn) { btn.disabled = true; btn.innerHTML = '<i class="fas fa-spinner fa-spin"></i> Exportando...'; }

    try {
        const params = buildParams(1);
        params.set('all', '1');
        const r = await fetch(`${API}/guia/reservas?${params}`, { headers: hdr() });
        if (!r.ok) throw new Error('Falha ao buscar dados');
        const data = await r.json();
        const reservas = data.reservas || [];

        if (!reservas.length) {
            alert('Nenhuma reserva para exportar com os filtros aplicados.');
            return;
        }

        const headers = ['Código', 'Data do Passeio', 'Passeio', 'Cliente', 'E-mail', 'Participantes', 'Valor (R$)', 'Status', 'Pagamento'];
        const rows = reservas.map(r => {
            const dt = r.dataHora ? new Date(r.dataHora).toLocaleString('pt-BR') : '';
            const st = STATUS_LABEL[r.status]?.label || r.status;
            const met = r.metodoPagamento || '';
            return [
                r.codigo,
                dt,
                r.passeio,
                r.cliente,
                r.email || '',
                r.participantes,
                r.valor.toFixed(2).replace('.', ','),
                st,
                met
            ].map(v => `"${String(v).replace(/"/g, '""')}"`).join(';');
        });

        const bom = '﻿';  // BOM para Excel reconhecer UTF-8
        const csv = bom + [headers.join(';'), ...rows].join('\r\n');
        const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
        const url  = URL.createObjectURL(blob);
        const a    = document.createElement('a');
        const hoje = new Date().toLocaleDateString('pt-BR').replace(/\//g, '-');
        a.href     = url;
        a.download = `reservas_${hoje}.csv`;
        document.body.appendChild(a);
        a.click();
        document.body.removeChild(a);
        URL.revokeObjectURL(url);
    } catch (e) {
        console.error('Erro ao exportar:', e);
        alert('Erro ao gerar o arquivo CSV.');
    } finally {
        if (btn) { btn.disabled = false; btn.innerHTML = '<i class="fas fa-download"></i> Exportar CSV'; }
    }
}

function setLoading(on) {
    const tbody = document.getElementById('guideBookingsTableBody');
    if (on && tbody) tbody.innerHTML = '<tr><td colspan="8" style="text-align:center;padding:2rem;color:#888;"><i class="fas fa-spinner fa-spin"></i> Carregando...</td></tr>';
}

function setText(id, val) {
    const el = document.getElementById(id);
    if (el) el.textContent = val;
}
