'use strict';

document.addEventListener('DOMContentLoaded', function () {
  const auth = typeof Auth !== 'undefined' ? new Auth() : null;

  // ── Restore session message (from redirects) ──
  const sessionMsg = sessionStorage.getItem('form-status-message');
  if (sessionMsg) {
    showStatus('lvLoginStatus', sessionMsg, 'success');
    sessionStorage.removeItem('form-status-message');
  }

  // ── Open register tab from URL ?tab=register ──
  const urlParams = new URLSearchParams(window.location.search);
  if (urlParams.get('tab') === 'register') switchTab('register');

  // ── Tab switching ──
  document.querySelectorAll('.lv-tab').forEach(btn => {
    btn.addEventListener('click', () => switchTab(btn.dataset.panel));
  });

  function switchTab(panel) {
    const tabs        = document.getElementById('lvTabs');
    const imgLogin    = document.getElementById('lvImgLogin');
    const imgRegister = document.getElementById('lvImgRegister');
    const textLogin   = document.getElementById('lvPhotoLogin');
    const textReg     = document.getElementById('lvPhotoRegister');

    // Pill slider + aria
    if (tabs) tabs.dataset.active = panel;
    document.querySelectorAll('.lv-tab').forEach(t => {
      const isActive = t.dataset.panel === panel;
      t.classList.toggle('active', isActive);
      t.setAttribute('aria-selected', String(isActive));
    });

    // Panels
    document.getElementById('lvPanelLogin')?.classList.toggle('active',    panel === 'login');
    document.getElementById('lvPanelRegister')?.classList.toggle('active', panel === 'register');

    // Photo crossfade
    if (panel === 'register') {
      imgLogin?.classList.replace('active', 'inactive');
      imgRegister?.classList.replace('inactive', 'active');
      textLogin?.classList.add('hidden');
      textReg?.classList.remove('hidden');
    } else {
      imgLogin?.classList.replace('inactive', 'active');
      imgRegister?.classList.replace('active', 'inactive');
      textLogin?.classList.remove('hidden');
      textReg?.classList.add('hidden');
    }

    // Focus first input in new panel (after animation)
    const target = document.getElementById(panel === 'login' ? 'lvPanelLogin' : 'lvPanelRegister');
    setTimeout(() => target?.querySelector('.lv-input')?.focus(), 300);
  }

  // ── Password visibility toggle ──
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

  // ── Password strength ──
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
    if (v.length >= 4)                       level = 1;
    if (v.length >= 6  && types >= 2)        level = 2;
    if (v.length >= 8  && types >= 3)        level = 3;
    if (v.length >= 10 && types === 4)       level = 4;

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

  // ── Blur-based inline validation ──
  const blurRules = [
    ['login-email',               'lvLoginEmailErr',  v => isEmail(v)],
    ['login-password',            'lvLoginPwErr',      v => v.length > 0],
    ['register-name',             'lvRegNameErr',      v => v.trim().length >= 2],
    ['register-email',            'lvRegEmailErr',     v => isEmail(v)],
    ['register-password',         'lvRegPwErr',        v => v.length >= 8],
    ['register-confirm-password', 'lvRegConfirmErr',   v => {
      const pw = document.getElementById('register-password')?.value || '';
      return v === pw && v.length > 0;
    }],
  ];
  blurRules.forEach(([id, errId, fn]) => {
    const input = document.getElementById(id);
    const err   = document.getElementById(errId);
    if (!input || !err) return;

    input.addEventListener('blur', () => {
      if (!input.value) return; // don't show error on empty untouched fields
      setFieldErr(input, err, !fn(input.value));
    });
    input.addEventListener('input', () => {
      if (input.classList.contains('error') && fn(input.value)) {
        setFieldErr(input, err, false);
      }
    });
  });

  // ── Status helpers ──
  function showStatus(id, msg, type) {
    const el = document.getElementById(id);
    if (!el) return;
    el.innerHTML = `<i class="fas fa-${type === 'error' ? 'exclamation-circle' : 'check-circle'}" aria-hidden="true"></i> ${msg}`;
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
  function isEmail(v) { return /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(v.trim()); }

  // ── SUBMIT: Login ──
  document.getElementById('login-form')?.addEventListener('submit', async function (e) {
    e.preventDefault();
    const emailEl = document.getElementById('login-email');
    const pwEl    = document.getElementById('login-password');
    const btn     = document.getElementById('lvLoginBtn');
    let ok = true;

    if (!isEmail(emailEl?.value || '')) {
      setFieldErr(emailEl, document.getElementById('lvLoginEmailErr'), true); ok = false;
    }
    if (!pwEl?.value) {
      setFieldErr(pwEl, document.getElementById('lvLoginPwErr'), true); ok = false;
    }
    if (!ok) return;

    hideStatus('lvLoginStatus');
    btn.disabled = true;
    btn.innerHTML = '<i class="fas fa-spinner fa-spin" aria-hidden="true"></i> Entrando...';

    const result = await auth.login(emailEl.value.trim(), pwEl.value);

    if (result.success) {
      showStatus('lvLoginStatus', 'Login realizado! Redirecionando...', 'success');
      if (typeof window.sidebarUpdateUser === 'function') await window.sidebarUpdateUser();
      if (result.user?.tipo_de_usuario === 'admin') {
        setTimeout(() => { window.location.href = 'admin-dashboard.html'; }, 700);
        return;
      }
      const redirect = urlParams.get('redirect') || 'index.html';
      setTimeout(() => { window.location.href = redirect; }, 700);
    } else {
      showStatus('lvLoginStatus', result.message || 'Email ou senha inválidos.', 'error');
      btn.disabled = false;
      btn.textContent = 'Entrar';
      pwEl.value = '';
      pwEl.focus();
    }
  });

  // ── SUBMIT: Register ──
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

    se('register-name',             'lvRegNameErr',    nameEl?.value.trim().length >= 2);
    se('register-email',            'lvRegEmailErr',   isEmail(emailEl?.value || ''));
    se('register-password',         'lvRegPwErr',      (pwEl?.value.length || 0) >= 8);
    se('register-confirm-password', 'lvRegConfirmErr', confirmEl?.value === pwEl?.value && confirmEl?.value.length > 0);

    const termsErr = document.getElementById('lvTermsErr');
    if (!termsEl?.checked) {
      if (termsErr) termsErr.style.display = 'block';
      ok = false;
    } else {
      if (termsErr) termsErr.style.display = 'none';
    }

    if (!ok) {
      // Focus first error field
      document.querySelector('#register-form .lv-input.error')?.focus();
      return;
    }

    hideStatus('lvRegStatus');
    btn.disabled = true;
    btn.innerHTML = '<i class="fas fa-spinner fa-spin" aria-hidden="true"></i> Criando conta...';

    const result = await auth.register(nameEl.value.trim(), emailEl.value.trim(), pwEl.value);

    if (result.success) {
      showStatus('lvRegStatus', 'Conta criada! Fazendo login...', 'success');
      // Auto-login after register
      setTimeout(async () => {
        const loginResult = await auth.login(emailEl.value.trim(), pwEl.value);
        if (loginResult.success) {
          if (typeof window.sidebarUpdateUser === 'function') await window.sidebarUpdateUser();
          const redirect = urlParams.get('redirect') || 'index.html';
          window.location.href = redirect;
        } else {
          // Fallback: switch to login tab
          switchTab('login');
          showStatus('lvLoginStatus', `Conta criada! Entre com ${emailEl.value.trim()}.`, 'success');
        }
      }, 900);
    } else {
      showStatus('lvRegStatus', result.message || 'Erro ao criar conta. Tente novamente.', 'error');
      btn.disabled = false;
      btn.textContent = 'Criar conta gratuitamente';
    }
  });

  // ── Social auth buttons (placeholder) ──
  document.getElementById('googleLoginBtn')?.addEventListener('click', () => {
    showStatus('lvLoginStatus', 'Login social em breve. Use email e senha por enquanto.', 'error');
  });
  document.getElementById('facebookLoginBtn')?.addEventListener('click', () => {
    showStatus('lvLoginStatus', 'Login social em breve. Use email e senha por enquanto.', 'error');
  });
});
