// guia-painel/js/guia-meu-financeiro.js

const API = 'http://localhost:3001/api';
const auth = new Auth();
function tok() { return auth.getTokenFromStorage(); }
function hdr() { return { 'Authorization': `Bearer ${tok()}` }; }

const STATUS_REPASSE = {
    pendente:   { label: 'Pendente',  cls: 'badge-status-pending'  },
    agendado:   { label: 'Agendado',  cls: 'badge-status-active'   },
    pago:       { label: 'Pago',      cls: 'badge-status-success'  },
    falhou:     { label: 'Falhou',    cls: 'badge-status-inactive' },
};
const METODO = { card: 'Cartão', pix: 'PIX', boleto: 'Boleto' };

let state = { page: 1 };
let allTxns = [];
const itemsPerPage = 10;

document.addEventListener('DOMContentLoaded', async () => {
    if (!tok()) { window.location.href = '../login.html'; return; }
    await carregar();
    bindFiltros();
});

async function carregar() {
    setLoading(true);
    try {
        const r = await fetch(`${API}/guia/financeiro`, { headers: hdr() });
        if (r.status === 401 || r.status === 403) { window.location.href = '../login.html'; return; }
        const data = await r.json();

        // KPIs
        setText('kpiSaldoReceber',      fmt(data.saldoPendente));
        setText('kpiTotalMes',          fmt(data.totalMes));
        setText('kpiMesReferencia',     data.mesReferencia || '—');
        setText('kpiTotalAno',          fmt(data.totalAno));
        setText('kpiAnoReferencia',     new Date().getFullYear().toString());
        setText('kpiProximoRepasseData',  data.proximoRepasseData ? new Date(data.proximoRepasseData).toLocaleDateString('pt-BR') : 'A definir');
        setText('kpiProximoRepasseValor', data.proximoRepasseValor ? fmt(data.proximoRepasseValor) : '—');

        allTxns = data.transacoes || [];
        renderTabela();
    } catch (err) {
        console.error('Erro financeiro:', err);
    } finally {
        setLoading(false);
    }
}

function bindFiltros() {
    document.getElementById('filterFinancialStatus')?.addEventListener('change', () => { state.page = 1; renderTabela(); });
}

function renderTabela() {
    const tbody = document.getElementById('financialTableBody');
    const count = document.getElementById('financialTransactionsCount');
    const empty = document.getElementById('emptyFinancialStateTable');
    const pagin = document.querySelector('.guide-financial-pagination');

    const filtroStatus = document.getElementById('filterFinancialStatus')?.value || 'all';
    let txns = filtroStatus === 'all' ? allTxns : allTxns.filter(t => t.status === filtroStatus);

    setText('financialTransactionsCount', `${txns.length} transações`);

    if (!txns.length) {
        if (tbody) tbody.innerHTML = '';
        if (empty) empty.style.display = 'flex';
        if (pagin) pagin.style.display = 'none';
        return;
    }
    if (empty) empty.style.display = 'none';

    const start = (state.page - 1) * itemsPerPage;
    const page  = txns.slice(start, start + itemsPerPage);

    tbody.innerHTML = page.map(t => {
        const st  = STATUS_REPASSE[t.status] || { label: t.status, cls: 'badge-status-draft' };
        const dt  = t.dataPasseio ? new Date(t.dataPasseio).toLocaleDateString('pt-BR') : '—';
        const dtR = t.dataRepasse ? new Date(t.dataRepasse).toLocaleDateString('pt-BR') : (t.dataPrevista ? `Prev: ${new Date(t.dataPrevista).toLocaleDateString('pt-BR')}` : '—');
        const met = METODO[t.metodo] || t.metodo || '—';
        return `
        <tr>
            <td><code style="font-size:.8rem;">${t.codigoReserva}</code></td>
            <td>${t.passeio}</td>
            <td>${dt}</td>
            <td>${fmt(t.valorBruto)}</td>
            <td style="color:#c62828;">-${fmt(t.comissao)}</td>
            <td style="color:#2e7d32;font-weight:600;">${fmt(t.valorLiquido)}</td>
            <td>${met}</td>
            <td><span class="badge ${st.cls}">${st.label}</span></td>
            <td>${dtR}</td>
        </tr>`;
    }).join('');

    const pages = Math.ceil(txns.length / itemsPerPage);
    if (pagin) renderPaginacao(pagin, state.page, pages);
}

function renderPaginacao(container, page, pages) {
    if (pages <= 1) { container.style.display = 'none'; return; }
    container.style.display = 'flex';
    container.innerHTML = '';
    const prev = mkBtn('<i class="fas fa-chevron-left"></i>', page === 1, () => { state.page--; renderTabela(); });
    container.appendChild(prev);
    for (let i = 1; i <= pages; i++) {
        const b = mkBtn(i, false, () => { state.page = i; renderTabela(); });
        b.classList.add(i === page ? 'btn-primary' : 'btn-outline');
        container.appendChild(b);
    }
    const next = mkBtn('<i class="fas fa-chevron-right"></i>', page === pages, () => { state.page++; renderTabela(); });
    container.appendChild(next);
}

function mkBtn(label, disabled, onClick) {
    const b = document.createElement('button');
    b.innerHTML = String(label); b.className = 'btn btn-sm';
    b.disabled = disabled;
    b.addEventListener('click', onClick);
    return b;
}

function fmt(val) {
    if (val == null) return '—';
    return `R$ ${parseFloat(val).toFixed(2).replace('.', ',')}`;
}
function setText(id, val) {
    const el = document.getElementById(id);
    if (el) el.textContent = val;
}
function setLoading(on) {
    const tbody = document.getElementById('financialTableBody');
    if (on && tbody) tbody.innerHTML = '<tr><td colspan="9" style="text-align:center;padding:2rem;color:#888;"><i class="fas fa-spinner fa-spin"></i> Carregando...</td></tr>';
}
