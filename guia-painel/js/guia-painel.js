// guia-painel/js/guia-painel.js — sidebar + dashboard

const API_BASE = 'http://localhost:3001/api';

function guiaToken() { return localStorage.getItem('passeios-da-serra-token'); }
function guiaHeaders(json = false) {
    const h = { 'Authorization': `Bearer ${guiaToken()}` };
    if (json) h['Content-Type'] = 'application/json';
    return h;
}

// ── Botão de Voltar — inserido no header após o hamburger ────────────────────
document.addEventListener('DOMContentLoaded', function () {
    const header = document.querySelector('.guide-panel-header');
    const hamburger = document.getElementById('guideMenuToggle');
    if (header && hamburger && !document.getElementById('guideBackBtn')) {
        const btn = document.createElement('button');
        btn.id = 'guideBackBtn';
        btn.setAttribute('aria-label', 'Voltar');
        btn.innerHTML = '<i class="fas fa-arrow-left"></i>';
        btn.style.cssText = [
            'width:36px', 'height:36px', 'border-radius:8px', 'border:none',
            'background:#f0f7f0', 'color:#2d6a4f',
            'display:flex', 'align-items:center', 'justify-content:center',
            'font-size:.95rem', 'cursor:pointer', 'flex-shrink:0',
            'transition:background .2s'
        ].join(';');
        btn.addEventListener('mouseenter', () => btn.style.background = '#c8e6c9');
        btn.addEventListener('mouseleave', () => btn.style.background = '#f0f7f0');
        btn.addEventListener('click', () => history.back());
        hamburger.insertAdjacentElement('afterend', btn);
    }
});

// ── Sidebar overlay (mesmo estilo do site principal) ─────────────────────────
document.addEventListener('DOMContentLoaded', function () {
    const toggle  = document.getElementById('guideMenuToggle');
    const sidebar = document.getElementById('guideSidebar');
    const overlay = document.getElementById('guideSidebarOverlay');

    function openSidebar() {
        sidebar?.classList.add('open');
        overlay?.classList.add('active');
        document.body.classList.add('no-scroll');
        animateSidebarItems();
    }
    function closeSidebar() {
        sidebar?.classList.remove('open');
        overlay?.classList.remove('active');
        document.body.classList.remove('no-scroll');
    }
    function animateSidebarItems() {
        const items = sidebar?.querySelectorAll('.guide-sidebar-nav li') || [];
        items.forEach((li, i) => {
            li.style.opacity = '0';
            li.style.transform = 'translateX(-20px)';
            setTimeout(() => {
                li.style.transition = 'opacity 0.3s ease-out, transform 0.3s ease-out';
                li.style.opacity = '1';
                li.style.transform = 'translateX(0)';
            }, 60 + i * 40);
        });
    }

    toggle?.addEventListener('click', () => {
        sidebar?.classList.contains('open') ? closeSidebar() : openSidebar();
    });
    overlay?.addEventListener('click', closeSidebar);

    // logout
    document.getElementById('guideLogoutButton')?.addEventListener('click', e => {
        e.preventDefault();
        if (confirm('Sair do Painel do Guia?')) {
            new Auth().logout();
            window.location.href = '../login.html';
        }
    });

    // preencher perfil na sidebar dinamicamente
    const auth = new Auth();
    const user = auth.getCurrentUser();
    if (user) {
        const nameEl = document.querySelector('.guide-sidebar-name');
        const imgEl  = document.querySelector('.guide-sidebar-avatar');
        if (nameEl) nameEl.textContent = user.nome_completo?.split(' ')[0] || user.nome_completo;
        if (imgEl && user.avatar_url) imgEl.src = `http://localhost:3001/${user.avatar_url}`;
    }

    // ── Dashboard ──────────────────────────────────────────────────────────
    if (!document.getElementById('kpiProximasReservas')) return;  // só roda no dashboard

    loadDashboard();
});

async function loadDashboard() {
    try {
        const res = await fetch(`${API_BASE}/guia/dashboard`, { headers: guiaHeaders() });
        if (res.status === 401 || res.status === 403) {
            window.location.href = '../login.html'; return;
        }
        if (!res.ok) throw new Error('Falha ao carregar dashboard');
        const d = await res.json();

        setText('kpiProximasReservas', d.proximasReservas ?? '—');
        setText('kpiGanhosPendentes', d.ganhosAPagar ? `R$ ${d.ganhosAPagar.toFixed(2).replace('.', ',')}` : 'R$ 0,00');
        setText('kpiMediaAvaliacao', d.mediaAvaliacao ? `${d.mediaAvaliacao} ★` : '—');
        setText('kpiPasseiosAtivos', d.passeiosAtivos ?? '—');

        // lista próximos eventos
        const list = document.getElementById('upcomingToursList');
        if (list) {
            if (!d.proximosEventos?.length) {
                list.innerHTML = '<li class="empty-list-item">Nenhum passeio agendado em breve.</li>';
            } else {
                list.innerHTML = d.proximosEventos.map(e => {
                    const dt = new Date(e.dataHora);
                    const label = dt.toLocaleDateString('pt-BR', { day: '2-digit', month: 'short' }).toUpperCase();
                    const hora  = dt.toLocaleTimeString('pt-BR', { hour: '2-digit', minute: '2-digit' });
                    return `
                    <li>
                        <span class="quick-list-date">${label}</span>
                        <div class="quick-list-info">
                            <strong>${e.passeio}</strong>
                            <span><i class="fas fa-users"></i> ${e.participantes} participante(s) · ${hora}</span>
                        </div>
                        <a href="minhas-reservas.html" class="btn btn-sm btn-outline">Ver</a>
                    </li>`;
                }).join('');
            }
        }

        // Chart
        const ctx = document.getElementById('guideBookingsChart');
        if (ctx && d.chartLabels) {
            new Chart(ctx.getContext('2d'), {
                type: 'line',
                data: {
                    labels: d.chartLabels,
                    datasets: [{
                        label: 'Reservas',
                        data: d.chartData,
                        borderColor: '#388e3c',
                        backgroundColor: 'rgba(56,142,60,0.1)',
                        tension: 0.4,
                        fill: true,
                        pointRadius: 3,
                    }]
                },
                options: {
                    responsive: true, maintainAspectRatio: false,
                    plugins: { legend: { display: false } },
                    scales: {
                        y: { beginAtZero: true, ticks: { stepSize: 1 } },
                        x: { ticks: { maxTicksLimit: 10 }, grid: { display: false } },
                    }
                }
            });
        }
    } catch (err) {
        console.error('Erro ao carregar dashboard:', err);
    }
}

function setText(id, val) {
    const el = document.getElementById(id);
    if (el) el.textContent = val;
}
