/* minhas-avaliacoes-v3.js — Blog Design System */
(function () {
  'use strict';

  const API = '';
  let allAvaliacoes = [];
  let currentPage   = 1;
  let totalPages    = 1;
  let editingId     = null;
  let editingNota   = 0;

  /* ── Auth ────────────────────────────────────────────────────── */
  function getToken() {
    return localStorage.getItem('passeios-da-serra-token');
  }

  /* ── Toast ───────────────────────────────────────────────────── */
  function toast(msg, type = 'success') {
    const area = document.getElementById('maToastArea');
    if (!area) return;
    const t = document.createElement('div');
    t.className = `ma-toast ${type}`;
    t.setAttribute('role', 'alert');
    const icon = type === 'success' ? 'fa-check-circle' : type === 'error' ? 'fa-exclamation-circle' : 'fa-info-circle';
    t.innerHTML = `<i class="fas ${icon}" aria-hidden="true"></i><span>${escHtml(msg)}</span>`;
    area.appendChild(t);
    requestAnimationFrame(() => requestAnimationFrame(() => t.classList.add('show')));
    setTimeout(() => {
      t.classList.add('hide');
      t.addEventListener('transitionend', () => t.remove(), { once: true });
    }, 4200);
  }

  /* ── Escape HTML ─────────────────────────────────────────────── */
  function escHtml(s) {
    return String(s ?? '').replace(/&/g,'&amp;').replace(/</g,'&lt;').replace(/>/g,'&gt;').replace(/"/g,'&quot;');
  }

  /* ── Stars HTML ──────────────────────────────────────────────── */
  function starsHTML(nota) {
    let h = '';
    for (let i = 1; i <= 5; i++) {
      h += `<i class="fas fa-star ma-star-icon${i <= nota ? ' filled' : ''}" aria-hidden="true"></i>`;
    }
    return h;
  }

  const STAR_LABELS = ['', 'Péssimo', 'Ruim', 'Regular', 'Bom', 'Excelente'];

  /* ── Date format ─────────────────────────────────────────────── */
  function fmtDate(d) {
    if (!d) return '';
    const date = new Date(d);
    return date.toLocaleDateString('pt-BR', { day: '2-digit', month: 'short', year: 'numeric' });
  }

  /* ── Status info ─────────────────────────────────────────────── */
  function statusInfo(s) {
    if (s === 'aprovada')  return { cls: 'aprovada',  bar: 'aprovada',  icon: 'fa-check-circle', label: 'Aprovada'   };
    if (s === 'rejeitada') return { cls: 'rejeitada', bar: 'rejeitada', icon: 'fa-times-circle', label: 'Rejeitada'  };
    return                        { cls: 'pendente',  bar: 'pendente',  icon: 'fa-clock',        label: 'Em análise' };
  }

  /* ── Image src ───────────────────────────────────────────────── */
  function imgSrc(imagem) {
    if (!imagem) return null;
    if (imagem.startsWith('http') || imagem.startsWith('/')) return imagem;
    return `/uploads/${imagem}`;
  }

  /* ── Hero pills ──────────────────────────────────────────────── */
  function updateHeroPills(list, total) {
    const pilTotal     = document.getElementById('pilTotal');
    const pilMedia     = document.getElementById('pilMedia');
    const pilAprovadas = document.getElementById('pilAprovadas');
    if (!pilTotal) return;

    const aprovadas = list.filter(a => a.status === 'aprovada').length;
    const media = list.length
      ? (list.reduce((s, a) => s + a.nota, 0) / list.length).toFixed(1)
      : null;

    pilTotal.textContent     = total ?? list.length;
    pilMedia.textContent     = media ? `${media} ★` : '—';
    pilAprovadas.textContent = aprovadas;
  }

  /* ── Sort count ──────────────────────────────────────────────── */
  function updateSortCount(total) {
    const el = document.getElementById('maSortCount');
    if (el) {
      el.textContent = total !== undefined
        ? `${total} avaliação${total !== 1 ? 'ões' : ''}`
        : '';
    }
  }

  /* ── Render cards ────────────────────────────────────────────── */
  function renderCards(list) {
    const container = document.getElementById('maLista');
    const emptyEl   = document.getElementById('maEmpty');
    if (!container) return;

    if (!list.length) {
      container.innerHTML = '';
      if (emptyEl) emptyEl.removeAttribute('hidden');
      return;
    }
    if (emptyEl) emptyEl.setAttribute('hidden', '');

    container.innerHTML = '';

    list.forEach((a, i) => {
      const si  = statusInfo(a.status);
      const src = imgSrc(a.passeio?.imagem);
      const delayMs = i * 55;

      const thumbInner = src
        ? `<img src="${escHtml(src)}" alt="" loading="lazy" onerror="this.parentElement.innerHTML='<div class=ma-card__thumb-placeholder><i class=fas fa-mountain></i></div>'">`
        : `<div class="ma-card__thumb-placeholder"><i class="fas fa-mountain"></i></div>`;

      const replySection = a.resposta_guia
        ? `<div class="ma-card__reply">
             <p class="ma-card__reply-label"><i class="fas fa-reply" aria-hidden="true"></i> Resposta do Guia</p>
             <p class="ma-card__reply-text">${escHtml(a.resposta_guia)}</p>
           </div>`
        : '';

      const reviewTitle = a.titulo
        ? `<p class="ma-card__review-title">${escHtml(a.titulo)}</p>` : '';

      const reviewText = a.comentario
        ? `<p class="ma-card__review-text">${escHtml(a.comentario)}</p>` : '';

      const card = document.createElement('article');
      card.className = 'ma-card';
      card.dataset.id = a.id;
      card.style.animationDelay = `${delayMs}ms`;
      card.setAttribute('role', 'listitem');

      card.innerHTML = `
        <div class="ma-card__bar ma-card__bar--${si.bar}" aria-hidden="true"></div>
        <div class="ma-card__main">
          <div class="ma-card__thumb" aria-hidden="true">${thumbInner}</div>
          <div class="ma-card__body">
            <div class="ma-card__top">
              <span class="ma-status-badge ma-status-badge--${si.cls}" aria-label="Status: ${si.label}">
                <i class="fas ${si.icon}" aria-hidden="true"></i>
                ${si.label}
              </span>
              <span class="ma-card__date">
                <i class="fas fa-calendar-alt" aria-hidden="true"></i>
                ${fmtDate(a.data)}
              </span>
            </div>
            <a href="passeio-detalhe.html?id=${a.passeio?.id || ''}"
               class="ma-card__passeio"
               title="Ver passeio: ${escHtml(a.passeio?.titulo || '')}"
            >${escHtml(a.passeio?.titulo || 'Passeio')}</a>
            ${a.passeio?.guia
              ? `<p class="ma-card__guide">
                   <i class="fas fa-user-tie" aria-hidden="true"></i>
                   ${escHtml(a.passeio.guia)}
                 </p>`
              : ''}
            <div class="ma-card__stars">
              <div class="ma-stars-wrap" aria-label="${a.nota} de 5 estrelas">${starsHTML(a.nota)}</div>
              <span class="ma-card__nota">${a.nota}.0</span>
            </div>
            ${reviewTitle}
            ${reviewText}
            ${replySection}
          </div>
        </div>
        <div class="ma-card__actions">
          <button class="ma-btn ma-btn--ghost js-edit" data-id="${a.id}" aria-label="Editar avaliação para ${escHtml(a.passeio?.titulo || '')}">
            <i class="fas fa-pencil-alt" aria-hidden="true"></i> Editar
          </button>
          <button class="ma-btn ma-btn--danger js-del-btn" data-id="${a.id}" aria-label="Excluir avaliação">
            <i class="fas fa-trash-alt" aria-hidden="true"></i> Excluir
          </button>
          <div class="ma-inline-confirm js-del-confirm" data-id="${a.id}" role="group" aria-label="Confirmar exclusão">
            <span>Confirmar exclusão?</span>
            <button class="ma-btn ma-btn--confirm-yes js-del-yes" data-id="${a.id}" type="button">Excluir</button>
            <button class="ma-btn ma-btn--confirm-no js-del-no" data-id="${a.id}" type="button">Cancelar</button>
          </div>
        </div>`;

      container.appendChild(card);
    });

    bindCardEvents();
  }

  /* ── Card events ─────────────────────────────────────────────── */
  function bindCardEvents() {
    document.querySelectorAll('.js-edit').forEach(btn => {
      btn.addEventListener('click', function () {
        const av = allAvaliacoes.find(a => a.id === +this.dataset.id);
        if (av) openEditModal(av);
      });
    });

    document.querySelectorAll('.js-del-btn').forEach(btn => {
      btn.addEventListener('click', function () {
        const card    = this.closest('.ma-card');
        const confirm = card.querySelector('.js-del-confirm');
        this.style.display = 'none';
        confirm.classList.add('visible');
        confirm.querySelector('.js-del-yes').focus();
      });
    });

    document.querySelectorAll('.js-del-yes').forEach(btn => {
      btn.addEventListener('click', function () { deleteReview(+this.dataset.id); });
    });

    document.querySelectorAll('.js-del-no').forEach(btn => {
      btn.addEventListener('click', function () {
        const card    = this.closest('.ma-card');
        const confirm = card.querySelector('.js-del-confirm');
        const delBtn  = card.querySelector('.js-del-btn');
        confirm.classList.remove('visible');
        delBtn.style.display = '';
        delBtn.focus();
      });
    });
  }

  /* ── Delete ──────────────────────────────────────────────────── */
  async function deleteReview(id) {
    const yesBtn = document.querySelector(`.js-del-yes[data-id="${id}"]`);
    if (yesBtn) { yesBtn.textContent = '…'; yesBtn.disabled = true; }

    try {
      const res  = await fetch(`${API}/api/avaliacoes/${id}`, {
        method: 'DELETE',
        headers: { Authorization: `Bearer ${getToken()}` }
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) throw new Error(data.message || 'Erro ao excluir.');

      const card = document.querySelector(`.ma-card[data-id="${id}"]`);
      if (card) {
        card.style.transition = 'opacity .22s ease-out, transform .22s ease-out, max-height .3s ease-out';
        card.style.opacity    = '0';
        card.style.transform  = 'scale(0.97) translateY(-6px)';
        setTimeout(() => card.remove(), 240);
      }

      allAvaliacoes = allAvaliacoes.filter(a => a.id !== id);
      updateHeroPills(allAvaliacoes);
      updateSortCount(allAvaliacoes.length);
      toast('Avaliação excluída com sucesso.', 'success');

      if (!allAvaliacoes.length) {
        const emptyEl = document.getElementById('maEmpty');
        if (emptyEl) emptyEl.removeAttribute('hidden');
      }
    } catch (e) {
      toast(e.message || 'Erro ao excluir.', 'error');
      if (yesBtn) { yesBtn.textContent = 'Excluir'; yesBtn.disabled = false; }
    }
  }

  /* ── Edit modal ──────────────────────────────────────────────── */
  const getStars = () => document.querySelectorAll('.ma-star-pick');

  function setPickerStars(val) {
    editingNota = val;
    getStars().forEach(s => {
      const v = +s.dataset.val;
      s.classList.toggle('selected', v <= val);
      s.classList.remove('hovered');
      s.setAttribute('aria-checked', v <= val ? 'true' : 'false');
    });
    const hint = document.getElementById('maStarHint');
    if (hint) hint.textContent = val ? STAR_LABELS[val] : '';
  }

  function openEditModal(av) {
    editingId   = av.id;
    editingNota = av.nota;

    const titleEl   = document.getElementById('maEditTitulo');
    const commentEl = document.getElementById('maEditComentario');
    if (titleEl)   titleEl.value   = av.titulo    || '';
    if (commentEl) commentEl.value = av.comentario || '';

    updateCharCount();
    setPickerStars(av.nota);

    // Passeio preview in modal
    const preview = document.getElementById('maModalPasseio');
    if (preview && av.passeio) {
      const src = imgSrc(av.passeio.imagem);
      const imgHtml = src
        ? `<img class="ma-modal__passeio-img" src="${escHtml(src)}" alt="" loading="lazy">`
        : `<div class="ma-modal__passeio-img-placeholder"><i class="fas fa-mountain"></i></div>`;
      preview.innerHTML = `
        ${imgHtml}
        <span class="ma-modal__passeio-name">${escHtml(av.passeio.titulo || 'Passeio')}</span>`;
    }

    const backdrop = document.getElementById('maEditModal');
    backdrop.removeAttribute('hidden');
    requestAnimationFrame(() => {
      requestAnimationFrame(() => {
        backdrop.classList.add('open');
        document.body.style.overflow = 'hidden';
        document.getElementById('maEditTitulo')?.focus();
      });
    });
  }

  function closeEditModal() {
    const backdrop = document.getElementById('maEditModal');
    if (!backdrop) return;
    backdrop.classList.add('closing');
    setTimeout(() => {
      backdrop.classList.remove('open', 'closing');
      backdrop.setAttribute('hidden', '');
      document.body.style.overflow = '';
    }, 240);
    editingId = null;
  }

  /* ── Char count ──────────────────────────────────────────────── */
  function updateCharCount() {
    const el  = document.getElementById('maEditComentario');
    const cnt = document.getElementById('maCharCount');
    if (el && cnt) cnt.textContent = `${el.value.length} / 1000`;
  }

  /* ── Pagination ──────────────────────────────────────────────── */
  function renderPagination(page, pages) {
    const nav = document.getElementById('maPagination');
    if (!nav) return;

    if (pages <= 1) {
      nav.setAttribute('hidden', '');
      return;
    }
    nav.removeAttribute('hidden');
    nav.innerHTML = '';

    function mkBtn(label, pg, isActive = false, disabled = false) {
      const b = document.createElement('button');
      b.className = `ma-page-btn${isActive ? ' active' : ''}`;
      b.innerHTML  = label;
      b.disabled   = disabled;
      b.setAttribute('aria-label', typeof label === 'string' && label.trim().length > 0 ? `Página ${pg}` : label);
      if (isActive) b.setAttribute('aria-current', 'page');
      if (!disabled) b.addEventListener('click', () => load(pg));
      return b;
    }

    nav.appendChild(mkBtn('<i class="fas fa-chevron-left"></i>', page - 1, false, page === 1));

    const buildRange = (p, total) => {
      if (total <= 7) return Array.from({ length: total }, (_, i) => i + 1);
      const r = [1];
      if (p > 3) r.push('…');
      for (let i = Math.max(2, p - 1); i <= Math.min(total - 1, p + 1); i++) r.push(i);
      if (p < total - 2) r.push('…');
      r.push(total);
      return r;
    };

    buildRange(page, pages).forEach(item => {
      if (item === '…') {
        const dot = document.createElement('span');
        dot.className = 'ma-page-btn';
        dot.textContent = '…';
        dot.style.pointerEvents = 'none';
        dot.style.opacity = '.45';
        nav.appendChild(dot);
      } else {
        nav.appendChild(mkBtn(item, item, item === page));
      }
    });

    nav.appendChild(mkBtn('<i class="fas fa-chevron-right"></i>', page + 1, false, page === pages));
  }

  /* ── Load ────────────────────────────────────────────────────── */
  async function load(page) {
    currentPage = page;
    const token = getToken();
    if (!token) {
      window.location.href = 'login.html?redirect=minhas-avaliacoes.html';
      return;
    }

    const sortBy = document.getElementById('maSortSelect')?.value || 'recent';

    const skeletonEl = document.getElementById('maSkeleton');
    const listaEl    = document.getElementById('maLista');
    const emptyEl    = document.getElementById('maEmpty');

    if (skeletonEl) skeletonEl.style.display = 'flex';
    if (listaEl)    listaEl.innerHTML = '';
    if (emptyEl)    emptyEl.setAttribute('hidden', '');
    updateSortCount();

    try {
      const params = new URLSearchParams({ page, sortBy });
      const res = await fetch(`${API}/api/minhas-avaliacoes?${params}`, {
        headers: { Authorization: `Bearer ${token}` }
      });

      if (res.status === 401) {
        window.location.href = 'login.html?redirect=minhas-avaliacoes.html';
        return;
      }
      if (!res.ok) throw new Error(`HTTP ${res.status}`);

      const data = await res.json();

      if (skeletonEl) skeletonEl.style.display = 'none';

      allAvaliacoes = data.avaliacoes || [];
      totalPages    = data.pages || 1;

      updateHeroPills(allAvaliacoes, data.total);
      updateSortCount(data.total);

      if (!allAvaliacoes.length && page === 1) {
        if (emptyEl) emptyEl.removeAttribute('hidden');
        const sortBar = document.querySelector('.ma-sort-bar');
        if (sortBar) sortBar.style.display = 'none';
        return;
      }

      const sortBar = document.querySelector('.ma-sort-bar');
      if (sortBar) sortBar.style.display = '';
      renderCards(allAvaliacoes);
      renderPagination(data.page, data.pages);

      if (page > 1) window.scrollTo({ top: 0, behavior: 'smooth' });
    } catch (e) {
      console.error(e);
      if (skeletonEl) skeletonEl.style.display = 'none';
      if (emptyEl) {
        emptyEl.removeAttribute('hidden');
        const titleEl = emptyEl.querySelector('.ma-empty__title');
        const textEl  = emptyEl.querySelector('.ma-empty__text');
        if (titleEl) titleEl.textContent = 'Erro ao carregar avaliações';
        if (textEl)  textEl.textContent  = 'Verifique sua conexão e tente novamente.';
      }
      toast('Não foi possível carregar suas avaliações.', 'error');
    }
  }

  /* ── Back to top ─────────────────────────────────────────────── */
  function initBackToTop() {
    const btn = document.getElementById('maBackToTop');
    if (!btn) return;
    window.addEventListener('scroll', () => {
      btn.classList.toggle('visible', window.scrollY > 400);
    }, { passive: true });
    btn.addEventListener('click', () => window.scrollTo({ top: 0, behavior: 'smooth' }));
  }

  /* ── Init ────────────────────────────────────────────────────── */
  document.addEventListener('DOMContentLoaded', () => {
    load(1);
    initBackToTop();

    /* Sort change */
    document.getElementById('maSortSelect')?.addEventListener('change', () => load(1));

    /* Char count */
    document.getElementById('maEditComentario')?.addEventListener('input', updateCharCount);

    /* Star picker */
    getStars().forEach(star => {
      star.addEventListener('mouseenter', function () {
        const v = +this.dataset.val;
        getStars().forEach(s => {
          const sv = +s.dataset.val;
          s.classList.toggle('hovered', sv <= v && sv > editingNota);
          if (sv <= editingNota) s.classList.remove('hovered');
        });
      });
      star.addEventListener('mouseleave', () => {
        getStars().forEach(s => s.classList.remove('hovered'));
      });
      star.addEventListener('click', function () { setPickerStars(+this.dataset.val); });
      star.addEventListener('keydown', function (e) {
        if (e.key === 'Enter' || e.key === ' ') {
          e.preventDefault();
          setPickerStars(+this.dataset.val);
        }
        if (e.key === 'ArrowRight') {
          e.preventDefault();
          const next = Math.min(5, editingNota + 1);
          setPickerStars(next);
        }
        if (e.key === 'ArrowLeft') {
          e.preventDefault();
          const prev = Math.max(1, editingNota - 1);
          setPickerStars(prev);
        }
      });
    });

    /* Modal close */
    document.getElementById('maModalClose')?.addEventListener('click', closeEditModal);
    document.getElementById('maModalCancel')?.addEventListener('click', closeEditModal);
    document.getElementById('maEditModal')?.addEventListener('click', e => {
      if (e.target === document.getElementById('maEditModal')) closeEditModal();
    });
    document.addEventListener('keydown', e => {
      if (e.key === 'Escape') {
        const modal = document.getElementById('maEditModal');
        if (modal && modal.classList.contains('open')) closeEditModal();
      }
    });

    /* Modal save */
    document.getElementById('maModalSave')?.addEventListener('click', async function () {
      if (!editingNota) {
        toast('Selecione uma nota antes de salvar.', 'error');
        document.querySelector('.ma-star-pick')?.focus();
        return;
      }

      const btn      = this;
      const titulo   = document.getElementById('maEditTitulo')?.value.trim()   || '';
      const comentar = document.getElementById('maEditComentario')?.value.trim() || '';

      btn.disabled  = true;
      btn.innerHTML = '<i class="fas fa-circle-notch" style="animation:maSpin 1s linear infinite" aria-hidden="true"></i> Salvando…';

      try {
        const res = await fetch(`${API}/api/avaliacoes/${editingId}`, {
          method: 'PUT',
          headers: {
            'Content-Type': 'application/json',
            Authorization:  `Bearer ${getToken()}`,
          },
          body: JSON.stringify({ nota: editingNota, titulo, comentario: comentar }),
        });
        const data = await res.json().catch(() => ({}));
        if (!res.ok) throw new Error(data.message || 'Erro ao salvar.');

        /* Update local state */
        const idx = allAvaliacoes.findIndex(a => a.id === editingId);
        if (idx !== -1) {
          allAvaliacoes[idx] = {
            ...allAvaliacoes[idx],
            nota:      editingNota,
            titulo,
            comentario: comentar,
            status:    'pendente',
          };
        }
        renderCards(allAvaliacoes);
        updateHeroPills(allAvaliacoes);
        closeEditModal();
        toast('Avaliação atualizada. Aguardando aprovação.', 'success');
      } catch (e) {
        toast(e.message || 'Erro ao salvar.', 'error');
      } finally {
        btn.disabled  = false;
        btn.innerHTML = '<i class="fas fa-check" aria-hidden="true"></i> Salvar alterações';
      }
    });
  });
})();
