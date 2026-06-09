// guia-painel/js/guia-calendario.js

const API = 'http://localhost:3001/api';
const auth = new Auth();
function tok() { return auth.getTokenFromStorage(); }
function hdr() { return { 'Authorization': `Bearer ${tok()}` }; }

let currentDate = new Date();
let calData = { reservas: [], bloqueios: [] };

document.addEventListener('DOMContentLoaded', async () => {
    if (!tok()) { window.location.href = '../login.html'; return; }

    document.getElementById('prevMonthBtn')?.addEventListener('click', () => { currentDate.setMonth(currentDate.getMonth() - 1); carregar(); });
    document.getElementById('nextMonthBtn')?.addEventListener('click', () => { currentDate.setMonth(currentDate.getMonth() + 1); carregar(); });
    document.getElementById('viewTodayBtn')?.addEventListener('click', () => { currentDate = new Date(); carregar(); });
    document.getElementById('blockDateBtn')?.addEventListener('click', abrirModalBloquear);
    document.getElementById('btnSalvarBloqueio')?.addEventListener('click', salvarBloqueio);
    document.querySelectorAll('.close-modal-btn').forEach(b => b.addEventListener('click', fecharModais));

    carregar();
});

async function carregar() {
    const mes = currentDate.getMonth() + 1;
    const ano = currentDate.getFullYear();

    const mesEl = document.getElementById('currentMonthYearDisplay');
    if (mesEl) mesEl.textContent = currentDate.toLocaleString('pt-BR', { month: 'long', year: 'numeric' });

    try {
        const r = await fetch(`${API}/guia/calendario?mes=${mes}&ano=${ano}`, { headers: hdr() });
        if (r.status === 401 || r.status === 403) { window.location.href = '../login.html'; return; }
        calData = await r.json();
        renderCalendario();
        renderListaLateral();
    } catch (err) {
        console.error('Erro calendário:', err);
    }
}

function renderCalendario() {
    const grid = document.getElementById('calendarGrid');
    if (!grid) return;

    const ano = currentDate.getFullYear();
    const mes = currentDate.getMonth();
    const primeiroDia = new Date(ano, mes, 1).getDay();
    const diasNoMes = new Date(ano, mes + 1, 0).getDate();
    const hoje = new Date();

    // Agrupar por data
    const reservasPorDia = {};
    calData.reservas.forEach(r => {
        const key = new Date(r.dataHora).toISOString().slice(0, 10);
        if (!reservasPorDia[key]) reservasPorDia[key] = [];
        reservasPorDia[key].push(r);
    });

    // Bloqueios: cada dia no range
    const diasBloqueados = new Set();
    calData.bloqueios.forEach(b => {
        const d = new Date(b.dataInicio);
        const fim = new Date(b.dataFim);
        while (d <= fim) {
            diasBloqueados.add(d.toISOString().slice(0, 10));
            d.setDate(d.getDate() + 1);
        }
    });

    const DIAS = ['Dom', 'Seg', 'Ter', 'Qua', 'Qui', 'Sex', 'Sáb'];
    let html = `<div class="calendar-header-row">${DIAS.map(d => `<div class="calendar-day-header">${d}</div>`).join('')}</div><div class="calendar-body">`;

    // células vazias antes do dia 1
    for (let i = 0; i < primeiroDia; i++) html += '<div class="calendar-day empty"></div>';

    for (let d = 1; d <= diasNoMes; d++) {
        const key = `${ano}-${String(mes + 1).padStart(2, '0')}-${String(d).padStart(2, '0')}`;
        const rs = reservasPorDia[key] || [];
        const bloqueado = diasBloqueados.has(key);
        const eHoje = new Date(ano, mes, d).toDateString() === hoje.toDateString();

        const classes = ['calendar-day',
            bloqueado ? 'day-blocked' : '',
            rs.length  ? 'day-has-events' : '',
            eHoje      ? 'day-today' : '',
        ].filter(Boolean).join(' ');

        const badge = rs.length ? `<span class="day-badge">${rs.length}</span>` : '';
        const lock  = bloqueado ? '<i class="fas fa-lock day-lock-icon"></i>' : '';

        html += `<div class="${classes}" data-date="${key}" onclick="abrirDia('${key}')">
            <span class="day-number">${d}</span>${badge}${lock}
        </div>`;
    }

    html += '</div>';
    grid.innerHTML = html;
}

function renderListaLateral() {
    const el = document.getElementById('calendarSideList');
    if (!el) return;

    const futuros = calData.reservas
        .filter(r => new Date(r.dataHora) >= new Date())
        .sort((a, b) => new Date(a.dataHora) - new Date(b.dataHora))
        .slice(0, 8);

    if (!futuros.length) {
        el.innerHTML = '<p style="color:#888;font-size:.9rem;">Nenhum passeio próximo neste mês.</p>';
        return;
    }

    el.innerHTML = futuros.map(r => {
        const dt  = new Date(r.dataHora);
        const mes = dt.toLocaleDateString('pt-BR', { month: 'short' }).replace('.', '').toUpperCase();
        const dia = dt.toLocaleDateString('pt-BR', { day: '2-digit' });
        const hora = dt.toLocaleTimeString('pt-BR', { hour: '2-digit', minute: '2-digit' });
        return `
        <div class="side-event-item">
            <div class="side-event-date">
                <span class="date-month">${mes}</span>
                <span class="date-day">${dia}</span>
            </div>
            <div class="side-event-info">
                <div class="side-event-title">${r.passeio}</div>
                <div class="side-event-meta">${hora} &middot; ${r.participantes} pax &middot; ${r.codigo}</div>
            </div>
        </div>`;
    }).join('');
}

function abrirDia(dateKey) {
    const modal = document.getElementById('calendarDayModal');
    const title = document.getElementById('modalDayTitle');
    const events= document.getElementById('modalDayEvents');
    if (!modal) return;

    const dt = new Date(dateKey + 'T12:00:00');
    if (title) title.textContent = dt.toLocaleDateString('pt-BR', { weekday: 'long', day: '2-digit', month: 'long', year: 'numeric' });

    const rsNoDia = calData.reservas.filter(r => new Date(r.dataHora).toISOString().slice(0, 10) === dateKey);
    const bloqNoDia = calData.bloqueios.filter(b => {
        const ini = new Date(b.dataInicio).toISOString().slice(0, 10);
        const fim = new Date(b.dataFim).toISOString().slice(0, 10);
        return dateKey >= ini && dateKey <= fim;
    });

    let html = '';

    if (bloqNoDia.length) {
        html += bloqNoDia.map(b => `
        <div class="cal-block-item">
            <div class="cal-block-info">
                <div class="cal-block-title"><i class="fas fa-lock"></i> Bloqueado</div>
                ${b.motivo ? `<div class="cal-block-reason">${b.motivo}</div>` : ''}
            </div>
            <button class="cal-block-remove" onclick="removerBloqueio(${b.id})">
                <i class="fas fa-trash-alt"></i>
            </button>
        </div>`).join('');
    }

    if (rsNoDia.length) {
        html += rsNoDia.map(r => {
            const hora = new Date(r.dataHora).toLocaleTimeString('pt-BR', { hour: '2-digit', minute: '2-digit' });
            return `
            <div class="cal-event-item">
                <div class="event-title">${r.passeio}</div>
                <div class="event-meta">
                    <span><i class="fas fa-clock"></i> ${hora}</span>
                    <span><i class="fas fa-users"></i> ${r.participantes} pax</span>
                    <span><i class="fas fa-tag"></i> ${r.codigo}</span>
                </div>
            </div>`;
        }).join('');
    }

    if (!html) html = '<p style="color:#90a4ae;text-align:center;padding:1.5rem 0;font-size:.88rem;">Nenhum evento neste dia.</p>';

    html += `
    <div class="cal-action-row">
        <button class="btn btn-outline btn-sm" onclick="abrirModalBloquearDia('${dateKey}')">
            <i class="fas fa-lock"></i> Bloquear este dia
        </button>
    </div>`;

    if (events) events.innerHTML = html;
    modal.style.display = 'flex';
}

function fecharModais() {
    document.getElementById('calendarDayModal')?.style.setProperty('display', 'none');
    document.getElementById('blockDateModal')?.style.setProperty('display', 'none');
}

function abrirModalBloquear() {
    const modal = document.getElementById('blockDateModal');
    if (!modal) return;
    document.getElementById('blockDateStart').value = '';
    document.getElementById('blockDateEnd').value   = '';
    document.getElementById('blockDateMotivo').value = '';
    modal.style.display = 'flex';
}

function abrirModalBloquearDia(dateKey) {
    fecharModais();
    const modal = document.getElementById('blockDateModal');
    if (!modal) return;
    document.getElementById('blockDateStart').value = dateKey;
    document.getElementById('blockDateEnd').value   = dateKey;
    document.getElementById('blockDateMotivo').value = '';
    modal.style.display = 'flex';
}

async function salvarBloqueio() {
    const inicio = document.getElementById('blockDateStart').value;
    const fim    = document.getElementById('blockDateEnd').value;
    const motivo = document.getElementById('blockDateMotivo')?.value || '';
    const tipo   = document.getElementById('blockDateTipo')?.value || 'dia_inteiro';

    if (!inicio || !fim) { alert('Informe as datas de início e fim.'); return; }

    const btn = document.getElementById('btnSalvarBloqueio');
    if (btn) { btn.disabled = true; btn.textContent = 'Salvando...'; }

    try {
        const r = await fetch(`${API}/guia/calendario/bloqueio`, {
            method: 'POST',
            headers: { ...hdr(), 'Content-Type': 'application/json' },
            body: JSON.stringify({ dataInicio: inicio + 'T00:00:00', dataFim: fim + 'T23:59:59', tipo, motivo }),
        });
        const data = await r.json();
        if (!r.ok) { alert(data.message || 'Erro ao salvar bloqueio.'); return; }
        fecharModais();
        carregar();
    } catch { alert('Erro de conexão.'); }
    finally { if (btn) { btn.disabled = false; btn.textContent = 'Bloquear'; } }
}

async function removerBloqueio(id) {
    if (!confirm('Remover este bloqueio?')) return;
    try {
        const r = await fetch(`${API}/guia/calendario/bloqueio/${id}`, { method: 'DELETE', headers: hdr() });
        if (r.ok) { fecharModais(); carregar(); }
        else { const d = await r.json(); alert(d.message || 'Erro.'); }
    } catch { alert('Erro de conexão.'); }
}
