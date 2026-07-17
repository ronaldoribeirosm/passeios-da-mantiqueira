(function () {
  'use strict';

  const API = '';
  const TOKEN_KEY  = 'passeios-da-serra-token';
  const USER_KEY   = 'passeios-da-serra-current-user';
  const PER_PAGE   = 8;

  /* ── Auth ─────────────────────────────────────────────────────── */
  const token = localStorage.getItem(TOKEN_KEY);
  if (!token) {
    window.location.href = `login.html?redirect=${encodeURIComponent(window.location.pathname)}`;
    return;
  }

  /* ── DOM refs ─────────────────────────────────────────────────── */
  const $tabProximos   = document.getElementById('tabProximos');
  const $tabHistorico  = document.getElementById('tabHistorico');
  const $tabBar        = document.querySelector('.mp-tab__bar');
  const $panelProximos = document.getElementById('panelProximos');
  const $panelHistorico= document.getElementById('panelHistorico');
  const $listProximos  = document.getElementById('listProximos');
  const $listHistorico = document.getElementById('listHistorico');
  const $skelProximos  = document.getElementById('skeletonProximos');
  const $skelHistorico = document.getElementById('skeletonHistorico');
  const $emptyProximos = document.getElementById('emptyProximos');
  const $emptyHistorico= document.getElementById('emptyHistorico');
  const $pagination    = document.getElementById('paginationHistorico');
  const $filterbar     = document.getElementById('filterbar');

  const $statProximos  = document.getElementById('statProximos');
  const $statTotal     = document.getElementById('statTotal');
  const $statGasto     = document.getElementById('statGasto');
  const $tabCntProx    = document.getElementById('tabCountProximos');
  const $tabCntHist    = document.getElementById('tabCountHistorico');

  const $backdropCodigo  = document.getElementById('backdropCodigo');
  const $backdropCancelar= document.getElementById('backdropCancelar');
  const $backdropAvaliar = document.getElementById('backdropAvaliar');

  /* ── State ────────────────────────────────────────────────────── */
  let proximos   = [];
  let historico  = [];
  let histFiltered = [];
  let currentPage  = 1;
  let activeFilter = 'all';
  let cancelReservaId = null;
  let currentNotaAvaliacao = 0;

  /* ── Helpers ──────────────────────────────────────────────────── */
  function fmtDate(iso) {
    if (!iso) return '—';
    return new Intl.DateTimeFormat('pt-BR', {
      weekday: 'short', day: '2-digit', month: 'short', year: 'numeric',
      hour: '2-digit', minute: '2-digit', timeZone: 'America/Sao_Paulo',
    }).format(new Date(iso));
  }

  function fmtCurrency(v) {
    return new Intl.NumberFormat('pt-BR', { style: 'currency', currency: 'BRL' }).format(Number(v) || 0);
  }

  function resolveImg(url) {
    if (!url) return null;
    const clean = url.replace(/\\/g, '/');
    if (/^https?:\/\//i.test(clean)) return clean;
    if (clean.startsWith('../assets/')) return clean.replace('../', '');
    if (clean.startsWith('assets/')) return clean;
    return '/' + clean;
  }

  const STATUS_LABELS = {
    confirmada:              'Confirmada',
    concluida:               'Concluída',
    cancelada_pelo_usuario:  'Cancelada',
    cancelada:               'Cancelada',
    pendente_pagamento:      'Aguard. Pag.',
  };

  const METODO_LABELS = {
    card:   'Cartão',
    pix:    'PIX',
    boleto: 'Boleto',
  };

  /* ── Fetch ────────────────────────────────────────────────────── */
  const headers = { 'Authorization': `Bearer ${token}`, 'Content-Type': 'application/json' };

  async function loadAll() {
    const [rProx, rHist] = await Promise.allSettled([
      fetch(`${API}/api/reservas/proximos`, { headers }),
      fetch(`${API}/api/reservas`,         { headers }),
    ]);

    if (rProx.status === 'fulfilled' && rProx.value.ok) {
      proximos = await rProx.value.json();
    } else {
      proximos = [];
    }

    if (rHist.status === 'fulfilled' && rHist.value.ok) {
      const d = await rHist.value.json();
      historico = Array.isArray(d) ? d : (d.reservas || []);
    } else {
      historico = [];
    }

    renderAll();
  }

  /* ── Render ───────────────────────────────────────────────────── */
  function renderAll() {
    renderStats();
    renderProximos();
    renderHistorico();
  }

  function renderStats() {
    const totalGasto = historico
      .filter(r => r.status_reserva === 'confirmada' || r.status_reserva === 'concluida')
      .reduce((s, r) => s + (Number(r.valor_total) || 0), 0);

    animateNumber($statProximos, proximos.length, 0);
    animateNumber($statTotal,    historico.length, 100);
    $statGasto.textContent = fmtCurrency(totalGasto);
    $tabCntProx.textContent = proximos.length;
    $tabCntHist.textContent = historico.length;
  }

  function animateNumber(el, target, delay) {
    const dur = 600;
    const start = Date.now() + delay;
    function tick() {
      const now = Date.now();
      if (now < start) { requestAnimationFrame(tick); return; }
      const t = Math.min((now - start) / dur, 1);
      const ease = 1 - Math.pow(1 - t, 3);
      el.textContent = Math.round(target * ease);
      if (t < 1) requestAnimationFrame(tick);
    }
    tick();
  }

  function hideSkeleton(skelEl) {
    skelEl.style.display = 'none';
  }

  function renderProximos() {
    hideSkeleton($skelProximos);
    $listProximos.innerHTML = '';

    if (!proximos.length) {
      $emptyProximos.style.display = 'flex';
      return;
    }

    $emptyProximos.style.display = 'none';
    proximos.forEach((r, i) => {
      const card = buildCard(r, true, i);
      $listProximos.appendChild(card);
    });
  }

  function renderHistorico() {
    hideSkeleton($skelHistorico);
    applyFilter(activeFilter);
  }

  function applyFilter(status) {
    activeFilter = status;
    histFiltered = status === 'all'
      ? historico
      : historico.filter(r => r.status_reserva === status);
    currentPage = 1;
    renderHistoricoPage();
  }

  function renderHistoricoPage() {
    $listHistorico.innerHTML = '';

    if (!histFiltered.length) {
      $emptyHistorico.style.display = 'flex';
      $pagination.innerHTML = '';
      return;
    }

    $emptyHistorico.style.display = 'none';
    const start = (currentPage - 1) * PER_PAGE;
    const slice = histFiltered.slice(start, start + PER_PAGE);

    slice.forEach((r, i) => {
      const card = buildCard(r, false, i);
      $listHistorico.appendChild(card);
    });

    renderPagination(Math.ceil(histFiltered.length / PER_PAGE));
  }

  function renderPagination(totalPages) {
    $pagination.innerHTML = '';
    if (totalPages <= 1) return;

    function mkBtn(label, page, isActive) {
      const btn = document.createElement('button');
      btn.className = 'mp-page-btn' + (isActive ? ' mp-page-btn--active' : '');
      btn.textContent = label;
      btn.setAttribute('aria-label', `Página ${page}`);
      if (isActive) btn.setAttribute('aria-current', 'page');
      btn.addEventListener('click', () => {
        currentPage = page;
        renderHistoricoPage();
        window.scrollTo({ top: $filterbar.offsetTop - 90, behavior: 'smooth' });
      });
      return btn;
    }

    // prev
    if (currentPage > 1) {
      const prev = document.createElement('button');
      prev.className = 'mp-page-btn';
      prev.innerHTML = '<svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5" stroke-linecap="round"><polyline points="15 18 9 12 15 6"/></svg>';
      prev.setAttribute('aria-label', 'Página anterior');
      prev.addEventListener('click', () => { currentPage--; renderHistoricoPage(); });
      $pagination.appendChild(prev);
    }

    for (let p = 1; p <= totalPages; p++) {
      $pagination.appendChild(mkBtn(p, p, p === currentPage));
    }

    // next
    if (currentPage < totalPages) {
      const next = document.createElement('button');
      next.className = 'mp-page-btn';
      next.innerHTML = '<svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5" stroke-linecap="round"><polyline points="9 18 15 12 9 6"/></svg>';
      next.setAttribute('aria-label', 'Próxima página');
      next.addEventListener('click', () => { currentPage++; renderHistoricoPage(); });
      $pagination.appendChild(next);
    }
  }

  /* ── Build Card ────────────────────────────────────────────────── */
  function buildCard(r, isProximos, idx) {
    const card = document.createElement('article');
    card.className = 'mp-card';
    card.style.animationDelay = `${idx * 55}ms`;
    card.dataset.id = r.id;

    const imgUrl   = resolveImg(r.passeio?.imagem_principal_url);
    const titulo   = r.passeio?.titulo || 'Passeio';
    const local    = r.passeio?.localizacao_geral || '';
    const guia     = r.passeio?.guia?.nome_publico || '';
    const dataHora = r.data_disponivel?.data_hora_inicio;
    const status   = r.status_reserva || '';
    const partic   = r.participantes || r.dados_pagamento?.participantes || 1;
    const metodo   = r.pagamento?.metodo_pagamento || r.metodo_pagamento || '';
    const valor    = r.valor_total || 0;
    const temAval  = !!r.avaliacao;
    const isConcluido = status === 'concluida' || (dataHora && new Date(dataHora) < new Date() && status === 'confirmada');
    const podeAvaliar = isConcluido && !temAval;
    const podeCancelar = isProximos && status === 'confirmada';

    // Badge
    const badgeStatus = STATUS_LABELS[status] || status;
    const badgeClass  = `mp-badge mp-badge--${status}`;

    // Actions
    let actionsHtml = '';
    if (isProximos && r.codigo_reserva) {
      actionsHtml += `<button class="mp-btn mp-btn--primary mp-btn--sm js-ver-codigo"
        data-codigo="${esc(r.codigo_reserva)}"
        data-titulo="${esc(titulo)}"
        data-data="${esc(fmtDate(dataHora))}">
        <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><rect x="3" y="3" width="7" height="7"/><rect x="14" y="3" width="7" height="7"/><rect x="14" y="14" width="7" height="7"/><rect x="3" y="14" width="7" height="7"/></svg>
        Ver Código
      </button>`;
    }
    if (podeCancelar) {
      actionsHtml += `<button class="mp-btn mp-btn--outline mp-btn--sm js-cancelar"
        data-id="${r.id}"
        data-titulo="${esc(titulo)}">
        <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><polyline points="3 6 5 6 21 6"/><path d="M19 6v14a2 2 0 0 1-2 2H7a2 2 0 0 1-2-2V6m3 0V4a1 1 0 0 1 1-1h4a1 1 0 0 1 1 1v2"/></svg>
        Cancelar
      </button>`;
    }
    if (podeAvaliar) {
      actionsHtml += `<button class="mp-btn mp-btn--gold mp-btn--sm js-avaliar"
        data-passeio-id="${r.passeio?.id}"
        data-titulo="${esc(titulo)}">
        <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5" stroke-linecap="round" aria-hidden="true"><polygon points="12 2 15.09 8.26 22 9.27 17 14.14 18.18 21.02 12 17.77 5.82 21.02 7 14.14 2 9.27 8.91 8.26 12 2"/></svg>
        Avaliar
      </button>`;
    }
    if (temAval) {
      actionsHtml += `<span class="mp-btn mp-btn--outline mp-btn--sm" style="cursor:default;opacity:.65;pointer-events:none;">
        <svg width="14" height="14" viewBox="0 0 24 24" fill="#C49A6C" stroke="#C49A6C" stroke-width="1.5" aria-hidden="true"><polygon points="12 2 15.09 8.26 22 9.27 17 14.14 18.18 21.02 12 17.77 5.82 21.02 7 14.14 2 9.27 8.91 8.26 12 2"/></svg>
        Avaliado
      </span>`;
    }

    // Countdown (próximos)
    let countdownHtml = '';
    if (isProximos && dataHora) {
      const diff = new Date(dataHora) - Date.now();
      if (diff > 0) {
        const dias = Math.floor(diff / 86400000);
        const hrs  = Math.floor((diff % 86400000) / 3600000);
        const label = dias > 0 ? `Faltam ${dias} dia${dias > 1 ? 's' : ''} e ${hrs}h` : `Faltam ${hrs} hora${hrs > 1 ? 's' : ''}`;
        countdownHtml = `<span style="font-size:11px;color:var(--mp-sage);font-family:var(--mp-font-ui);font-weight:600;">
          <svg width="11" height="11" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5" style="vertical-align:middle;" aria-hidden="true"><circle cx="12" cy="12" r="10"/><polyline points="12 6 12 12 16 14"/></svg>
          ${label}
        </span>`;
      }
    }

    card.innerHTML = `
      <div class="mp-card__img-wrap">
        ${imgUrl
          ? `<img class="mp-card__img" src="${imgUrl}" alt="${esc(titulo)}" loading="lazy" onerror="this.onerror=null;this.closest('.mp-card__img-wrap').innerHTML=getImgPlaceholder();">`
          : `<div class="mp-card__img-placeholder"><svg width="36" height="36" viewBox="0 0 24 24" fill="none" stroke="rgba(255,255,255,.5)" stroke-width="1.5" stroke-linecap="round"><path d="M3 17l4-8 4 4 4-8 4 8"/></svg></div>`
        }
      </div>
      <div class="mp-card__body">
        <div class="mp-card__header">
          <h2 class="mp-card__title">${esc(titulo)}</h2>
          <span class="${badgeClass}" aria-label="Status: ${esc(badgeStatus)}">
            <span class="mp-badge__dot" aria-hidden="true"></span>${esc(badgeStatus)}
          </span>
        </div>
        <div class="mp-card__meta">
          ${dataHora ? `<span class="mp-card__meta-item">
            <svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" aria-hidden="true"><rect x="3" y="4" width="18" height="18" rx="2"/><line x1="16" y1="2" x2="16" y2="6"/><line x1="8" y1="2" x2="8" y2="6"/><line x1="3" y1="10" x2="21" y2="10"/></svg>
            ${esc(fmtDate(dataHora))}
          </span>` : ''}
          ${local ? `<span class="mp-card__meta-item">
            <svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" aria-hidden="true"><path d="M21 10c0 7-9 13-9 13S3 17 3 10a9 9 0 0 1 18 0z"/><circle cx="12" cy="10" r="3"/></svg>
            ${esc(local)}
          </span>` : ''}
          ${guia ? `<span class="mp-card__meta-item">
            <svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" aria-hidden="true"><path d="M20 21v-2a4 4 0 0 0-4-4H8a4 4 0 0 0-4 4v2"/><circle cx="12" cy="7" r="4"/></svg>
            ${esc(guia)}
          </span>` : ''}
          <span class="mp-card__meta-item">
            <svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" aria-hidden="true"><path d="M17 21v-2a4 4 0 0 0-4-4H5a4 4 0 0 0-4 4v2"/><circle cx="9" cy="7" r="4"/><path d="M23 21v-2a4 4 0 0 0-3-3.87"/><path d="M16 3.13a4 4 0 0 1 0 7.75"/></svg>
            ${partic} pessoa${partic > 1 ? 's' : ''}
          </span>
          ${metodo ? `<span class="mp-card__meta-item">
            <svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" aria-hidden="true"><rect x="1" y="4" width="22" height="16" rx="2"/><line x1="1" y1="10" x2="23" y2="10"/></svg>
            ${esc(METODO_LABELS[metodo] || metodo)}
          </span>` : ''}
          ${countdownHtml}
        </div>
        <div class="mp-card__footer">
          <span class="mp-card__valor">${fmtCurrency(valor)}</span>
          <div class="mp-card__actions">${actionsHtml}</div>
        </div>
      </div>`;

    return card;
  }

  function esc(str) {
    return String(str || '').replace(/&/g,'&amp;').replace(/</g,'&lt;').replace(/>/g,'&gt;').replace(/"/g,'&quot;');
  }

  /* ── Tab System ────────────────────────────────────────────────── */
  function activateTab(btn) {
    const tab = btn.dataset.tab;
    [$tabProximos, $tabHistorico].forEach(t => {
      const active = t === btn;
      t.classList.toggle('mp-tab--active', active);
      t.setAttribute('aria-selected', active);
    });

    $panelProximos.hidden = (tab !== 'proximos');
    $panelHistorico.hidden = (tab !== 'historico');

    // Move indicator
    const r = btn.getBoundingClientRect();
    const pr = btn.closest('.mp-tabs').getBoundingClientRect();
    $tabBar.style.left  = `${btn.offsetLeft}px`;
    $tabBar.style.width = `${btn.offsetWidth}px`;
  }

  $tabProximos.addEventListener('click', () => activateTab($tabProximos));
  $tabHistorico.addEventListener('click', () => activateTab($tabHistorico));

  // Init indicator position
  requestAnimationFrame(() => activateTab($tabProximos));

  /* ── Filter pills ──────────────────────────────────────────────── */
  $filterbar?.querySelectorAll('.mp-filter-pill').forEach(pill => {
    pill.addEventListener('click', () => {
      $filterbar.querySelectorAll('.mp-filter-pill').forEach(p => p.classList.remove('mp-filter-pill--active'));
      pill.classList.add('mp-filter-pill--active');
      applyFilter(pill.dataset.status);
    });
  });

  /* ── Event delegation (card buttons) ──────────────────────────── */
  document.addEventListener('click', e => {
    const verCodigo = e.target.closest('.js-ver-codigo');
    if (verCodigo) {
      openCodigoModal(
        verCodigo.dataset.codigo,
        verCodigo.dataset.titulo,
        verCodigo.dataset.data
      );
      return;
    }

    const cancelBtn = e.target.closest('.js-cancelar');
    if (cancelBtn) {
      openCancelarModal(cancelBtn.dataset.id, cancelBtn.dataset.titulo);
      return;
    }

    const avaliarBtn = e.target.closest('.js-avaliar');
    if (avaliarBtn) {
      openAvaliarModal(avaliarBtn.dataset.passeioId, avaliarBtn.dataset.titulo);
      return;
    }
  });

  /* ── Modal: Código ─────────────────────────────────────────────── */
  function openCodigoModal(codigo, titulo, data) {
    document.getElementById('modalCodigoValor').textContent = codigo || '—';
    document.getElementById('modalNomePasseio').textContent = titulo || '';
    document.getElementById('modalDataPasseio').textContent = data || '';

    // Countdown
    const countdownEl = document.getElementById('countdownText');
    const reserva = proximos.find(r => r.codigo_reserva === codigo);
    if (reserva?.data_disponivel?.data_hora_inicio) {
      const diff = new Date(reserva.data_disponivel.data_hora_inicio) - Date.now();
      if (diff > 0) {
        const dias = Math.floor(diff / 86400000);
        const hrs  = Math.floor((diff % 86400000) / 3600000);
        const mins = Math.floor((diff % 3600000) / 60000);
        if (dias > 0) countdownEl.textContent = `Faltam ${dias} dia${dias > 1 ? 's' : ''} e ${hrs}h`;
        else if (hrs > 0) countdownEl.textContent = `Faltam ${hrs}h e ${mins}min`;
        else countdownEl.textContent = `Faltam ${mins} minuto${mins > 1 ? 's' : ''}`;
      } else {
        countdownEl.textContent = 'Este passeio já aconteceu';
      }
    } else {
      countdownEl.textContent = '';
    }

    showBackdrop($backdropCodigo);
  }

  document.getElementById('btnFecharCodigo').addEventListener('click', () => hideBackdrop($backdropCodigo));

  document.getElementById('btnCopiarCodigo').addEventListener('click', async function () {
    const code = document.getElementById('modalCodigoValor').textContent;
    try {
      await navigator.clipboard.writeText(code);
      const labelEl = document.getElementById('labelCopiar');
      const iconEl  = document.getElementById('iconCopiar');
      labelEl.textContent = 'Copiado!';
      iconEl.innerHTML = `<polyline points="20 6 9 17 4 12"/>`;
      setTimeout(() => {
        labelEl.textContent = 'Copiar';
        iconEl.innerHTML = `<rect x="9" y="9" width="13" height="13" rx="2"/><path d="M5 15H4a2 2 0 0 1-2-2V4a2 2 0 0 1 2-2h9a2 2 0 0 1 2 2v1"/>`;
      }, 2000);
    } catch {
      toast('info', 'Copie manualmente', code);
    }
  });

  /* ── Modal: Cancelar ───────────────────────────────────────────── */
  function openCancelarModal(id, titulo) {
    cancelReservaId = id;
    document.getElementById('cancelPasseioNome').textContent = titulo || 'este passeio';
    showBackdrop($backdropCancelar);
  }

  document.getElementById('btnFecharCancelar').addEventListener('click', () => hideBackdrop($backdropCancelar));
  document.getElementById('btnNaoCancelar').addEventListener('click', () => hideBackdrop($backdropCancelar));

  document.getElementById('btnConfirmarCancelar').addEventListener('click', async function () {
    if (!cancelReservaId) return;
    const btn = this;
    btn.disabled = true;
    btn.innerHTML = `<svg class="mp-spin" width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5" stroke-linecap="round" aria-hidden="true"><line x1="12" y1="2" x2="12" y2="6"/><line x1="12" y1="18" x2="12" y2="22"/><line x1="4.93" y1="4.93" x2="7.76" y2="7.76"/><line x1="16.24" y1="16.24" x2="19.07" y2="19.07"/><line x1="2" y1="12" x2="6" y2="12"/><line x1="18" y1="12" x2="22" y2="12"/><line x1="4.93" y1="19.07" x2="7.76" y2="16.24"/><line x1="16.24" y1="7.76" x2="19.07" y2="4.93"/></svg> Cancelando…`;

    try {
      const res = await fetch(`${API}/api/reservas/${cancelReservaId}/cancelar`, {
        method: 'PATCH', headers,
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.message || 'Erro ao cancelar.');

      hideBackdrop($backdropCancelar);
      toast('success', 'Reserva cancelada', 'Sua reserva foi cancelada com sucesso.');

      // Reload data
      await loadAll();
    } catch (err) {
      btn.disabled = false;
      btn.innerHTML = `<svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5" stroke-linecap="round" aria-hidden="true"><polyline points="3 6 5 6 21 6"/><path d="M19 6v14a2 2 0 0 1-2 2H7a2 2 0 0 1-2-2V6m3 0V4a1 1 0 0 1 1-1h4a1 1 0 0 1 1 1v2"/></svg> Cancelar reserva`;
      toast('error', 'Erro ao cancelar', err.message);
    } finally {
      cancelReservaId = null;
    }
  });

  /* ── Modal: Avaliar ────────────────────────────────────────────── */
  function openAvaliarModal(passeioId, titulo) {
    document.getElementById('avaliarPasseioId').value = passeioId || '';
    document.getElementById('avaliarNomePasseio').textContent = titulo || '';
    document.getElementById('avaliarComentario').value = '';
    document.getElementById('charCount').textContent = '0';
    document.getElementById('avaliarErro').textContent = '';
    setNota(0);
    showBackdrop($backdropAvaliar);
  }

  document.getElementById('btnFecharAvaliar').addEventListener('click', () => hideBackdrop($backdropAvaliar));

  // Star interaction
  const $starsContainer = document.getElementById('starsContainer');
  const starBtns = $starsContainer.querySelectorAll('.mp-star');

  function setNota(n) {
    currentNotaAvaliacao = n;
    starBtns.forEach((btn, i) => {
      const active = i < n;
      btn.classList.toggle('mp-star--active', active);
      btn.setAttribute('aria-pressed', active ? 'true' : 'false');
    });
    const hints = ['', 'Muito ruim', 'Ruim', 'Regular', 'Bom', 'Excelente!'];
    document.getElementById('starsHint').textContent = hints[n] || 'Clique para avaliar';
  }

  starBtns.forEach((btn, i) => {
    btn.addEventListener('mouseenter', () => {
      starBtns.forEach((b, j) => b.classList.toggle('mp-star--hover', j <= i));
    });
    btn.addEventListener('mouseleave', () => {
      starBtns.forEach(b => b.classList.remove('mp-star--hover'));
    });
    btn.addEventListener('click', () => setNota(i + 1));
  });

  document.getElementById('avaliarComentario').addEventListener('input', function () {
    document.getElementById('charCount').textContent = this.value.length;
  });

  document.getElementById('formAvaliar').addEventListener('submit', async function (e) {
    e.preventDefault();
    const erroEl = document.getElementById('avaliarErro');
    erroEl.textContent = '';

    if (!currentNotaAvaliacao) {
      erroEl.textContent = 'Por favor, selecione uma nota antes de enviar.';
      return;
    }

    const passeioId  = document.getElementById('avaliarPasseioId').value;
    const comentario = document.getElementById('avaliarComentario').value.trim();
    const btn        = document.getElementById('btnEnviarAvaliacao');

    btn.disabled = true;
    btn.innerHTML = `<svg class="mp-spin" width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5" stroke-linecap="round"><line x1="12" y1="2" x2="12" y2="6"/><line x1="12" y1="18" x2="12" y2="22"/><line x1="4.93" y1="4.93" x2="7.76" y2="7.76"/><line x1="16.24" y1="16.24" x2="19.07" y2="19.07"/><line x1="2" y1="12" x2="6" y2="12"/><line x1="18" y1="12" x2="22" y2="12"/><line x1="4.93" y1="19.07" x2="7.76" y2="16.24"/><line x1="16.24" y1="7.76" x2="19.07" y2="4.93"/></svg> Enviando…`;

    try {
      const res = await fetch(`${API}/api/avaliacoes`, {
        method: 'POST',
        headers,
        body: JSON.stringify({ passeio_id: passeioId, nota: currentNotaAvaliacao, comentario }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.message || 'Erro ao enviar avaliação.');

      hideBackdrop($backdropAvaliar);
      toast('success', 'Avaliação enviada!', 'Sua avaliação será exibida após aprovação. Obrigado!');
      await loadAll();
    } catch (err) {
      erroEl.textContent = err.message;
      btn.disabled = false;
      btn.innerHTML = `<svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5" stroke-linecap="round" aria-hidden="true"><polygon points="12 2 15.09 8.26 22 9.27 17 14.14 18.18 21.02 12 17.77 5.82 21.02 7 14.14 2 9.27 8.91 8.26 12 2"/></svg> Enviar avaliação`;
    }
  });

  /* ── Backdrop helpers ──────────────────────────────────────────── */
  function showBackdrop(el) {
    el.hidden = false;
    document.body.style.overflow = 'hidden';
    setTimeout(() => el.querySelector('.mp-modal')?.focus?.(), 50);
  }

  function hideBackdrop(el) {
    el.hidden = true;
    document.body.style.overflow = '';
  }

  // Close on backdrop click
  [$backdropCodigo, $backdropCancelar, $backdropAvaliar].forEach(el => {
    el?.addEventListener('click', function (e) {
      if (e.target === this) hideBackdrop(this);
    });
  });

  // Escape key
  document.addEventListener('keydown', e => {
    if (e.key !== 'Escape') return;
    [$backdropCodigo, $backdropCancelar, $backdropAvaliar].forEach(el => {
      if (el && !el.hidden) hideBackdrop(el);
    });
  });

  /* ── Toast ─────────────────────────────────────────────────────── */
  const $toasts = document.getElementById('mpToasts');

  const TOAST_ICONS = {
    success: `<svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5" stroke-linecap="round" aria-hidden="true"><polyline points="20 6 9 17 4 12"/></svg>`,
    error:   `<svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5" stroke-linecap="round" aria-hidden="true"><circle cx="12" cy="12" r="10"/><line x1="15" y1="9" x2="9" y2="15"/><line x1="9" y1="9" x2="15" y2="15"/></svg>`,
    info:    `<svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5" stroke-linecap="round" aria-hidden="true"><circle cx="12" cy="12" r="10"/><line x1="12" y1="16" x2="12" y2="12"/><line x1="12" y1="8" x2="12.01" y2="8"/></svg>`,
  };

  function toast(type, title, msg) {
    const el = document.createElement('div');
    el.className = `mp-toast mp-toast--${type}`;
    el.setAttribute('role', 'status');
    el.innerHTML = `
      <div class="mp-toast__icon">${TOAST_ICONS[type] || TOAST_ICONS.info}</div>
      <div class="mp-toast__content">
        <p class="mp-toast__title">${esc(title)}</p>
        ${msg ? `<p class="mp-toast__msg">${esc(msg)}</p>` : ''}
      </div>
      <button class="mp-toast__close" aria-label="Fechar">
        <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5" stroke-linecap="round" aria-hidden="true"><line x1="18" y1="6" x2="6" y2="18"/><line x1="6" y1="6" x2="18" y2="18"/></svg>
      </button>`;

    $toasts.appendChild(el);
    requestAnimationFrame(() => requestAnimationFrame(() => el.classList.add('mp-toast--in')));

    const remove = () => {
      el.classList.replace('mp-toast--in', 'mp-toast--out');
      setTimeout(() => el.remove(), 400);
    };

    el.querySelector('.mp-toast__close').addEventListener('click', remove);
    setTimeout(remove, type === 'error' ? 6000 : 4000);
  }

  /* ── Back to top ───────────────────────────────────────────────── */
  const $backTop = document.getElementById('mpBackTop');
  window.addEventListener('scroll', () => {
    $backTop.hidden = window.scrollY < 300;
  }, { passive: true });
  $backTop.addEventListener('click', () => window.scrollTo({ top: 0, behavior: 'smooth' }));

  /* ── Spinner CSS ───────────────────────────────────────────────── */
  const spinStyle = document.createElement('style');
  spinStyle.textContent = `@keyframes mpSpinBtn{to{transform:rotate(360deg)}} .mp-spin{animation:mpSpinBtn .7s linear infinite}`;
  document.head.appendChild(spinStyle);

  /* ── Start ─────────────────────────────────────────────────────── */
  loadAll();

})();
