/* configuracoes.js v2 — Passeios da Mantiqueira
   Settings page: profile, security, notifications, privacy, accessibility */
(function () {
  'use strict';

  /* ── Toast System ──────────────────────────────────────── */
  const Toast = {
    container: null,
    init() { this.container = document.getElementById('cfgToastContainer'); },
    show(type, title, msg, duration = 4500) {
      if (!this.container) return;
      const icons = {
        success: '<svg fill="none" viewBox="0 0 24 24" stroke="currentColor"><path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M9 12l2 2 4-4m6 2a9 9 0 11-18 0 9 9 0 0118 0z"/></svg>',
        error:   '<svg fill="none" viewBox="0 0 24 24" stroke="currentColor"><path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M10 14l2-2m0 0l2-2m-2 2l-2-2m2 2l2 2m7-2a9 9 0 11-18 0 9 9 0 0118 0z"/></svg>',
        warning: '<svg fill="none" viewBox="0 0 24 24" stroke="currentColor"><path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M12 9v2m0 4h.01M10.29 3.86L1.82 18a2 2 0 001.71 3h16.94a2 2 0 001.71-3L13.71 3.86a2 2 0 00-3.42 0z"/></svg>',
        info:    '<svg fill="none" viewBox="0 0 24 24" stroke="currentColor"><path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M13 16h-1v-4h-1m1-4h.01M21 12a9 9 0 11-18 0 9 9 0 0118 0z"/></svg>',
      };
      const toast = document.createElement('div');
      toast.className = `cfg-toast ${type}`;
      toast.setAttribute('role', 'alert');
      toast.setAttribute('aria-live', 'assertive');
      toast.innerHTML = `
        <span class="cfg-toast-icon">${icons[type] || icons.info}</span>
        <div class="cfg-toast-body">
          <p class="cfg-toast-title">${escHtml(title)}</p>
          ${msg ? `<p class="cfg-toast-msg">${escHtml(msg)}</p>` : ''}
        </div>
        <button class="cfg-toast-close" aria-label="Fechar notificação">
          <svg fill="none" viewBox="0 0 24 24" stroke="currentColor"><path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M6 18L18 6M6 6l12 12"/></svg>
        </button>`;
      const dismiss = () => {
        toast.classList.add('hiding');
        setTimeout(() => toast.remove(), 350);
      };
      toast.querySelector('.cfg-toast-close').addEventListener('click', dismiss);
      this.container.appendChild(toast);
      if (duration > 0) setTimeout(dismiss, duration);
    },
    success(t, m) { this.show('success', t, m); },
    error(t, m)   { this.show('error',   t, m, 7000); },
    warning(t, m) { this.show('warning', t, m); },
    info(t, m)    { this.show('info',    t, m); },
  };

  function escHtml(s) {
    return String(s).replace(/&/g,'&amp;').replace(/</g,'&lt;').replace(/>/g,'&gt;').replace(/"/g,'&quot;');
  }

  /* ── API helper ────────────────────────────────────────── */
  function headers() {
    const t = localStorage.getItem('passeios-da-serra-token');
    return { 'Content-Type': 'application/json', ...(t ? { Authorization: `Bearer ${t}` } : {}) };
  }

  async function api(method, path, body) {
    const res = await fetch(path, {
      method, headers: headers(),
      ...(body !== undefined ? { body: JSON.stringify(body) } : {}),
    });
    const data = await res.json().catch(() => ({}));
    if (!res.ok) throw new Error(data.message || `Erro ${res.status}`);
    return data;
  }

  function setLoading(btn, on) {
    btn.classList.toggle('loading', on);
    btn.disabled = on;
  }

  /* ── Tab navigation ─────────────────────────────────────── */
  function initTabs() {
    const sidebarBtns = document.querySelectorAll('.cfg-sidebar .cfg-nav-item[data-tab]');
    const mobileTabs  = document.querySelectorAll('.cfg-mobile-tab[data-tab]');
    const panes       = document.querySelectorAll('.cfg-pane');

    function activate(tabId) {
      sidebarBtns.forEach(b => {
        const on = b.dataset.tab === tabId;
        b.classList.toggle('active', on);
        if (on) b.setAttribute('aria-current', 'page');
        else b.removeAttribute('aria-current');
      });
      mobileTabs.forEach(b => {
        const on = b.dataset.tab === tabId;
        b.classList.toggle('active', on);
        b.setAttribute('aria-selected', String(on));
      });
      panes.forEach(p => {
        const on = p.id === `tab-${tabId}`;
        p.classList.toggle('active', on);
        if (on) p.removeAttribute('hidden');
        else p.setAttribute('hidden', '');
      });
      history.replaceState(null, '', `#${tabId}`);
      // Focus heading of new pane
      const heading = document.querySelector(`#tab-${tabId} .cfg-pane-title`);
      if (heading) { heading.setAttribute('tabindex', '-1'); heading.focus({ preventScroll: false }); }
    }

    sidebarBtns.forEach(b => b.addEventListener('click', () => activate(b.dataset.tab)));
    mobileTabs.forEach(b  => b.addEventListener('click', () => activate(b.dataset.tab)));

    const hash  = window.location.hash.slice(1);
    const valid = [...panes].map(p => p.id.replace('tab-', ''));
    activate(valid.includes(hash) ? hash : 'profile');
  }

  /* ── Sidebar user info ──────────────────────────────────── */
  async function loadUser() {
    try {
      const user = await api('GET', '/api/perfil');
      const avatarEl = document.getElementById('cfgSidebarAvatar');
      const nameEl   = document.getElementById('cfgSidebarName');
      const badgeEl  = document.getElementById('cfgSidebarBadge');
      if (nameEl)  nameEl.textContent  = user.nome_completo || 'Usuário';
      if (badgeEl) badgeEl.textContent = { admin:'Administrador', guia:'Guia', cliente:'Cliente' }[user.tipo_de_usuario] || 'Cliente';
      if (avatarEl && user.avatar_url) {
        avatarEl.src = /^https?:\/\//.test(user.avatar_url) ? user.avatar_url : `/${user.avatar_url.replace(/^\//, '')}`;
      }
      // Device info
      const devEl  = document.getElementById('cfgCurrentDevice');
      const metaEl = document.getElementById('cfgCurrentMeta');
      if (devEl) devEl.textContent = browserInfo();
      if (metaEl) metaEl.textContent = `Sessão atual`;
      return user;
    } catch { return null; }
  }

  function browserInfo() {
    const ua = navigator.userAgent;
    let b = 'Navegador';
    if (/Firefox/.test(ua)) b = 'Firefox';
    else if (/Edg/.test(ua)) b = 'Edge';
    else if (/Chrome/.test(ua)) b = 'Chrome';
    else if (/Safari/.test(ua)) b = 'Safari';
    return `${b} — ${/Mobi/i.test(ua) ? 'Dispositivo móvel' : 'Computador'}`;
  }

  /* ── Profile form ───────────────────────────────────────── */
  async function initProfile() {
    try {
      const user = await api('GET', '/api/perfil');
      const set = (id, val) => { const el = document.getElementById(id); if (el && val != null) el.value = val; };
      set('cfgEmailDisplay', null); // handled below
      const emailEl = document.getElementById('cfgEmailDisplay');
      if (emailEl) emailEl.textContent = user.email || '—';
      const notifEmailEl = document.getElementById('cfgNotifEmail');
      if (notifEmailEl) notifEmailEl.textContent = user.email || 'seu e-mail';

      set('cfgPhone',        user.telefone);
      if (user.data_nascimento) {
        const el = document.getElementById('cfgBirthdate');
        if (el) el.value = user.data_nascimento.slice(0, 10);
      }
      set('cfgCep',          user.endereco_cep);
      set('cfgStreet',       user.endereco_logradouro);
      set('cfgNumber',       user.endereco_numero);
      set('cfgComplement',   user.endereco_complemento);
      set('cfgNeighborhood', user.endereco_bairro);
      set('cfgCity',         user.endereco_cidade);
      set('cfgState',        user.endereco_estado);

      // Load visibility from preferences
      try {
        const prefs = await api('GET', '/api/preferencias');
        const visEl = document.getElementById('cfgVisibility');
        if (visEl && prefs.visibilidade_perfil) visEl.value = prefs.visibilidade_perfil;
      } catch {}
    } catch (e) { Toast.error('Erro ao carregar perfil', e.message); }

    // Phone mask
    const phone = document.getElementById('cfgPhone');
    if (phone) {
      phone.addEventListener('input', () => {
        let v = phone.value.replace(/\D/g, '').slice(0, 11);
        if (v.length > 6) v = `(${v.slice(0,2)}) ${v.slice(2,7)}-${v.slice(7)}`;
        else if (v.length > 2) v = `(${v.slice(0,2)}) ${v.slice(2)}`;
        else if (v.length > 0) v = `(${v}`;
        phone.value = v;
      });
    }

    // CEP mask + auto-fill
    const cep = document.getElementById('cfgCep');
    if (cep) {
      cep.addEventListener('input', () => {
        let v = cep.value.replace(/\D/g, '');
        if (v.length > 5) v = v.slice(0,5) + '-' + v.slice(5,8);
        cep.value = v;
      });
      cep.addEventListener('blur', async () => {
        const raw = cep.value.replace(/\D/g, '');
        if (raw.length !== 8) return;
        const hint = document.getElementById('cfgCepHint');
        if (hint) hint.textContent = 'Buscando endereço…';
        try {
          const r = await fetch(`https://viacep.com.br/ws/${raw}/json/`);
          const d = await r.json();
          if (d.erro) { if (hint) hint.textContent = 'CEP não encontrado.'; return; }
          const s = (id, val) => { const el = document.getElementById(id); if (el) el.value = val || ''; };
          s('cfgStreet', d.logradouro); s('cfgNeighborhood', d.bairro);
          s('cfgCity', d.localidade); s('cfgState', d.uf);
          if (hint) hint.textContent = '';
          document.getElementById('cfgNumber')?.focus();
        } catch { if (hint) hint.textContent = ''; }
      });
    }

    // UF uppercase
    const state = document.getElementById('cfgState');
    if (state) state.addEventListener('input', () => { state.value = state.value.toUpperCase(); });

    // Submit
    const form   = document.getElementById('cfgProfileForm');
    const submit = document.getElementById('cfgProfileSubmit');
    if (!form) return;
    form.addEventListener('submit', async e => {
      e.preventDefault();
      setLoading(submit, true);
      try {
        const g = id => document.getElementById(id)?.value.trim() || null;
        await api('PUT', '/api/perfil', {
          telefone:              g('cfgPhone'),
          data_nascimento:       document.getElementById('cfgBirthdate')?.value || null,
          endereco_cep:          g('cfgCep'),
          endereco_logradouro:   g('cfgStreet'),
          endereco_numero:       g('cfgNumber'),
          endereco_complemento:  g('cfgComplement'),
          endereco_bairro:       g('cfgNeighborhood'),
          endereco_cidade:       g('cfgCity'),
          endereco_estado:       g('cfgState'),
        });
        Toast.success('Perfil atualizado!', 'Suas informações foram salvas com sucesso.');
      } catch (err) { Toast.error('Erro ao salvar', err.message); }
      finally { setLoading(submit, false); }
    });
  }

  /* ── Password form ──────────────────────────────────────── */
  function initPassword() {
    // Show/hide toggles
    document.querySelectorAll('.cfg-pw-toggle').forEach(btn => {
      btn.addEventListener('click', () => {
        const input = document.getElementById(btn.dataset.target);
        if (!input) return;
        const isText = input.type === 'text';
        input.type = isText ? 'password' : 'text';
        btn.setAttribute('aria-label', isText ? 'Mostrar senha' : 'Ocultar senha');
      });
    });

    // Strength meter
    const newPw = document.getElementById('cfgNewPw');
    const fill  = document.getElementById('cfgPwFill');
    const label = document.getElementById('cfgPwLabel');
    function strength(pw) {
      if (!pw) return { c:'', l:'' };
      let s = 0;
      if (pw.length >= 8) s++; if (pw.length >= 12) s++;
      if (/[A-Z]/.test(pw) && /[a-z]/.test(pw)) s++;
      if (/\d/.test(pw)) s++;
      if (/[^A-Za-z0-9]/.test(pw)) s++;
      return [null,{c:'weak',l:'Fraca'},{c:'fair',l:'Razoável'},{c:'good',l:'Boa'},{c:'strong',l:'Forte'},{c:'strong',l:'Forte'}][Math.min(s,4)] || {c:'',l:''};
    }
    if (newPw && fill && label) {
      newPw.addEventListener('input', () => {
        const {c, l} = strength(newPw.value);
        fill.className  = `cfg-pw-strength-fill ${c}`;
        label.className = `cfg-pw-strength-label ${c}`;
        label.textContent = l;
      });
    }

    // Confirm match
    const confirmPw  = document.getElementById('cfgConfirmPw');
    const matchError = document.getElementById('cfgPwMatchError');
    if (confirmPw && matchError) {
      confirmPw.addEventListener('blur', () => {
        if (confirmPw.value && newPw && confirmPw.value !== newPw.value) {
          matchError.style.display = 'block';
          confirmPw.classList.add('error');
          confirmPw.setAttribute('aria-invalid', 'true');
        }
      });
      confirmPw.addEventListener('input', () => {
        if (newPw && confirmPw.value === newPw.value) {
          matchError.style.display = 'none';
          confirmPw.classList.remove('error');
          confirmPw.removeAttribute('aria-invalid');
        }
      });
    }

    const form   = document.getElementById('cfgPasswordForm');
    const submit = document.getElementById('cfgPwSubmit');
    const currPw = document.getElementById('cfgCurrentPw');
    if (!form) return;

    function fieldErr(input, msg) {
      input.classList.add('error');
      input.setAttribute('aria-invalid', 'true');
      let hint = input.closest('.cfg-form-group')?.querySelector('.cfg-hint.error-text');
      if (!hint) {
        hint = Object.assign(document.createElement('p'), { className:'cfg-hint error-text', role:'alert' });
        input.closest('.cfg-form-group')?.appendChild(hint);
      }
      hint.textContent = msg;
      hint.style.display = 'block';
      input.focus();
    }
    function clearErr(input) {
      input.classList.remove('error');
      input.removeAttribute('aria-invalid');
      input.closest('.cfg-form-group')?.querySelector('.cfg-hint.error-text')?.remove();
    }

    form.addEventListener('submit', async e => {
      e.preventDefault();
      [currPw, newPw, confirmPw].forEach(clearErr);
      const senhaAtual = currPw?.value;
      const novaSenha  = newPw?.value;
      const confirmar  = confirmPw?.value;
      if (!senhaAtual) { fieldErr(currPw, 'Informe sua senha atual.'); return; }
      if (!novaSenha || novaSenha.length < 8) { fieldErr(newPw, 'A nova senha deve ter pelo menos 8 caracteres.'); return; }
      if (novaSenha !== confirmar) { fieldErr(confirmPw, 'As senhas não coincidem.'); return; }
      setLoading(submit, true);
      try {
        await api('PUT', '/api/senha', { senhaAtual, novaSenha });
        Toast.success('Senha alterada!', 'Use a nova senha no próximo login.');
        form.reset();
        if (fill)  fill.className  = 'cfg-pw-strength-fill';
        if (label) { label.className = 'cfg-pw-strength-label'; label.textContent = ''; }
      } catch (err) {
        if (/atual|incorreta/i.test(err.message)) fieldErr(currPw, err.message);
        else Toast.error('Erro ao alterar senha', err.message);
      } finally { setLoading(submit, false); }
    });
  }

  /* ── Sessions ──────────────────────────────────────────── */
  function initSessions() {
    const revokeBtn = document.getElementById('cfgRevokeAllBtn');
    if (revokeBtn) {
      revokeBtn.addEventListener('click', () => {
        Toast.info('Sessões', 'Funcionalidade de múltiplas sessões em breve.');
      });
    }
  }

  /* ── Notifications ─────────────────────────────────────── */
  async function initNotif() {
    try {
      const prefs = await api('GET', '/api/preferencias');
      const map = {
        email_promocoes:            'notifEmailPromo',
        email_novidades_passeios:   'notifEmailNovidades',
        email_lembretes_reservas:   'notifEmailLembretes',
        email_solicitacao_avaliacao:'notifEmailAval',
        email_newsletter:           'notifEmailNewsletter',
      };
      Object.entries(map).forEach(([k, id]) => {
        const el = document.getElementById(id);
        if (el && k in prefs) el.checked = prefs[k];
      });
    } catch {}

    const form   = document.getElementById('cfgNotifForm');
    const submit = document.getElementById('cfgNotifSubmit');
    if (!form) return;
    form.addEventListener('submit', async e => {
      e.preventDefault();
      setLoading(submit, true);
      try {
        const g = id => document.getElementById(id)?.checked ?? false;
        await api('PUT', '/api/preferencias', {
          email_promocoes:            g('notifEmailPromo'),
          email_novidades_passeios:   g('notifEmailNovidades'),
          email_lembretes_reservas:   g('notifEmailLembretes'),
          email_solicitacao_avaliacao:g('notifEmailAval'),
          email_newsletter:           g('notifEmailNewsletter'),
          push_alertas_reservas:      false,
          push_mensagens_guias:       false,
        });
        Toast.success('Preferências salvas!', 'Suas notificações foram atualizadas.');
      } catch (err) { Toast.error('Erro ao salvar', err.message); }
      finally { setLoading(submit, false); }
    });
  }

  /* ── Privacy ───────────────────────────────────────────── */
  function initPrivacy() {
    // Visibility
    const visBtn = document.getElementById('cfgVisibilityBtn');
    if (visBtn) {
      visBtn.addEventListener('click', async () => {
        const val = document.getElementById('cfgVisibility')?.value;
        setLoading(visBtn, true);
        try {
          const current = await api('GET', '/api/preferencias');
          await api('PUT', '/api/preferencias', { ...current, visibilidade_perfil: val });
          Toast.success('Visibilidade salva!', `Perfil definido como "${val}".`);
        } catch (err) { Toast.error('Erro ao salvar', err.message); }
        finally { setLoading(visBtn, false); }
      });
    }

    // Export data — real API call
    const exportBtn = document.getElementById('cfgExportDataBtn');
    if (exportBtn) {
      exportBtn.addEventListener('click', async () => {
        setLoading(exportBtn, true);
        try {
          const token = localStorage.getItem('passeios-da-serra-token');
          const res = await fetch('/api/dados/exportar', {
            headers: { Authorization: `Bearer ${token}` }
          });
          if (!res.ok) throw new Error(`Erro ${res.status}`);
          const data = await res.json();
          // Trigger download
          const blob = new Blob([JSON.stringify(data, null, 2)], { type: 'application/json' });
          const url  = URL.createObjectURL(blob);
          const a    = Object.assign(document.createElement('a'), {
            href: url,
            download: `passeios-dados-${new Date().toISOString().slice(0,10)}.json`
          });
          document.body.appendChild(a); a.click(); a.remove();
          URL.revokeObjectURL(url);
          Toast.success('Download iniciado!', 'Seus dados foram exportados com sucesso.');
        } catch (err) { Toast.error('Erro ao exportar', err.message); }
        finally { setLoading(exportBtn, false); }
      });
    }

    // Delete account
    const deleteBtn  = document.getElementById('cfgDeleteAccountBtn');
    const modal      = document.getElementById('deleteModal');
    const cancelBtn  = document.getElementById('deleteModalCancel');
    const confirmBtn = document.getElementById('deleteModalConfirm');

    if (deleteBtn && modal) {
      const openModal  = () => { modal.classList.add('open'); cancelBtn?.focus(); };
      const closeModal = () => { modal.classList.remove('open'); deleteBtn.focus(); };

      deleteBtn.addEventListener('click', openModal);
      cancelBtn?.addEventListener('click', closeModal);
      modal.addEventListener('click', e => { if (e.target === modal) closeModal(); });
      modal.addEventListener('keydown', e => { if (e.key === 'Escape') closeModal(); });

      confirmBtn?.addEventListener('click', async () => {
        setLoading(confirmBtn, true);
        try {
          await api('DELETE', '/api/conta');
          modal.classList.remove('open');
          Toast.warning('Conta excluída', 'Redirecionando…');
          setTimeout(() => {
            localStorage.removeItem('passeios-da-serra-token');
            localStorage.removeItem('passeios-da-serra-current-user');
            window.location.href = 'index.html';
          }, 2000);
        } catch (err) {
          Toast.error('Erro ao excluir conta', err.message);
          setLoading(confirmBtn, false);
        }
      });
    }
  }

  /* ── Accessibility ─────────────────────────────────────── */
  function initA11y() {
    const KEY = 'passeios-a11y';
    const stored = JSON.parse(localStorage.getItem(KEY) || '{}');

    // Restore form state
    document.querySelectorAll('input[name="fontSize"]').forEach(r => {
      r.checked = r.value === (stored.fontSize || 'normal');
    });
    const hcEl = document.getElementById('cfgHighContrast');
    const rmEl = document.getElementById('cfgReduceMotion');
    if (hcEl) hcEl.checked = !!stored.highContrast;
    if (rmEl) rmEl.checked = !!stored.reduceMotion;

    // Live preview on toggle
    function applyNow(prefs) {
      const h = document.documentElement;
      h.classList.remove('a11y-font-medium', 'a11y-font-large');
      if (prefs.fontSize === 'medium') h.classList.add('a11y-font-medium');
      else if (prefs.fontSize === 'large') h.classList.add('a11y-font-large');
      h.classList.toggle('a11y-high-contrast', !!prefs.highContrast);
      h.classList.toggle('a11y-reduce-motion', !!prefs.reduceMotion);
    }

    if (hcEl) hcEl.addEventListener('change', () => applyNow(currentValues()));
    if (rmEl) rmEl.addEventListener('change', () => applyNow(currentValues()));
    document.querySelectorAll('input[name="fontSize"]').forEach(r => {
      r.addEventListener('change', () => applyNow(currentValues()));
    });

    function currentValues() {
      return {
        fontSize:     document.querySelector('input[name="fontSize"]:checked')?.value || 'normal',
        highContrast: hcEl?.checked ?? false,
        reduceMotion: rmEl?.checked ?? false,
      };
    }

    const form   = document.getElementById('cfgA11yForm');
    const submit = document.getElementById('cfgA11ySubmit');
    if (!form) return;

    form.addEventListener('submit', e => {
      e.preventDefault();
      const prefs = currentValues();
      localStorage.setItem(KEY, JSON.stringify(prefs));
      applyNow(prefs);
      Toast.success('Preferências salvas!', 'Aplicadas em todas as páginas do site.');
    });

    const resetBtn = document.getElementById('cfgA11yReset');
    if (resetBtn) {
      resetBtn.addEventListener('click', () => {
        localStorage.removeItem(KEY);
        const empty = {};
        applyNow(empty);
        document.querySelectorAll('input[name="fontSize"]').forEach(r => { r.checked = r.value === 'normal'; });
        if (hcEl) hcEl.checked = false;
        if (rmEl) rmEl.checked = false;
        Toast.info('Padrões restaurados', 'Preferências de acessibilidade redefinidas.');
      });
    }
  }

  /* ── Auth guard ────────────────────────────────────────── */
  function requireAuth() {
    if (!localStorage.getItem('passeios-da-serra-token')) {
      window.location.href = 'login.html?redirect=configuracoes.html';
      return false;
    }
    return true;
  }

  /* ── Init ──────────────────────────────────────────────── */
  document.addEventListener('DOMContentLoaded', () => {
    if (!requireAuth()) return;
    Toast.init();
    initTabs();
    loadUser();
    initProfile();
    initPassword();
    initSessions();
    initNotif();
    initPrivacy();
    initA11y();
  });
})();
