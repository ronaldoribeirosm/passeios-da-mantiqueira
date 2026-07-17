// guia-painel/js/guia-check-in.js  v2

const API_BASE = '/api';

function getToken() { return localStorage.getItem('passeios-da-serra-token'); }
function authHeaders() {
    return { 'Content-Type': 'application/json', 'Authorization': `Bearer ${getToken()}` };
}

const STATUS_CFG = {
    confirmada:             { label: 'Confirmada',       cls: 'confirmada',         icon: `<svg fill="none" viewBox="0 0 24 24" stroke="currentColor"><path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M9 12l2 2 4-4m6 2a9 9 0 11-18 0 9 9 0 0118 0z"/></svg>` },
    pendente_pagamento:     { label: 'Pend. Pagamento',  cls: 'pendente_pagamento', icon: `<svg fill="none" viewBox="0 0 24 24" stroke="currentColor"><path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M12 8v4l3 3m6-3a9 9 0 11-18 0 9 9 0 0118 0z"/></svg>` },
    concluida:              { label: 'Concluída',        cls: 'concluida',          icon: `<svg fill="none" viewBox="0 0 24 24" stroke="currentColor"><path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M5 13l4 4L19 7"/></svg>` },
    cancelada_pelo_usuario: { label: 'Canc. Usuário',    cls: 'cancelada_pelo_usuario', icon: `<svg fill="none" viewBox="0 0 24 24" stroke="currentColor"><path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M10 14l2-2m0 0l2-2m-2 2l-2-2m2 2l2 2m7-2a9 9 0 11-18 0 9 9 0 0118 0z"/></svg>` },
    cancelada_pelo_guia:    { label: 'Canc. Guia',       cls: 'cancelada_pelo_guia',    icon: `<svg fill="none" viewBox="0 0 24 24" stroke="currentColor"><path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M10 14l2-2m0 0l2-2m-2 2l-2-2m2 2l2 2m7-2a9 9 0 11-18 0 9 9 0 0118 0z"/></svg>` },
    nao_compareceu:         { label: 'Não Compareceu',   cls: 'nao_compareceu',     icon: `<svg fill="none" viewBox="0 0 24 24" stroke="currentColor"><path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M8.228 9c.549-1.165 2.03-2 3.772-2 2.21 0 4 1.343 4 3 0 1.4-1.278 2.575-3.006 2.907-.542.104-.994.54-.994 1.093m0 3h.01M21 12a9 9 0 11-18 0 9 9 0 0118 0z"/></svg>` },
};

function statusBadge(status) {
    const s = STATUS_CFG[status] || { label: status, cls: 'nao_compareceu', icon: '' };
    return `<span class="ci-status ${s.cls}">${s.icon}${s.label}</span>`;
}

function formatarData(isoStr) {
    if (!isoStr) return '—';
    return new Date(isoStr).toLocaleString('pt-BR', { day: '2-digit', month: '2-digit', year: 'numeric', hour: '2-digit', minute: '2-digit' });
}
function formatarMoeda(v) { return parseFloat(v || 0).toLocaleString('pt-BR', { style: 'currency', currency: 'BRL' }); }
function escHtml(s) { return String(s ?? '').replace(/&/g,'&amp;').replace(/</g,'&lt;').replace(/>/g,'&gt;').replace(/"/g,'&quot;'); }

/* ── Current verification state ──────────────────────────── */
let estadoAtual = null;
let reservaIdNaoComp = null;

/* ── Verify code ─────────────────────────────────────────── */
async function verificarCodigo(codigo) {
    const btn   = document.getElementById('btnVerificar');
    const errEl = document.getElementById('checkinFormError');

    btn.disabled = true;
    btn.innerHTML = `<svg class="ci-spin" fill="none" viewBox="0 0 24 24" stroke="currentColor"><path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M4 4v5h.582m15.356 2A8.001 8.001 0 004.582 9m0 0H9m11 11v-5h-.581m0 0a8.003 8.003 0 01-15.357-2m15.357 2H15"/></svg> Verificando...`;
    errEl.style.display = 'none';

    try {
        const res  = await fetch(`${API_BASE}/check-in/verificar`, {
            method: 'POST', headers: authHeaders(),
            body: JSON.stringify({ codigo: codigo.trim().toUpperCase() }),
        });
        const data = await res.json();

        if (!res.ok) {
            showFormError(data.message || 'Código não encontrado. Verifique e tente novamente.');
            return;
        }
        mostrarResultado(data);
    } catch {
        showFormError('Erro de conexão. Verifique sua internet e tente novamente.');
    } finally {
        btn.disabled = false;
        btn.innerHTML = `<svg fill="none" viewBox="0 0 24 24" stroke="currentColor"><path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M21 21l-6-6m2-5a7 7 0 11-14 0 7 7 0 0114 0z"/></svg> Verificar`;
    }
}

function showFormError(msg) {
    const el = document.getElementById('checkinFormError');
    el.innerHTML = `<svg fill="none" viewBox="0 0 24 24" stroke="currentColor"><path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M12 8v4m0 4h.01M21 12a9 9 0 11-18 0 9 9 0 0118 0z"/></svg>${escHtml(msg)}`;
    el.style.display = 'flex';
}

/* ── Show result card ────────────────────────────────────── */
function mostrarResultado(data) {
    estadoAtual = data;
    document.getElementById('checkinFormCard').style.display  = 'none';
    document.getElementById('checkinResultCard').style.display = 'block';

    // Banner
    const banner = document.getElementById('checkinResultHeader');
    let bannerCls = 'ok', bannerHtml = '';

    if (data.jaRealizado) {
        bannerCls  = 'info';
        bannerHtml = `<svg fill="none" viewBox="0 0 24 24" stroke="currentColor"><path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M9 12l2 2 4-4m6 2a9 9 0 11-18 0 9 9 0 0118 0z"/></svg> Check-in já foi realizado anteriormente`;
    } else if (data.status === 'cancelada_pelo_usuario' || data.status === 'cancelada_pelo_guia') {
        bannerCls  = 'danger';
        bannerHtml = `<svg fill="none" viewBox="0 0 24 24" stroke="currentColor"><path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M18.364 18.364A9 9 0 005.636 5.636m12.728 12.728A9 9 0 015.636 5.636m12.728 12.728L5.636 5.636"/></svg> Reserva cancelada — check-in não permitido`;
    } else if (data.status === 'nao_compareceu') {
        bannerCls  = 'danger';
        bannerHtml = `<svg fill="none" viewBox="0 0 24 24" stroke="currentColor"><path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M13 7a4 4 0 11-8 0 4 4 0 018 0zM9 14a6 6 0 00-6 6v1h12v-1a6 6 0 00-6-6zM21 12h-6"/></svg> Não-comparecimento já registrado`;
    } else if (data.status === 'pendente_pagamento') {
        bannerCls  = 'warning';
        bannerHtml = `<svg fill="none" viewBox="0 0 24 24" stroke="currentColor"><path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M12 9v2m0 4h.01m-6.938 4h13.856c1.54 0 2.502-1.667 1.732-3L13.732 4c-.77-1.333-2.694-1.333-3.464 0L3.34 16c-.77 1.333.192 3 1.732 3z"/></svg> Pagamento pendente — confirme antes de realizar o check-in`;
    } else {
        bannerCls  = 'ok';
        bannerHtml = `<svg fill="none" viewBox="0 0 24 24" stroke="currentColor"><path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M9 12l2 2 4-4m6 2a9 9 0 11-18 0 9 9 0 0118 0z"/></svg> Reserva válida — pronto para check-in`;
    }

    banner.className = `ci-result-banner ${bannerCls}`;
    banner.innerHTML = bannerHtml;

    // Details
    setText('resultPasseio',      data.passeio       || '—');
    setText('resultData',         formatarData(data.dataHora));
    setText('resultCliente',      data.cliente        || '—');
    setText('resultParticipantes', data.participantes ? `${data.participantes} pessoa(s)` : '—');
    setText('resultValor',        data.valorTotal     ? formatarMoeda(data.valorTotal) : '—');
    setText('resultCodigo',       data.codigoReserva  || '—');

    // Action buttons
    const actionsEl = document.getElementById('checkinActions');
    actionsEl.innerHTML = '';

    const podeCheckin = !data.jaRealizado
        && data.status !== 'cancelada_pelo_usuario'
        && data.status !== 'cancelada_pelo_guia'
        && data.status !== 'nao_compareceu';

    if (podeCheckin) {
        const btnConf = document.createElement('button');
        btnConf.className = 'ci-btn ci-btn-primary';
        btnConf.innerHTML = `<svg fill="none" viewBox="0 0 24 24" stroke="currentColor"><path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M9 12l2 2 4-4m6 2a9 9 0 11-18 0 9 9 0 0118 0z"/></svg> Confirmar Presença`;
        btnConf.addEventListener('click', () => confirmarCheckin(data.reservaId, btnConf));
        actionsEl.appendChild(btnConf);

        const btnNC = document.createElement('button');
        btnNC.className = 'ci-btn ci-btn-danger';
        btnNC.innerHTML = `<svg fill="none" viewBox="0 0 24 24" stroke="currentColor"><path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M13 7a4 4 0 11-8 0 4 4 0 018 0zM9 14a6 6 0 00-6 6v1h12v-1a6 6 0 00-6-6zM21 12h-6"/></svg> Não Compareceu`;
        btnNC.addEventListener('click', () => abrirModalNaoCompareceu(data.reservaId, data.cliente));
        actionsEl.appendChild(btnNC);
    }
}

/* ── Confirm check-in ────────────────────────────────────── */
async function confirmarCheckin(reservaId, btn) {
    btn.disabled = true;
    btn.innerHTML = `<svg class="ci-spin" fill="none" viewBox="0 0 24 24" stroke="currentColor"><path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M4 4v5h.582m15.356 2A8.001 8.001 0 004.582 9m0 0H9m11 11v-5h-.581m0 0a8.003 8.003 0 01-15.357-2m15.357 2H15"/></svg> Confirmando...`;

    try {
        const res  = await fetch(`${API_BASE}/check-in/confirmar`, {
            method: 'POST', headers: authHeaders(),
            body: JSON.stringify({ reservaId }),
        });
        const data = await res.json();

        if (!res.ok) {
            ciToast('Erro', data.message || 'Não foi possível confirmar o check-in.', 'error');
            btn.disabled = false;
            btn.innerHTML = `<svg fill="none" viewBox="0 0 24 24" stroke="currentColor"><path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M9 12l2 2 4-4m6 2a9 9 0 11-18 0 9 9 0 0118 0z"/></svg> Confirmar Presença`;
            return;
        }

        // Update banner to success
        const banner = document.getElementById('checkinResultHeader');
        banner.className = 'ci-result-banner success';
        banner.innerHTML = `<svg fill="none" viewBox="0 0 24 24" stroke="currentColor"><path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M9 12l2 2 4-4M7.835 4.697a3.42 3.42 0 001.946-.806 3.42 3.42 0 014.438 0 3.42 3.42 0 001.946.806 3.42 3.42 0 013.138 3.138 3.42 3.42 0 00.806 1.946 3.42 3.42 0 010 4.438 3.42 3.42 0 00-.806 1.946 3.42 3.42 0 01-3.138 3.138 3.42 3.42 0 00-1.946.806 3.42 3.42 0 01-4.438 0 3.42 3.42 0 00-1.946-.806 3.42 3.42 0 01-3.138-3.138 3.42 3.42 0 00-.806-1.946 3.42 3.42 0 010-4.438 3.42 3.42 0 00.806-1.946 3.42 3.42 0 013.138-3.138z"/></svg> Check-in confirmado com sucesso! O repasse será processado.`;

        // Clear action buttons
        document.getElementById('checkinActions').innerHTML = '';

        ciToast('Check-in realizado!', 'Presença confirmada com sucesso.', 'success');
        carregarReservasHoje();
    } catch {
        ciToast('Erro', 'Erro de conexão ao confirmar check-in.', 'error');
        btn.disabled = false;
        btn.innerHTML = `<svg fill="none" viewBox="0 0 24 24" stroke="currentColor"><path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M9 12l2 2 4-4m6 2a9 9 0 11-18 0 9 9 0 0118 0z"/></svg> Confirmar Presença`;
    }
}

/* ── No-show modal ───────────────────────────────────────── */
function abrirModalNaoCompareceu(reservaId, clienteNome) {
    reservaIdNaoComp = reservaId;
    setText('naoCompClienteNome', clienteNome || 'o cliente');
    document.getElementById('naoCompareceuModal').style.display = 'block';
}

function fecharModalNaoCompareceu() {
    document.getElementById('naoCompareceuModal').style.display = 'none';
    reservaIdNaoComp = null;
}

async function confirmarNaoCompareceu() {
    if (!reservaIdNaoComp) return;
    const btn = document.getElementById('btnConfirmarNaoComp');
    btn.disabled = true;
    btn.innerHTML = `<svg class="ci-spin" fill="none" viewBox="0 0 24 24" stroke="currentColor"><path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M4 4v5h.582m15.356 2A8.001 8.001 0 004.582 9m0 0H9m11 11v-5h-.581m0 0a8.003 8.003 0 01-15.357-2m15.357 2H15"/></svg> Registrando...`;

    try {
        const res  = await fetch(`${API_BASE}/reservas/${reservaIdNaoComp}/nao-compareceu`, {
            method: 'POST', headers: authHeaders(),
        });
        const data = await res.json();

        if (!res.ok) {
            ciToast('Erro', data.message || 'Não foi possível registrar o não-comparecimento.', 'error');
            btn.disabled = false;
            btn.innerHTML = `<svg fill="none" viewBox="0 0 24 24" stroke="currentColor"><path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M5 13l4 4L19 7"/></svg> Confirmar Não-Comparecimento`;
            return;
        }

        fecharModalNaoCompareceu();

        const banner = document.getElementById('checkinResultHeader');
        banner.className = 'ci-result-banner danger';
        banner.innerHTML = `<svg fill="none" viewBox="0 0 24 24" stroke="currentColor"><path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M13 7a4 4 0 11-8 0 4 4 0 018 0zM9 14a6 6 0 00-6 6v1h12v-1a6 6 0 00-6-6zM21 12h-6"/></svg> Não-comparecimento registrado. O repasse será processado pela plataforma.`;
        document.getElementById('checkinActions').innerHTML = '';

        ciToast('Registrado', 'Não-comparecimento registrado com sucesso.', 'info');
        carregarReservasHoje();
    } catch {
        ciToast('Erro', 'Erro de conexão. Tente novamente.', 'error');
        btn.disabled = false;
        btn.innerHTML = `<svg fill="none" viewBox="0 0 24 24" stroke="currentColor"><path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M5 13l4 4L19 7"/></svg> Confirmar Não-Comparecimento`;
    }
}

/* ── Today's reservations ────────────────────────────────── */
async function carregarReservasHoje() {
    const container = document.getElementById('reservasHojeContainer');
    container.innerHTML = `
        <div class="ci-loading">
            <svg fill="none" viewBox="0 0 24 24" stroke="currentColor"><path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M4 4v5h.582m15.356 2A8.001 8.001 0 004.582 9m0 0H9m11 11v-5h-.581m0 0a8.003 8.003 0 01-15.357-2m15.357 2H15"/></svg>
            Carregando reservas de hoje...
        </div>`;

    try {
        const res = await fetch(`${API_BASE}/guia/reservas-hoje`, { headers: authHeaders() });

        if (!res.ok) {
            const err = await res.json().catch(() => ({}));
            container.innerHTML = buildEmpty(
                `<svg fill="none" viewBox="0 0 24 24" stroke="currentColor"><path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M12 9v2m0 4h.01m-6.938 4h13.856c1.54 0 2.502-1.667 1.732-3L13.732 4c-.77-1.333-2.694-1.333-3.464 0L3.34 16c-.77 1.333.192 3 1.732 3z"/></svg>`,
                'Erro ao carregar',
                err.message || 'Não foi possível buscar as reservas de hoje.'
            );
            return;
        }

        const reservas = await res.json();

        if (!reservas.length) {
            container.innerHTML = buildEmpty(
                `<svg fill="none" viewBox="0 0 24 24" stroke="currentColor"><path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M8 7V3m8 4V3m-9 8h10M5 21h14a2 2 0 002-2V7a2 2 0 00-2-2H5a2 2 0 00-2 2v12a2 2 0 002 2z"/></svg>`,
                'Nenhuma reserva para hoje',
                'Quando houver reservas confirmadas para hoje elas aparecerão aqui.'
            );
            return;
        }

        const list = document.createElement('div');
        list.className = 'ci-today-list';

        reservas.forEach((r, i) => {
            const codigo = r.codigoReserva || r.codigo || '—';
            const cliente = r.cliente || r.clienteIniciais || '—';
            const horario = r.dataHora
                ? new Date(r.dataHora).toLocaleTimeString('pt-BR', { hour: '2-digit', minute: '2-digit' })
                : '—';
            const podeCheckin = r.status === 'confirmada';

            const card = document.createElement('div');
            card.className = 'ci-hoje-card';
            card.style.animationDelay = `${i * 40}ms`;
            card.innerHTML = `
                <span class="ci-hoje-code">${escHtml(codigo)}</span>
                <div class="ci-hoje-info">
                    <p class="ci-hoje-passeio">${escHtml(r.passeio || '—')}</p>
                    <div class="ci-hoje-meta">
                        <svg fill="none" viewBox="0 0 24 24" stroke="currentColor"><path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M12 8v4l3 3m6-3a9 9 0 11-18 0 9 9 0 0118 0z"/></svg>
                        ${horario}
                        &nbsp;·&nbsp;
                        <svg fill="none" viewBox="0 0 24 24" stroke="currentColor"><path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M16 7a4 4 0 11-8 0 4 4 0 018 0zM12 14a7 7 0 00-7 7h14a7 7 0 00-7-7z"/></svg>
                        ${escHtml(cliente)}
                        &nbsp;·&nbsp; ${r.participantes || 0} pax
                    </div>
                </div>
                ${statusBadge(r.status)}
                ${podeCheckin
                    ? `<button class="ci-btn ci-btn-outline ci-btn-sm ci-hoje-checkin-btn" data-codigo="${escHtml(codigo)}">
                            <svg fill="none" viewBox="0 0 24 24" stroke="currentColor"><path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M12 4v1m6 11h2m-6 0h-2v4m0-11v3m0 0h.01M12 12h4.01M16 20h4M4 12v.01M12 4h.01M4 4h4v4H4V4zm12 0h4v4h-4V4zM4 16h4v4H4v-4z"/></svg>
                            Check-in
                       </button>`
                    : ''
                }`;
            list.appendChild(card);
        });

        // Bind quick check-in buttons
        list.querySelectorAll('.ci-hoje-checkin-btn').forEach(btn => {
            btn.addEventListener('click', () => preencherCodigo(btn.dataset.codigo));
        });

        container.innerHTML = '';
        container.appendChild(list);
    } catch {
        container.innerHTML = buildEmpty(
            `<svg fill="none" viewBox="0 0 24 24" stroke="currentColor"><path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M8.111 16.404a5.5 5.5 0 017.778 0M12 20h.01m-7.08-7.071c3.904-3.905 10.236-3.905 14.142 0M1.394 9.393c5.857-5.857 15.355-5.857 21.213 0"/></svg>`,
            'Erro de conexão',
            'Não foi possível carregar as reservas. Verifique sua conexão.'
        );
    }
}

function buildEmpty(iconHtml, title, sub) {
    return `<div class="ci-empty">
        <div class="ci-empty-icon">${iconHtml}</div>
        <p class="ci-empty-title">${escHtml(title)}</p>
        <p class="ci-empty-sub">${escHtml(sub)}</p>
    </div>`;
}

/* Scroll to form and pre-fill code */
function preencherCodigo(codigo) {
    document.getElementById('checkinResultCard').style.display = 'none';
    document.getElementById('checkinFormCard').style.display  = 'block';
    document.getElementById('codigoInput').value = codigo;
    estadoAtual = null;
    document.getElementById('checkinFormCard').scrollIntoView({ behavior: 'smooth', block: 'start' });
    document.getElementById('codigoInput').focus();
}

/* ── Helpers ─────────────────────────────────────────────── */
function setText(id, val) { const el = document.getElementById(id); if (el) el.textContent = val; }

/* ── Toast ───────────────────────────────────────────────── */
const TOAST_ICONS = {
    success: `<svg fill="none" viewBox="0 0 24 24" stroke="currentColor"><path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M9 12l2 2 4-4m6 2a9 9 0 11-18 0 9 9 0 0118 0z"/></svg>`,
    error:   `<svg fill="none" viewBox="0 0 24 24" stroke="currentColor"><path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M10 14l2-2m0 0l2-2m-2 2l-2-2m2 2l2 2m7-2a9 9 0 11-18 0 9 9 0 0118 0z"/></svg>`,
    info:    `<svg fill="none" viewBox="0 0 24 24" stroke="currentColor"><path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M13 16h-1v-4h-1m1-4h.01M21 12a9 9 0 11-18 0 9 9 0 0118 0z"/></svg>`,
    warning: `<svg fill="none" viewBox="0 0 24 24" stroke="currentColor"><path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M12 9v2m0 4h.01m-6.938 4h13.856c1.54 0 2.502-1.667 1.732-3L13.732 4c-.77-1.333-2.694-1.333-3.464 0L3.34 16c-.77 1.333.192 3 1.732 3z"/></svg>`,
};
function ciToast(title, msg, type = 'info', duration = 4000) {
    const container = document.getElementById('ciToastContainer');
    if (!container) return;
    const el = document.createElement('div');
    el.className = `ci-toast ${type}`;
    el.setAttribute('role', 'alert');
    el.innerHTML = `
        <div class="ci-toast-icon">${TOAST_ICONS[type] || TOAST_ICONS.info}</div>
        <div class="ci-toast-body">
            <p class="ci-toast-title">${escHtml(title)}</p>
            <p class="ci-toast-msg">${escHtml(msg)}</p>
        </div>
        <button class="ci-toast-close" aria-label="Fechar">
            <svg fill="none" viewBox="0 0 24 24" stroke="currentColor"><path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M6 18L18 6M6 6l12 12"/></svg>
        </button>`;
    container.appendChild(el);
    const dismiss = () => {
        el.classList.add('hiding');
        el.addEventListener('animationend', () => el.remove(), { once: true });
    };
    el.querySelector('.ci-toast-close').addEventListener('click', dismiss);
    setTimeout(dismiss, duration);
}

/* CSS spin keyframe */
if (!document.getElementById('ciSpinStyle')) {
    const s = document.createElement('style');
    s.id = 'ciSpinStyle';
    s.textContent = '.ci-spin{animation:ciSpin2 1s linear infinite}@keyframes ciSpin2{to{transform:rotate(360deg)}}';
    document.head.appendChild(s);
}

/* ── Init ────────────────────────────────────────────────── */
document.addEventListener('DOMContentLoaded', () => {
    const form = document.getElementById('checkinForm');
    form?.addEventListener('submit', e => {
        e.preventDefault();
        const val = document.getElementById('codigoInput').value.trim();
        if (!val) {
            showFormError('Insira o código de reserva antes de verificar.');
            return;
        }
        verificarCodigo(val);
    });

    document.getElementById('codigoInput')?.addEventListener('input', function () {
        this.value = this.value.toUpperCase();
    });

    document.getElementById('btnNovaVerificacao')?.addEventListener('click', () => {
        document.getElementById('checkinResultCard').style.display = 'none';
        document.getElementById('checkinFormCard').style.display  = 'block';
        document.getElementById('codigoInput').value = '';
        document.getElementById('checkinFormError').style.display = 'none';
        estadoAtual = null;
        document.getElementById('codigoInput').focus();
    });

    document.getElementById('btnRefreshHoje')?.addEventListener('click', carregarReservasHoje);

    document.getElementById('btnFecharModalNaoComp')?.addEventListener('click', fecharModalNaoCompareceu);
    document.getElementById('btnCancelarNaoComp')?.addEventListener('click', fecharModalNaoCompareceu);
    document.getElementById('btnConfirmarNaoComp')?.addEventListener('click', confirmarNaoCompareceu);

    document.getElementById('ciModalBackdrop')?.addEventListener('click', e => {
        if (e.target === e.currentTarget) fecharModalNaoCompareceu();
    });
    document.addEventListener('keydown', e => {
        if (e.key === 'Escape') fecharModalNaoCompareceu();
    });

    carregarReservasHoje();
});
