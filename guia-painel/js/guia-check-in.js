// guia-painel/js/guia-check-in.js

const API_BASE = 'http://localhost:3001/api';

function getToken() {
    return localStorage.getItem('passeios-da-serra-token');
}

function authHeaders() {
    return {
        'Content-Type': 'application/json',
        'Authorization': `Bearer ${getToken()}`,
    };
}

// Estado da verificação atual
let estadoAtual = null; // { reservaId, jaRealizado, status, ... }

// ── Formatação ────────────────────────────────────────────────────────────────

function formatarData(isoStr) {
    if (!isoStr) return '—';
    const d = new Date(isoStr);
    return d.toLocaleDateString('pt-BR', {
        day: '2-digit', month: '2-digit', year: 'numeric',
        hour: '2-digit', minute: '2-digit',
    });
}

function formatarMoeda(valor) {
    return parseFloat(valor || 0).toLocaleString('pt-BR', {
        style: 'currency', currency: 'BRL',
    });
}

const STATUS_LABEL = {
    confirmada:              { label: 'Confirmada',          icon: 'fa-check-circle',   cls: 'status-hoje-confirmada'  },
    pendente_pagamento:      { label: 'Pend. Pagamento',     icon: 'fa-clock',          cls: 'status-hoje-pendente'    },
    concluida:               { label: 'Concluída',           icon: 'fa-flag-checkered', cls: 'status-hoje-concluida'   },
    cancelada_pelo_usuario:  { label: 'Canc. Usuário',       icon: 'fa-times-circle',   cls: 'status-hoje-cancelada'   },
    cancelada_pelo_guia:     { label: 'Canc. Guia',          icon: 'fa-times-circle',   cls: 'status-hoje-cancelada'   },
    nao_compareceu:          { label: 'Não Compareceu',      icon: 'fa-user-times',     cls: 'status-hoje-nao_compareceu' },
};

function badgeStatus(status) {
    const s = STATUS_LABEL[status] || { label: status, icon: 'fa-question', cls: '' };
    return `<span class="status-badge-hoje ${s.cls}"><i class="fas ${s.icon}"></i> ${s.label}</span>`;
}

// ── Verificar código ──────────────────────────────────────────────────────────

async function verificarCodigo(codigo) {
    const btnVerificar = document.getElementById('btnVerificar');
    const errorEl = document.getElementById('checkinFormError');

    btnVerificar.disabled = true;
    btnVerificar.innerHTML = '<i class="fas fa-spinner fa-spin"></i> Verificando...';
    errorEl.style.display = 'none';

    try {
        const res = await fetch(`${API_BASE}/check-in/verificar`, {
            method: 'POST',
            headers: authHeaders(),
            body: JSON.stringify({ codigo: codigo.trim().toUpperCase() }),
        });

        const data = await res.json();

        if (!res.ok) {
            errorEl.textContent = data.message || 'Código não encontrado.';
            errorEl.style.display = 'block';
            return;
        }

        mostrarResultado(data);
    } catch (err) {
        errorEl.textContent = 'Erro de conexão. Verifique o servidor.';
        errorEl.style.display = 'block';
    } finally {
        btnVerificar.disabled = false;
        btnVerificar.innerHTML = '<i class="fas fa-search"></i> Verificar';
    }
}

function mostrarResultado(data) {
    estadoAtual = data;

    document.getElementById('checkinFormCard').style.display = 'none';
    const resultCard = document.getElementById('checkinResultCard');
    resultCard.style.display = 'block';

    // Header dinâmico por status
    const header = document.getElementById('checkinResultHeader');
    let headerClass = 'status-ok';
    let headerContent = '';

    if (data.jaRealizado) {
        headerClass = 'status-info';
        headerContent = '<i class="fas fa-check-double"></i> Check-in já foi realizado anteriormente';
    } else if (data.status === 'cancelada_pelo_usuario' || data.status === 'cancelada_pelo_guia') {
        headerClass = 'status-danger';
        headerContent = '<i class="fas fa-ban"></i> Reserva cancelada — check-in não permitido';
    } else if (data.status === 'nao_compareceu') {
        headerClass = 'status-danger';
        headerContent = '<i class="fas fa-user-times"></i> Não-comparecimento já registrado';
    } else if (data.status === 'pendente_pagamento') {
        headerClass = 'status-warning';
        headerContent = '<i class="fas fa-exclamation-triangle"></i> Pagamento ainda pendente — verifique antes de confirmar';
    } else {
        headerClass = 'status-ok';
        headerContent = '<i class="fas fa-check-circle"></i> Reserva válida — pronto para check-in';
    }

    header.className = `checkin-result-header ${headerClass}`;
    header.innerHTML = headerContent;

    // Preencher detalhes
    document.getElementById('resultPasseio').textContent      = data.passeio || '—';
    document.getElementById('resultData').textContent         = formatarData(data.dataHora);
    document.getElementById('resultParticipantes').textContent = data.participantes ? `${data.participantes} pessoa(s)` : '—';
    document.getElementById('resultCliente').textContent      = data.cliente || '—';
    document.getElementById('resultValor').textContent        = data.valorTotal ? formatarMoeda(data.valorTotal) : '—';
    document.getElementById('resultCodigo').textContent       = data.codigoReserva || '—';

    // Botões de ação
    const actionsEl = document.getElementById('checkinActions');
    actionsEl.innerHTML = '';

    const podeConfirmar = !data.jaRealizado
        && data.status !== 'cancelada_pelo_usuario'
        && data.status !== 'cancelada_pelo_guia'
        && data.status !== 'nao_compareceu';

    if (podeConfirmar) {
        const btnConfirm = document.createElement('button');
        btnConfirm.className = 'btn-checkin-confirm';
        btnConfirm.innerHTML = '<i class="fas fa-user-check"></i> Confirmar Presença';
        btnConfirm.addEventListener('click', () => confirmarCheckin(data.reservaId));
        actionsEl.appendChild(btnConfirm);

        const btnNaoComp = document.createElement('button');
        btnNaoComp.className = 'btn-nao-compareceu';
        btnNaoComp.innerHTML = '<i class="fas fa-user-times"></i> Registrar Não-Comparecimento';
        btnNaoComp.addEventListener('click', () => abrirModalNaoCompareceu(data.reservaId, data.cliente));
        actionsEl.appendChild(btnNaoComp);
    }
}

// ── Confirmar check-in ────────────────────────────────────────────────────────

async function confirmarCheckin(reservaId) {
    const btn = document.querySelector('.btn-checkin-confirm');
    if (btn) {
        btn.disabled = true;
        btn.innerHTML = '<i class="fas fa-spinner fa-spin"></i> Confirmando...';
    }

    try {
        const res = await fetch(`${API_BASE}/check-in/confirmar`, {
            method: 'POST',
            headers: authHeaders(),
            body: JSON.stringify({ reservaId }),
        });

        const data = await res.json();

        if (!res.ok) {
            alert(data.message || 'Erro ao confirmar check-in.');
            if (btn) {
                btn.disabled = false;
                btn.innerHTML = '<i class="fas fa-user-check"></i> Confirmar Presença';
            }
            return;
        }

        // Sucesso: atualizar header e botões
        const header = document.getElementById('checkinResultHeader');
        header.className = 'checkin-result-header status-ok';
        header.innerHTML = '<i class="fas fa-check-double checkin-success-icon"></i> Check-in confirmado com sucesso!';

        const actionsEl = document.getElementById('checkinActions');
        actionsEl.innerHTML = `
            <div style="display:flex;align-items:center;gap:8px;color:#2e7d32;font-weight:600;padding:8px 0;">
                <i class="fas fa-check-circle" style="font-size:1.2rem;"></i>
                Presença confirmada — o repasse será processado!
            </div>
        `;

        // Atualizar lista de hoje
        carregarReservasHoje();
    } catch (err) {
        alert('Erro de conexão ao confirmar check-in.');
        if (btn) {
            btn.disabled = false;
            btn.innerHTML = '<i class="fas fa-user-check"></i> Confirmar Presença';
        }
    }
}

// ── Modal não-comparecimento ──────────────────────────────────────────────────

let reservaIdNaoComp = null;

function abrirModalNaoCompareceu(reservaId, clienteNome) {
    reservaIdNaoComp = reservaId;
    document.getElementById('naoCompClienteNome').textContent = clienteNome || 'o cliente';
    document.getElementById('naoCompareceuModal').style.display = 'flex';
}

function fecharModalNaoCompareceu() {
    document.getElementById('naoCompareceuModal').style.display = 'none';
    reservaIdNaoComp = null;
}

async function confirmarNaoCompareceu() {
    if (!reservaIdNaoComp) return;

    const btn = document.getElementById('btnConfirmarNaoComp');
    btn.disabled = true;
    btn.innerHTML = '<i class="fas fa-spinner fa-spin"></i> Registrando...';

    try {
        const res = await fetch(`${API_BASE}/reservas/${reservaIdNaoComp}/nao-compareceu`, {
            method: 'POST',
            headers: authHeaders(),
        });

        const data = await res.json();

        if (!res.ok) {
            alert(data.message || 'Erro ao registrar não-comparecimento.');
            btn.disabled = false;
            btn.innerHTML = '<i class="fas fa-check"></i> Confirmar Não-Comparecimento';
            return;
        }

        fecharModalNaoCompareceu();

        // Atualizar resultado
        const header = document.getElementById('checkinResultHeader');
        header.className = 'checkin-result-header status-danger';
        header.innerHTML = '<i class="fas fa-user-times"></i> Não-comparecimento registrado. Repasse será processado.';

        const actionsEl = document.getElementById('checkinActions');
        actionsEl.innerHTML = '';

        carregarReservasHoje();
    } catch (err) {
        alert('Erro de conexão.');
        btn.disabled = false;
        btn.innerHTML = '<i class="fas fa-check"></i> Confirmar Não-Comparecimento';
    }
}

// ── Lista de reservas de hoje ─────────────────────────────────────────────────

async function carregarReservasHoje() {
    const container = document.getElementById('reservasHojeContainer');
    container.innerHTML = '<div class="loading-placeholder"><i class="fas fa-spinner fa-spin"></i> Carregando reservas de hoje...</div>';

    try {
        const res = await fetch(`${API_BASE}/guia/reservas-hoje`, {
            headers: authHeaders(),
        });

        if (!res.ok) {
            const err = await res.json().catch(() => ({}));
            container.innerHTML = `<div class="empty-hoje"><i class="fas fa-exclamation-circle"></i><p>${err.message || 'Erro ao carregar reservas.'}</p></div>`;
            return;
        }

        const reservas = await res.json();

        if (!reservas.length) {
            container.innerHTML = `
                <div class="empty-hoje">
                    <i class="fas fa-calendar-times"></i>
                    <p>Nenhuma reserva para hoje.</p>
                </div>
            `;
            return;
        }

        let html = `
            <div style="overflow-x:auto;">
            <table class="reservas-hoje-table">
                <thead>
                    <tr>
                        <th>Código</th>
                        <th>Passeio</th>
                        <th>Horário</th>
                        <th>Cliente</th>
                        <th>Pax</th>
                        <th>Status</th>
                        <th>Ação</th>
                    </tr>
                </thead>
                <tbody>
        `;

        reservas.forEach(r => {
            const horario = r.dataHora ? new Date(r.dataHora).toLocaleTimeString('pt-BR', { hour: '2-digit', minute: '2-digit' }) : '—';
            const podeCheckin = r.status === 'confirmada';
            const codigoExibir = r.codigoReserva || r.codigo || '—';
            const clienteExibir = r.cliente || r.clienteIniciais || '—';
            html += `
                <tr>
                    <td><code>${codigoExibir}</code></td>
                    <td>${r.passeio}</td>
                    <td>${horario}</td>
                    <td>${clienteExibir}</td>
                    <td>${r.participantes || '—'}</td>
                    <td>${badgeStatus(r.status)}</td>
                    <td>
                        ${podeCheckin
                            ? `<button class="btn btn-sm btn-outline btn-usar-codigo" onclick="preencherCodigo('${codigoExibir}')"><i class="fas fa-qrcode"></i> Check-in</button>`
                            : '—'
                        }
                    </td>
                </tr>
            `;
        });

        html += '</tbody></table></div>';
        container.innerHTML = html;
    } catch (err) {
        container.innerHTML = '<div class="empty-hoje"><i class="fas fa-wifi"></i><p>Erro de conexão ao carregar reservas.</p></div>';
    }
}

// Preenche o input de código e rola para o formulário
function preencherCodigo(codigo) {
    document.getElementById('checkinFormCard').style.display = 'block';
    document.getElementById('checkinResultCard').style.display = 'none';
    document.getElementById('codigoInput').value = codigo;
    document.getElementById('checkinFormCard').scrollIntoView({ behavior: 'smooth', block: 'start' });
    document.getElementById('codigoInput').focus();
}

// ── Inicialização ─────────────────────────────────────────────────────────────

document.addEventListener('DOMContentLoaded', () => {
    const form = document.getElementById('checkinForm');
    if (form) {
        form.addEventListener('submit', e => {
            e.preventDefault();
            const codigo = document.getElementById('codigoInput').value.trim();
            if (!codigo) return;
            verificarCodigo(codigo);
        });
    }

    document.getElementById('btnNovaVerificacao')?.addEventListener('click', () => {
        document.getElementById('checkinResultCard').style.display = 'none';
        document.getElementById('checkinFormCard').style.display = 'block';
        document.getElementById('codigoInput').value = '';
        document.getElementById('codigoInput').focus();
        estadoAtual = null;
    });

    document.getElementById('btnRefreshHoje')?.addEventListener('click', carregarReservasHoje);

    document.getElementById('btnFecharModalNaoComp')?.addEventListener('click', fecharModalNaoCompareceu);
    document.getElementById('btnCancelarNaoComp')?.addEventListener('click', fecharModalNaoCompareceu);
    document.getElementById('btnConfirmarNaoComp')?.addEventListener('click', confirmarNaoCompareceu);

    // Fechar modal clicando fora
    document.getElementById('naoCompareceuModal')?.addEventListener('click', e => {
        if (e.target === document.getElementById('naoCompareceuModal')) fecharModalNaoCompareceu();
    });

    // Formatar input em maiúsculas automaticamente
    document.getElementById('codigoInput')?.addEventListener('input', function () {
        this.value = this.value.toUpperCase();
    });

    carregarReservasHoje();
});
