(function () {
  'use strict';

  const API = 'http://localhost:3001';
  const TOKEN_KEY = 'passeios-da-serra-token';

  // ── Toast System ──────────────────────────────────────────────
  const Toast = {
    _c: null,
    _init() { if (!this._c) this._c = document.getElementById('epToastContainer'); },
    show(type, title, msg, duration = 4000) {
      this._init();
      const icons = {
        success: '<path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M5 13l4 4L19 7"/>',
        error:   '<path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M6 18L18 6M6 6l12 12"/>',
        warning: '<path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M12 9v2m0 4h.01M10.29 3.86L1.82 18a2 2 0 001.71 3h16.94a2 2 0 001.71-3L13.71 3.86a2 2 0 00-3.42 0z"/>',
        info:    '<path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M13 16h-1v-4h-1m1-4h.01M21 12a9 9 0 11-18 0 9 9 0 0118 0z"/>',
      };
      const t = document.createElement('div');
      t.className = `ep-toast ${type}`;
      t.setAttribute('role', 'alert');
      t.innerHTML = `
        <svg class="ep-toast-icon" fill="none" viewBox="0 0 24 24" stroke="currentColor">${icons[type] || icons.info}</svg>
        <div class="ep-toast-body">
          <p class="ep-toast-title">${title}</p>
          ${msg ? `<p class="ep-toast-msg">${msg}</p>` : ''}
        </div>
        <button class="ep-toast-close" aria-label="Fechar">
          <svg fill="none" viewBox="0 0 24 24" stroke="currentColor"><path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M6 18L18 6M6 6l12 12"/></svg>
        </button>`;
      let dismissed = false;
      const dismiss = () => {
        if (dismissed) return;
        dismissed = true;
        t.classList.add('hiding');
        t.addEventListener('animationend', () => t.remove(), { once: true });
      };
      t.querySelector('.ep-toast-close').onclick = dismiss;
      this._c.appendChild(t);
      setTimeout(dismiss, duration);
    },
    success: (title, msg) => Toast.show('success', title, msg),
    error:   (title, msg) => Toast.show('error', title, msg),
    warning: (title, msg) => Toast.show('warning', title, msg),
    info:    (title, msg) => Toast.show('info', title, msg),
  };

  // ── API Helpers ───────────────────────────────────────────────
  async function apiFetch(method, path, body) {
    const token = localStorage.getItem(TOKEN_KEY);
    const opts = {
      method,
      headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${token}` },
    };
    if (body !== undefined) opts.body = JSON.stringify(body);
    const res = await fetch(API + path, opts);
    const data = await res.json().catch(() => ({}));
    if (!res.ok) throw new Error(data.message || `Erro ${res.status}`);
    return data;
  }

  async function apiUpload(path, formData) {
    const token = localStorage.getItem(TOKEN_KEY);
    const res = await fetch(API + path, {
      method: 'POST',
      headers: { Authorization: `Bearer ${token}` },
      body: formData,
    });
    const data = await res.json().catch(() => ({}));
    if (!res.ok) throw new Error(data.message || `Erro ${res.status}`);
    return data;
  }

  // ── Helpers ───────────────────────────────────────────────────
  const $ = id => document.getElementById(id);

  function setLoading(btn, on) {
    btn.classList.toggle('loading', on);
    btn.disabled = on;
  }

  function resolveUrl(url, fallback) {
    if (!url) return fallback;
    if (url.startsWith('http')) return url;
    return API + (url.startsWith('/') ? url : '/uploads/' + url.replace(/^uploads\//, ''));
  }

  // ── Auth Guard ────────────────────────────────────────────────
  function requireGuia() {
    if (!localStorage.getItem(TOKEN_KEY)) {
      window.location.href = '../login.html?redirect=guia-painel/editar-perfil-guia.html';
      return false;
    }
    return true;
  }

  // ── State ─────────────────────────────────────────────────────
  let idiomas = [];

  // ── Character Counters ────────────────────────────────────────
  function initCounters() {
    [
      ['epTagline',    'taglineCount', 150],
      ['epBioPublica', 'bioCount',    2000],
    ].forEach(([inputId, countId, max]) => {
      const inp = $(inputId), cnt = $(countId);
      if (!inp || !cnt) return;
      const update = () => { cnt.textContent = `${inp.value.length}/${max}`; };
      inp.addEventListener('input', update);
      update();
    });
  }

  // ── Section Navigation ────────────────────────────────────────
  function initNavigation() {
    const navBtns = document.querySelectorAll('[data-section]');

    function setActiveNav(id) {
      navBtns.forEach(b => b.classList.toggle('active', b.dataset.section === id));
    }

    navBtns.forEach(btn => {
      btn.addEventListener('click', () => {
        const sec = $(btn.dataset.section);
        if (!sec) return;
        sec.scrollIntoView({ behavior: 'smooth', block: 'start' });
        setActiveNav(btn.dataset.section);
      });
    });

    const sections = document.querySelectorAll('.gpep-section');
    const io = new IntersectionObserver(entries => {
      entries.forEach(e => { if (e.isIntersecting) setActiveNav(e.target.id); });
    }, { threshold: 0.35 });
    sections.forEach(s => io.observe(s));
  }

  // ── Completion Checkmarks ─────────────────────────────────────
  function markDone(key) {
    const check   = $(`nc-${key}`);
    const navItem = document.querySelector(`.gpep-nav-item[data-section="gpep-${key}"]`);
    if (check)   check.classList.add('visible');
    if (navItem) navItem.classList.add('done');
  }

  // ── Phone Mask ────────────────────────────────────────────────
  function initPhoneMask() {
    const tel = $('epTelefone');
    if (!tel) return;
    tel.addEventListener('input', () => {
      let v = tel.value.replace(/\D/g, '').slice(0, 11);
      if (v.length > 6) v = `(${v.slice(0,2)}) ${v.slice(2,7)}-${v.slice(7)}`;
      else if (v.length > 2) v = `(${v.slice(0,2)}) ${v.slice(2)}`;
      else if (v.length) v = `(${v}`;
      tel.value = v;
    });
  }

  // ── Tag Input (Idiomas) ───────────────────────────────────────
  function initTagInput() {
    const wrap  = $('epIdiomasWrap');
    const input = $('epIdiomasInput');
    if (!wrap || !input) return;

    function renderTags() {
      wrap.querySelectorAll('.ep-tag').forEach(t => t.remove());
      idiomas.forEach((lang, i) => {
        const tag = document.createElement('span');
        tag.className = 'ep-tag';
        tag.innerHTML = `${lang}<button type="button" class="ep-tag-remove" data-i="${i}" aria-label="Remover ${lang}">×</button>`;
        wrap.insertBefore(tag, input);
      });
    }

    function addTag(val) {
      const v = val.trim();
      if (v && !idiomas.includes(v)) { idiomas.push(v); renderTags(); }
      input.value = '';
    }

    input.addEventListener('keydown', e => {
      if (e.key === 'Enter' || e.key === ',') { e.preventDefault(); addTag(input.value); }
      else if (e.key === 'Backspace' && !input.value && idiomas.length) { idiomas.pop(); renderTags(); }
    });
    input.addEventListener('blur', () => { if (input.value.trim()) addTag(input.value); });
    wrap.addEventListener('click', e => {
      if (e.target.classList.contains('ep-tag-remove')) {
        idiomas.splice(parseInt(e.target.dataset.i), 1);
        renderTags();
      }
    });

    initTagInput._render = renderTags;
  }

  // ── Load Profile ──────────────────────────────────────────────
  async function loadProfile() {
    try {
      const d = await apiFetch('GET', '/api/guia/perfil');

      // Hero
      $('gpHeroName').textContent    = d.nome_publico || d.nome_completo || '—';
      $('gpHeroTagline').textContent = d.tagline || 'Adicione uma tagline ao seu perfil';
      const pubLink = $('gpPublicProfileLink');
      if (pubLink && d.id) pubLink.href = `../perfil-guia?id=${d.id}`;

      const badge = $('gpStatusBadge');
      const statusMap = {
        verificado: ['verificado', 'Guia verificado'],
        pendente:   ['pendente',   'Verificação pendente'],
        rejeitado:  ['rejeitado',  'Verificação rejeitada'],
      };
      const [sc, sl] = statusMap[d.status_verificacao] || statusMap.pendente;
      badge.className = `gpep-status-badge ${sc}`;
      const textNode = [...badge.childNodes].filter(n => n.nodeType === 3).pop();
      if (textNode) textNode.textContent = ` ${sl}`;

      if (d.avatar_url) {
        const src = resolveUrl(d.avatar_url, '../assets/images/avatar-placeholder.svg');
        $('gpAvatarImg').src = src;
        if ($('gpSidebarAvatar')) $('gpSidebarAvatar').src = src;
      }
      if (d.banner_url) $('gpBannerImg').src = resolveUrl(d.banner_url, '../assets/images/BannerPasseiosDaMantiqueira.jpg');
      if ($('gpSidebarName')) $('gpSidebarName').textContent = d.nome_completo || d.nome_publico || '';

      // Public form
      $('epNomePublico').value = d.nome_publico  || '';
      $('epTagline').value     = d.tagline        || '';
      $('epBioPublica').value  = d.bio_publica    || '';
      $('taglineCount').textContent = `${(d.tagline     || '').length}/150`;
      $('bioCount').textContent     = `${(d.bio_publica || '').length}/2000`;

      // Personal form
      $('epNomeCompleto').value = d.nome_completo || '';
      $('epCpf').value          = d.cpf           || '';
      $('epTelefone').value     = d.telefone       || '';
      $('epNascimento').value   = d.data_nascimento ? d.data_nascimento.slice(0, 10) : '';

      // Professional form
      $('epCadastur').value = d.numero_cadastur || '';
      idiomas = Array.isArray(d.idiomas) ? [...d.idiomas] : [];
      if (initTagInput._render) initTagInput._render();

      // Bank form
      const b = d.dados_bancarios || {};
      $('epBancoNome').value    = b.banco_nome      || '';
      $('epBancoAgencia').value = b.banco_agencia   || '';
      $('epBancoConta').value   = b.banco_conta     || '';
      $('epBancoTipo').value    = b.banco_tipo      || 'corrente';
      $('epBancoDoc').value     = b.banco_documento || '';

      // Completion indicators
      if (d.nome_publico && d.tagline && d.bio_publica) markDone('publico');
      if (d.nome_completo && d.telefone)                markDone('pessoal');
      if (d.numero_cadastur)                            markDone('profissional');
      if (b.banco_nome && b.banco_conta)                markDone('bancario');

    } catch (err) {
      Toast.error('Erro ao carregar perfil', err.message);
    }
  }

  // ── Avatar Upload ─────────────────────────────────────────────
  function initAvatarUpload() {
    const btn   = $('gpAvatarBtn');
    const input = $('epAvatarInput');
    const img   = $('gpAvatarImg');
    if (!btn || !input) return;

    btn.addEventListener('click', () => input.click());
    input.addEventListener('change', async () => {
      const file = input.files[0];
      if (!file) return;
      if (file.size > 5 * 1024 * 1024) { Toast.warning('Arquivo muito grande', 'Máximo 5 MB.'); return; }
      const fd = new FormData();
      fd.append('avatar', file);
      try {
        const data = await apiUpload('/api/guia/avatar', fd);
        const src = resolveUrl(data.avatar_url, img.src);
        img.src = src;
        if ($('gpSidebarAvatar')) $('gpSidebarAvatar').src = src;
        Toast.success('Foto de perfil atualizada!');
      } catch (err) {
        Toast.error('Erro no upload', err.message);
      } finally {
        input.value = '';
      }
    });
  }

  // ── Banner Upload ─────────────────────────────────────────────
  function initBannerUpload() {
    const zone  = $('gpBannerZone');
    const input = $('epBannerInput');
    const img   = $('gpBannerImg');
    if (!zone || !input) return;

    zone.addEventListener('click',   () => input.click());
    zone.addEventListener('keydown', e => { if (e.key === 'Enter' || e.key === ' ') input.click(); });
    input.addEventListener('change', async () => {
      const file = input.files[0];
      if (!file) return;
      if (file.size > 10 * 1024 * 1024) { Toast.warning('Arquivo muito grande', 'Máximo 10 MB.'); return; }
      const fd = new FormData();
      fd.append('banner', file);
      try {
        const data = await apiUpload('/api/guia/banner', fd);
        img.src = resolveUrl(data.banner_url, img.src);
        Toast.success('Imagem de capa atualizada!');
      } catch (err) {
        Toast.error('Erro no upload', err.message);
      } finally {
        input.value = '';
      }
    });
  }

  // ── Forms ─────────────────────────────────────────────────────
  function initPublicForm() {
    const form = $('epPublicForm');
    const btn  = $('epPublicSubmit');
    if (!form) return;
    form.addEventListener('submit', async e => {
      e.preventDefault();
      const nome_publico = $('epNomePublico').value.trim();
      const tagline      = $('epTagline').value.trim();
      const bio_publica  = $('epBioPublica').value.trim();
      if (!nome_publico) { Toast.warning('Campo obrigatório', 'Preencha o nome de exibição.'); return; }
      if (!tagline)      { Toast.warning('Campo obrigatório', 'Preencha a tagline.'); return; }
      if (!bio_publica)  { Toast.warning('Campo obrigatório', 'Preencha a bio pública.'); return; }
      setLoading(btn, true);
      try {
        await apiFetch('PUT', '/api/guia/perfil/publico', { nome_publico, tagline, bio_publica });
        $('gpHeroName').textContent    = nome_publico;
        $('gpHeroTagline').textContent = tagline;
        markDone('publico');
        Toast.success('Perfil público salvo!');
      } catch (err) {
        Toast.error('Erro ao salvar', err.message);
      } finally {
        setLoading(btn, false);
      }
    });
  }

  function initPessoalForm() {
    const form = $('epPessoalForm');
    const btn  = $('epPessoalSubmit');
    if (!form) return;
    form.addEventListener('submit', async e => {
      e.preventDefault();
      const nome_completo   = $('epNomeCompleto').value.trim();
      const telefone        = $('epTelefone').value.trim();
      const data_nascimento = $('epNascimento').value || null;
      if (!nome_completo) { Toast.warning('Campo obrigatório', 'Preencha o nome completo.'); return; }
      setLoading(btn, true);
      try {
        await apiFetch('PUT', '/api/guia/perfil/pessoal', { nome_completo, telefone, data_nascimento });
        if ($('gpSidebarName')) $('gpSidebarName').textContent = nome_completo;
        if (nome_completo && telefone) markDone('pessoal');
        Toast.success('Dados pessoais salvos!');
      } catch (err) {
        Toast.error('Erro ao salvar', err.message);
      } finally {
        setLoading(btn, false);
      }
    });
  }

  function initProfissionalForm() {
    const form = $('epProfissionalForm');
    const btn  = $('epProfSubmit');
    if (!form) return;
    form.addEventListener('submit', async e => {
      e.preventDefault();
      const numero_cadastur = $('epCadastur').value.trim();
      setLoading(btn, true);
      try {
        await apiFetch('PUT', '/api/guia/perfil/profissional', { numero_cadastur, idiomas });
        if (numero_cadastur) markDone('profissional');
        Toast.success('Informações profissionais salvas!');
      } catch (err) {
        Toast.error('Erro ao salvar', err.message);
      } finally {
        setLoading(btn, false);
      }
    });
  }

  function initBancarioForm() {
    const form = $('epBancarioForm');
    const btn  = $('epBancarioSubmit');
    if (!form) return;
    form.addEventListener('submit', async e => {
      e.preventDefault();
      const banco_nome      = $('epBancoNome').value.trim();
      const banco_agencia   = $('epBancoAgencia').value.trim();
      const banco_conta     = $('epBancoConta').value.trim();
      const banco_tipo      = $('epBancoTipo').value;
      const banco_documento = $('epBancoDoc').value.trim();
      if (!banco_nome || !banco_agencia || !banco_conta || !banco_documento) {
        Toast.warning('Campos obrigatórios', 'Preencha todos os campos bancários.'); return;
      }
      setLoading(btn, true);
      try {
        await apiFetch('PUT', '/api/guia/perfil/bancario', { banco_nome, banco_agencia, banco_conta, banco_tipo, banco_documento });
        markDone('bancario');
        Toast.success('Dados bancários salvos!', 'Serão usados nos próximos repasses.');
      } catch (err) {
        Toast.error('Erro ao salvar', err.message);
      } finally {
        setLoading(btn, false);
      }
    });
  }

  // ── Documents ─────────────────────────────────────────────────
  const DOC_LABELS = {
    RG_FRENTE:              'RG — Frente',
    RG_VERSO:               'RG — Verso',
    CNH_FRENTE:             'CNH — Frente',
    COMPROVANTE_RESIDENCIA: 'Comprovante de Residência',
    SELFIE_COM_DOC:         'Selfie com Documento',
    CERTIFICADO_CURSO:      'Certificado / Curso',
  };
  const STATUS_DOC = {
    pendente:   ['pendente',   'Em análise'],
    verificado: ['verificado', 'Aprovado'],
    rejeitado:  ['rejeitado',  'Rejeitado'],
  };

  async function loadDocuments() {
    const list = $('epDocList');
    if (!list) return;
    try {
      const docs = await apiFetch('GET', '/api/guia/documentos');
      list.innerHTML = '';
      if (!docs.length) {
        list.innerHTML = '<p style="color:var(--ep-text-muted);font-size:.875rem;text-align:center;padding:20px 0;">Nenhum documento enviado ainda.</p>';
        return;
      }
      docs.forEach(doc => {
        const [sc, sl] = STATUS_DOC[doc.status_verificacao] || STATUS_DOC.pendente;
        const item = document.createElement('div');
        item.className = 'ep-doc-item';
        item.innerHTML = `
          <div class="ep-doc-info">
            <svg fill="none" viewBox="0 0 24 24" stroke="currentColor" style="width:20px;flex-shrink:0;color:var(--ep-primary)">
              <path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M9 12h6m-6 4h6m2 5H7a2 2 0 01-2-2V5a2 2 0 012-2h5.586a1 1 0 01.707.293l5.414 5.414a1 1 0 01.293.707V19a2 2 0 01-2 2z"/>
            </svg>
            <div>
              <div class="ep-doc-name">${DOC_LABELS[doc.tipo_documento] || doc.tipo_documento}</div>
              <div class="ep-doc-meta">Enviado em ${new Date(doc.criado_em).toLocaleDateString('pt-BR')}</div>
            </div>
          </div>
          <div class="ep-doc-actions">
            <span class="gpep-status-badge ${sc}" style="font-size:.7rem;padding:2px 10px;">${sl}</span>
            <a href="${resolveUrl(doc.url_arquivo, '#')}" target="_blank" rel="noopener" class="ep-btn ep-btn-outline ep-btn-sm">Ver</a>
            <button type="button" class="ep-btn ep-btn-danger ep-btn-sm" data-id="${doc.id}">Remover</button>
          </div>`;
        item.querySelector('[data-id]').addEventListener('click', () => deleteDocument(doc.id, item));
        list.appendChild(item);
      });
      if (docs.length >= 2) markDone('documentos');
    } catch (err) {
      list.innerHTML = `<p style="color:var(--ep-danger);font-size:.875rem;text-align:center;padding:20px 0;">Erro: ${err.message}</p>`;
    }
  }

  async function deleteDocument(id, itemEl) {
    if (!confirm('Remover este documento? Esta ação não pode ser desfeita.')) return;
    try {
      await apiFetch('DELETE', `/api/guia/documentos/${id}`);
      itemEl.remove();
      Toast.success('Documento removido.');
    } catch (err) {
      Toast.error('Erro ao remover', err.message);
    }
  }

  function initDocumentUpload() {
    const zone      = $('epUploadZone');
    const fileInput = $('epDocFile');
    const submitBtn = $('epDocSubmit');
    const selDiv    = $('epDocSelectedFile');
    const fileNameEl= $('epDocFileName');
    if (!zone || !fileInput || !submitBtn) return;

    zone.addEventListener('click',    () => fileInput.click());
    zone.addEventListener('keydown',  e => { if (e.key === 'Enter' || e.key === ' ') fileInput.click(); });
    zone.addEventListener('dragover', e => { e.preventDefault(); zone.classList.add('drag-over'); });
    zone.addEventListener('dragleave',() => zone.classList.remove('drag-over'));
    zone.addEventListener('drop',     e => {
      e.preventDefault(); zone.classList.remove('drag-over');
      const f = e.dataTransfer.files[0]; if (f) setFile(f);
    });
    fileInput.addEventListener('change', () => { if (fileInput.files[0]) setFile(fileInput.files[0]); });

    function setFile(file) {
      if (file.size > 10 * 1024 * 1024) { Toast.warning('Arquivo muito grande', 'Máximo 10 MB.'); return; }
      fileInput._pending = file;
      if (fileNameEl) fileNameEl.textContent = file.name;
      if (selDiv) selDiv.style.display = 'flex';
      submitBtn.disabled = false;
    }

    submitBtn.addEventListener('click', async () => {
      const file = fileInput._pending || fileInput.files[0];
      if (!file) return;
      const fd = new FormData();
      fd.append('documento', file);
      fd.append('tipo_documento', $('epDocTipo').value);
      setLoading(submitBtn, true);
      try {
        await apiUpload('/api/guia/documentos', fd);
        Toast.success('Documento enviado!', 'Nossa equipe irá analisar em breve.');
        if (selDiv) selDiv.style.display = 'none';
        fileInput.value = '';
        fileInput._pending = null;
        submitBtn.disabled = true;
        await loadDocuments();
      } catch (err) {
        Toast.error('Erro no envio', err.message);
      } finally {
        setLoading(submitBtn, false);
      }
    });
  }

  // ── Init ──────────────────────────────────────────────────────
  async function init() {
    if (!requireGuia()) return;
    initCounters();
    initNavigation();
    initPhoneMask();
    initTagInput();
    initAvatarUpload();
    initBannerUpload();
    initPublicForm();
    initPessoalForm();
    initProfissionalForm();
    initBancarioForm();
    initDocumentUpload();
    await loadProfile();
    await loadDocuments();
  }

  document.addEventListener('DOMContentLoaded', init);
})();
