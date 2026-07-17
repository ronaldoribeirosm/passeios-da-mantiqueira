// guia-painel/js/guia-painel.js — sidebar + dashboard

const API_BASE = '/api';

function guiaToken()          { return localStorage.getItem('passeios-da-serra-token'); }
function guiaHeaders(json = false) {
    const h = { 'Authorization': `Bearer ${guiaToken()}` };
    if (json) h['Content-Type'] = 'application/json';
    return h;
}

// ── Inject Google Fonts if not already present ─────────────────────────────
(function injectFonts() {
    if (!document.querySelector('link[href*="Playfair+Display"]')) {
        const l = document.createElement('link');
        l.rel  = 'preload';
        l.as   = 'style';
        l.href = 'https://fonts.googleapis.com/css2?family=Playfair+Display:wght@700;800&family=Lora:ital@0;1&display=swap';
        document.head.appendChild(l);
        const s = document.createElement('link');
        s.rel  = 'stylesheet';
        s.href = l.href;
        document.head.appendChild(s);
    }
})();

// ── Auth guard ─────────────────────────────────────────────────────────────
(function checkGuiaAuth() {
    const auth = new Auth();
    const user = auth.getCurrentUser();
    if (!user || (user.tipo_de_usuario !== 'guia' && user.tipo_de_usuario !== 'admin')) {
        window.location.href = '../login.html';
    }
})();

// ── Sidebar ────────────────────────────────────────────────────────────────
document.addEventListener('DOMContentLoaded', function () {
    const toggle   = document.getElementById('guideMenuToggle');
    const sidebar  = document.getElementById('guideSidebar');
    const overlay  = document.getElementById('guideSidebarOverlay');
    const closeBtn = document.getElementById('guideSidebarClose');

    if (!sidebar) return;

    /* Focus trap helpers */
    function getFocusable() {
        return Array.from(sidebar.querySelectorAll(
            'a[href], button:not([disabled]), [tabindex="0"]'
        )).filter(el => !el.closest('[hidden]'));
    }

    function openMenu() {
        sidebar.classList.add('open');
        overlay?.classList.add('active');
        toggle?.classList.add('active');
        toggle?.setAttribute('aria-expanded', 'true');
        document.body.classList.add('no-scroll');
        sidebar.setAttribute('aria-hidden', 'false');
        setTimeout(() => closeBtn?.focus(), 50);
    }

    function closeMenu() {
        sidebar.classList.remove('open');
        overlay?.classList.remove('active');
        toggle?.classList.remove('active');
        toggle?.setAttribute('aria-expanded', 'false');
        document.body.classList.remove('no-scroll');
        sidebar.setAttribute('aria-hidden', 'true');
        toggle?.focus();
    }

    toggle?.addEventListener('click', () => {
        sidebar.classList.contains('open') ? closeMenu() : openMenu();
    });

    overlay?.addEventListener('click', closeMenu);
    closeBtn?.addEventListener('click', closeMenu);

    document.addEventListener('keydown', e => {
        if (e.key === 'Escape' && sidebar.classList.contains('open')) closeMenu();
    });

    /* Focus trap */
    sidebar.addEventListener('keydown', e => {
        if (e.key !== 'Tab' || !sidebar.classList.contains('open')) return;
        const focusable = getFocusable();
        if (!focusable.length) return;
        const first = focusable[0], last = focusable[focusable.length - 1];
        if (e.shiftKey) {
            if (document.activeElement === first) { e.preventDefault(); last.focus(); }
        } else {
            if (document.activeElement === last)  { e.preventDefault(); first.focus(); }
        }
    });

    /* Touch swipe-to-close */
    let touchStartX = 0, touchStartY = 0;
    sidebar.addEventListener('touchstart', e => {
        touchStartX = e.changedTouches[0].clientX;
        touchStartY = e.changedTouches[0].clientY;
    }, { passive: true });
    sidebar.addEventListener('touchend', e => {
        const dx = e.changedTouches[0].clientX - touchStartX;
        const dy = Math.abs(e.changedTouches[0].clientY - touchStartY);
        if (dx < -60 && dy < 60) closeMenu();
    }, { passive: true });

    /* Mark active link */
    const current = window.location.pathname.split('/').pop() || 'index.html';
    sidebar.querySelectorAll('.guide-sidebar-nav a').forEach(a => {
        const href = a.getAttribute('href');
        if (href && href.split('?')[0] === current) {
            a.classList.add('active');
            a.closest('li')?.classList.add('active');
        }
    });

    /* Fill profile from auth */
    const auth = new Auth();
    const user = auth.getCurrentUser();
    if (user) {
        sidebar.querySelectorAll('.guide-sidebar-name, #gpSidebarName').forEach(el => {
            el.textContent = user.nome_completo?.split(' ')[0] || user.nome_completo || 'Guia';
        });
        sidebar.querySelectorAll('.guide-sidebar-avatar, #gpSidebarAvatar').forEach(el => {
            if (user.avatar_url) {
                el.src = user.avatar_url;
                el.onerror = () => { el.src = '../assets/images/avatar-placeholder.svg'; };
            }
        });

        const isAdmin = user.tipo_de_usuario === 'admin';
        const badge   = sidebar.querySelector('.guide-sidebar-badge');
        if (badge && isAdmin) {
            badge.textContent = 'Administrador';
        }

        if (isAdmin) {
            const footer = sidebar.querySelector('.guide-sidebar-footer');
            if (footer && !footer.querySelector('.guide-admin-link')) {
                const adminLink = document.createElement('a');
                adminLink.href      = '../admin/';
                adminLink.className = 'guide-admin-link';
                adminLink.innerHTML = '<i class="fas fa-shield-alt"></i> Painel Admin';
                footer.prepend(adminLink);
            }
        }
    }

    /* Logout */
    document.getElementById('guideLogoutButton')?.addEventListener('click', e => {
        e.preventDefault();
        if (confirm('Sair do Painel do Guia?')) {
            closeMenu();
            setTimeout(() => { new Auth().logout(); window.location.href = '../login.html'; }, 160);
        }
    });

    /* Back button */
    const header    = document.querySelector('.guide-panel-header');
    const hamburger = document.getElementById('guideMenuToggle');
    if (header && hamburger && !document.getElementById('guideBackBtn')) {
        const btn = document.createElement('button');
        btn.id = 'guideBackBtn';
        btn.setAttribute('aria-label', 'Voltar');
        btn.innerHTML = '<i class="fas fa-arrow-left"></i>';
        btn.addEventListener('click', () => history.back());
        hamburger.insertAdjacentElement('afterend', btn);
    }

    /* Load sidebar dynamic content */
    _loadSidebarBadges();
    _loadSidebarStats();

    /* Poll for unread messages every 30s */
    setInterval(_loadSidebarBadges, 30000);
});

/* ── Sidebar: unread messages badge ──────────────────────────────────────── */
async function _loadSidebarBadges() {
    try {
        const res = await fetch(`${API_BASE}/conversas`, { headers: guiaHeaders() });
        if (!res.ok) return;
        const data = await res.json();
        _updateMessagesBadge(data.totalNaoLidas || 0);
    } catch (_) { /* silent */ }
}

function _updateMessagesBadge(count) {
    const sidebar = document.getElementById('guideSidebar');
    if (!sidebar) return;

    let messagesLink = null;
    sidebar.querySelectorAll('.guide-sidebar-nav a').forEach(a => {
        const href = a.getAttribute('href') || '';
        if (href.includes('mensagens')) messagesLink = a;
    });
    if (!messagesLink) return;

    let badge = messagesLink.querySelector('.gs-msg-badge');

    if (count > 0) {
        if (!badge) {
            badge = document.createElement('span');
            badge.className = 'gs-msg-badge';
            messagesLink.appendChild(badge);
        }
        badge.textContent   = count > 99 ? '99+' : String(count);
        badge.style.display = 'inline-flex';
    } else if (badge) {
        badge.style.display = 'none';
    }

    /* Also update the header badge if it exists on any page */
    const headerBadge = document.getElementById('headerMessagesBadge');
    if (headerBadge) {
        headerBadge.textContent   = count;
        headerBadge.style.display = count > 0 ? 'inline-block' : 'none';
    }
}

/* ── Sidebar: guide stats (rating + upcoming reservations) ───────────────── */
async function _loadSidebarStats() {
    const CACHE_KEY = 'gs_stats_v1';
    const CACHE_TTL = 90000; // 90 s

    try {
        const raw = sessionStorage.getItem(CACHE_KEY);
        if (raw) {
            const { data, ts } = JSON.parse(raw);
            if (Date.now() - ts < CACHE_TTL) { _renderSidebarStats(data); return; }
        }

        const res = await fetch(`${API_BASE}/guia/dashboard`, { headers: guiaHeaders() });
        if (!res.ok) return;
        const data = await res.json();
        sessionStorage.setItem(CACHE_KEY, JSON.stringify({ data, ts: Date.now() }));
        _renderSidebarStats(data);
    } catch (_) { /* silent */ }
}

function _renderSidebarStats(data) {
    const block = document.querySelector('.guide-sidebar-profile-block');
    if (!block || block.querySelector('.gs-stats-row')) return;

    const rating   = data.mediaAvaliacao;
    const proximas = data.proximasReservas;
    const total    = data.totalAvaliacoes;
    if (!rating && !proximas) return;

    const row = document.createElement('div');
    row.className = 'gs-stats-row';

    if (rating) {
        const pill = document.createElement('div');
        pill.className = 'gs-stat-pill gs-stat-pill--gold';
        pill.innerHTML = `
            <svg viewBox="0 0 24 24" fill="#C49A6C" stroke="none">
                <polygon points="12 2 15.09 8.26 22 9.27 17 14.14 18.18 21.02 12 17.77 5.82 21.02 7 14.14 2 9.27 8.91 8.26 12 2"/>
            </svg>
            ${parseFloat(rating).toFixed(1)}${total ? ` <span style="opacity:.6;font-weight:400">(${total})</span>` : ''}
        `;
        row.appendChild(pill);
    }

    if (proximas > 0) {
        const pill = document.createElement('div');
        pill.className = 'gs-stat-pill gs-stat-pill--sage';
        pill.innerHTML = `
            <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">
                <rect x="3" y="4" width="18" height="18" rx="2"/><path d="M3 10h18M8 2v4M16 2v4"/>
            </svg>
            ${proximas} próx.
        `;
        row.appendChild(pill);
    }

    block.appendChild(row);
}


// ── Dashboard ──────────────────────────────────────────────────────────────
document.addEventListener('DOMContentLoaded', function () {
    if (!document.getElementById('kpiProximasReservas')) return;
    _initDashboard();
});

function _initDashboard() {
    const auth = new Auth();
    const user = auth.getCurrentUser();
    const hour = new Date().getHours();
    const period    = hour < 12 ? 'Bom dia' : hour < 18 ? 'Boa tarde' : 'Boa noite';
    const firstName = user?.nome_completo?.split(' ')[0] || 'Guia';
    const el = document.getElementById('gdGreeting');
    if (el) el.textContent = `${period}, ${firstName}`;

    const dateEl = document.getElementById('gdDate');
    if (dateEl) {
        dateEl.textContent = new Date().toLocaleDateString('pt-BR', {
            weekday: 'long', day: 'numeric', month: 'long', year: 'numeric'
        });
    }

    requestAnimationFrame(() => {
        document.querySelectorAll('.gd-kpi, .gd-panel, .gd-actions').forEach(el => el.classList.add('gd-in'));
    });

    _loadDashboard();
}

async function _loadDashboard() {
    try {
        const res = await fetch(`${API_BASE}/guia/dashboard`, { headers: guiaHeaders() });
        if (res.status === 401 || res.status === 403) { window.location.href = '../login.html'; return; }
        if (!res.ok) throw new Error('Erro ao carregar dashboard');
        const d = await res.json();

        /* Cache for sidebar stats */
        sessionStorage.setItem('gs_stats_v1', JSON.stringify({ data: d, ts: Date.now() }));

        _setKpi('kpiProximasReservas', d.proximasReservas ?? '—');
        _setKpi('kpiGanhosPendentes',
            typeof d.ganhosAPagar === 'number'
                ? 'R$ ' + d.ganhosAPagar.toLocaleString('pt-BR', { minimumFractionDigits: 2, maximumFractionDigits: 2 })
                : 'R$ 0,00'
        );
        _setKpi('kpiMediaAvaliacao', d.mediaAvaliacao ? `${d.mediaAvaliacao} ★` : '—');
        _setKpi('kpiPasseiosAtivos', d.passeiosAtivos ?? '—');

        const totalEl = document.getElementById('kpiTotalAvaliacoes');
        if (totalEl) {
            const n = d.totalAvaliacoes || 0;
            totalEl.textContent = `${n} avalia${n !== 1 ? 'ções' : 'ção'}`;
        }

        /* Pills */
        const pillsEl = document.getElementById('gdPills');
        if (pillsEl) {
            const reservasMes = d.reservasMes ?? null;
            const crescimento = d.crescimento;
            let html = '';

            if (d.proximasReservas !== undefined) {
                const n = d.proximasReservas;
                html += `<span class="gd-pill gd-pill--sage">
                    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><rect x="3" y="4" width="18" height="18" rx="2"/><path d="M3 10h18M8 2v4M16 2v4"/></svg>
                    ${n} reserva${n !== 1 ? 's' : ''} esta semana</span>`;
            }
            if (d.mediaAvaliacao) {
                html += `<span class="gd-pill gd-pill--gold">
                    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><polygon points="12 2 15.09 8.26 22 9.27 17 14.14 18.18 21.02 12 17.77 5.82 21.02 7 14.14 2 9.27 8.91 8.26 12 2"/></svg>
                    ${d.mediaAvaliacao} média</span>`;
            }
            if (reservasMes !== null) {
                const sign = crescimento > 0 ? '+' : '';
                const tip  = crescimento !== undefined ? ` (${sign}${crescimento}%)` : '';
                html += `<span class="gd-pill gd-pill--muted">
                    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><polyline points="22 12 18 12 15 21 9 3 6 12 2 12"/></svg>
                    ${reservasMes} reserva${reservasMes !== 1 ? 's' : ''} este mês${tip}</span>`;
            }
            pillsEl.innerHTML = html;
        }

        /* Events */
        const listEl = document.getElementById('gdEventsList');
        if (listEl) {
            if (!d.proximosEventos?.length) {
                listEl.innerHTML = `<li class="gd-events-empty">
                    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round"><rect x="3" y="4" width="18" height="18" rx="2"/><path d="M3 10h18M8 2v4M16 2v4"/></svg>
                    <p>Nenhum passeio agendado em breve.</p></li>`;
            } else {
                listEl.innerHTML = d.proximosEventos.map((e, i) => {
                    const dt   = new Date(e.dataHora);
                    const day  = dt.toLocaleDateString('pt-BR', { day: '2-digit' });
                    const mon  = dt.toLocaleDateString('pt-BR', { month: 'short' }).replace('.','').toUpperCase();
                    const hora = dt.toLocaleTimeString('pt-BR', { hour: '2-digit', minute: '2-digit' });
                    const n    = e.participantes || 1;
                    return `<li class="gd-event" style="animation-delay:${i*55}ms">
                        <div class="gd-event__date">
                            <span class="gd-event__day">${day}</span>
                            <span class="gd-event__mon">${mon}</span>
                        </div>
                        <div class="gd-event__info">
                            <p class="gd-event__tour" title="${_gdEsc(e.passeio)}">${_gdEsc(e.passeio)}</p>
                            <p class="gd-event__meta">
                                <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><circle cx="12" cy="8" r="4"/><path d="M4 20c0-4 3.58-7 8-7s8 3 8 7"/></svg>
                                ${n} pessoa${n!==1?'s':''}
                                <span>·</span>
                                <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><circle cx="12" cy="12" r="10"/><path d="M12 6v6l4 2"/></svg>
                                ${hora}
                            </p>
                        </div>
                        <a href="minhas-reservas.html" class="gd-event__chip">Ver</a>
                    </li>`;
                }).join('');
                requestAnimationFrame(() => {
                    listEl.querySelectorAll('.gd-event').forEach(el => el.classList.add('gd-in'));
                });
            }
        }

        /* Chart */
        const ctx = document.getElementById('guideBookingsChart');
        if (ctx && d.chartLabels?.length) {
            const maxVal = Math.max(...d.chartData, 1);
            new Chart(ctx.getContext('2d'), {
                type: 'line',
                data: {
                    labels  : d.chartLabels,
                    datasets: [{
                        label          : 'Reservas',
                        data           : d.chartData,
                        borderColor    : '#52B788',
                        borderWidth    : 2.5,
                        pointBackgroundColor: '#2D6A4F',
                        pointBorderColor   : '#fff',
                        pointBorderWidth   : 2,
                        pointRadius        : 4,
                        pointHoverRadius   : 6,
                        tension        : 0.42,
                        fill           : true,
                        backgroundColor: (c) => {
                            const g = c.chart.ctx.createLinearGradient(0, 0, 0, c.chart.height);
                            g.addColorStop(0, 'rgba(82,183,136,0.18)');
                            g.addColorStop(1, 'rgba(82,183,136,0)');
                            return g;
                        },
                    }]
                },
                options: {
                    responsive          : true,
                    maintainAspectRatio : false,
                    interaction         : { mode: 'index', intersect: false },
                    plugins: {
                        legend : { display: false },
                        tooltip: {
                            backgroundColor: '#1B4332',
                            titleColor     : 'rgba(255,255,255,0.6)',
                            bodyColor      : '#fff',
                            titleFont      : { family: 'Poppins', size: 11, weight: '500' },
                            bodyFont       : { family: 'Playfair Display', size: 15, weight: '700' },
                            padding        : 12,
                            cornerRadius   : 10,
                            callbacks: {
                                title : items => items[0].label,
                                label : item  => ` ${item.raw} reserva${item.raw !== 1 ? 's' : ''}`,
                            }
                        }
                    },
                    scales: {
                        y: {
                            beginAtZero : true,
                            suggestedMax: maxVal + 1,
                            ticks : { stepSize: 1, color: '#7A8A80', font: { family: 'Poppins', size: 11 }, padding: 8 },
                            grid  : { color: 'rgba(224,232,226,0.5)', drawBorder: false },
                            border: { display: false },
                        },
                        x: {
                            ticks : { maxTicksLimit: 8, color: '#7A8A80', font: { family: 'Poppins', size: 10 }, maxRotation: 0, padding: 6 },
                            grid  : { display: false },
                            border: { display: false },
                        }
                    }
                }
            });
        }

    } catch (err) {
        console.error('Dashboard error:', err);
        ['kpiProximasReservas','kpiGanhosPendentes','kpiMediaAvaliacao','kpiPasseiosAtivos']
            .forEach(id => _setKpi(id, '—'));
    }
}

function _setKpi(id, value) {
    const el = document.getElementById(id);
    if (el) el.innerHTML = String(value);
}

function _gdEsc(s) {
    return String(s||'').replace(/&/g,'&amp;').replace(/</g,'&lt;').replace(/>/g,'&gt;');
}

function setText(id, val) {
    const el = document.getElementById(id);
    if (el) el.textContent = val;
}
