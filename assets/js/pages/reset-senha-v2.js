/* reset-senha-v2.js — Recuperação de senha */
(function () {
  'use strict';

  const API = '';
  const path = window.location.pathname;
  const IS_SOLICITAR = path.includes('solicitar-redefinicao');
  const IS_REDEFINIR = path.includes('redefinir-senha');

  if (IS_SOLICITAR) initSolicitar();
  else if (IS_REDEFINIR) initRedefinir();

  // ─────────────────────────────────────────────────────────────────────────
  // PAGE: solicitar-redefinicao.html  (3-step: email → OTP → nova senha)
  // ─────────────────────────────────────────────────────────────────────────
  function initSolicitar() {
    let currentEmail = '';
    let sessionToken = '';
    let countdownTimer = null;

    const $ = id => document.getElementById(id);

    // States
    const stateEmail   = $('rsStateEmail');
    const stateCodigo  = $('rsStateCodigo');
    const stateSenha   = $('rsStateSenha');
    const stateSucesso = $('rsStateSucesso');
    const steps        = $('rsSteps');

    // Header
    const cardTitle   = $('rsCardTitle');
    const cardSub     = $('rsCardSub');
    const icons       = ['rsIconEmail', 'rsIconCodigo', 'rsIconSenha', 'rsIconSucesso'].map($);

    // Step elements
    const step1 = $('rsStep1'), step2 = $('rsStep2'), step3 = $('rsStep3');
    const line1 = $('rsLine1'), line2 = $('rsLine2');

    // Email
    const emailForm     = $('rsEmailForm');
    const emailInput    = $('rsEmailInput');
    const emailBtn      = $('rsEmailBtn');
    const emailAlert    = $('rsEmailAlert');
    const emailAlertMsg = $('rsEmailAlertMsg');
    const emailErr      = $('rsEmailErr');

    // OTP
    const sentEmail       = $('rsSentEmail');
    const otpWrap         = $('rsOtp');
    const otpBoxes        = Array.from(otpWrap.querySelectorAll('.rs-otp-box'));
    const codigoAlert     = $('rsCodigoAlert');
    const codigoAlertMsg  = $('rsCodigoAlertMsg');
    const verificarBtn    = $('rsVerificarBtn');
    const voltarBtn       = $('rsVoltarEmailBtn');
    const countdown       = $('rsCountdown');
    const resendText      = $('rsResendCountdownText');
    const resendBtn       = $('rsResendBtn');

    // Senha
    const senhaAlert      = $('rsSenhaAlert');
    const senhaAlertMsg   = $('rsSenhaAlertMsg');
    const senhaForm       = $('rsSenhaForm');
    const novaSenha       = $('rsNovaSenha');
    const novaSenhaErr    = $('rsNovaSenhaErr');
    const confirmarSenha  = $('rsConfirmarSenha');
    const confirmarErr    = $('rsConfirmarErr');
    const senhaBtn        = $('rsSenhaBtn');
    const strengthEl      = $('rsSenhaStrength');
    const strengthLabel   = $('rsSenhaStrengthLabel');

    // Sucesso
    const redirectCount = $('rsRedirectCount');

    // ── State machine ─────────────────────────────────────────────
    const STEP_META = {
      email:  { step: 1, title: 'Redefinir senha',      sub: 'Enviaremos um código de verificação para o seu e-mail', iconIdx: 0 },
      codigo: { step: 2, title: 'Verificar identidade', sub: 'Digite o código de 6 dígitos que enviamos para o seu e-mail', iconIdx: 1 },
      senha:  { step: 3, title: 'Nova senha',           sub: 'Crie uma senha forte e segura para a sua conta', iconIdx: 2 },
      sucesso:{ step: 4, title: 'Tudo certo!',          sub: '', iconIdx: 3 },
    };

    function goToState(name) {
      [stateEmail, stateCodigo, stateSenha, stateSucesso].forEach(el => {
        el.classList.remove('rs-state--active');
      });
      const stateMap = { email: stateEmail, codigo: stateCodigo, senha: stateSenha, sucesso: stateSucesso };
      stateMap[name].classList.add('rs-state--active');

      const meta = STEP_META[name];
      cardTitle.textContent = meta.title;
      cardSub.textContent   = meta.sub;
      icons.forEach((ic, i) => { if (ic) ic.style.display = i === meta.iconIdx ? '' : 'none'; });

      if (name === 'sucesso') {
        steps.style.display = 'none';
        startRedirectCountdown(redirectCount, 3, 'login.html');
        return;
      }

      steps.style.display = '';
      const n = meta.step;
      const CHECK = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="3" stroke-linecap="round" stroke-linejoin="round" style="width:11px;height:11px" aria-hidden="true"><polyline points="20 6 9 17 4 12"/></svg>';

      step1.className = 'rs-step' + (n === 1 ? ' rs-step--active' : ' rs-step--done');
      step1.innerHTML = n > 1 ? CHECK : '1';
      step2.className = 'rs-step' + (n === 2 ? ' rs-step--active' : n > 2 ? ' rs-step--done' : '');
      step2.innerHTML = n > 2 ? CHECK : '2';
      step3.className = 'rs-step' + (n === 3 ? ' rs-step--active' : '');
      step3.textContent = '3';

      line1.className = 'rs-step-line' + (n > 1 ? ' rs-step-line--done' : '');
      line2.className = 'rs-step-line' + (n > 2 ? ' rs-step-line--done' : '');

      if (name === 'codigo') otpBoxes[0].focus();
      if (name === 'senha')  novaSenha.focus();
    }

    // ── Email form ────────────────────────────────────────────────
    emailForm.addEventListener('submit', async (e) => {
      e.preventDefault();
      hideAlert(emailAlert);
      clearErr(emailErr, emailInput);

      const email = emailInput.value.trim();
      if (!isValidEmail(email)) {
        showErr(emailErr, emailInput, 'Informe um endereço de e-mail válido.');
        return;
      }

      setLoading(emailBtn, true);
      try {
        const res  = await apiPost('/api/auth/solicitar-redefinicao', { email });
        const data = await res.json();
        if (!res.ok) throw new Error(data.message || 'Erro ao enviar código.');
        currentEmail = email;
        sentEmail.textContent = maskEmail(email);
        goToState('codigo');
        startCountdown(60);
      } catch (err) {
        showAlert(emailAlert, emailAlertMsg, err.message);
      } finally {
        setLoading(emailBtn, false);
      }
    });

    // ── OTP inputs ────────────────────────────────────────────────
    otpBoxes.forEach((box, i) => {
      box.addEventListener('input', (e) => {
        const val = e.target.value.replace(/\D/g, '').slice(-1);
        e.target.value = val;
        box.classList.toggle('rs-otp-box--filled', val !== '');
        if (val && i < otpBoxes.length - 1) otpBoxes[i + 1].focus();
        if (getOtpCode().length === 6) setTimeout(submitOtp, 80);
      });

      box.addEventListener('keydown', (e) => {
        if (e.key === 'Backspace') {
          if (!box.value && i > 0) {
            otpBoxes[i - 1].value = '';
            otpBoxes[i - 1].classList.remove('rs-otp-box--filled');
            otpBoxes[i - 1].focus();
          }
        }
        if (e.key === 'ArrowLeft'  && i > 0)                   otpBoxes[i - 1].focus();
        if (e.key === 'ArrowRight' && i < otpBoxes.length - 1) otpBoxes[i + 1].focus();
      });

      box.addEventListener('paste', (e) => {
        e.preventDefault();
        const text = (e.clipboardData || window.clipboardData).getData('text').replace(/\D/g, '').slice(0, 6);
        text.split('').forEach((char, j) => {
          if (otpBoxes[j]) { otpBoxes[j].value = char; otpBoxes[j].classList.add('rs-otp-box--filled'); }
        });
        const last = Math.min(text.length - 1, otpBoxes.length - 1);
        otpBoxes[last].focus();
        if (text.length === 6) setTimeout(submitOtp, 80);
      });

      box.addEventListener('click', () => box.select());
    });

    function getOtpCode() {
      return otpBoxes.map(b => b.value).join('');
    }

    function clearOtp(focusFirst = true) {
      otpBoxes.forEach(b => {
        b.value = '';
        b.classList.remove('rs-otp-box--filled', 'rs-otp-box--error');
      });
      if (focusFirst) otpBoxes[0].focus();
    }

    function shakeOtp() {
      otpBoxes.forEach(b => b.classList.add('rs-otp-box--error'));
      otpWrap.classList.add('rs-otp--shake');
      otpWrap.addEventListener('animationend', () => otpWrap.classList.remove('rs-otp--shake'), { once: true });
    }

    async function submitOtp() {
      const code = getOtpCode();
      if (code.length !== 6) return;
      hideAlert(codigoAlert);
      setLoading(verificarBtn, true);
      verificarBtn.disabled = true;
      try {
        const res  = await apiPost('/api/auth/verificar-codigo-reset', { email: currentEmail, codigo: code });
        const data = await res.json();
        if (!res.ok) throw new Error(data.message || 'Código incorreto.');
        sessionToken = data.token;
        goToState('senha');
      } catch (err) {
        shakeOtp();
        clearOtp();
        showAlert(codigoAlert, codigoAlertMsg, err.message);
      } finally {
        setLoading(verificarBtn, false);
        verificarBtn.disabled = false;
      }
    }

    verificarBtn.addEventListener('click', submitOtp);

    voltarBtn.addEventListener('click', () => {
      clearOtp(false);
      hideAlert(codigoAlert);
      currentEmail = '';
      emailInput.value = '';
      goToState('email');
      emailInput.focus();
    });

    // ── Countdown / resend ────────────────────────────────────────
    function startCountdown(seconds) {
      clearInterval(countdownTimer);
      let n = seconds;
      countdown.textContent = n;
      resendText.style.display = '';
      resendBtn.style.display  = 'none';
      countdownTimer = setInterval(() => {
        n--;
        countdown.textContent = n;
        if (n <= 0) {
          clearInterval(countdownTimer);
          resendText.style.display = 'none';
          resendBtn.style.display  = '';
        }
      }, 1000);
    }

    resendBtn.addEventListener('click', async () => {
      resendBtn.disabled = true;
      try {
        const res  = await apiPost('/api/auth/solicitar-redefinicao', { email: currentEmail });
        const data = await res.json();
        if (!res.ok) throw new Error(data.message || 'Erro ao reenviar.');
        hideAlert(codigoAlert);
        clearOtp();
        startCountdown(60);
      } catch (err) {
        showAlert(codigoAlert, codigoAlertMsg, err.message);
        resendBtn.disabled = false;
      }
    });

    // ── Senha form ────────────────────────────────────────────────
    setupPwToggle('rsToggleNova',      'rsNovaSenha',     'rsEyeNova',      'rsEyeOffNova');
    setupPwToggle('rsToggleConfirmar', 'rsConfirmarSenha','rsEyeConfirmar', 'rsEyeOffConfirmar');

    novaSenha.addEventListener('input', () =>
      updateStrength(novaSenha.value, strengthEl, strengthLabel, 'rsReqLen', 'rsReqUpper', 'rsReqNum'));

    senhaForm.addEventListener('submit', async (e) => {
      e.preventDefault();
      hideAlert(senhaAlert);
      clearErr(novaSenhaErr, novaSenha);
      clearErr(confirmarErr, confirmarSenha);

      const senha   = novaSenha.value;
      const confirm = confirmarSenha.value;
      let ok = true;

      if (!senha || senha.length < 8) {
        showErr(novaSenhaErr, novaSenha, 'A senha deve ter no mínimo 8 caracteres.');
        ok = false;
      }
      if (!confirm) {
        showErr(confirmarErr, confirmarSenha, 'Confirme a sua nova senha.');
        ok = false;
      } else if (senha !== confirm) {
        showErr(confirmarErr, confirmarSenha, 'As senhas não coincidem.');
        ok = false;
      }
      if (!ok) return;

      setLoading(senhaBtn, true);
      try {
        const res  = await apiPost('/api/auth/redefinir-senha', { token: sessionToken, novaSenha: senha });
        const data = await res.json();
        if (!res.ok) throw new Error(data.message || 'Erro ao salvar a senha.');
        goToState('sucesso');
      } catch (err) {
        showAlert(senhaAlert, senhaAlertMsg, err.message);
      } finally {
        setLoading(senhaBtn, false);
      }
    });
  }

  // ─────────────────────────────────────────────────────────────────────────
  // PAGE: redefinir-senha.html  (URL token fallback)
  // ─────────────────────────────────────────────────────────────────────────
  function initRedefinir() {
    const $ = id => document.getElementById(id);

    const stateCarregando = $('rsStateCarregando');
    const stateExpirado   = $('rsStateExpirado');
    const stateForm       = $('rsStateForm');
    const stateSucesso    = $('rsStateSucesso');

    const formAlert     = $('rsFormAlert');
    const formAlertMsg  = $('rsFormAlertMsg');
    const formSenha     = $('rsFormSenha');
    const novaSenha     = $('rsNovaSenha');
    const novaSenhaErr  = $('rsNovaSenhaErr');
    const confirmar     = $('rsConfirmarSenha');
    const confirmarErr  = $('rsConfirmarErr');
    const submitBtn     = $('rsSubmitBtn');
    const strengthEl    = $('rsSenhaStrength');
    const strengthLabel = $('rsSenhaStrengthLabel');
    const redirectCount = $('rsRedirectCount');

    const allStates = [stateCarregando, stateExpirado, stateForm, stateSucesso];

    function show(name) {
      const map = { carregando: stateCarregando, expirado: stateExpirado, form: stateForm, sucesso: stateSucesso };
      allStates.forEach(el => el && el.classList.remove('rs-state--active'));
      if (map[name]) map[name].classList.add('rs-state--active');
    }

    const params = new URLSearchParams(window.location.search);
    const token  = params.get('token');

    (async function validateToken() {
      if (!token) { show('expirado'); return; }
      try {
        const res = await apiPost('/api/auth/validar-token-reset', { token });
        if (!res.ok) { show('expirado'); return; }
        show('form');
        novaSenha.focus();
      } catch {
        show('expirado');
      }
    })();

    setupPwToggle('rsToggleNova',      'rsNovaSenha',     'rsEyeNova',      'rsEyeOffNova');
    setupPwToggle('rsToggleConfirmar', 'rsConfirmarSenha','rsEyeConfirmar', 'rsEyeOffConfirmar');

    novaSenha.addEventListener('input', () =>
      updateStrength(novaSenha.value, strengthEl, strengthLabel));

    formSenha.addEventListener('submit', async (e) => {
      e.preventDefault();
      hideAlert(formAlert);
      clearErr(novaSenhaErr, novaSenha);
      clearErr(confirmarErr, confirmar);

      const senha   = novaSenha.value;
      const confirm = confirmar.value;
      let ok = true;

      if (!senha || senha.length < 8) {
        showErr(novaSenhaErr, novaSenha, 'A senha deve ter no mínimo 8 caracteres.');
        ok = false;
      }
      if (!confirm) {
        showErr(confirmarErr, confirmar, 'Confirme a sua nova senha.');
        ok = false;
      } else if (senha !== confirm) {
        showErr(confirmarErr, confirmar, 'As senhas não coincidem.');
        ok = false;
      }
      if (!ok) return;

      setLoading(submitBtn, true);
      try {
        const res  = await apiPost('/api/auth/redefinir-senha', { token, novaSenha: senha });
        const data = await res.json();
        if (!res.ok) throw new Error(data.message || 'Erro ao salvar a senha.');
        show('sucesso');
        startRedirectCountdown(redirectCount, 3, 'login.html');
      } catch (err) {
        showAlert(formAlert, formAlertMsg, err.message);
      } finally {
        setLoading(submitBtn, false);
      }
    });
  }

  // ─────────────────────────────────────────────────────────────────────────
  // Utilities
  // ─────────────────────────────────────────────────────────────────────────
  function apiPost(endpoint, body) {
    return fetch(API + endpoint, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(body),
    });
  }

  function isValidEmail(email) {
    return email && /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email);
  }

  function maskEmail(email) {
    const [user, domain] = email.split('@');
    if (!user || !domain) return email;
    const masked = user.length <= 2
      ? user[0] + '*'
      : user[0] + '***' + user[user.length - 1];
    return `${masked}@${domain}`;
  }

  function setLoading(btn, on) {
    btn.disabled = on;
    btn.classList.toggle('rs-btn--loading', on);
  }

  function showAlert(alertEl, msgEl, msg) {
    if (!alertEl || !msgEl) return;
    msgEl.textContent = msg;
    alertEl.classList.add('rs-alert--visible');
  }

  function hideAlert(alertEl) {
    if (alertEl) alertEl.classList.remove('rs-alert--visible');
  }

  function showErr(errEl, inputEl, msg) {
    if (!errEl || !inputEl) return;
    errEl.textContent = msg;
    errEl.classList.add('rs-field-err--visible');
    inputEl.classList.add('rs-input--error');
    inputEl.setAttribute('aria-invalid', 'true');
    inputEl.focus();
  }

  function clearErr(errEl, inputEl) {
    if (!errEl || !inputEl) return;
    errEl.textContent = '';
    errEl.classList.remove('rs-field-err--visible');
    inputEl.classList.remove('rs-input--error');
    inputEl.removeAttribute('aria-invalid');
  }

  function setupPwToggle(btnId, inputId, eyeId, eyeOffId) {
    const btn    = document.getElementById(btnId);
    const input  = document.getElementById(inputId);
    const eye    = document.getElementById(eyeId);
    const eyeOff = document.getElementById(eyeOffId);
    if (!btn || !input) return;
    btn.addEventListener('click', () => {
      const show = input.type === 'password';
      input.type = show ? 'text' : 'password';
      if (eye)    eye.style.display    = show ? 'none' : '';
      if (eyeOff) eyeOff.style.display = show ? '' : 'none';
      btn.setAttribute('aria-label',   show ? 'Ocultar senha' : 'Mostrar senha');
      btn.setAttribute('aria-pressed', String(show));
    });
  }

  function updateStrength(password, strengthEl, strengthLabel, reqLenId, reqUpperId, reqNumId) {
    if (!strengthEl) return;
    const hasLen     = password.length >= 8;
    const hasUpper   = /[A-Z]/.test(password);
    const hasNum     = /\d/.test(password);
    const hasSpecial = /[!@#$%^&*()_+\-=[\]{}|;':",./<>?]/.test(password);
    const score      = [hasLen, hasUpper, hasNum, hasSpecial].filter(Boolean).length;
    const labels     = ['', 'Fraca', 'Razoável', 'Boa', 'Forte'];

    strengthEl.className = 'rs-strength' + (score > 0 ? ` rs-strength--${score}` : '');
    if (strengthLabel) strengthLabel.textContent = password ? (labels[score] || '') : '';

    const setReq = (id, met) => {
      const el = id && document.getElementById(id);
      if (el) el.classList.toggle('rs-req--met', met);
    };
    setReq(reqLenId, hasLen);
    setReq(reqUpperId, hasUpper);
    setReq(reqNumId, hasNum);
  }

  function startRedirectCountdown(el, seconds, href) {
    if (!el) return;
    let n = seconds;
    el.textContent = n;
    const t = setInterval(() => {
      n--;
      el.textContent = n;
      if (n <= 0) { clearInterval(t); window.location.href = href; }
    }, 1000);
  }

})();
