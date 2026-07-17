(function () {
  'use strict';

  const TOKEN_KEY = 'passeios-da-serra-token';
  const USER_KEY  = 'passeios-da-serra-current-user';

  function getToken() { return localStorage.getItem(TOKEN_KEY); }

  // ── Styles ───────────────────────────────────────────────────────────────────
  function injectStyles() {
    if (document.getElementById('notif-styles')) return;
    const s = document.createElement('style');
    s.id = 'notif-styles';
    s.textContent = `
      .notif-backdrop {
        position: fixed; inset: 0; z-index: 9999;
        background: rgba(10,10,10,.6);
        backdrop-filter: blur(6px);
        display: flex; align-items: center; justify-content: center;
        padding: 1rem;
        opacity: 0;
        transition: opacity 220ms ease-out;
      }
      .notif-backdrop.visible { opacity: 1; }

      .notif-card {
        background: #fff;
        border-radius: 24px;
        box-shadow: 0 32px 80px rgba(0,0,0,.28), 0 8px 24px rgba(0,0,0,.12);
        width: 100%; max-width: 460px;
        overflow: hidden;
        transform: translateY(24px) scale(.94);
        opacity: 0;
        transition: transform 300ms cubic-bezier(0.23,1,0.32,1),
                    opacity 300ms cubic-bezier(0.23,1,0.32,1);
        will-change: transform, opacity;
      }
      .notif-card.visible {
        transform: translateY(0) scale(1);
        opacity: 1;
      }
      .notif-card.closing {
        transform: translateY(12px) scale(.96);
        opacity: 0;
        transition: transform 160ms ease-in, opacity 160ms ease-in;
      }

      /* ── Header ── */
      .notif-header {
        position: relative; overflow: hidden;
        padding: 2.5rem 2rem 2rem;
        display: flex; flex-direction: column;
        align-items: center; gap: 1rem;
      }
      .notif-header.approved {
        background: linear-gradient(145deg, #16a34a 0%, #15803d 100%);
      }
      .notif-header.rejected {
        background: linear-gradient(145deg, #78350f 0%, #92400e 100%);
      }

      /* ── Particles (approval) ── */
      .notif-particle {
        position: absolute;
        width: 8px; height: 8px;
        border-radius: 50%;
        pointer-events: none;
        animation: particle-fly 900ms cubic-bezier(0.23,1,0.32,1) forwards;
        opacity: 0;
      }
      @keyframes particle-fly {
        0%   { transform: translate(0,0) scale(1); opacity: 1; }
        100% { transform: var(--tx) scale(0); opacity: 0; }
      }

      /* ── Icon ring ── */
      .notif-icon-ring {
        width: 72px; height: 72px;
        border-radius: 50%;
        display: flex; align-items: center; justify-content: center;
        position: relative; z-index: 1;
        flex-shrink: 0;
      }
      .notif-icon-ring.approved {
        background: rgba(255,255,255,.18);
        box-shadow: 0 0 0 10px rgba(255,255,255,.1);
      }
      .notif-icon-ring.rejected {
        background: rgba(255,255,255,.15);
        box-shadow: 0 0 0 10px rgba(255,255,255,.08);
      }

      /* ── SVG check animation ── */
      .notif-check-circle {
        stroke-dasharray: 220;
        stroke-dashoffset: 220;
        animation: draw-circle 500ms 120ms cubic-bezier(0.23,1,0.32,1) forwards;
      }
      .notif-check-path {
        stroke-dasharray: 60;
        stroke-dashoffset: 60;
        animation: draw-check 350ms 560ms cubic-bezier(0.23,1,0.32,1) forwards;
      }
      @keyframes draw-circle { to { stroke-dashoffset: 0; } }
      @keyframes draw-check  { to { stroke-dashoffset: 0; } }

      /* ── SVG X animation ── */
      .notif-x-path {
        stroke-dasharray: 50;
        stroke-dashoffset: 50;
        animation: draw-x 300ms 200ms cubic-bezier(0.23,1,0.32,1) forwards;
      }
      .notif-x-path:nth-child(2) { animation-delay: 400ms; }
      @keyframes draw-x { to { stroke-dashoffset: 0; } }

      /* ── Header text ── */
      .notif-header-tag {
        font-size: .7rem; font-weight: 700; letter-spacing: .12em;
        text-transform: uppercase;
        color: rgba(255,255,255,.7);
        background: rgba(255,255,255,.12);
        padding: .25rem .75rem; border-radius: 999px;
        animation: fade-up 400ms 300ms both;
      }
      @keyframes fade-up {
        from { opacity: 0; transform: translateY(8px); }
        to   { opacity: 1; transform: translateY(0); }
      }

      .notif-header-title {
        font-size: 1.35rem; font-weight: 700;
        color: #fff; text-align: center; line-height: 1.3;
        animation: fade-up 400ms 380ms both;
      }
      .notif-header-sub {
        font-size: .85rem; color: rgba(255,255,255,.75);
        text-align: center; line-height: 1.5;
        animation: fade-up 400ms 440ms both;
      }

      /* ── Body ── */
      .notif-body {
        padding: 1.75rem 2rem 2rem;
        display: flex; flex-direction: column; gap: 1.25rem;
      }
      .notif-body p {
        font-size: .9rem; color: #475569; line-height: 1.65;
        margin: 0; text-align: center;
        animation: fade-up 400ms 480ms both;
      }
      .notif-actions {
        display: flex; flex-direction: column; gap: .625rem;
        animation: fade-up 400ms 540ms both;
      }
      .notif-btn-primary {
        display: block; width: 100%;
        padding: .8rem 1.5rem;
        border: none; border-radius: 12px;
        font-size: .95rem; font-weight: 600; cursor: pointer;
        text-align: center; text-decoration: none;
        transition: transform 160ms ease-out, box-shadow 160ms ease-out;
        will-change: transform;
      }
      .notif-btn-primary:active { transform: scale(.97); }
      .notif-btn-primary.approved {
        background: linear-gradient(135deg, #16a34a, #15803d);
        color: #fff;
        box-shadow: 0 4px 16px rgba(22,163,74,.35);
      }
      .notif-btn-primary.approved:hover {
        box-shadow: 0 6px 20px rgba(22,163,74,.45);
      }
      .notif-btn-primary.rejected {
        background: linear-gradient(135deg, #92400e, #78350f);
        color: #fff;
        box-shadow: 0 4px 16px rgba(120,53,15,.3);
      }
      .notif-btn-primary.rejected:hover {
        box-shadow: 0 6px 20px rgba(120,53,15,.38);
      }
      .notif-btn-close {
        background: none; border: none;
        font-size: .85rem; color: #94a3b8;
        cursor: pointer; padding: .5rem;
        border-radius: 8px; text-align: center;
        transition: color 160ms ease, transform 160ms ease-out;
      }
      .notif-btn-close:hover { color: #64748b; }
      .notif-btn-close:active { transform: scale(.97); }

      @media (prefers-reduced-motion: reduce) {
        .notif-backdrop, .notif-card, .notif-card.closing,
        .notif-check-circle, .notif-check-path, .notif-x-path,
        .notif-header-tag, .notif-header-title, .notif-header-sub,
        .notif-body p, .notif-actions, .notif-particle {
          transition: none !important;
          animation: none !important;
          opacity: 1 !important;
          transform: none !important;
          stroke-dashoffset: 0 !important;
        }
      }
    `;
    document.head.appendChild(s);
  }

  // ── Particles ───────────────────────────────────────────────────────────────
  function spawnParticles(header) {
    const colors = ['#bbf7d0','#fef08a','#93c5fd','#f9a8d4','#a5f3fc','#fde68a','#d9f99d'];
    const cx = header.offsetWidth / 2;
    const cy = header.offsetHeight / 2;
    for (let i = 0; i < 18; i++) {
      const p = document.createElement('div');
      p.className = 'notif-particle';
      const angle = (i / 18) * 360 + Math.random() * 20;
      const dist  = 60 + Math.random() * 80;
      const tx    = Math.cos(angle * Math.PI / 180) * dist;
      const ty    = Math.sin(angle * Math.PI / 180) * dist;
      p.style.cssText = `
        left:${cx}px; top:${cy}px;
        background:${colors[i % colors.length]};
        width:${6 + Math.random()*6}px; height:${6 + Math.random()*6}px;
        border-radius:${Math.random() > .5 ? '50%' : '2px'};
        --tx:translate(${tx}px,${ty}px);
        animation-delay:${i * 28}ms;
        animation-duration:${700 + Math.random()*300}ms;
      `;
      header.appendChild(p);
    }
  }

  // ── SVG icons ────────────────────────────────────────────────────────────────
  function checkSVG() {
    return `<svg width="38" height="38" viewBox="0 0 38 38" fill="none">
      <circle class="notif-check-circle" cx="19" cy="19" r="17"
        stroke="rgba(255,255,255,.9)" stroke-width="2.5" stroke-linecap="round"/>
      <path class="notif-check-path" d="M11 19.5l5.5 5.5 10.5-11"
        stroke="#fff" stroke-width="2.8" stroke-linecap="round" stroke-linejoin="round"/>
    </svg>`;
  }

  function xSVG() {
    return `<svg width="38" height="38" viewBox="0 0 38 38" fill="none">
      <circle class="notif-check-circle" cx="19" cy="19" r="17"
        stroke="rgba(255,255,255,.7)" stroke-width="2.5" stroke-linecap="round"/>
      <path class="notif-x-path" d="M13 13l12 12" stroke="#fff" stroke-width="2.8" stroke-linecap="round"/>
      <path class="notif-x-path" d="M25 13L13 25" stroke="#fff" stroke-width="2.8" stroke-linecap="round"/>
    </svg>`;
  }

  // ── Build modal ───────────────────────────────────────────────────────────────
  function buildModal(notif) {
    const isApproved = notif.tipo_notificacao === 'CANDIDATURA_APROVADA';
    const user = JSON.parse(localStorage.getItem(USER_KEY) || '{}');
    const firstName = (user.nome_completo || '').split(' ')[0] || 'você';

    const backdrop = document.createElement('div');
    backdrop.className = 'notif-backdrop';
    backdrop.setAttribute('role', 'dialog');
    backdrop.setAttribute('aria-modal', 'true');
    backdrop.setAttribute('aria-label', isApproved ? 'Solicitação aprovada' : 'Solicitação não aprovada');

    if (isApproved) {
      backdrop.innerHTML = `
        <div class="notif-card" id="notifCard">
          <div class="notif-header approved" id="notifHeader">
            <div class="notif-icon-ring approved">${checkSVG()}</div>
            <span class="notif-header-tag">Solicitação aprovada</span>
            <h2 class="notif-header-title">Parabéns, ${firstName}!<br>Você agora é um Guia.</h2>
            <p class="notif-header-sub">Sua jornada como guia começa agora.</p>
          </div>
          <div class="notif-body">
            <p>Você foi aprovado na plataforma Passeios da Mantiqueira. Agora você pode criar seus passeios, receber reservas e compartilhar sua experiência com viajantes de todo o Brasil.</p>
            <div class="notif-actions">
              <a href="/guia-painel/meus-passeios.html" class="notif-btn-primary approved" id="notifCTA">
                Ir para o Painel do Guia
              </a>
              <button class="notif-btn-close" id="notifClose">Fechar</button>
            </div>
          </div>
        </div>`;
    } else {
      backdrop.innerHTML = `
        <div class="notif-card" id="notifCard">
          <div class="notif-header rejected" id="notifHeader">
            <div class="notif-icon-ring rejected">${xSVG()}</div>
            <span class="notif-header-tag">Solicitação não aprovada</span>
            <h2 class="notif-header-title">Não foi dessa vez,<br>${firstName}.</h2>
            <p class="notif-header-sub">Isso não significa o fim da sua jornada.</p>
          </div>
          <div class="notif-body">
            <p>Analisamos sua solicitação e precisamos de mais informações ou documentos para prosseguir. Entre em contato com nossa equipe — estamos aqui para te ajudar a se tornar um guia.</p>
            <div class="notif-actions">
              <a href="/contato.html" class="notif-btn-primary rejected" id="notifCTA">
                Falar com o suporte
              </a>
              <button class="notif-btn-close" id="notifClose">Fechar</button>
            </div>
          </div>
        </div>`;
    }

    document.body.appendChild(backdrop);

    requestAnimationFrame(() => {
      backdrop.classList.add('visible');
      requestAnimationFrame(() => {
        document.getElementById('notifCard')?.classList.add('visible');
        if (isApproved) {
          setTimeout(() => spawnParticles(document.getElementById('notifHeader')), 400);
        }
      });
    });

    function closeModal() {
      const card = document.getElementById('notifCard');
      if (card) card.classList.add('closing');
      backdrop.style.transition = 'opacity 160ms ease-in';
      backdrop.style.opacity = '0';
      setTimeout(() => backdrop.remove(), 180);
    }

    document.getElementById('notifClose')?.addEventListener('click', closeModal);
    backdrop.addEventListener('click', (e) => { if (e.target === backdrop) closeModal(); });
    document.addEventListener('keydown', function onEsc(e) {
      if (e.key === 'Escape') { closeModal(); document.removeEventListener('keydown', onEsc); }
    });
    document.getElementById('notifCTA')?.addEventListener('click', closeModal);
  }

  // ── Mark as read ────────────────────────────────────────────────────────────
  function markRead(id) {
    const token = getToken();
    if (!token || !id) return;
    fetch(`/api/notificacoes/${encodeURIComponent(id)}/lida`, {
      method: 'PATCH',
      headers: { Authorization: `Bearer ${token}`, 'Content-Type': 'application/json' }
    }).catch(() => {});
  }

  // ── One-shot check (fallback for SSE-missed events) ─────────────────────────
  async function check() {
    const token = getToken();
    if (!token) return;
    try {
      const res = await fetch('/api/notificacoes/pendentes', {
        headers: { Authorization: `Bearer ${token}` }
      });
      if (!res.ok) return;
      const list = await res.json();
      if (!list.length) return;
      const notif = list[0];
      injectStyles();
      markRead(notif.id);
      buildModal(notif);
    } catch (_) {}
  }

  // ── SSE connection ───────────────────────────────────────────────────────────
  let _es = null;
  let _reconnectDelay = 2000;
  let _reconnectTimer = null;

  function connectSSE() {
    const token = getToken();
    if (!token || typeof EventSource === 'undefined') return;

    _es = new EventSource('/api/sse?token=' + encodeURIComponent(token));

    _es.addEventListener('connected', () => {
      _reconnectDelay = 2000;
      clearTimeout(_reconnectTimer);
      window._sseConnected = true;
    });

    // candidatura approved/rejected — show the existing animated modal
    _es.addEventListener('notification', (e) => {
      try {
        const notif = JSON.parse(e.data);
        injectStyles();
        if (notif.id) markRead(notif.id);
        buildModal(notif);
      } catch (_) {}
    });

    // new chat message — dispatch CustomEvent so mensagens-guia.js can react
    _es.addEventListener('nova-mensagem', (e) => {
      try {
        const data = JSON.parse(e.data);
        document.dispatchEvent(new CustomEvent('sse:nova-mensagem', { detail: data }));
        _maybePushNotification(data);
      } catch (_) {}
    });

    // typing indicator — relay to chat page
    _es.addEventListener('typing', (e) => {
      try {
        const data = JSON.parse(e.data);
        document.dispatchEvent(new CustomEvent('sse:typing', { detail: data }));
      } catch (_) {}
    });

    // new reservation — dispatch CustomEvent so guia reservation pages can react
    _es.addEventListener('nova-reserva', (e) => {
      try {
        const data = JSON.parse(e.data);
        document.dispatchEvent(new CustomEvent('sse:nova-reserva', { detail: data }));
      } catch (_) {}
    });

  // ── Browser push notification ────────────────────────────────────────────
  function _maybePushNotification(data) {
    if (!('Notification' in window)) return;
    // Request permission lazily on first incoming message (least intrusive moment)
    if (Notification.permission === 'default') {
      Notification.requestPermission();
      return; // show next time
    }
    if (Notification.permission !== 'granted') return;
    // Only when tab is hidden/blurred
    if (document.visibilityState === 'visible' && document.hasFocus()) return;

    const msg    = data.mensagem || {};
    const nome   = msg.remetente?.nome  || 'Nova mensagem';
    const body   = msg.conteudo         || '';
    const icon   = msg.remetente?.avatar_url || '/assets/images/logo.png';

    const n = new Notification(nome, {
      body: body.length > 100 ? body.slice(0, 97) + '...' : body,
      icon,
      tag:      'nova-mensagem-' + data.conversa_id, // collapses multiple notifs for same conv
      renotify: false,
      silent:   false,
    });

    n.onclick = () => {
      window.focus();
      n.close();
      // If the user is on the mensagens page, open the conversation
      document.dispatchEvent(new CustomEvent('sse:open-conversa', {
        detail: { conversa_id: data.conversa_id }
      }));
    };
  }

    _es.onerror = () => {
      window._sseConnected = false;
      _es.close();
      _es = null;
      // Exponential backoff capped at 30 s
      _reconnectDelay = Math.min(_reconnectDelay * 2, 30000);
      _reconnectTimer = setTimeout(connectSSE, _reconnectDelay);
    };
  }

  // ── Boot ─────────────────────────────────────────────────────────────────────
  document.addEventListener('DOMContentLoaded', () => {
    // One-shot check catches any notification that arrived before SSE connected
    setTimeout(check, 900);
    connectSSE();
  });
})();
