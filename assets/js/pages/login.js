'use strict';

document.addEventListener('DOMContentLoaded', function () {
  const auth = typeof Auth !== 'undefined' ? new Auth() : null;
  const urlParams = new URLSearchParams(window.location.search);
  let pendingVerifyEmail = '';

  // ── Redirect se já logado ──────────────────────────────────────
  if (auth && auth.isAuthenticated()) {
    const redirect = urlParams.get('redirect') || 'index.html';
    window.location.replace(redirect);
    return;
  }

  // ── URL param ?tab=register ────────────────────────────────────
  if (urlParams.get('tab') === 'register') switchTab('register');

  // ── URL param ?verified= (callback de verificação de email) ───
  const verifiedParam = urlParams.get('verified');
  if (verifiedParam === '1') {
    showStatus('lvLoginStatus', 'E-mail verificado com sucesso! Agora você pode entrar.', 'success');
  } else if (verifiedParam === 'expired') {
    showStatus('lvLoginStatus', 'O link de verificação expirou. Crie uma nova conta ou solicite um novo link.', 'error');
  } else if (verifiedParam === 'error') {
    showStatus('lvLoginStatus', 'Link de verificação inválido. Tente novamente.', 'error');
  }

  // ── Mensagem de sessão anterior ────────────────────────────────
  const sessionMsg = sessionStorage.getItem('form-status-message');
  if (sessionMsg) {
    showStatus('lvLoginStatus', sessionMsg, 'success');
    sessionStorage.removeItem('form-status-message');
  }

  // ── Tab switching ──────────────────────────────────────────────
  document.querySelectorAll('.lv-tab').forEach(btn => {
    btn.addEventListener('click', () => switchTab(btn.dataset.panel));
  });

  function switchTab(panel) {
    const tabs        = document.getElementById('lvTabs');
    const imgLogin    = document.getElementById('lvImgLogin');
    const imgRegister = document.getElementById('lvImgRegister');
    const textLogin   = document.getElementById('lvPhotoLogin');
    const textReg     = document.getElementById('lvPhotoRegister');

    if (tabs) tabs.dataset.active = panel;
    document.querySelectorAll('.lv-tab').forEach(t => {
      const active = t.dataset.panel === panel;
      t.classList.toggle('active', active);
      t.setAttribute('aria-selected', String(active));
    });

    document.getElementById('lvPanelLogin')?.classList.toggle('active',    panel === 'login');
    document.getElementById('lvPanelRegister')?.classList.toggle('active', panel === 'register');

    if (panel === 'register') {
      imgLogin?.classList.replace('active',   'inactive');
      imgRegister?.classList.replace('inactive', 'active');
      textLogin?.classList.add('hidden');
      textReg?.classList.remove('hidden');
    } else {
      imgLogin?.classList.replace('inactive', 'active');
      imgRegister?.classList.replace('active',  'inactive');
      textLogin?.classList.remove('hidden');
      textReg?.classList.add('hidden');
    }

    setTimeout(() => {
      const target = panel === 'login' ? 'lvPanelLogin' : 'lvPanelRegister';
      document.getElementById(target)?.querySelector('.lv-input')?.focus();
    }, 300);
  }

  // ── Password visibility toggle ─────────────────────────────────
  document.querySelectorAll('.lv-pw-toggle').forEach(btn => {
    btn.addEventListener('click', function () {
      const input = this.closest('.lv-pw-wrap')?.querySelector('.lv-input');
      if (!input) return;
      const show = input.type === 'password';
      input.type = show ? 'text' : 'password';
      this.querySelector('i').className = show ? 'fas fa-eye-slash' : 'fas fa-eye';
      this.setAttribute('aria-label', show ? 'Ocultar senha' : 'Mostrar senha');
    });
  });

  // ── Password strength ──────────────────────────────────────────
  document.getElementById('register-password')?.addEventListener('input', function () {
    const v    = this.value;
    const wrap = document.getElementById('lvStrength');
    const fill = document.getElementById('lvStrengthFill');
    const txt  = document.getElementById('lvStrengthText');
    if (!wrap || !fill || !txt) return;

    if (!v) { wrap.style.display = 'none'; return; }
    wrap.style.display = 'block';

    const types = [/[A-Z]/, /[a-z]/, /\d/, /[^A-Za-z0-9]/].filter(r => r.test(v)).length;
    let level = 0;
    if (v.length >= 4)                  level = 1;
    if (v.length >= 6  && types >= 2)   level = 2;
    if (v.length >= 8  && types >= 3)   level = 3;
    if (v.length >= 10 && types === 4)  level = 4;

    const cfg = [
      { w: '0',    c: '#e5e7e0', t: '' },
      { w: '25%',  c: '#ef4444', t: 'Muito fraca' },
      { w: '50%',  c: '#f59e0b', t: 'Fraca' },
      { w: '75%',  c: '#84cc16', t: 'Boa' },
      { w: '100%', c: '#22c55e', t: 'Forte' },
    ];
    fill.style.width      = cfg[level].w;
    fill.style.background = cfg[level].c;
    txt.textContent       = cfg[level].t;
    txt.style.color       = cfg[level].c;
  });

  // ── Blur-based inline validation ──────────────────────────────
  const blurRules = [
    ['login-email',               'lvLoginEmailErr',   v => isEmail(v)],
    ['login-password',            'lvLoginPwErr',       v => v.length > 0],
    ['register-name',             'lvRegNameErr',       v => v.trim().length >= 2],
    ['register-email',            'lvRegEmailErr',      v => isEmail(v)],
    ['register-password',         'lvRegPwErr',         v => v.length >= 8],
    ['register-confirm-password', 'lvRegConfirmErr',    v => {
      const pw = document.getElementById('register-password')?.value || '';
      return v === pw && v.length > 0;
    }],
  ];
  blurRules.forEach(([id, errId, fn]) => {
    const input = document.getElementById(id);
    const err   = document.getElementById(errId);
    if (!input || !err) return;
    input.addEventListener('blur', () => {
      if (!input.value) return;
      setFieldErr(input, err, !fn(input.value));
    });
    input.addEventListener('input', () => {
      if (input.classList.contains('error') && fn(input.value)) {
        setFieldErr(input, err, false);
      }
    });
  });

  // ── Helpers ───────────────────────────────────────────────────
  function showStatus(id, msg, type) {
    const el = document.getElementById(id);
    if (!el) return;
    const icon = type === 'error'   ? 'exclamation-circle'
               : type === 'success' ? 'check-circle'
               : type === 'warning' ? 'exclamation-triangle'
               : 'info-circle';
    el.innerHTML = `<i class="fas fa-${icon}" aria-hidden="true"></i><span>${msg}</span>`;
    el.className = `lv-status ${type} visible`;
  }
  function hideStatus(id) {
    const el = document.getElementById(id);
    if (el) el.className = 'lv-status';
  }
  function setFieldErr(input, errEl, show) {
    input.classList.toggle('error', show);
    errEl.style.display = show ? 'block' : 'none';
  }
  function isEmail(v) {
    return /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test((v || '').trim());
  }
  function setBtnLoading(btn, text) {
    btn.disabled = true;
    btn.innerHTML = `<span class="lv-spinner" aria-hidden="true"></span> ${text}`;
  }
  function resetBtn(btn, text) {
    btn.disabled = false;
    btn.textContent = text;
  }

  // ── Google OAuth ───────────────────────────────────────────────
  async function handleGoogleSignIn(response) {
    const btn = document.getElementById('googleLoginBtn')
             || document.getElementById('googleRegisterBtn');
    const statusId = document.getElementById('lvPanelLogin')?.classList.contains('active')
      ? 'lvLoginStatus' : 'lvRegStatus';

    if (btn) {
      btn.disabled = true;
      btn.innerHTML = `<span class="lv-spinner" aria-hidden="true"></span> Conectando com Google...`;
    }

    try {
      const apiRes = await fetch('/api/auth/google', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ credential: response.credential }),
      });
      const data = await apiRes.json();

      if (apiRes.ok && data.token) {
        localStorage.setItem('passeios-da-serra-token', data.token);

        const profileRes = await fetch('/api/perfil', {
          headers: { 'Authorization': `Bearer ${data.token}` }
        });
        if (profileRes.ok) {
          const profile = await profileRes.json();
          localStorage.setItem('passeios-da-serra-current-user', JSON.stringify(profile));
        }

        showStatus(statusId, 'Login com Google realizado! Redirecionando...', 'success');
        if (typeof window.sidebarUpdateUser === 'function') await window.sidebarUpdateUser();

        const user = JSON.parse(localStorage.getItem('passeios-da-serra-current-user') || '{}');
        if (user.tipo_de_usuario === 'admin') {
          setTimeout(() => { window.location.href = 'admin-dashboard.html'; }, 700);
          return;
        }
        const redirect = urlParams.get('redirect') || 'index.html';
        setTimeout(() => { window.location.href = redirect; }, 700);
      } else {
        showStatus(statusId, data.message || 'Erro no login com Google.', 'error');
        if (btn) restoreGoogleBtn(btn);
      }
    } catch {
      showStatus(statusId, 'Erro de conexão. Tente novamente.', 'error');
      if (btn) restoreGoogleBtn(btn);
    }
  }

  function restoreGoogleBtn(btn) {
    btn.disabled = false;
    const label = btn.id === 'googleRegisterBtn'
      ? 'Criar conta com Google' : 'Continuar com Google';
    btn.innerHTML = `
      <svg class="lv-google-icon" viewBox="0 0 24 24" xmlns="http://www.w3.org/2000/svg" aria-hidden="true">
        <path d="M22.56 12.25c0-.78-.07-1.53-.2-2.25H12v4.26h5.92c-.26 1.37-1.04 2.53-2.21 3.31v2.77h3.57c2.08-1.92 3.28-4.74 3.28-8.09z" fill="#4285F4"/>
        <path d="M12 23c2.97 0 5.46-.98 7.28-2.66l-3.57-2.77c-.98.66-2.23 1.06-3.71 1.06-2.86 0-5.29-1.93-6.16-4.53H2.18v2.84C3.99 20.53 7.7 23 12 23z" fill="#34A853"/>
        <path d="M5.84 14.09c-.22-.66-.35-1.36-.35-2.09s.13-1.43.35-2.09V7.07H2.18C1.43 8.55 1 10.22 1 12s.43 3.45 1.18 4.93l2.85-2.22.81-.62z" fill="#FBBC05"/>
        <path d="M12 5.38c1.62 0 3.06.56 4.21 1.64l3.15-3.15C17.45 2.09 14.97 1 12 1 7.7 1 3.99 3.47 2.18 7.07l3.66 2.84c.87-2.6 3.3-4.53 6.16-4.53z" fill="#EA4335"/>
      </svg>
      ${label}`;
  }

  // Exposição global para GIS callback
  window.handleGoogleSignIn = handleGoogleSignIn;

  // Google Client ID vem do backend — nunca hardcoded no HTML
  let _googleClientId = null;

  async function fetchPublicConfig() {
    try {
      const res = await fetch('/api/config/public');
      if (res.ok) {
        const data = await res.json();
        _googleClientId = data.googleClientId || null;
      }
    } catch (_) {}
  }

  function initGoogleOAuth() {
    if (typeof google === 'undefined' || !google.accounts) {
      setTimeout(initGoogleOAuth, 250);
      return;
    }
    if (!_googleClientId) return; // OAuth não configurado no servidor

    google.accounts.id.initialize({
      client_id: _googleClientId,
      callback: handleGoogleSignIn,
      auto_select: false,
      cancel_on_tap_outside: true,
    });
  }

  // Busca config do backend, depois inicializa OAuth
  fetchPublicConfig().then(() => setTimeout(initGoogleOAuth, 500));

  // Google button click triggers GIS popup
  ['googleLoginBtn', 'googleRegisterBtn'].forEach(id => {
    document.getElementById(id)?.addEventListener('click', function () {
      if (typeof google === 'undefined' || !google.accounts) {
        const sid = id === 'googleLoginBtn' ? 'lvLoginStatus' : 'lvRegStatus';
        showStatus(sid, 'Google OAuth não está configurado. Contate o suporte.', 'error');
        return;
      }
      if (!_googleClientId) {
        const sid = id === 'googleLoginBtn' ? 'lvLoginStatus' : 'lvRegStatus';
        showStatus(sid, 'Google OAuth não configurado no servidor.', 'warning');
        return;
      }
      google.accounts.id.prompt();
    });
  });

  // ── SUBMIT: Login ──────────────────────────────────────────────
  document.getElementById('login-form')?.addEventListener('submit', async function (e) {
    e.preventDefault();
    const emailEl  = document.getElementById('login-email');
    const pwEl     = document.getElementById('login-password');
    const rememberEl = document.getElementById('remember-me');
    const btn      = document.getElementById('lvLoginBtn');
    let ok = true;

    if (!isEmail(emailEl?.value || '')) {
      setFieldErr(emailEl, document.getElementById('lvLoginEmailErr'), true); ok = false;
    }
    if (!pwEl?.value) {
      setFieldErr(pwEl, document.getElementById('lvLoginPwErr'), true); ok = false;
    }
    if (!ok) return;

    hideStatus('lvLoginStatus');
    setBtnLoading(btn, 'Entrando...');

    try {
      const lembrar = rememberEl?.checked === true;

      // Login via API diretamente para passar o campo "lembrar"
      const res = await fetch('/api/login', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ email: emailEl.value.trim(), senha: pwEl.value, lembrar }),
      });
      const data = await res.json();

      if (!res.ok || !data.token) {
        showStatus('lvLoginStatus', data.message || 'E-mail ou senha inválidos.', 'error');
        resetBtn(btn, 'Entrar');
        pwEl.value = '';
        pwEl.focus();
        return;
      }

      // Armazena token
      localStorage.setItem('passeios-da-serra-token', data.token);

      // Busca perfil
      const profileRes = await fetch('/api/perfil', {
        headers: { 'Authorization': `Bearer ${data.token}` }
      });
      if (profileRes.ok) {
        const profile = await profileRes.json();
        localStorage.setItem('passeios-da-serra-current-user', JSON.stringify(profile));
        if (typeof window.sidebarUpdateUser === 'function') await window.sidebarUpdateUser();

        showStatus('lvLoginStatus', 'Login realizado! Redirecionando...', 'success');

        if (profile.tipo_de_usuario === 'admin') {
          setTimeout(() => { window.location.href = 'admin-dashboard.html'; }, 700);
          return;
        }
        const redirect = urlParams.get('redirect') || 'index.html';
        setTimeout(() => { window.location.href = redirect; }, 700);
      } else {
        showStatus('lvLoginStatus', 'Login realizado, mas erro ao carregar perfil.', 'error');
        resetBtn(btn, 'Entrar');
      }
    } catch {
      showStatus('lvLoginStatus', 'Não foi possível conectar ao servidor.', 'error');
      resetBtn(btn, 'Entrar');
    }
  });

  // ── SUBMIT: Register ───────────────────────────────────────────
  document.getElementById('register-form')?.addEventListener('submit', async function (e) {
    e.preventDefault();
    const nameEl    = document.getElementById('register-name');
    const emailEl   = document.getElementById('register-email');
    const pwEl      = document.getElementById('register-password');
    const confirmEl = document.getElementById('register-confirm-password');
    const termsEl   = document.getElementById('agree-terms');
    const btn       = document.getElementById('lvRegBtn');
    let ok = true;

    const se = (inputId, errId, valid) => {
      const inp = document.getElementById(inputId);
      const err = document.getElementById(errId);
      if (inp && err) setFieldErr(inp, err, !valid);
      if (!valid) ok = false;
    };

    se('register-name',             'lvRegNameErr',    (nameEl?.value.trim().length || 0) >= 2);
    se('register-email',            'lvRegEmailErr',   isEmail(emailEl?.value || ''));
    se('register-password',         'lvRegPwErr',      (pwEl?.value.length || 0) >= 8);
    se('register-confirm-password', 'lvRegConfirmErr',
       confirmEl?.value === pwEl?.value && (confirmEl?.value.length || 0) > 0);

    const termsErr = document.getElementById('lvTermsErr');
    if (!termsEl?.checked) {
      if (termsErr) termsErr.style.display = 'block';
      ok = false;
    } else {
      if (termsErr) termsErr.style.display = 'none';
    }
    if (!ok) {
      document.querySelector('#register-form .lv-input.error')?.focus();
      return;
    }

    hideStatus('lvRegStatus');
    setBtnLoading(btn, 'Criando conta...');

    try {
      const result = await auth.register(
        nameEl.value.trim(),
        emailEl.value.trim(),
        pwEl.value
      );

      if (result.success) {
        // Mostra banner de verificação de email
        pendingVerifyEmail = emailEl.value.trim();
        showVerifyBanner(pendingVerifyEmail);

        showStatus('lvRegStatus',
          'Conta criada com sucesso! Verifique seu e-mail para ativar a conta.',
          'success'
        );

        // Auto-login
        setTimeout(async () => {
          const loginResult = await fetch('/api/login', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({
              email: emailEl.value.trim(),
              senha: pwEl.value,
              lembrar: false,
            }),
          }).then(r => r.json()).catch(() => null);

          if (loginResult?.token) {
            localStorage.setItem('passeios-da-serra-token', loginResult.token);
            const profileRes = await fetch('/api/perfil', {
              headers: { 'Authorization': `Bearer ${loginResult.token}` }
            });
            if (profileRes.ok) {
              const profile = await profileRes.json();
              localStorage.setItem('passeios-da-serra-current-user', JSON.stringify(profile));
            }
            if (typeof window.sidebarUpdateUser === 'function') await window.sidebarUpdateUser();
          }

          // Switch to login tab after showing banner
          switchTab('login');
          if (!pendingVerifyEmail) {
            showStatus('lvLoginStatus', `Conta criada! Entre com ${emailEl.value.trim()}.`, 'success');
          }
          resetBtn(btn, 'Criar conta gratuitamente');
        }, 1200);
      } else {
        showStatus('lvRegStatus', result.message || 'Erro ao criar conta. Tente novamente.', 'error');
        resetBtn(btn, 'Criar conta gratuitamente');
      }
    } catch {
      showStatus('lvRegStatus', 'Não foi possível conectar ao servidor.', 'error');
      resetBtn(btn, 'Criar conta gratuitamente');
    }
  });

  // ── Email verification banner ──────────────────────────────────
  function showVerifyBanner(email) {
    const banner = document.getElementById('lvVerifyBanner');
    const emailEl = document.getElementById('lvVerifyEmail');
    if (!banner) return;
    if (emailEl) emailEl.textContent = email;
    banner.classList.add('visible');
    banner.scrollIntoView({ behavior: 'smooth', block: 'nearest' });
  }

  document.getElementById('lvResendBtn')?.addEventListener('click', async function () {
    const email = pendingVerifyEmail
      || document.getElementById('login-email')?.value.trim()
      || '';
    if (!email) return;

    this.disabled = true;
    this.innerHTML = '<span class="lv-spinner" aria-hidden="true"></span> Reenviando...';

    try {
      await fetch('/api/auth/reenviar-verificacao', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ email }),
      });
      this.innerHTML = '<i class="fas fa-check" aria-hidden="true"></i> Reenviado!';
      setTimeout(() => {
        this.innerHTML = '<i class="fas fa-redo-alt" aria-hidden="true"></i> Não recebeu? Reenviar';
        this.disabled = false;
      }, 5000);
    } catch {
      this.innerHTML = '<i class="fas fa-redo-alt" aria-hidden="true"></i> Tentar novamente';
      this.disabled = false;
    }
  });
});
