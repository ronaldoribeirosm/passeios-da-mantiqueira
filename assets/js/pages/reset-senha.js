/* reset-senha.js — handles both solicitar-redefinicao.html and redefinir-senha.html */
(function () {
    'use strict';

    const API = 'http://localhost:3001';
    const page = window.location.pathname.split('/').pop();
    const isSolicitar = page === 'solicitar-redefinicao.html' || page === '';
    const isRedefinir  = page === 'redefinir-senha.html';

    // ── helpers ──────────────────────────────────────────────
    function showState(id) {
        document.querySelectorAll('.rp-state').forEach(el => el.classList.remove('active'));
        const el = document.getElementById(id);
        if (el) el.classList.add('active');
    }

    function setStatus(type, msg) {
        const box  = document.getElementById('rpStatus');
        const span = document.getElementById('rpStatusMsg');
        if (!box || !span) return;
        span.textContent = msg;
        box.className = 'rp-status visible ' + type;
    }

    function clearStatus() {
        const box = document.getElementById('rpStatus');
        if (box) box.className = 'rp-status';
    }

    function setFieldError(inputId, errId, show) {
        const input = document.getElementById(inputId);
        const err   = document.getElementById(errId);
        if (!input || !err) return;
        if (show) {
            input.classList.add('error');
            input.classList.remove('valid');
            err.classList.add('visible');
        } else {
            input.classList.remove('error');
            err.classList.remove('visible');
        }
    }

    function setFieldValid(inputId) {
        const input = document.getElementById(inputId);
        if (!input) return;
        input.classList.remove('error');
        input.classList.add('valid');
    }

    function setLoading(btn, on) {
        if (!btn) return;
        btn.disabled = on;
        btn.classList.toggle('loading', on);
    }

    function isValidEmail(email) {
        return /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email);
    }

    // ── Password toggle ───────────────────────────────────────
    document.querySelectorAll('.rp-pw-toggle').forEach(btn => {
        btn.addEventListener('click', () => {
            const targetId = btn.dataset.target;
            const input = document.getElementById(targetId);
            if (!input) return;
            const isHidden = input.type === 'password';
            input.type = isHidden ? 'text' : 'password';
            btn.setAttribute('aria-label', isHidden ? 'Ocultar senha' : 'Mostrar senha');
            const svg = btn.querySelector('svg');
            if (svg) {
                svg.innerHTML = isHidden
                    ? `<path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M13.875 18.825A10.05 10.05 0 0112 19c-4.478 0-8.268-2.943-9.543-7a9.97 9.97 0 011.563-3.029m5.858.908a3 3 0 114.243 4.243M9.878 9.878l4.242 4.242M9.88 9.88l-3.29-3.29m7.532 7.532l3.29 3.29M3 3l3.59 3.59m0 0A9.953 9.953 0 0112 5c4.478 0 8.268 2.943 9.542 7a10.025 10.025 0 01-4.132 5.411m0 0L21 21"/>`
                    : `<path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M15 12a3 3 0 11-6 0 3 3 0 016 0z"/><path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M2.458 12C3.732 7.943 7.523 5 12 5c4.478 0 8.268 2.943 9.542 7-1.274 4.057-5.064 7-9.542 7-4.477 0-8.268-2.943-9.542-7z"/>`;
            }
        });
    });

    // ─────────────────────────────────────────────────────────
    // PAGE: solicitar-redefinicao.html
    // ─────────────────────────────────────────────────────────
    if (isSolicitar) {
        const form       = document.getElementById('rpForm');
        const emailInput = document.getElementById('rpEmail');
        const submitBtn  = document.getElementById('rpSubmitBtn');
        const resendBtn  = document.getElementById('rpResendBtn');

        if (!form) return;

        // Validate on blur
        emailInput.addEventListener('blur', () => {
            const val = emailInput.value.trim();
            if (val && !isValidEmail(val)) {
                setFieldError('rpEmail', 'rpEmailErr', true);
            } else if (val) {
                setFieldError('rpEmail', 'rpEmailErr', false);
                setFieldValid('rpEmail');
            }
        });
        emailInput.addEventListener('input', () => {
            if (emailInput.classList.contains('error')) {
                setFieldError('rpEmail', 'rpEmailErr', !isValidEmail(emailInput.value.trim()));
            }
            clearStatus();
        });

        async function submitRequest(email) {
            clearStatus();
            setLoading(submitBtn, true);

            try {
                const res = await fetch(`${API}/api/auth/solicitar-redefinicao`, {
                    method: 'POST',
                    headers: { 'Content-Type': 'application/json' },
                    body: JSON.stringify({ email }),
                });
                const data = await res.json();

                // Show success state regardless of whether email exists (security)
                const sentEl = document.getElementById('rpSentEmail');
                if (sentEl) sentEl.textContent = email;

                // Dev mode: show direct link if backend returned a token
                if (data._dev_token) {
                    const devBox  = document.getElementById('rpDevBox');
                    const devLink = document.getElementById('rpDevLink');
                    if (devBox && devLink) {
                        const url = `redefinir-senha.html?token=${encodeURIComponent(data._dev_token)}`;
                        devLink.href  = url;
                        devLink.textContent = url;
                        devBox.style.display = 'block';
                    }
                }

                form.reset();
                showState('rpStateSuccess');

            } catch {
                setStatus('error', 'Erro de conexão. Verifique sua internet e tente novamente.');
            } finally {
                setLoading(submitBtn, false);
            }
        }

        form.addEventListener('submit', async e => {
            e.preventDefault();
            const email = emailInput.value.trim();
            if (!email || !isValidEmail(email)) {
                setFieldError('rpEmail', 'rpEmailErr', true);
                emailInput.focus();
                return;
            }
            setFieldError('rpEmail', 'rpEmailErr', false);
            await submitRequest(email);
        });

        // Resend from success state
        if (resendBtn) {
            resendBtn.addEventListener('click', () => {
                showState('rpStateForm');
                setTimeout(() => emailInput.focus(), 80);
            });
        }
    }

    // ─────────────────────────────────────────────────────────
    // PAGE: redefinir-senha.html
    // ─────────────────────────────────────────────────────────
    if (isRedefinir) {
        const token = new URLSearchParams(location.search).get('token') || '';

        // ── Password strength ──
        const newPwInput     = document.getElementById('rpNewPw');
        const strengthFill   = document.getElementById('rpStrengthFill');
        const strengthLabel  = document.getElementById('rpStrengthLabel');

        function checkStrength(pw) {
            if (!pw || pw.length < 4) return { cls: '', text: '' };
            let score = 0;
            if (pw.length >= 8)  score++;
            if (pw.length >= 12) score++;
            if (/[A-Z]/.test(pw)) score++;
            if (/[a-z]/.test(pw)) score++;
            if (/[0-9]/.test(pw)) score++;
            if (/[^A-Za-z0-9]/.test(pw)) score++;
            if (score <= 2) return { cls: 'weak',       text: 'Fraca' };
            if (score <= 3) return { cls: 'medium',     text: 'Média' };
            if (score <= 5) return { cls: 'strong',     text: 'Forte' };
            return               { cls: 'very-strong', text: 'Muito forte' };
        }

        function isStrongEnough(pw) {
            return pw.length >= 8 && /[A-Z]/.test(pw) && /[a-z]/.test(pw) && /[0-9]/.test(pw);
        }

        if (newPwInput && strengthFill && strengthLabel) {
            newPwInput.addEventListener('input', () => {
                const { cls, text } = checkStrength(newPwInput.value);
                strengthFill.className = 'rp-strength-fill' + (cls ? ' ' + cls : '');
                strengthLabel.textContent = text;
            });
        }

        // ── Validate token on load ──
        async function validateToken() {
            if (!token) {
                showState('rpStateExpired');
                return;
            }

            try {
                const res = await fetch(`${API}/api/auth/validar-token-reset`, {
                    method: 'POST',
                    headers: { 'Content-Type': 'application/json' },
                    body: JSON.stringify({ token }),
                });
                if (!res.ok) {
                    showState('rpStateExpired');
                    return;
                }
                const tokenInput = document.getElementById('rpToken');
                if (tokenInput) tokenInput.value = token;
                showState('rpStateForm');
                if (newPwInput) newPwInput.focus();
            } catch {
                showState('rpStateExpired');
            }
        }

        // Run after a brief delay for UX (skeleton visible for at least ~400ms)
        setTimeout(validateToken, 400);

        // ── Submit ──
        const form       = document.getElementById('rpForm');
        const submitBtn  = document.getElementById('rpSubmitBtn');
        const confirmPw  = document.getElementById('rpConfirmPw');

        if (!form) return;

        // Blur validation
        newPwInput?.addEventListener('blur', () => {
            const pw = newPwInput.value;
            if (pw && !isStrongEnough(pw)) {
                setFieldError('rpNewPw', 'rpNewPwErr', true);
            } else if (pw) {
                setFieldError('rpNewPw', 'rpNewPwErr', false);
                setFieldValid('rpNewPw');
            }
        });
        confirmPw?.addEventListener('blur', () => {
            if (confirmPw.value && confirmPw.value !== newPwInput.value) {
                setFieldError('rpConfirmPw', 'rpConfirmPwErr', true);
            } else if (confirmPw.value) {
                setFieldError('rpConfirmPw', 'rpConfirmPwErr', false);
                setFieldValid('rpConfirmPw');
            }
        });
        newPwInput?.addEventListener('input', () => {
            if (newPwInput.classList.contains('error') && isStrongEnough(newPwInput.value)) {
                setFieldError('rpNewPw', 'rpNewPwErr', false);
            }
            clearStatus();
        });
        confirmPw?.addEventListener('input', () => {
            if (confirmPw.classList.contains('error') && confirmPw.value === newPwInput.value) {
                setFieldError('rpConfirmPw', 'rpConfirmPwErr', false);
            }
        });

        form.addEventListener('submit', async e => {
            e.preventDefault();
            const pw      = newPwInput?.value || '';
            const confirm = confirmPw?.value  || '';
            let valid = true;

            if (!pw || !isStrongEnough(pw)) {
                setFieldError('rpNewPw', 'rpNewPwErr', true);
                valid = false;
            } else {
                setFieldError('rpNewPw', 'rpNewPwErr', false);
            }
            if (!confirm || confirm !== pw) {
                setFieldError('rpConfirmPw', 'rpConfirmPwErr', true);
                valid = false;
            } else {
                setFieldError('rpConfirmPw', 'rpConfirmPwErr', false);
            }
            if (!valid) {
                (document.querySelector('.rp-input.error') || newPwInput)?.focus();
                return;
            }

            clearStatus();
            setLoading(submitBtn, true);

            try {
                const res = await fetch(`${API}/api/auth/redefinir-senha`, {
                    method: 'POST',
                    headers: { 'Content-Type': 'application/json' },
                    body: JSON.stringify({ token, novaSenha: pw }),
                });
                const data = await res.json();

                if (!res.ok) {
                    setStatus('error', data.message || 'Erro ao redefinir a senha. Tente novamente.');
                    return;
                }

                // Show success + countdown
                showState('rpStateSuccess');
                let count = 3;
                const cdEl = document.getElementById('rpCountdown');
                const timer = setInterval(() => {
                    count--;
                    if (cdEl) cdEl.textContent = count;
                    if (count <= 0) {
                        clearInterval(timer);
                        window.location.href = 'login.html';
                    }
                }, 1000);

            } catch {
                setStatus('error', 'Erro de conexão. Verifique sua internet e tente novamente.');
            } finally {
                setLoading(submitBtn, false);
            }
        });
    }
})();
