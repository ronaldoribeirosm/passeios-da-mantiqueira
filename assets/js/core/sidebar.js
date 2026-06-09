// assets/js/core/sidebar.js
// Componente global de sidebar — injetado em todas as páginas

(function () {
    'use strict';

    const API = 'http://localhost:3001';

    // Detecta nível de profundidade do arquivo para gerar links relativos corretos
    const pathParts = window.location.pathname.split('/').filter(Boolean);
    const depth = pathParts.length > 1 ? pathParts.length - 1 : 0;
    const base = depth > 0 ? '../'.repeat(depth) : '';

    function href(path) { return base + path; }

    function buildSidebarHTML() {
        return `
<div class="sidebar-menu" id="sidebarMenu">
    <button class="sidebar-close-btn" id="sidebarCloseBtn" aria-label="Fechar menu">
        <i class="fas fa-times"></i>
    </button>
    <div class="sidebar-profile" id="sidebarProfileSection">
        <div id="sidebarProfileImg" class="sidebar-avatar sidebar-avatar-icon" style="display:none;" role="img" aria-label="Foto de perfil">
            <svg viewBox="0 0 100 100" fill="none" xmlns="http://www.w3.org/2000/svg" aria-hidden="true">
              <defs>
                <linearGradient id="sbg" x1="0" y1="0" x2="100" y2="100" gradientUnits="userSpaceOnUse">
                  <stop stop-color="#388E3C"/><stop offset="1" stop-color="#1B5E20"/>
                </linearGradient>
                <clipPath id="sc"><circle cx="50" cy="50" r="50"/></clipPath>
              </defs>
              <circle cx="50" cy="50" r="50" fill="url(#sbg)"/>
              <path d="M0 80 L16 57 L28 68 L46 42 L60 60 L74 48 L100 70 L100 100 L0 100Z" fill="rgba(0,0,0,0.13)" clip-path="url(#sc)"/>
              <circle cx="50" cy="36" r="13.5" fill="rgba(255,255,255,0.93)"/>
              <path d="M19 95 C19 73 33 64 50 64 C67 64 81 73 81 95" fill="rgba(255,255,255,0.93)" clip-path="url(#sc)"/>
            </svg>
        </div>
        <div class="sidebar-user-info">
            <h4 id="sidebarProfileName">Visitante</h4>
            <span id="sidebarUserBadge" class="sidebar-badge sidebar-badge-visitante">Visitante</span>
            <p id="sidebarProfileEmail">Faça login ou cadastre-se</p>
        </div>
    </div>
    <ul class="sidebar-nav">
        <li><a href="${href('index.html')}"><i class="fas fa-home"></i> Início</a></li>
        <li><a href="${href('pesquisa.html')}"><i class="fas fa-search"></i> Explorar Passeios</a></li>
        <li id="sidebarLinkPerfil" style="display:none;"><a href="${href('perfil.html')}"><i class="fas fa-user"></i> Meu Perfil</a></li>
        <li id="sidebarLinkMeusPasseios" style="display:none;"><a href="${href('meus-passeios.html')}"><i class="fas fa-map-marked-alt"></i> Meus Passeios</a></li>
        <li id="sidebarLinkPainelGuia" style="display:none;"><a href="${href('guia-painel/meus-passeios.html')}"><i class="fas fa-tachometer-alt"></i> Painel do Guia</a></li>
        <li id="sidebarLinkPasseios" style="display:none;"><a href="${href('criar-passeio.html')}"><i class="fas fa-plus-circle"></i> Criar Passeio</a></li>
        <li id="sidebarLinkTornarGuia" style="display:none;"><a href="${href('cadastro-criador.html')}"><i class="fas fa-user-plus"></i> Tornar-se Guia</a></li>
        <li id="sidebarLinkAvaliacoes" style="display:none;"><a href="${href('minhas-avaliacoes.html')}"><i class="fas fa-star"></i> Minhas Avaliações</a></li>
        <li id="sidebarLinkFavoritos" style="display:none;"><a href="${href('favoritos.html')}"><i class="fas fa-heart"></i> Favoritos</a></li>
        <li id="sidebarLinkConfiguracoes" style="display:none;"><a href="${href('configuracoes.html')}"><i class="fas fa-cog"></i> Configurações</a></li>
        <li id="sidebarLinkAdmin" style="display:none;"><a href="${href('admin-dashboard.html')}"><i class="fas fa-shield-alt"></i> Painel Admin</a></li>
        <li><a href="${href('ajuda.html')}"><i class="fas fa-question-circle"></i> Ajuda</a></li>
        <li id="sidebarLinkAuth"><a href="${href('login.html')}"><i class="fas fa-sign-in-alt"></i> Login / Cadastro</a></li>
    </ul>
</div>
<div class="menu-overlay" id="menuOverlay"></div>`;
    }

    function injectSidebar() {
        // Remove todos os sidebars e overlays existentes (cada página tinha IDs diferentes)
        document.querySelectorAll('.sidebar-menu').forEach(el => el.remove());
        document.querySelectorAll('.menu-overlay').forEach(el => el.remove());

        const wrapper = document.createElement('div');
        wrapper.innerHTML = buildSidebarHTML();
        while (wrapper.firstChild) {
            document.body.appendChild(wrapper.firstChild);
        }
    }

    function ensureHamburger() {
        if (!document.querySelector('.menu-toggle')) {
            const btn = document.createElement('button');
            btn.className = 'menu-toggle';
            btn.setAttribute('aria-label', 'Abrir menu');
            btn.innerHTML = '<span></span><span></span><span></span>';
            document.body.insertBefore(btn, document.body.firstChild);
        }
    }

    function initToggle() {
        const toggle = document.querySelector('.menu-toggle');
        const sidebar = document.getElementById('sidebarMenu');
        const overlay = document.getElementById('menuOverlay');
        if (!toggle || !sidebar || !overlay) return;

        const openMenu = () => {
            toggle.classList.add('active');
            sidebar.classList.add('open');
            overlay.classList.add('active');
            document.body.classList.add('no-scroll');
        };
        const closeMenu = () => {
            toggle.classList.remove('active');
            sidebar.classList.remove('open');
            overlay.classList.remove('active');
            document.body.classList.remove('no-scroll');
        };

        toggle.addEventListener('click', () =>
            sidebar.classList.contains('open') ? closeMenu() : openMenu()
        );
        overlay.addEventListener('click', closeMenu);
        document.getElementById('sidebarCloseBtn')?.addEventListener('click', closeMenu);
        sidebar.querySelectorAll('a').forEach(a => {
            if (a.id !== 'sidebarLogoutBtn') a.addEventListener('click', closeMenu);
        });
    }

    async function updateSidebarUser() {
        if (typeof Auth === 'undefined') return;
        const auth = new Auth();
        const token = auth.getTokenFromStorage();

        const img = document.getElementById('sidebarProfileImg');
        const name = document.getElementById('sidebarProfileName');
        const email = document.getElementById('sidebarProfileEmail');
        const badge = document.getElementById('sidebarUserBadge');
        const linkAuth = document.getElementById('sidebarLinkAuth');

        const linkIds = [
            'sidebarLinkPerfil', 'sidebarLinkMeusPasseios', 'sidebarLinkPainelGuia',
            'sidebarLinkPasseios', 'sidebarLinkTornarGuia', 'sidebarLinkAvaliacoes',
            'sidebarLinkFavoritos', 'sidebarLinkConfiguracoes', 'sidebarLinkAdmin'
        ];

        const show = id => { const el = document.getElementById(id); if (el) el.style.display = 'list-item'; };
        const hide = id => { const el = document.getElementById(id); if (el) el.style.display = 'none'; };

        const loggedOut = () => {
            if (img) img.style.display = 'none';
            if (name) name.textContent = 'Visitante';
            if (email) email.textContent = 'Faça login ou cadastre-se';
            if (badge) { badge.textContent = 'Visitante'; badge.className = 'sidebar-badge sidebar-badge-visitante'; }
            linkIds.forEach(hide);
            if (linkAuth) {
                linkAuth.style.display = 'list-item';
                linkAuth.innerHTML = `<a href="${href('login.html')}"><i class="fas fa-sign-in-alt"></i> Login / Cadastro</a>`;
            }
        };

        if (!token) { loggedOut(); return; }

        try {
            const res = await fetch(`${API}/api/perfil`, {
                headers: { Authorization: `Bearer ${token}` }
            });
            if (!res.ok) { auth.logout(); loggedOut(); return; }

            const user = await res.json();

            if (img) {
                let src = href('assets/images/ImagemUsuario.jpg');
                if (user.avatar_url) {
                    src = /^https?:\/\//i.test(user.avatar_url)
                        ? user.avatar_url
                        : `${API}/${user.avatar_url.replace(/^\//, '')}`;
                }
                img.src = src;
                img.style.display = 'block';
            }
            if (name) name.textContent = user.nome_completo;
            if (email) email.textContent = user.email;

            const badgeMap = {
                admin:   ['Administrador', 'sidebar-badge-admin'],
                guia:    ['Guia',          'sidebar-badge-guia'],
                cliente: ['Cliente',       'sidebar-badge-cliente']
            };
            const [label, cls] = badgeMap[user.tipo_de_usuario] || ['Cliente', 'sidebar-badge-cliente'];
            if (badge) { badge.textContent = label; badge.className = `sidebar-badge ${cls}`; }

            // Links comuns a todos os usuários logados
            show('sidebarLinkPerfil');
            show('sidebarLinkAvaliacoes');
            show('sidebarLinkFavoritos');
            show('sidebarLinkConfiguracoes');

            // Links condicionais por tipo
            if (user.tipo_de_usuario === 'guia' || user.tipo_de_usuario === 'admin') {
                show('sidebarLinkPainelGuia');
                show('sidebarLinkPasseios');
                hide('sidebarLinkTornarGuia');
                hide('sidebarLinkMeusPasseios');
            } else {
                hide('sidebarLinkPainelGuia');
                hide('sidebarLinkPasseios');
                show('sidebarLinkTornarGuia');
                show('sidebarLinkMeusPasseios');
            }
            user.tipo_de_usuario === 'admin' ? show('sidebarLinkAdmin') : hide('sidebarLinkAdmin');

            // Substitui "Login" por "Sair"
            if (linkAuth) {
                linkAuth.style.display = 'list-item';
                linkAuth.innerHTML = `<a href="#" id="sidebarLogoutBtn"><i class="fas fa-sign-out-alt"></i> Sair</a>`;
                document.getElementById('sidebarLogoutBtn')?.addEventListener('click', e => {
                    e.preventDefault();
                    auth.logout();
                    window.location.reload();
                });
            }
        } catch {
            loggedOut();
        }
    }

    function injectBackButton() {
        const page = window.location.pathname.split('/').pop() || 'index.html';
        if (page === 'index.html' || page === '') return;
        if (document.getElementById('globalBackBtn')) return;

        const btn = document.createElement('button');
        btn.id = 'globalBackBtn';
        btn.setAttribute('aria-label', 'Voltar');
        btn.innerHTML = '<i class="fas fa-arrow-left"></i>';
        btn.addEventListener('click', () => history.back());
        document.body.appendChild(btn);
    }

    document.addEventListener('DOMContentLoaded', () => {
        injectSidebar();
        ensureHamburger();
        initToggle();
        injectBackButton();
        setTimeout(updateSidebarUser, 0);
    });

    // Detecta login/logout em outras abas do navegador
    window.addEventListener('storage', e => {
        if (e.key === 'passeios-da-serra-token' || e.key === 'passeios-da-serra-current-user') {
            updateSidebarUser();
        }
    });

    // Expõe globalmente — login.js e outros podem chamar após auth changes
    window.sidebarUpdateUser = updateSidebarUser;
})();
