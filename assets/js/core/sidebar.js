// assets/js/core/sidebar.js
// Sidebar global — injetado em todas as páginas

(function () {
  'use strict';

  const API = '';

  // ── CSS injection (once) ────────────────────────────────────────
  if (!document.getElementById('sb-styles')) {
    const link = document.createElement('link');
    link.id   = 'sb-styles';
    link.rel  = 'stylesheet';
    // Detect depth to resolve path
    const parts = window.location.pathname.split('/').filter(Boolean);
    const depth = parts.length > 1 ? parts.length - 1 : 0;
    const base  = depth > 0 ? '../'.repeat(depth) : '';
    link.href = base + 'assets/css/sidebar.css';
    document.head.appendChild(link);
  }

  // ── Relative path helper ────────────────────────────────────────
  const parts = window.location.pathname.split('/').filter(Boolean);
  const depth = parts.length > 1 ? parts.length - 1 : 0;
  const base  = depth > 0 ? '../'.repeat(depth) : '';
  function href(path) { return base + path; }

  // ── Default avatar SVG ──────────────────────────────────────────
  const defaultAvatarSVG = `
    <svg viewBox="0 0 100 100" fill="none" xmlns="http://www.w3.org/2000/svg" aria-hidden="true">
      <defs>
        <linearGradient id="sbAvatarGrad" x1="0" y1="0" x2="100" y2="100" gradientUnits="userSpaceOnUse">
          <stop stop-color="#40916C"/><stop offset="1" stop-color="#1B4332"/>
        </linearGradient>
        <clipPath id="sbAvatarClip"><circle cx="50" cy="50" r="50"/></clipPath>
      </defs>
      <circle cx="50" cy="50" r="50" fill="url(#sbAvatarGrad)"/>
      <path d="M0 78 L18 55 L30 68 L48 40 L62 60 L76 46 L100 68 L100 100 L0 100Z"
            fill="rgba(0,0,0,.12)" clip-path="url(#sbAvatarClip)"/>
      <circle cx="50" cy="37" r="14" fill="rgba(255,255,255,.88)"/>
      <path d="M18 96 C18 72 32 63 50 63 C68 63 82 72 82 96"
            fill="rgba(255,255,255,.88)" clip-path="url(#sbAvatarClip)"/>
    </svg>`;

  // ── Build sidebar HTML ──────────────────────────────────────────
  function buildSidebarHTML() {
    const navLink = (icon, label, url, id, cls) => {
      const li = id ? `id="${id}"` : '';
      const hidden = id ? ' style="display:none"' : '';
      return `
      <li class="sidebar-nav-item" ${li}${hidden}>
        <a class="sidebar-nav-link${cls ? ' ' + cls : ''}" href="${url}">
          <span class="sb-nav-icon"><i class="${icon}" aria-hidden="true"></i></span>
          ${label}
        </a>
      </li>`;
    };

    return `
<div class="sidebar-menu" id="sidebarMenu"
     role="dialog" aria-modal="true" aria-label="Menu principal">

  <!-- Profile header -->
  <div class="sidebar-profile" id="sidebarProfileSection">
    <div id="sidebarProfileImg" class="sidebar-avatar sidebar-avatar-icon">
      ${defaultAvatarSVG}
    </div>
    <div class="sidebar-user-info">
      <h4 id="sidebarProfileName">Visitante</h4>
      <span id="sidebarUserBadge" class="sidebar-badge sidebar-badge-visitante">Visitante</span>
      <p id="sidebarProfileEmail">Faça login ou cadastre-se</p>
    </div>
    <button class="sidebar-close-btn" id="sidebarCloseBtn" aria-label="Fechar menu">
      <i class="fas fa-times" aria-hidden="true"></i>
    </button>
  </div>

  <!-- Navigation -->
  <ul class="sidebar-nav" role="list">
    ${navLink('fas fa-home',        'Início',            href('index.html'),    null)}
    ${navLink('fas fa-search',      'Explorar Passeios', href('pesquisa.html'), null)}

    <li aria-hidden="true"><div class="sb-divider"></div></li>
    <li aria-hidden="true"><span class="sidebar-section-label">Minha Conta</span></li>

    ${navLink('fas fa-user',          'Meu Perfil',      href('perfil.html'),                    'sidebarLinkPerfil')}
    ${navLink('fas fa-map-marked-alt','Meus Passeios',   href('meus-passeios.html'),             'sidebarLinkMeusPasseios')}
    ${navLink('fas fa-tachometer-alt','Painel do Guia',  href('guia-painel/meus-passeios.html'), 'sidebarLinkPainelGuia')}
    ${navLink('fas fa-plus-circle',   'Criar Passeio',   href('criar-passeio.html'),             'sidebarLinkPasseios')}
    ${navLink('fas fa-user-plus',     'Tornar-se Guia',  href('cadastro-criador.html'),          'sidebarLinkTornarGuia')}
    ${navLink('fas fa-star',          'Minhas Avaliações',href('minhas-avaliacoes.html'),        'sidebarLinkAvaliacoes')}
    ${navLink('fas fa-heart',         'Favoritos',       href('favoritos.html'),                 'sidebarLinkFavoritos')}
    ${navLink('fas fa-cog',           'Configurações',   href('configuracoes.html'),             'sidebarLinkConfiguracoes')}
    ${navLink('fas fa-shield-alt',    'Painel Admin',    href('admin-dashboard.html'),           'sidebarLinkAdmin')}

    <li aria-hidden="true"><div class="sb-divider"></div></li>

    ${navLink('fas fa-question-circle','Ajuda',           href('ajuda.html'),   null)}

    <li id="sidebarLinkAuth">
      <a class="sidebar-nav-link" href="${href('login.html')}">
        <span class="sb-nav-icon sb-nav-icon--gold"><i class="fas fa-sign-in-alt" aria-hidden="true"></i></span>
        Login / Cadastro
      </a>
    </li>
  </ul>

  <!-- Footer links -->
  <footer class="sb-footer" aria-label="Links de rodapé">
    <a href="${href('politica-privacidade.html')}">Privacidade</a>
    <a href="${href('sobre.html')}">Sobre</a>
    <a href="${href('contato.html')}">Contato</a>
  </footer>
</div>

<div class="menu-overlay" id="menuOverlay" aria-hidden="true"></div>`;
  }

  // ── Inject sidebar into DOM ─────────────────────────────────────
  function injectSidebar() {
    document.querySelectorAll('.sidebar-menu').forEach(el => el.remove());
    document.querySelectorAll('.menu-overlay').forEach(el => el.remove());

    const wrapper = document.createElement('div');
    wrapper.innerHTML = buildSidebarHTML();
    while (wrapper.firstChild) document.body.appendChild(wrapper.firstChild);
  }

  // ── Ensure hamburger exists ─────────────────────────────────────
  function ensureHamburger() {
    if (!document.querySelector('.menu-toggle')) {
      const btn = document.createElement('button');
      btn.className = 'menu-toggle';
      btn.setAttribute('aria-label', 'Abrir menu');
      btn.setAttribute('aria-expanded', 'false');
      btn.setAttribute('aria-controls', 'sidebarMenu');
      btn.innerHTML = '<span></span><span></span><span></span>';
      document.body.insertBefore(btn, document.body.firstChild);
    }
  }

  // ── Mark active link ────────────────────────────────────────────
  function markActiveLink() {
    const page = window.location.pathname.split('/').pop() || 'index.html';
    document.querySelectorAll('.sidebar-menu a[href]').forEach(a => {
      const aPage = a.getAttribute('href').split('/').pop().split('?')[0];
      if (aPage === page) a.classList.add('active');
    });
  }

  // ── Open / close helpers ────────────────────────────────────────
  let firstFocusable = null;

  function openMenu() {
    const toggle  = document.querySelector('.menu-toggle');
    const sidebar = document.getElementById('sidebarMenu');
    const overlay = document.getElementById('menuOverlay');
    if (!sidebar || !overlay) return;

    toggle?.classList.add('active');
    toggle?.setAttribute('aria-expanded', 'true');
    sidebar.classList.add('open');
    overlay.classList.add('active');
    document.body.classList.add('no-scroll');
    sidebar.removeAttribute('aria-hidden');

    // Focus first focusable element (close button)
    firstFocusable = sidebar.querySelector('.sidebar-close-btn');
    firstFocusable?.focus();
  }

  function closeMenu() {
    const toggle  = document.querySelector('.menu-toggle');
    const sidebar = document.getElementById('sidebarMenu');
    const overlay = document.getElementById('menuOverlay');
    if (!sidebar || !overlay) return;

    toggle?.classList.remove('active');
    toggle?.setAttribute('aria-expanded', 'false');
    sidebar.classList.remove('open');
    overlay.classList.remove('active');
    document.body.classList.remove('no-scroll');
    sidebar.setAttribute('aria-hidden', 'true');

    // Return focus to trigger
    toggle?.focus();
  }

  // ── Event listeners ─────────────────────────────────────────────
  function initToggle() {
    const toggle  = document.querySelector('.menu-toggle');
    const sidebar = document.getElementById('sidebarMenu');
    const overlay = document.getElementById('menuOverlay');
    if (!toggle || !sidebar || !overlay) return;

    toggle.addEventListener('click', () =>
      sidebar.classList.contains('open') ? closeMenu() : openMenu()
    );
    overlay.addEventListener('click', closeMenu);
    document.getElementById('sidebarCloseBtn')?.addEventListener('click', closeMenu);

    // Close on nav link click (but not logout)
    sidebar.querySelectorAll('a').forEach(a => {
      if (a.id !== 'sidebarLogoutBtn') a.addEventListener('click', closeMenu);
    });

    // Escape key
    document.addEventListener('keydown', e => {
      if (e.key === 'Escape' && sidebar.classList.contains('open')) closeMenu();
    });

    // Focus trap
    sidebar.addEventListener('keydown', e => {
      if (e.key !== 'Tab') return;
      const focusable = Array.from(
        sidebar.querySelectorAll('a[href], button, [tabindex]:not([tabindex="-1"])')
      ).filter(el => !el.hasAttribute('disabled'));
      if (!focusable.length) return;
      const first = focusable[0];
      const last  = focusable[focusable.length - 1];
      if (e.shiftKey) {
        if (document.activeElement === first) { e.preventDefault(); last.focus(); }
      } else {
        if (document.activeElement === last)  { e.preventDefault(); first.focus(); }
      }
    });

    // Touch swipe-left to close
    let touchStartX = 0;
    sidebar.addEventListener('touchstart', e => { touchStartX = e.touches[0].clientX; }, { passive: true });
    sidebar.addEventListener('touchend', e => {
      const dx = e.changedTouches[0].clientX - touchStartX;
      if (dx < -60) closeMenu();
    }, { passive: true });
  }

  // ── Update sidebar with logged-in user data ─────────────────────
  async function updateSidebarUser() {
    if (typeof Auth === 'undefined') return;
    const auth  = new Auth();
    const token = auth.getTokenFromStorage();

    const avatarEl = document.getElementById('sidebarProfileImg');
    const nameEl   = document.getElementById('sidebarProfileName');
    const emailEl  = document.getElementById('sidebarProfileEmail');
    const badgeEl  = document.getElementById('sidebarUserBadge');
    const authEl   = document.getElementById('sidebarLinkAuth');

    const linkIds = [
      'sidebarLinkPerfil', 'sidebarLinkMeusPasseios', 'sidebarLinkPainelGuia',
      'sidebarLinkPasseios', 'sidebarLinkTornarGuia', 'sidebarLinkAvaliacoes',
      'sidebarLinkFavoritos', 'sidebarLinkConfiguracoes', 'sidebarLinkAdmin',
    ];

    const show = id => { const el = document.getElementById(id); if (el) el.style.display = 'list-item'; };
    const hide = id => { const el = document.getElementById(id); if (el) el.style.display = 'none'; };

    function resetToGuest() {
      if (avatarEl) avatarEl.innerHTML = defaultAvatarSVG;
      if (nameEl)  nameEl.textContent  = 'Visitante';
      if (emailEl) emailEl.textContent = 'Faça login ou cadastre-se';
      if (badgeEl) { badgeEl.textContent = 'Visitante'; badgeEl.className = 'sidebar-badge sidebar-badge-visitante'; }
      linkIds.forEach(hide);
      if (authEl) {
        authEl.style.display = 'list-item';
        authEl.innerHTML = `
          <a class="sidebar-nav-link" href="${href('login.html')}">
            <span class="sb-nav-icon sb-nav-icon--gold"><i class="fas fa-sign-in-alt" aria-hidden="true"></i></span>
            Login / Cadastro
          </a>`;
      }
    }

    if (!token) { resetToGuest(); return; }

    try {
      const res = await fetch('/api/perfil', {
        headers: { Authorization: `Bearer ${token}` },
      });
      if (!res.ok) { auth.logout(); resetToGuest(); return; }

      const user = await res.json();

      // Avatar
      if (avatarEl) {
        if (user.avatar_url) {
          const src = /^https?:\/\//i.test(user.avatar_url)
            ? user.avatar_url
            : `${API}/${user.avatar_url.replace(/^\//, '')}`;
          avatarEl.innerHTML = `<img src="${src}" alt="Foto de perfil de ${user.nome_completo}" loading="lazy">`;
        } else {
          avatarEl.innerHTML = defaultAvatarSVG;
        }
      }

      if (nameEl)  nameEl.textContent  = user.nome_completo || 'Usuário';
      if (emailEl) emailEl.textContent = user.email || '';

      const badgeMap = {
        admin:   ['Administrador', 'sidebar-badge-admin'],
        guia:    ['Guia',          'sidebar-badge-guia'],
        cliente: ['Cliente',       'sidebar-badge-cliente'],
      };
      const [label, cls] = badgeMap[user.tipo_de_usuario] || ['Cliente', 'sidebar-badge-cliente'];
      if (badgeEl) { badgeEl.textContent = label; badgeEl.className = `sidebar-badge ${cls}`; }

      // Common links for all logged-in users
      show('sidebarLinkPerfil');
      show('sidebarLinkAvaliacoes');
      show('sidebarLinkFavoritos');
      show('sidebarLinkConfiguracoes');

      // Role-conditional links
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

      // Replace Login with Logout
      if (authEl) {
        authEl.style.display = 'list-item';
        authEl.innerHTML = `
          <a class="sidebar-nav-link" href="#" id="sidebarLogoutBtn" style="color:rgba(248,113,113,.85)">
            <span class="sb-nav-icon sb-nav-icon--red"><i class="fas fa-sign-out-alt" aria-hidden="true"></i></span>
            Sair da conta
          </a>`;
        document.getElementById('sidebarLogoutBtn')?.addEventListener('click', e => {
          e.preventDefault();
          closeMenu();
          // Small delay so closing animation plays before reload
          setTimeout(() => { auth.logout(); window.location.reload(); }, 160);
        });
      }
    } catch {
      resetToGuest();
    }
  }

  // ── Back button ─────────────────────────────────────────────────
  function injectBackButton() {
    const page = window.location.pathname.split('/').pop() || 'index.html';
    if (page === 'index.html' || page === '' || document.getElementById('globalBackBtn')) return;

    const btn = document.createElement('button');
    btn.id = 'globalBackBtn';
    btn.setAttribute('aria-label', 'Voltar à página anterior');
    btn.innerHTML = '<i class="fas fa-arrow-left" aria-hidden="true"></i>';
    btn.addEventListener('click', () => history.back());
    document.body.appendChild(btn);
  }

  // ── Init ────────────────────────────────────────────────────────
  document.addEventListener('DOMContentLoaded', () => {
    injectSidebar();
    ensureHamburger();
    initToggle();
    markActiveLink();
    injectBackButton();
    // Defer user fetch to not block paint
    setTimeout(updateSidebarUser, 60);
  });

  // Cross-tab auth sync
  window.addEventListener('storage', e => {
    if (e.key === 'passeios-da-serra-token' || e.key === 'passeios-da-serra-current-user') {
      updateSidebarUser();
    }
  });

  // Global API for external callers (e.g. login.js)
  window.sidebarUpdateUser = updateSidebarUser;
  window.openSidebar  = openMenu;
  window.closeSidebar = closeMenu;
}());
