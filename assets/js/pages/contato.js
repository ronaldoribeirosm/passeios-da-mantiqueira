document.addEventListener('DOMContentLoaded', function () {
    const API_BASE = 'http://localhost:3001';

    // Hero zoom-out on load
    const heroBg = document.querySelector('.ct-hero-bg');
    if (heroBg) {
        requestAnimationFrame(() => setTimeout(() => heroBg.classList.add('loaded'), 80));
    }

    // ── DOM refs ─────────────────────────────────────────
    const form      = document.getElementById('ctForm');
    const submitBtn = document.getElementById('ctSubmitBtn');
    const formAlert = document.getElementById('ctFormAlert');
    const alertMsg  = document.getElementById('ctAlertMsg');
    const privCheck = document.getElementById('ct-privacidade');

    const fields = {
        nome:     { el: document.getElementById('ct-nome'),     err: document.getElementById('ct-nome-err') },
        email:    { el: document.getElementById('ct-email'),    err: document.getElementById('ct-email-err') },
        assunto:  { el: document.getElementById('ct-assunto'),  err: document.getElementById('ct-assunto-err') },
        mensagem: { el: document.getElementById('ct-mensagem'), err: document.getElementById('ct-mensagem-err') },
    };

    // ── Validators ───────────────────────────────────────
    const emailRe = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/;

    function getError(name) {
        const val = fields[name].el.value.trim();
        if (name === 'nome') {
            if (!val) return 'Por favor, informe seu nome.';
            if (val.length < 2) return 'Nome deve ter pelo menos 2 caracteres.';
        }
        if (name === 'email') {
            if (!val) return 'Por favor, informe seu e-mail.';
            if (!emailRe.test(val)) return 'Informe um endereço de e-mail válido.';
        }
        if (name === 'assunto') {
            if (!val) return 'Selecione um assunto.';
        }
        if (name === 'mensagem') {
            if (!val) return 'Por favor, escreva sua mensagem.';
            if (val.length < 20) return `A mensagem precisa ter ao menos 20 caracteres. (${val.length}/20)`;
        }
        return '';
    }

    function applyFieldState(name) {
        const { el, err } = fields[name];
        const msg = getError(name);
        el.classList.toggle('is-error', !!msg);
        el.classList.toggle('is-valid', !msg && !!el.value.trim());
        err.querySelector('.ct-err-msg').textContent = msg;
        err.classList.toggle('visible', !!msg);
        return !msg;
    }

    // Blur → validate; typing on error → revalidate
    Object.keys(fields).forEach(name => {
        fields[name].el.addEventListener('blur', () => applyFieldState(name));
        fields[name].el.addEventListener('input', () => {
            if (fields[name].el.classList.contains('is-error')) applyFieldState(name);
        });
    });

    // ── Alert helper ─────────────────────────────────────
    function showAlert(type, msg) {
        formAlert.className = `ct-form-alert ${type}`;
        const icon = formAlert.querySelector('i');
        if (icon) icon.className = type === 'success'
            ? 'fas fa-circle-check'
            : 'fas fa-circle-exclamation';
        alertMsg.textContent = msg;
    }

    function hideAlert() {
        formAlert.className = 'ct-form-alert';
    }

    // ── Button state helpers ──────────────────────────────
    function setLoading(on) {
        submitBtn.disabled = on;
        submitBtn.classList.toggle('loading', on);
        if (!on) submitBtn.classList.remove('loading');
    }

    function setSuccess() {
        submitBtn.classList.remove('loading');
        submitBtn.classList.add('success');
        submitBtn.disabled = true;
    }

    function resetBtn() {
        submitBtn.classList.remove('loading', 'success');
        submitBtn.disabled = false;
    }

    // ── Submit ────────────────────────────────────────────
    if (!form) return;

    form.addEventListener('submit', async function (e) {
        e.preventDefault();
        hideAlert();

        // Validate all fields
        const results = Object.keys(fields).map(name => applyFieldState(name));
        const allValid = results.every(Boolean);

        if (!privCheck.checked) {
            showAlert('error', 'Você precisa concordar com a Política de Privacidade para enviar a mensagem.');
            return;
        }

        if (!allValid) {
            const firstBad = Object.values(fields).find(f => f.el.classList.contains('is-error'));
            if (firstBad) firstBad.el.focus();
            showAlert('error', 'Corrija os campos destacados e tente novamente.');
            return;
        }

        setLoading(true);

        try {
            const payload = {
                nome:     fields.nome.el.value.trim(),
                email:    fields.email.el.value.trim(),
                assunto:  fields.assunto.el.value,
                mensagem: fields.mensagem.el.value.trim(),
            };

            const res = await fetch(`${API_BASE}/api/contato`, {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify(payload),
            });

            const data = await res.json().catch(() => ({}));

            if (res.ok) {
                setSuccess();
                form.reset();
                // Clear all field states
                Object.values(fields).forEach(({ el, err }) => {
                    el.classList.remove('is-valid', 'is-error');
                    err.classList.remove('visible');
                    err.querySelector('.ct-err-msg').textContent = '';
                });
                showAlert('success', 'Mensagem enviada com sucesso! Entraremos em contato em até 24 horas úteis.');
                formAlert.scrollIntoView({ behavior: 'smooth', block: 'nearest' });
            } else {
                resetBtn();
                showAlert('error', data.message || 'Não foi possível enviar. Tente novamente em instantes.');
            }
        } catch {
            resetBtn();
            showAlert('error', 'Erro de conexão. Verifique sua internet e tente novamente.');
        }
    });
});
