// guia-painel/js/guia-calendario.js  v5 — Blog Design

const API = '/api';
const auth = new Auth();
function tok() { return auth.getTokenFromStorage(); }
function hdr() { return { 'Authorization': `Bearer ${tok()}` }; }

let currentDate = new Date();
let calData = { reservas: [], bloqueios: [] };
let activeDayKey = null;

const MESES_PT    = ['Janeiro','Fevereiro','Março','Abril','Maio','Junho','Julho','Agosto','Setembro','Outubro','Novembro','Dezembro'];
const WEEKDAYS_PT = ['domingo','segunda-feira','terça-feira','quarta-feira','quinta-feira','sexta-feira','sábado'];

/* ── Init ────────────────────────────────────────────────── */
document.addEventListener('DOMContentLoaded', async () => {
    if (!tok()) { window.location.href = '../login.html'; return; }

    document.getElementById('gcPrevBtn')?.addEventListener('click', () => {
        currentDate.setMonth(currentDate.getMonth() - 1); carregar();
    });
    document.getElementById('gcNextBtn')?.addEventListener('click', () => {
        currentDate.setMonth(currentDate.getMonth() + 1); carregar();
    });
    document.getElementById('gcTodayBtn')?.addEventListener('click', () => {
        currentDate = new Date(); carregar();
    });

    document.getElementById('gcBlockBtn')?.addEventListener('click', abrirModalBloquear);
    document.getElementById('gcSaveBlockBtn')?.addEventListener('click', salvarBloqueio);

    document.getElementById('gcDayModalClose')?.addEventListener('click',    fecharModais);
    document.getElementById('gcDayModalCloseBtn')?.addEventListener('click', fecharModais);
    document.getElementById('gcBlockModalClose')?.addEventListener('click',  fecharModais);
    document.getElementById('gcBlockCancelBtn')?.addEventListener('click',   fecharModais);

    document.getElementById('gcBlockDayBtn')?.addEventListener('click', () => {
        if (activeDayKey) abrirModalBloquearDia(activeDayKey);
    });

    document.getElementById('gcDayModal')?.addEventListener('click',   e => { if (e.target === e.currentTarget) fecharModais(); });
    document.getElementById('gcBlockModal')?.addEventListener('click', e => { if (e.target === e.currentTarget) fecharModais(); });
    document.addEventListener('keydown', e => { if (e.key === 'Escape') fecharModais(); });

    document.getElementById('gcBlockStart')?.addEventListener('change', function () {
        const end = document.getElementById('gcBlockEnd');
        if (end) { if (!end.value || end.value < this.value) end.value = this.value; end.min = this.value; }
    });

    carregar();
});

/* ── Load month ──────────────────────────────────────────── */
async function carregar() {
    const mes = currentDate.getMonth() + 1;
    const ano = currentDate.getFullYear();

    const mEl = document.getElementById('gcMonthLabel');
    const yEl = document.getElementById('gcYearLabel');
    if (mEl) mEl.textContent = MESES_PT[currentDate.getMonth()];
    if (yEl) yEl.textContent = String(ano);

    renderSkeleton();

    try {
        const r = await fetch(`${API}/guia/calendario?mes=${mes}&ano=${ano}`, { headers: hdr() });
        if (r.status === 401 || r.status === 403) { window.location.href = '../login.html'; return; }
        if (!r.ok) throw new Error(`HTTP ${r.status}`);
        calData = await r.json();
        renderGrid();
        renderSideList();
        renderBannerPills();
        renderStats();
    } catch (err) {
        console.error('Erro calendário:', err);
        calToast('Não foi possível carregar o calendário.', 'error');
        renderGridError();
    }
}

/* ── Stat cards ──────────────────────────────────────────── */
function renderStats() {
    const agora    = new Date();
    const reservas = calData.reservas  || [];
    const bloqList = calData.bloqueios || [];

    const total    = reservas.length;
    const proximas = reservas.filter(r => new Date(r.dataHora) >= agora).length;

    // Count unique blocked days
    const bloqDiasSet = new Set();
    bloqList.forEach(b => {
        let d   = new Date((b.dataInicio || '').slice(0, 10) + 'T12:00:00');
        const f = new Date((b.dataFim    || '').slice(0, 10) + 'T12:00:00');
        while (d <= f) { bloqDiasSet.add(isoDate(d)); d.setDate(d.getDate() + 1); }
    });

    // Next upcoming reservation
    const nextR = reservas
        .filter(r => new Date(r.dataHora) >= agora)
        .sort((a, b) => new Date(a.dataHora) - new Date(b.dataHora))[0];

    const setEl = (id, val) => { const e = document.getElementById(id); if (e) e.textContent = val; };

    setEl('gcStatTotal',     total    > 0 ? String(total)           : '—');
    setEl('gcStatProximas',  proximas > 0 ? String(proximas)        : '—');
    setEl('gcStatBloqueios', bloqDiasSet.size > 0 ? String(bloqDiasSet.size) : '—');

    const nextEl = document.getElementById('gcStatProxData');
    if (nextEl) {
        if (nextR) {
            const dt = new Date(nextR.dataHora);
            nextEl.textContent = dt.toLocaleDateString('pt-BR', { day: '2-digit', month: 'short' })
                .replace('.', '');
        } else {
            nextEl.textContent = '—';
        }
    }
}

/* ── Banner pills (no-op when element absent) ──────────────── */
function renderBannerPills() {
    const el = document.getElementById('gcBannerPills');
    if (!el) return;

    const agora    = new Date();
    const total    = (calData.reservas  || []).length;
    const proximas = (calData.reservas  || []).filter(r => new Date(r.dataHora) >= agora).length;
    const bloqs    = (calData.bloqueios || []).length;

    let html = '';
    if (total > 0)
        html += pill(`<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><rect x="3" y="4" width="18" height="18" rx="2"/><path d="M3 10h18M8 2v4M16 2v4"/></svg>`,
            `${total} reserva${total !== 1 ? 's' : ''} no mês`);
    if (proximas > 0)
        html += pill(`<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><circle cx="12" cy="12" r="10"/><path d="M12 6v6l4 2"/></svg>`,
            `${proximas} próxima${proximas !== 1 ? 's' : ''}`);
    if (bloqs > 0)
        html += pill(`<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><circle cx="12" cy="12" r="10"/><line x1="4.93" y1="4.93" x2="19.07" y2="19.07"/></svg>`,
            `${bloqs} bloqueio${bloqs !== 1 ? 's' : ''}`);

    el.innerHTML = html;
    requestAnimationFrame(() => {
        el.querySelectorAll('.gc-banner-pill').forEach((p, i) => {
            p.style.transitionDelay = `${i * 70}ms`;
            p.classList.add('gc-in');
        });
    });
}
function pill(svg, text) {
    return `<span class="gc-banner-pill">${svg}${escHtml(text)}</span>`;
}

/* ── Skeleton / Error ─────────────────────────────────────── */
function renderSkeleton() {
    const grid = document.getElementById('gcGrid');
    if (!grid) return;
    grid.innerHTML = Array.from({ length: 35 }, () =>
        `<div class="gc-day gc-day--skeleton"><span class="gc-day-num gc-day-num--skel"></span></div>`
    ).join('');
}

function renderGridError() {
    const grid = document.getElementById('gcGrid');
    if (!grid) return;
    grid.innerHTML = `<div style="grid-column:1/-1;padding:2.5rem 1rem;text-align:center;font-family:var(--gc-font-ui);font-size:.82rem;color:var(--gc-muted);">
        Erro ao carregar o calendário.
        <button onclick="carregar()" style="color:var(--gc-primary);background:none;border:none;cursor:pointer;font-weight:600;text-decoration:underline;margin-left:4px;">Tentar novamente</button>
    </div>`;
}

/* ── Render grid ─────────────────────────────────────────── */
function renderGrid() {
    const grid = document.getElementById('gcGrid');
    if (!grid) return;

    const ano      = currentDate.getFullYear();
    const mes      = currentDate.getMonth();
    const primeiro = new Date(ano, mes, 1).getDay();
    const total    = new Date(ano, mes + 1, 0).getDate();
    const hoje     = new Date();
    const hojeStr  = isoDate(hoje);

    const rsPorDia = {};
    (calData.reservas || []).forEach(r => {
        const key = isoDate(new Date(r.dataHora));
        (rsPorDia[key] ??= []).push(r);
    });

    const bloqDias = new Set();
    (calData.bloqueios || []).forEach(b => {
        let d = new Date((b.dataInicio || '').slice(0, 10) + 'T12:00:00');
        const fim = new Date((b.dataFim || '').slice(0, 10) + 'T12:00:00');
        while (d <= fim) { bloqDias.add(isoDate(d)); d.setDate(d.getDate() + 1); }
    });

    const todayMid = new Date(hoje.getFullYear(), hoje.getMonth(), hoje.getDate());

    let html = '';
    for (let i = 0; i < primeiro; i++) html += '<div class="gc-day gc-day--empty" aria-hidden="true"></div>';

    for (let d = 1; d <= total; d++) {
        const key  = `${ano}-${pad(mes + 1)}-${pad(d)}`;
        const rs   = rsPorDia[key] || [];
        const bloq = bloqDias.has(key);
        const hoje_ = key === hojeStr;
        const past  = new Date(ano, mes, d) < todayMid;

        const cls = ['gc-day',
            hoje_ ? 'gc-day--today'        : '',
            past  ? 'gc-day--past'         : '',
            bloq  ? 'gc-day--blocked'      : '',
            (rs.length && !hoje_) ? 'gc-day--has-reservas' : '',
        ].filter(Boolean).join(' ');

        let content = '';
        if (rs.length) {
            const label = rs.length === 1 ? '1 reserva' : `${rs.length} reservas`;
            content += `<span class="gc-day-badge">${label}</span>`;
            if (rs.length === 1 && rs[0].cliente) {
                content += `<span class="gc-day-client">${escHtml(rs[0].cliente.split(' ')[0])}</span>`;
            }
        }
        if (bloq) {
            content += `<span class="gc-day-blockedchip">
                <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round"><circle cx="12" cy="12" r="10"/><line x1="4.93" y1="4.93" x2="19.07" y2="19.07"/></svg>
                bloqueado</span>`;
        }

        const ariaLabel = `${d} de ${MESES_PT[mes]}${rs.length ? `, ${rs.length} reserva(s)` : ''}${bloq ? ', bloqueado' : ''}`;
        html += `<div class="${cls}" role="gridcell" tabindex="0" aria-label="${ariaLabel}" data-date="${key}">
            <span class="gc-day-num">${d}</span>
            <div class="gc-day-content">${content}</div>
        </div>`;
    }

    grid.innerHTML = html;

    requestAnimationFrame(() => {
        grid.querySelectorAll('.gc-day:not(.gc-day--empty)').forEach((c, i) => {
            c.style.transitionDelay = `${i * 14}ms`;
            c.classList.add('gc-in');
        });
    });

    grid.querySelectorAll('.gc-day:not(.gc-day--empty)').forEach(c => {
        c.addEventListener('click', () => abrirDia(c.dataset.date));
        c.addEventListener('keydown', e => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); abrirDia(c.dataset.date); } });
    });
}

/* ── Side list ───────────────────────────────────────────── */
function renderSideList() {
    const el = document.getElementById('gcAsideBody');
    if (!el) return;

    const agora   = new Date();
    const futuros = (calData.reservas || [])
        .filter(r => new Date(r.dataHora) >= agora)
        .sort((a, b) => new Date(a.dataHora) - new Date(b.dataHora))
        .slice(0, 12);

    if (!futuros.length) {
        el.innerHTML = `<div class="gc-side-empty">
            <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round"><rect x="3" y="4" width="18" height="18" rx="2"/><path d="M3 10h18M8 2v4M16 2v4"/></svg>
            <p>Nenhum passeio próximo neste mês.</p>
        </div>`;
        return;
    }

    el.innerHTML = futuros.map((r, i) => {
        const dt   = new Date(r.dataHora);
        const day  = dt.toLocaleDateString('pt-BR', { day: '2-digit' });
        const mon  = dt.toLocaleDateString('pt-BR', { month: 'short' }).replace('.','').toUpperCase();
        const hora = dt.toLocaleTimeString('pt-BR', { hour: '2-digit', minute: '2-digit' });
        const n    = r.participantes || 1;
        const key  = isoDate(dt);
        return `<div class="gc-ecard" role="button" tabindex="0" data-date="${key}"
            aria-label="${escHtml(r.passeio)}, ${day} de ${mon}, ${hora}"
            style="transition-delay:${i * 45}ms">
            <div class="gc-ecard-date">
                <span class="gc-ecard-date-day">${day}</span>
                <span class="gc-ecard-date-mon">${mon}</span>
            </div>
            <div class="gc-ecard-info">
                <span class="gc-ecard-tour" title="${escHtml(r.passeio)}">${escHtml(r.passeio || '—')}</span>
                <div class="gc-ecard-meta">
                    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><circle cx="12" cy="12" r="10"/><path d="M12 6v6l4 2"/></svg>
                    ${hora}
                    <span class="gc-ecard-sep">·</span>
                    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M17 21v-2a4 4 0 0 0-4-4H5a4 4 0 0 0-4 4v2"/><circle cx="9" cy="7" r="4"/></svg>
                    ${n} pax
                    ${r.cliente ? `<span class="gc-ecard-sep">·</span>${escHtml(r.cliente.split(' ')[0])}` : ''}
                </div>
            </div>
        </div>`;
    }).join('');

    requestAnimationFrame(() => {
        el.querySelectorAll('.gc-ecard').forEach(c => {
            c.classList.add('gc-in');
            c.addEventListener('click', () => abrirDia(c.dataset.date));
            c.addEventListener('keydown', e => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); abrirDia(c.dataset.date); } });
        });
    });
}

/* ── Day detail modal ────────────────────────────────────── */
function abrirDia(dateKey) {
    activeDayKey = dateKey;
    const modal = document.getElementById('gcDayModal');
    const body  = document.getElementById('gcDayModalBody');
    if (!modal || !body) return;

    document.querySelectorAll('.gc-day--selected').forEach(c => c.classList.remove('gc-day--selected'));
    document.querySelector(`.gc-day[data-date="${dateKey}"]`)?.classList.add('gc-day--selected');

    const dt     = new Date(dateKey + 'T12:00:00');
    const dNum   = dt.toLocaleDateString('pt-BR', { day: '2-digit' });
    const dWkday = WEEKDAYS_PT[dt.getDay()];
    const dFull  = dt.toLocaleDateString('pt-BR', { day: '2-digit', month: 'long', year: 'numeric' });

    const rsNoDia   = (calData.reservas  || []).filter(r => isoDate(new Date(r.dataHora)) === dateKey);
    const bloqNoDia = (calData.bloqueios || []).filter(b =>
        dateKey >= (b.dataInicio || '').slice(0, 10) && dateKey <= (b.dataFim || '').slice(0, 10)
    );

    let html = `<div class="gc-modal-datechip">
        <div class="gc-modal-datenum">${dNum}</div>
        <div class="gc-modal-dateinfo">
            <span class="gc-modal-datewkday">${dWkday}</span>
            <span class="gc-modal-datefull">${dFull}</span>
        </div>
    </div>`;

    if (bloqNoDia.length) {
        html += `<p class="gc-modal-seclabel">Bloqueios</p>`;
        bloqNoDia.forEach(b => {
            const tipo = { dia_inteiro:'Dia Inteiro', periodo:'Período', ferias:'Férias', manutencao:'Manutenção' }[b.tipo] || b.tipo || 'Bloqueado';
            html += `<div class="gc-modal-blockitem">
                <div class="gc-modal-blockicon">
                    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><circle cx="12" cy="12" r="10"/><line x1="4.93" y1="4.93" x2="19.07" y2="19.07"/></svg>
                </div>
                <div class="gc-modal-blockinfo">
                    <p class="gc-modal-blocktitle">${escHtml(tipo)}</p>
                    ${b.motivo ? `<p class="gc-modal-blockreason">${escHtml(b.motivo)}</p>` : ''}
                </div>
                <button class="gc-modal-blockremove" onclick="removerBloqueio(${b.id},this)" aria-label="Remover bloqueio">
                    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><polyline points="3 6 5 6 21 6"/><path d="M19 6l-1 14H6L5 6"/><path d="M10 11v6m4-6v6"/></svg>
                    Remover
                </button>
            </div>`;
        });
    }

    if (rsNoDia.length) {
        html += `<p class="gc-modal-seclabel" ${bloqNoDia.length ? 'style="margin-top:14px"' : ''}>Reservas</p>`;
        rsNoDia.forEach(r => {
            const hora = new Date(r.dataHora).toLocaleTimeString('pt-BR', { hour: '2-digit', minute: '2-digit' });
            const n    = r.participantes || 1;
            html += `<div class="gc-modal-reserva">
                <p class="gc-modal-reservatour">${escHtml(r.passeio || '—')}</p>
                <div class="gc-modal-reservameta">
                    <span class="gc-modal-reservaitem">
                        <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><circle cx="12" cy="12" r="10"/><path d="M12 6v6l4 2"/></svg>${hora}
                    </span>
                    <span class="gc-modal-reservaitem">
                        <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M17 21v-2a4 4 0 0 0-4-4H5a4 4 0 0 0-4 4v2"/><circle cx="9" cy="7" r="4"/></svg>${n} pax
                    </span>
                    ${r.cliente ? `<span class="gc-modal-reservaitem">
                        <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><circle cx="12" cy="8" r="4"/><path d="M4 20c0-4 3.58-7 8-7s8 3 8 7"/></svg>${escHtml(r.cliente)}
                    </span>` : ''}
                    ${r.codigo ? `<span class="gc-modal-code">${escHtml(r.codigo)}</span>` : ''}
                    ${r.status ? `<span class="gc-modal-status">${escHtml(r.status.replace(/_/g,' '))}</span>` : ''}
                </div>
            </div>`;
        });
    }

    if (!bloqNoDia.length && !rsNoDia.length) {
        html += `<p class="gc-modal-empty">Nenhum evento neste dia.</p>`;
    }

    body.innerHTML = html;
    modal.classList.add('gc-open');
    document.body.style.overflow = 'hidden';
}

/* ── Close modals ─────────────────────────────────────────── */
function fecharModais() {
    document.getElementById('gcDayModal')?.classList.remove('gc-open');
    document.getElementById('gcBlockModal')?.classList.remove('gc-open');
    document.body.style.overflow = '';
    document.querySelectorAll('.gc-day--selected').forEach(c => c.classList.remove('gc-day--selected'));
}

/* ── Open block modals ────────────────────────────────────── */
function abrirModalBloquear() {
    const modal = document.getElementById('gcBlockModal');
    if (!modal) return;
    document.getElementById('gcBlockStart').value  = '';
    document.getElementById('gcBlockEnd').value    = '';
    document.getElementById('gcBlockMotivo').value = '';
    document.getElementById('gcBlockTipo').value   = 'dia_inteiro';
    modal.classList.add('gc-open');
    document.body.style.overflow = 'hidden';
}

function abrirModalBloquearDia(dateKey) {
    fecharModais();
    setTimeout(() => {
        const modal = document.getElementById('gcBlockModal');
        if (!modal) return;
        document.getElementById('gcBlockStart').value  = dateKey;
        document.getElementById('gcBlockEnd').value    = dateKey;
        document.getElementById('gcBlockMotivo').value = '';
        document.getElementById('gcBlockTipo').value   = 'dia_inteiro';
        modal.classList.add('gc-open');
        document.body.style.overflow = 'hidden';
    }, 50);
}

/* ── Save block ──────────────────────────────────────────── */
async function salvarBloqueio() {
    const inicio = document.getElementById('gcBlockStart').value;
    const fim    = document.getElementById('gcBlockEnd').value;
    const motivo = document.getElementById('gcBlockMotivo').value.trim();
    const tipo   = document.getElementById('gcBlockTipo').value || 'dia_inteiro';

    if (!inicio || !fim) { calToast('Informe as datas de início e fim.', 'error'); return; }
    if (fim < inicio)    { calToast('A data de fim não pode ser anterior ao início.', 'error'); return; }

    const btn = document.getElementById('gcSaveBlockBtn');
    if (btn) {
        btn.disabled = true;
        btn.innerHTML = `<svg style="animation:gcSpin 1s linear infinite;width:13px;height:13px" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M21 12a9 9 0 1 1-18 0 9 9 0 0 1 18 0"/></svg> Salvando…`;
    }

    try {
        const r = await fetch(`${API}/guia/calendario/bloqueio`, {
            method: 'POST',
            headers: { ...hdr(), 'Content-Type': 'application/json' },
            body: JSON.stringify({ dataInicio: inicio + 'T00:00:00', dataFim: fim + 'T23:59:59', tipo, motivo }),
        });
        const data = await r.json();
        if (!r.ok) { calToast(data.message || 'Erro ao salvar bloqueio.', 'error'); return; }
        fecharModais();
        calToast('Período bloqueado com sucesso.', 'success');
        carregar();
    } catch { calToast('Erro de conexão.', 'error'); }
    finally {
        if (btn) {
            btn.disabled = false;
            btn.innerHTML = `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M19 21H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h11l5 5v11a2 2 0 0 1-2 2z"/><polyline points="17 21 17 13 7 13 7 21"/></svg> Salvar Bloqueio`;
        }
    }
}

/* ── Remove block ─────────────────────────────────────────── */
async function removerBloqueio(id, btn) {
    if (btn) btn.disabled = true;
    try {
        const r = await fetch(`${API}/guia/calendario/bloqueio/${id}`, { method: 'DELETE', headers: hdr() });
        if (r.ok) {
            fecharModais();
            calToast('Período desbloqueado.', 'success');
            carregar();
        } else {
            const d = await r.json().catch(() => ({}));
            calToast(d.message || 'Erro ao remover bloqueio.', 'error');
            if (btn) btn.disabled = false;
        }
    } catch {
        calToast('Erro de conexão.', 'error');
        if (btn) btn.disabled = false;
    }
}

/* ── Helpers ─────────────────────────────────────────────── */
function pad(n)     { return String(n).padStart(2, '0'); }
function isoDate(d) { return `${d.getFullYear()}-${pad(d.getMonth()+1)}-${pad(d.getDate())}`; }
function escHtml(s) {
    return String(s ?? '').replace(/&/g,'&amp;').replace(/</g,'&lt;').replace(/>/g,'&gt;').replace(/"/g,'&quot;');
}

/* ── Toast ───────────────────────────────────────────────── */
const TSVG = {
    success:`<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M22 11.08V12a10 10 0 1 1-5.93-9.14"/><polyline points="22 4 12 14.01 9 11.01"/></svg>`,
    error:  `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><circle cx="12" cy="12" r="10"/><line x1="15" y1="9" x2="9" y2="15"/><line x1="9" y1="9" x2="15" y2="15"/></svg>`,
    info:   `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><circle cx="12" cy="12" r="10"/><line x1="12" y1="8" x2="12" y2="12"/><line x1="12" y1="16" x2="12.01" y2="16"/></svg>`,
};
function calToast(msg, type = 'info', ms = 4000) {
    const area = document.getElementById('gcToastArea');
    if (!area) return;
    const el = document.createElement('div');
    el.className = `gc-toast gc-toast--${type}`;
    el.setAttribute('role', 'alert');
    el.innerHTML = `${TSVG[type] || TSVG.info}<span>${escHtml(msg)}</span>`;
    area.appendChild(el);
    requestAnimationFrame(() => requestAnimationFrame(() => el.classList.add('gc-show')));
    setTimeout(() => {
        el.classList.remove('gc-show');
        el.classList.add('gc-hide');
        el.addEventListener('transitionend', () => el.remove(), { once: true });
    }, ms);
}
