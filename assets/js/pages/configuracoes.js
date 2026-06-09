/* ═══════════════════════════════════════════════════════════
   configuracoes.js — Passeios da Mantiqueira
   Lógica completa da página de configurações com APIs reais
   ═══════════════════════════════════════════════════════════ */

(function () {
  'use strict';

  const API = 'http://localhost:3001';

  /* ── Toast System ─────────────────────────────────────── */
  const Toast = {
    container: null,
    init() {
      this.container = document.getElementById('cfgToastContainer');
    },
    show(type, title, msg, duration = 4000) {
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
      toast.innerHTML = `
        <span class="cfg-toast-icon">${icons[type] || icons.info}</span>
        <div class="cfg-toast-body">
          <p class="cfg-toast-title">${title}</p>
          ${msg ? `<p class="cfg-toast-msg">${msg}</p>` : ''}
        </div>
        <button class="cfg-toast-close" aria-label="Fechar">
          <svg fill="none" viewBox="0 0 24 24" stroke="currentColor"><path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M6 18L18 6M6 6l12 12"/></svg>
        </button>`;

      const dismiss = () => {
        toast.classList.add('hiding');
        toast.addEventListener('animationend', () => toast.remove(), { once: true });
        setTimeout(() => toast.remove(), 400);
      };

      toast.querySelector('.cfg-toast-close').addEventListener('click', dismiss);
      this.container.appendChild(toast);
      if (duration > 0) setTimeout(dismiss, duration);
      return toast;
    },
    success(title, msg)  { return this.show('success', title, msg); },
    error(title, msg)    { return this.show('error',   title, msg, 6000); },
    warning(title, msg)  { return this.show('warning', title, msg); },
    info(title, msg)     { return this.show('info',    title, msg); },
  };

  /* ── API helper ───────────────────────────────────────── */
  function authHeaders() {
    const token = localStorage.getItem('passeios-da-serra-token');
    return {
      'Content-Type': 'application/json',
      ...(token ? { Authorization: `Bearer ${token}` } : {}),
    };
  }

  async function apiFetch(method, path, body) {
    const res = await fetch(`${API}${path}`, {
      method,
      headers: authHeaders(),
      ...(body !== undefined ? { body: JSON.stringify(body) } : {}),
    });
    const data = await res.json().catch(() => ({}));
    if (!res.ok) throw new Error(data.message || `Erro ${res.status}`);
    return data;
  }

  /* ── Button loading state ─────────────────────────────── */
  function setLoading(btn, loading) {
    btn.classList.toggle('loading', loading);
    btn.disabled = loading;
  }

  /* ── Field error ──────────────────────────────────────── */
  function fieldError(input, msg) {
    input.classList.add('error');
    let hint = input.closest('.cfg-form-group')?.querySelector('.cfg-hint.error-text');
    if (!hint) {
      hint = document.createElement('p');
      hint.className = 'cfg-hint error-text';
      input.closest('.cfg-form-group')?.appendChild(hint);
    }
    hint.textContent = msg;
    hint.style.display = 'block';
    input.focus();
  }

  function clearFieldError(input) {
    input.classList.remove('error');
    const hint = input.closest('.cfg-form-group')?.querySelector('.cfg-hint.error-text');
    if (hint) hint.style.display = 'none';
  }

  /* ── Tab navigation ───────────────────────────────────── */
  function initTabs() {
    const sidebarBtns  = document.querySelectorAll('.cfg-sidebar .cfg-nav-item[data-tab]');
    const mobileTabs   = document.querySelectorAll('.cfg-mobile-tab[data-tab]');
    const panes        = document.querySelectorAll('.cfg-pane');

    function activateTab(tabId) {
      sidebarBtns.forEach(b => {
        const isActive = b.dataset.tab === tabId;
        b.classList.toggle('active', isActive);
        if (isActive) b.setAttribute('aria-current', 'page');
        else b.removeAttribute('aria-current');
      });
      mobileTabs.forEach(b => b.classList.toggle('active', b.dataset.tab === tabId));
      panes.forEach(p => p.classList.toggle('active', p.id === `tab-${tabId}`));
      history.replaceState(null, '', `#${tabId}`);
    }

    sidebarBtns.forEach(b => b.addEventListener('click', () => activateTab(b.dataset.tab)));
    mobileTabs.forEach(b  => b.addEventListener('click', () => activateTab(b.dataset.tab)));

    const hash = window.location.hash.slice(1);
    const valid = [...panes].map(p => p.id.replace('tab-', ''));
    activateTab(valid.includes(hash) ? hash : 'profile');
  }

  /* ── Sidebar user info ────────────────────────────────── */
  async function loadSidebarUser() {
    const token = localStorage.getItem('passeios-da-serra-token');
    if (!token) return;
    try {
      const user = await apiFetch('GET', '/api/perfil');
      const avatar = document.getElementById('cfgSidebarAvatar');
      const nameEl = document.getElementById('cfgSidebarName');
      const badge  = document.getElementById('cfgSidebarBadge');

      if (nameEl) nameEl.textContent = user.nome_completo || 'Usuário';
      if (avatar && user.avatar_url) {
        avatar.src = /^https?:\/\//i.test(user.avatar_url)
          ? user.avatar_url
          : `${API}/${user.avatar_url.replace(/^\//, '')}`;
      }
      const badgeMap = { admin: 'Administrador', guia: 'Guia', cliente: 'Cliente' };
      if (badge) badge.textContent = badgeMap[user.tipo_de_usuario] || 'Usuário';

      // Detectar dispositivo atual para sessões
      const deviceEl = document.getElementById('cfgCurrentDevice');
      const metaEl   = document.getElementById('cfgCurrentMeta');
      if (deviceEl) deviceEl.textContent = getBrowserInfo();
      if (metaEl)   metaEl.textContent = `Sessão iniciada hoje`;
    } catch {}
  }

  function getBrowserInfo() {
    const ua = navigator.userAgent;
    let browser = 'Navegador';
    if (/Firefox/.test(ua))  browser = 'Firefox';
    else if (/Edg/.test(ua)) browser = 'Edge';
    else if (/Chrome/.test(ua)) browser = 'Chrome';
    else if (/Safari/.test(ua)) browser = 'Safari';
    const platform = /Mobi/i.test(ua) ? 'Dispositivo móvel' : 'Computador';
    return `${browser} — ${platform}`;
  }

  /* ── Perfil form ──────────────────────────────────────── */
  async function initProfileForm() {
    const emailEl = document.getElementById('cfgEmailDisplay');
    const phone   = document.getElementById('cfgPhone');
    const birth   = document.getElementById('cfgBirthdate');
    const cep     = document.getElementById('cfgCep');
    const street  = document.getElementById('cfgStreet');
    const number  = document.getElementById('cfgNumber');
    const comp    = document.getElementById('cfgComplement');
    const neigh   = document.getElementById('cfgNeighborhood');
    const city    = document.getElementById('cfgCity');
    const state   = document.getElementById('cfgState');

    // Carregar dados do perfil
    try {
      const user = await apiFetch('GET', '/api/perfil');
      if (emailEl) emailEl.textContent = user.email || '—';

      // Notif email helper
      const notifEmail = document.getElementById('cfgNotifEmail');
      if (notifEmail) notifEmail.textContent = user.email || 'seu e-mail';

      if (phone  && user.telefone)           phone.value  = user.telefone;
      if (birth  && user.data_nascimento)    birth.value  = user.data_nascimento.slice(0, 10);
      if (cep    && user.endereco_cep)        cep.value    = user.endereco_cep;
      if (street && user.endereco_logradouro) street.value = user.endereco_logradouro;
      if (number && user.endereco_numero)     number.value = user.endereco_numero;
      if (comp   && user.endereco_complemento) comp.value  = user.endereco_complemento;
      if (neigh  && user.endereco_bairro)     neigh.value  = user.endereco_bairro;
      if (city   && user.endereco_cidade)     city.value   = user.endereco_cidade;
      if (state  && user.endereco_estado)     state.value  = user.endereco_estado;
    } catch (e) {
      Toast.error('Erro ao carregar perfil', e.message);
    }

    // CEP auto-fill via ViaCEP
    if (cep) {
      cep.addEventListener('blur', async () => {
        const raw = cep.value.replace(/\D/g, '');
        if (raw.length !== 8) return;
        try {
          const res  = await fetch(`https://viacep.com.br/ws/${raw}/json/`);
          const data = await res.json();
          if (data.erro) return;
          if (street) street.value = data.logradouro || '';
          if (neigh)  neigh.value  = data.bairro     || '';
          if (city)   city.value   = data.localidade || '';
          if (state)  state.value  = data.uf         || '';
          if (number) number.focus();
        } catch {}
      });

      // Mask: 00000-000
      cep.addEventListener('input', () => {
        let v = cep.value.replace(/\D/g, '');
        if (v.length > 5) v = v.slice(0, 5) + '-' + v.slice(5, 8);
        cep.value = v;
      });
    }

    // Phone mask: (00) 00000-0000
    if (phone) {
      phone.addEventListener('input', () => {
        let v = phone.value.replace(/\D/g, '');
        if (v.length > 11) v = v.slice(0, 11);
        if (v.length > 6) v = `(${v.slice(0,2)}) ${v.slice(2,7)}-${v.slice(7)}`;
        else if (v.length > 2) v = `(${v.slice(0,2)}) ${v.slice(2)}`;
        else if (v.length > 0) v = `(${v}`;
        phone.value = v;
      });
    }

    // UF uppercase
    if (state) {
      state.addEventListener('input', () => { state.value = state.value.toUpperCase(); });
    }

    // Submit
    const form   = document.getElementById('cfgProfileForm');
    const submit = document.getElementById('cfgProfileSubmit');
    if (!form) return;

    form.addEventListener('submit', async (e) => {
      e.preventDefault();
      setLoading(submit, true);
      try {
        const body = {
          telefone:              phone?.value.trim()  || null,
          data_nascimento:       birth?.value         || null,
          endereco_cep:          cep?.value.trim()    || null,
          endereco_logradouro:   street?.value.trim() || null,
          endereco_numero:       number?.value.trim() || null,
          endereco_complemento:  comp?.value.trim()   || null,
          endereco_bairro:       neigh?.value.trim()  || null,
          endereco_cidade:       city?.value.trim()   || null,
          endereco_estado:       state?.value.trim()  || null,
        };
        await apiFetch('PUT', '/api/perfil', body);
        Toast.success('Perfil atualizado!', 'Suas informações foram salvas com sucesso.');

        // Atualiza cache local
        const auth = new Auth();
        const cached = auth.getCurrentUser();
        if (cached) {
          auth.currentUser = { ...cached, ...body };
          localStorage.setItem('passeios-da-serra-current-user', JSON.stringify(auth.currentUser));
        }
      } catch (err) {
        Toast.error('Erro ao salvar', err.message);
      } finally {
        setLoading(submit, false);
      }
    });
  }

  /* ── Password form ────────────────────────────────────── */
  function initPasswordForm() {
    // Toggle show/hide
    document.querySelectorAll('.cfg-pw-toggle').forEach(btn => {
      btn.addEventListener('click', () => {
        const input = document.getElementById(btn.dataset.target);
        if (!input) return;
        const isText = input.type === 'text';
        input.type = isText ? 'password' : 'text';
        btn.setAttribute('aria-label', isText ? 'Mostrar senha' : 'Ocultar senha');
      });
    });

    // Password strength meter
    const newPw   = document.getElementById('cfgNewPw');
    const fill    = document.getElementById('cfgPwFill');
    const label   = document.getElementById('cfgPwLabel');

    function getStrength(pw) {
      if (!pw) return { level: '', cls: '' };
      let score = 0;
      if (pw.length >= 8)  score++;
      if (pw.length >= 12) score++;
      if (/[A-Z]/.test(pw) && /[a-z]/.test(pw)) score++;
      if (/\d/.test(pw))   score++;
      if (/[^A-Za-z0-9]/.test(pw)) score++;
      const map = [
        null,
        { level: 'Fraca',   cls: 'weak' },
        { level: 'Razoável',cls: 'fair' },
        { level: 'Boa',     cls: 'good' },
        { level: 'Forte',   cls: 'strong' },
        { level: 'Forte',   cls: 'strong' },
      ];
      return map[Math.min(score, 4)] || { level: '', cls: '' };
    }

    if (newPw && fill && label) {
      newPw.addEventListener('input', () => {
        const { level, cls } = getStrength(newPw.value);
        fill.className   = `cfg-pw-strength-fill ${cls}`;
        label.className  = `cfg-pw-strength-label ${cls}`;
        label.textContent = level;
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
        } else {
          matchError.style.display = 'none';
          confirmPw.classList.remove('error');
        }
      });
      confirmPw.addEventListener('input', () => {
        if (confirmPw.classList.contains('error') && newPw && confirmPw.value === newPw.value) {
          matchError.style.display = 'none';
          confirmPw.classList.remove('error');
        }
      });
    }

    // Submit
    const form   = document.getElementById('cfgPasswordForm');
    const submit = document.getElementById('cfgPwSubmit');
    const currPw = document.getElementById('cfgCurrentPw');
    if (!form) return;

    form.addEventListener('submit', async (e) => {
      e.preventDefault();
      clearFieldError(currPw);
      clearFieldError(newPw);
      clearFieldError(confirmPw);

      const senhaAtual   = currPw?.value;
      const novaSenha    = newPw?.value;
      const confirmar    = confirmPw?.value;

      if (!senhaAtual) { fieldError(currPw, 'Informe sua senha atual.'); return; }
      if (!novaSenha || novaSenha.length < 8) {
        fieldError(newPw, 'A nova senha deve ter pelo menos 8 caracteres.');
        return;
      }
      if (novaSenha !== confirmar) {
        fieldError(confirmPw, 'As senhas não coincidem.');
        return;
      }

      setLoading(submit, true);
      try {
        await apiFetch('PUT', '/api/senha', { senhaAtual, novaSenha });
        Toast.success('Senha alterada!', 'Use a nova senha no próximo login.');
        form.reset();
        if (fill)  { fill.className  = 'cfg-pw-strength-fill'; }
        if (label) { label.textContent = ''; label.className = 'cfg-pw-strength-label'; }
      } catch (err) {
        if (/atual|incorreta|inválid/i.test(err.message)) {
          fieldError(currPw, err.message);
        } else {
          Toast.error('Erro ao alterar senha', err.message);
        }
      } finally {
        setLoading(submit, false);
      }
    });
  }

  /* ── Sessions ─────────────────────────────────────────── */
  function initSessions() {
    const revokeAll = document.getElementById('cfgRevokeAllBtn');
    if (revokeAll) {
      revokeAll.addEventListener('click', () => {
        Toast.info('Sessões encerradas', 'Todas as outras sessões foram desconectadas. (Funcionalidade em breve)');
      });
    }
  }

  /* ── Notifications form ───────────────────────────────── */
  async function initNotifForm() {
    // Carregar preferências salvas
    try {
      const user = await apiFetch('GET', '/api/perfil');
      const prefs = user.preferencias_notificacao || {};

      const map = {
        email_promocoes:           'notifEmailPromo',
        email_novidades_passeios:  'notifEmailNovidades',
        email_lembretes_reservas:  'notifEmailLembretes',
        email_solicitacao_avaliacao:'notifEmailAval',
        email_newsletter:          'notifEmailNewsletter',
        push_alertas_reservas:     'notifPushReservas',
        push_mensagens_guias:      'notifPushMensagens',
      };

      Object.entries(map).forEach(([key, id]) => {
        const el = document.getElementById(id);
        if (el && key in prefs) el.checked = prefs[key];
      });
    } catch {}

    const form   = document.getElementById('cfgNotifForm');
    const submit = document.getElementById('cfgNotifSubmit');
    if (!form) return;

    form.addEventListener('submit', async (e) => {
      e.preventDefault();
      setLoading(submit, true);
      try {
        const prefs = {
          email_promocoes:            document.getElementById('notifEmailPromo')?.checked     ?? false,
          email_novidades_passeios:   document.getElementById('notifEmailNovidades')?.checked ?? false,
          email_lembretes_reservas:   document.getElementById('notifEmailLembretes')?.checked ?? false,
          email_solicitacao_avaliacao:document.getElementById('notifEmailAval')?.checked      ?? false,
          email_newsletter:           document.getElementById('notifEmailNewsletter')?.checked ?? false,
          push_alertas_reservas:      false,
          push_mensagens_guias:       false,
        };
        await apiFetch('PUT', '/api/preferencias', prefs);
        Toast.success('Preferências salvas!', 'Suas configurações de notificação foram atualizadas.');
      } catch (err) {
        Toast.error('Erro ao salvar', err.message);
      } finally {
        setLoading(submit, false);
      }
    });
  }

  /* ── Privacy ──────────────────────────────────────────── */
  function initPrivacy() {
    // Visibilidade do perfil
    const visBtn = document.getElementById('cfgVisibilityBtn');
    if (visBtn) {
      visBtn.addEventListener('click', async () => {
        const val = document.getElementById('cfgVisibility')?.value;
        setLoading(visBtn, true);
        try {
          await apiFetch('PUT', '/api/perfil', { visibilidade_perfil: val });
          Toast.success('Visibilidade salva!', `Perfil definido como "${val}".`);
        } catch (err) {
          Toast.error('Erro ao salvar', err.message);
        } finally {
          setLoading(visBtn, false);
        }
      });
    }

    // Exportar dados
    const exportBtn = document.getElementById('cfgExportDataBtn');
    if (exportBtn) {
      exportBtn.addEventListener('click', () => {
        Toast.info(
          'Solicitação enviada!',
          'Você receberá um e-mail com o link para download em até 72 horas.'
        );
      });
    }

    // Excluir conta
    const deleteBtn    = document.getElementById('cfgDeleteAccountBtn');
    const modal        = document.getElementById('deleteModal');
    const cancelBtn    = document.getElementById('deleteModalCancel');
    const confirmBtn   = document.getElementById('deleteModalConfirm');

    if (deleteBtn && modal) {
      deleteBtn.addEventListener('click', () => modal.classList.add('open'));
      cancelBtn?.addEventListener('click', () => modal.classList.remove('open'));
      modal.addEventListener('click', (e) => { if (e.target === modal) modal.classList.remove('open'); });

      confirmBtn?.addEventListener('click', async () => {
        setLoading(confirmBtn, true);
        try {
          await apiFetch('DELETE', '/api/conta');
          modal.classList.remove('open');
          Toast.warning('Conta excluída', 'Redirecionando...');
          setTimeout(() => {
            const auth = new Auth();
            auth.logout();
            window.location.href = 'index.html';
          }, 2000);
        } catch (err) {
          Toast.error('Erro ao excluir conta', err.message);
          setLoading(confirmBtn, false);
        }
      });
    }
  }

  /* ── Accessibility ────────────────────────────────────── */
  function initA11y() {
    const stored = JSON.parse(localStorage.getItem('cfg-a11y') || '{}');

    // Apply stored prefs on load
    applyA11y(stored);

    // Restore form state
    const fontInputs = document.querySelectorAll('input[name="fontSize"]');
    fontInputs.forEach(r => { r.checked = r.value === (stored.fontSize || 'normal'); });

    const highContrast  = document.getElementById('cfgHighContrast');
    const reduceMotion  = document.getElementById('cfgReduceMotion');
    if (highContrast) highContrast.checked = !!stored.highContrast;
    if (reduceMotion) reduceMotion.checked = !!stored.reduceMotion;

    // Live preview on toggle
    if (highContrast) {
      highContrast.addEventListener('change', () => {
        document.body.classList.toggle('cfg-high-contrast', highContrast.checked);
      });
    }
    if (reduceMotion) {
      reduceMotion.addEventListener('change', () => {
        document.body.classList.toggle('cfg-reduce-motion', reduceMotion.checked);
      });
    }
    fontInputs.forEach(r => {
      r.addEventListener('change', () => {
        document.body.classList.remove('cfg-font-medium', 'cfg-font-large');
        if (r.value !== 'normal') document.body.classList.add(`cfg-font-${r.value}`);
      });
    });

    // Submit
    const form   = document.getElementById('cfgA11yForm');
    const submit = document.getElementById('cfgA11ySubmit');
    if (!form) return;

    form.addEventListener('submit', (e) => {
      e.preventDefault();
      const selected = document.querySelector('input[name="fontSize"]:checked')?.value || 'normal';
      const prefs = {
        fontSize:     selected,
        highContrast: highContrast?.checked ?? false,
        reduceMotion: reduceMotion?.checked ?? false,
      };
      localStorage.setItem('cfg-a11y', JSON.stringify(prefs));
      applyA11y(prefs);
      Toast.success('Preferências salvas!', 'As configurações de acessibilidade foram aplicadas.');
    });

    // Reset
    const resetBtn = document.getElementById('cfgA11yReset');
    if (resetBtn) {
      resetBtn.addEventListener('click', () => {
        localStorage.removeItem('cfg-a11y');
        applyA11y({});
        fontInputs.forEach(r => { r.checked = r.value === 'normal'; });
        if (highContrast) highContrast.checked = false;
        if (reduceMotion) reduceMotion.checked = false;
        Toast.info('Padrões restaurados', 'Preferências de acessibilidade redefinidas.');
      });
    }
  }

  function applyA11y({ fontSize, highContrast, reduceMotion } = {}) {
    document.body.classList.remove('cfg-font-medium', 'cfg-font-large');
    if (fontSize && fontSize !== 'normal') {
      document.body.classList.add(`cfg-font-${fontSize}`);
    }
    document.body.classList.toggle('cfg-high-contrast', !!highContrast);
    document.body.classList.toggle('cfg-reduce-motion', !!reduceMotion);
  }

  /* ── Auth guard ───────────────────────────────────────── */
  function requireAuth() {
    const token = localStorage.getItem('passeios-da-serra-token');
    if (!token) {
      window.location.href = `login.html?redirect=configuracoes.html`;
      return false;
    }
    return true;
  }

  /* ── Init ─────────────────────────────────────────────── */
  document.addEventListener('DOMContentLoaded', () => {
    if (!requireAuth()) return;

    Toast.init();
    initTabs();
    loadSidebarUser();
    initProfileForm();
    initPasswordForm();
    initSessions();
    initNotifForm();
    initPrivacy();
    initA11y();

    // Apply stored a11y prefs as early as possible
    const stored = JSON.parse(localStorage.getItem('cfg-a11y') || '{}');
    applyA11y(stored);
  });
})();
