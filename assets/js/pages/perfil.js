// assets/js/pages/perfil.js — Página Meu Perfil
(function () {
    'use strict';

    const API = '';
    let _auth, _token, _user;
    let _ocorrenciaReservaId = null;
    let _cancelarReservaId   = null;

    // ── Bootstrap ──────────────────────────────────────────────────────────────

    document.addEventListener('DOMContentLoaded', () => {
        if (typeof Auth === 'undefined') {
            window.location.href = 'login.html?redirect=perfil.html';
            return;
        }
        _auth  = new Auth();
        _token = _auth.getTokenFromStorage();

        if (!_token) {
            window.location.href = 'login.html?redirect=perfil.html';
            return;
        }

        initTabs();
        initCepLookup();
        initFormSubmit();
        initPasswordChange();
        initPasswordToggles();
        initAvatarUpload();
        initModalCodigo();
        initModalOcorrencia();
        initModalCancelar();
        loadAll();
    });

    // ── Load everything ────────────────────────────────────────────────────────

    async function loadAll() {
        await loadProfile();
        Promise.all([
            loadReservas(),
            loadProximos(),
            loadAvaliacoesCount(),
            loadFavoritos(),
        ]);
    }

    // ── Fetch helper ───────────────────────────────────────────────────────────

    async function apiFetch(path, options = {}) {
        const res = await fetch(`${API}${path}`, {
            ...options,
            headers: {
                ...(options.body && !(options.body instanceof FormData)
                    ? { 'Content-Type': 'application/json' } : {}),
                Authorization: `Bearer ${_token}`,
                ...options.headers,
            },
        });
        const data = await res.json().catch(() => ({}));
        if (!res.ok) throw new Error(data.message || `Erro ${res.status}`);
        return data;
    }

    // ── Profile load ───────────────────────────────────────────────────────────

    async function loadProfile() {
        try {
            _user = await apiFetch('/api/perfil');
        } catch {
            toast('error', 'Erro ao carregar perfil', 'Tente recarregar a página.');
            return;
        }

        // Hero
        const avatarImg = document.getElementById('pfAvatarImg');
        if (_user.avatar_url && avatarImg) {
            avatarImg.src = /^https?:\/\//i.test(_user.avatar_url)
                ? _user.avatar_url
                : `${API}/${_user.avatar_url.replace(/^\//, '')}`;
        }

        setText('pfName',  _user.nome_completo || 'Usuário');
        setText('pfEmail', _user.email || '');

        const badgeEl = document.getElementById('pfTypeBadge');
        const BADGE_MAP = {
            admin:   ['Administrador', 'pf-badge-admin'],
            guia:    ['Guia',          'pf-badge-guia'],
            cliente: ['Cliente',       'pf-badge-cliente'],
        };
        const [label, cls] = BADGE_MAP[_user.tipo_de_usuario] || ['Cliente', 'pf-badge-cliente'];
        if (badgeEl) { badgeEl.textContent = label; badgeEl.className = `pf-type-badge ${cls}`; }

        // Form fields
        setVal('pfInputNome',         _user.nome_completo || '');
        setVal('pfInputCpf',          _user.cpf           || '');
        setVal('pfInputNascimento',   _user.data_nascimento
            ? _user.data_nascimento.split('T')[0] : '');
        setVal('pfInputBio',          _user.bio           || '');
        setVal('pfInputEmail',        _user.email         || '');
        setVal('pfInputTelefone',     _user.telefone       || '');
        setVal('pfInputCep',          _user.endereco_cep          || '');
        setVal('pfInputLogradouro',   _user.endereco_logradouro   || '');
        setVal('pfInputNumero',       _user.endereco_numero       || '');
        setVal('pfInputComplemento',  _user.endereco_complemento  || '');
        setVal('pfInputBairro',       _user.endereco_bairro       || '');
        setVal('pfInputCidade',       _user.endereco_cidade       || '');
        setVal('pfInputEstado',       _user.endereco_estado       || '');

        if (typeof window.sidebarUpdateUser === 'function') window.sidebarUpdateUser();
    }

    // ── Form submit (PUT /api/perfil) ──────────────────────────────────────────

    function initFormSubmit() {
        const form = document.getElementById('pfForm');
        if (!form) return;

        form.addEventListener('submit', async e => {
            e.preventDefault();
            const btn = document.getElementById('pfBtnSave');
            setLoading(btn, true, 'Salvando...');

            const body = {
                nome_completo:        getVal('pfInputNome'),
                telefone:             getVal('pfInputTelefone'),
                data_nascimento:      getVal('pfInputNascimento') || null,
                bio:                  getVal('pfInputBio'),
                endereco_cep:         getVal('pfInputCep'),
                endereco_logradouro:  getVal('pfInputLogradouro'),
                endereco_numero:      getVal('pfInputNumero'),
                endereco_complemento: getVal('pfInputComplemento'),
                endereco_bairro:      getVal('pfInputBairro'),
                endereco_cidade:      getVal('pfInputCidade'),
                endereco_estado:      getVal('pfInputEstado'),
            };

            try {
                _user = await apiFetch('/api/perfil', {
                    method: 'PUT',
                    body: JSON.stringify(body),
                });
                setText('pfName', _user.nome_completo || '');
                if (typeof window.sidebarUpdateUser === 'function') window.sidebarUpdateUser();
                toast('success', 'Perfil atualizado!', 'Suas informações foram salvas.');
            } catch (err) {
                toast('error', 'Erro ao salvar', err.message);
            } finally {
                setLoading(btn, false, '<i class="fas fa-save" aria-hidden="true"></i> Salvar Alterações');
            }
        });
    }

    // ── Password change — 2-step OTP flow ──────────────────────────────────────

    function initPasswordChange() {
        const btnSolicitar  = document.getElementById('pfBtnSenha');
        const btnConfirmar  = document.getElementById('pfBtnConfirmarSenha');
        const otpStep       = document.getElementById('pfOtpStep');
        const otpInfoText   = document.getElementById('pfOtpInfoText');
        const errEl         = document.getElementById('pfSenhaErro');
        if (!btnSolicitar) return;

        // Step 1: solicitar código OTP por e-mail
        btnSolicitar.addEventListener('click', async () => {
            const senhaAtual = document.getElementById('pfSenhaAtual')?.value || '';
            const senhaNova  = document.getElementById('pfSenhaNova')?.value  || '';
            const confirm    = document.getElementById('pfSenhaConfirm')?.value || '';

            errEl.hidden = true;

            if (!senhaAtual) {
                showError(errEl, 'Informe a senha atual antes de solicitar o código.');
                document.getElementById('pfSenhaAtual')?.focus();
                return;
            }
            if (senhaNova.length < 8) {
                showError(errEl, 'A nova senha deve ter no mínimo 8 caracteres.');
                document.getElementById('pfSenhaNova')?.focus();
                return;
            }
            if (senhaNova !== confirm) {
                showError(errEl, 'As senhas não coincidem. Verifique e tente novamente.');
                document.getElementById('pfSenhaConfirm')?.focus();
                return;
            }

            setLoading(btnSolicitar, true, 'Enviando código…');
            try {
                const data = await apiFetch('/api/auth/solicitar-codigo-senha', { method: 'POST' });
                // Show OTP step
                if (otpStep) otpStep.hidden = false;
                if (otpInfoText) otpInfoText.textContent = `Código enviado para ${data.email_mascarado || 'seu e-mail'}. Insira abaixo para confirmar.`;
                if (btnConfirmar) btnConfirmar.hidden = false;
                document.getElementById('pfSenhaCodigo')?.focus();
                setLoading(btnSolicitar, false, '<i class="fas fa-redo" aria-hidden="true"></i> Reenviar Código');
            } catch (err) {
                showError(errEl, err.message || 'Erro ao enviar código. Tente novamente.');
                setLoading(btnSolicitar, false, '<i class="fas fa-paper-plane" aria-hidden="true"></i> Enviar Código de Verificação');
            }
        });

        // Step 2: confirmar código + alterar senha
        if (btnConfirmar) {
            btnConfirmar.addEventListener('click', async () => {
                const senhaAtual = document.getElementById('pfSenhaAtual')?.value || '';
                const senhaNova  = document.getElementById('pfSenhaNova')?.value  || '';
                const codigo     = (document.getElementById('pfSenhaCodigo')?.value || '').replace(/\s/g, '');

                errEl.hidden = true;

                if (!codigo || codigo.length < 6) {
                    showError(errEl, 'Insira o código de 6 dígitos enviado para seu e-mail.');
                    document.getElementById('pfSenhaCodigo')?.focus();
                    return;
                }

                setLoading(btnConfirmar, true, 'Confirmando…');
                try {
                    await apiFetch('/api/senha', {
                        method: 'PUT',
                        body: JSON.stringify({ senhaAtual, novaSenha: senhaNova, codigo }),
                    });
                    // Reset all fields + hide OTP step
                    ['pfSenhaAtual', 'pfSenhaNova', 'pfSenhaConfirm', 'pfSenhaCodigo'].forEach(id => {
                        const el = document.getElementById(id);
                        if (el) el.value = '';
                    });
                    if (otpStep) otpStep.hidden = true;
                    if (btnConfirmar) btnConfirmar.hidden = true;
                    setLoading(btnSolicitar, false, '<i class="fas fa-paper-plane" aria-hidden="true"></i> Enviar Código de Verificação');
                    toast('success', 'Senha alterada!', 'Sua senha foi atualizada com sucesso.');
                } catch (err) {
                    showError(errEl, err.message || 'Erro ao confirmar. Verifique o código e tente novamente.');
                    setLoading(btnConfirmar, false, '<i class="fas fa-check-circle" aria-hidden="true"></i> Confirmar Alteração');
                }
            });
        }
    }

    function initPasswordToggles() {
        document.querySelectorAll('.pf-pw-toggle').forEach(btn => {
            btn.addEventListener('click', function () {
                const targetId = this.dataset.target;
                const input    = document.getElementById(targetId);
                if (!input) return;
                const isHidden = input.type === 'password';
                input.type = isHidden ? 'text' : 'password';
                const icon = this.querySelector('i');
                if (icon) {
                    icon.className = isHidden ? 'fas fa-eye-slash' : 'fas fa-eye';
                }
                this.setAttribute('aria-label', isHidden ? 'Ocultar senha' : 'Mostrar senha');
            });
        });
    }

    // ── Avatar upload (POST /api/avatar) ───────────────────────────────────────

    function initAvatarUpload() {
        const wrap  = document.getElementById('pfAvatarWrap');
        const input = document.getElementById('pfAvatarInput');
        if (!wrap || !input) return;

        const openPicker = () => input.click();

        wrap.addEventListener('click', openPicker);
        wrap.addEventListener('keydown', e => {
            if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); openPicker(); }
        });

        input.addEventListener('change', async function () {
            const file = this.files[0];
            if (!file || !file.type.startsWith('image/')) {
                toast('error', 'Arquivo inválido', 'Selecione uma imagem JPG, PNG ou WEBP.');
                return;
            }
            if (file.size > 5 * 1024 * 1024) {
                toast('error', 'Imagem muito grande', 'O arquivo deve ter no máximo 5 MB.');
                return;
            }

            const formData = new FormData();
            formData.append('avatar', file);

            const avatarImg = document.getElementById('pfAvatarImg');
            const prevSrc   = avatarImg.src;

            const reader = new FileReader();
            reader.onload = e => { avatarImg.src = e.target.result; };
            reader.readAsDataURL(file);

            try {
                const res = await apiFetch('/api/avatar', {
                    method: 'POST',
                    body: formData,
                });
                avatarImg.src = `${API}/${res.avatar_url.replace(/^\//, '')}`;
                if (typeof window.sidebarUpdateUser === 'function') window.sidebarUpdateUser();
                toast('success', 'Foto atualizada!');
            } catch (err) {
                avatarImg.src = prevSrc;
                toast('error', 'Erro ao enviar foto', err.message);
            }

            input.value = '';
        });
    }

    // ── CEP Lookup ─────────────────────────────────────────────────────────────

    function initCepLookup() {
        const btn   = document.getElementById('pfBtnBuscarCep');
        const input = document.getElementById('pfInputCep');
        if (!btn || !input) return;

        const lookup = async () => {
            const cep = input.value.replace(/\D/g, '');
            if (cep.length !== 8) { toast('error', 'CEP inválido', 'Digite 8 dígitos.'); return; }

            btn.disabled = true;
            btn.innerHTML = '<i class="fas fa-spinner fa-spin"></i>';
            try {
                const res  = await fetch(`https://viacep.com.br/ws/${cep}/json/`);
                const data = await res.json();
                if (data.erro) { toast('error', 'CEP não encontrado'); return; }
                setVal('pfInputLogradouro', data.logradouro || '');
                setVal('pfInputBairro',     data.bairro     || '');
                setVal('pfInputCidade',     data.localidade || '');
                setVal('pfInputEstado',     data.uf         || '');
                document.getElementById('pfInputNumero')?.focus();
                toast('success', 'Endereço encontrado!');
            } catch {
                toast('error', 'Não foi possível buscar o CEP', 'Verifique sua conexão.');
            } finally {
                btn.disabled = false;
                btn.innerHTML = '<i class="fas fa-search" aria-hidden="true"></i> <span>Buscar</span>';
            }
        };

        btn.addEventListener('click', lookup);
        input.addEventListener('keydown', e => {
            if (e.key === 'Enter') { e.preventDefault(); lookup(); }
        });

        input.addEventListener('input', function () {
            let v = this.value.replace(/\D/g, '').slice(0, 8);
            this.value = v.length > 5 ? `${v.slice(0,5)}-${v.slice(5)}` : v;
        });
    }

    // ── Tabs ───────────────────────────────────────────────────────────────────

    function initTabs() {
        const tabs   = document.querySelectorAll('.pf-tab');
        const panels = document.querySelectorAll('.pf-panel');

        tabs.forEach(tab => {
            tab.addEventListener('click', () => {
                const target = tab.dataset.tab;
                tabs.forEach(t => {
                    t.classList.remove('active');
                    t.setAttribute('aria-selected', 'false');
                });
                panels.forEach(p => p.classList.remove('active'));

                tab.classList.add('active');
                tab.setAttribute('aria-selected', 'true');

                const panelId = 'pfPanel' + cap(target);
                document.getElementById(panelId)?.classList.add('active');

                sessionStorage.setItem('pfActiveTab', target);
            });
        });

        const saved  = sessionStorage.getItem('pfActiveTab');
        const initial = saved || 'info';
        const t = document.querySelector(`.pf-tab[data-tab="${initial}"]`);
        if (t && initial !== 'info') t.click();
    }

    // ── Reservas ───────────────────────────────────────────────────────────────

    const STATUS_CONFIG = {
        confirmada:             { texto: 'Confirmada',             cls: 'pf-status-confirmada' },
        pendente_pagamento:     { texto: 'Aguardando Pagamento',   cls: 'pf-status-pendente'   },
        cancelada_pelo_usuario: { texto: 'Cancelada por você',     cls: 'pf-status-cancelada'  },
        cancelada_pelo_guia:    { texto: 'Cancelada pelo guia',    cls: 'pf-status-cancelada'  },
        concluida:              { texto: 'Concluída',              cls: 'pf-status-concluida'  },
        nao_compareceu:         { texto: 'Não compareceu',         cls: 'pf-status-cancelada'  },
    };

    const METODO_LABEL = { card: 'Cartão', pix: 'PIX', boleto: 'Boleto' };

    async function loadReservas() {
        const skeleton = document.getElementById('pfReservasSkeleton');
        const list     = document.getElementById('pfReservasList');
        const empty    = document.getElementById('pfReservasEmpty');
        if (!list) return;

        try {
            const reservas = await apiFetch('/api/reservas');

            setText('pfStatReservas', reservas.length);
            skeleton?.remove();

            if (reservas.length === 0) {
                empty.hidden = false;
                return;
            }

            const podeCancel  = s => s === 'confirmada' || s === 'pendente_pagamento';
            const podeReportar = r => {
                if (['cancelada_pelo_usuario', 'pendente_pagamento'].includes(r.status_reserva)) return false;
                if (r.status_reserva === 'concluida') return true;
                const inicio = r.data_disponivel?.data_hora_inicio;
                return inicio ? new Date() > new Date(inicio) : false;
            };

            list.innerHTML = reservas.map(r => {
                const imgSrc = r.passeio?.imagem_principal_url
                    ? resolveImg(r.passeio.imagem_principal_url)
                    : 'assets/images/avatar-placeholder.svg';

                const data = r.data_disponivel?.data_hora_inicio
                    ? new Date(r.data_disponivel.data_hora_inicio).toLocaleString('pt-BR', {
                        day: '2-digit', month: 'long', year: 'numeric',
                        hour: '2-digit', minute: '2-digit'
                      })
                    : 'Data indisponível';

                const participantes = r.pagamento?.dados_pagamento?.participantes || '—';
                const metodo  = METODO_LABEL[r.pagamento?.metodo_pagamento] || 'Cartão';
                const total   = parseFloat(r.valor_total || 0)
                    .toLocaleString('pt-BR', { style: 'currency', currency: 'BRL' });
                const st      = STATUS_CONFIG[r.status_reserva]
                    || { texto: r.status_reserva, cls: 'pf-status-pendente' };

                return `
                <article class="pf-reserva-card" data-id="${r.id}" role="listitem">
                    <div class="pf-reserva-img">
                        <img src="${imgSrc}" alt="${escHtml(r.passeio?.titulo || 'Passeio')}"
                             loading="lazy"
                             onerror="this.src='assets/images/avatar-placeholder.svg'">
                    </div>
                    <div class="pf-reserva-body">
                        <h3 class="pf-reserva-title">${escHtml(r.passeio?.titulo || 'Passeio')}</h3>
                        <div class="pf-reserva-meta">
                            <span><i class="fas fa-hashtag" aria-hidden="true"></i> ${escHtml(r.codigo_reserva)}</span>
                            <span><i class="fas fa-calendar-alt" aria-hidden="true"></i> ${data}</span>
                            <span><i class="fas fa-users" aria-hidden="true"></i> ${participantes} pessoa(s)</span>
                            <span><i class="fas fa-credit-card" aria-hidden="true"></i> ${metodo} · ${total}</span>
                        </div>
                        <div class="pf-reserva-footer">
                            <span class="pf-status ${st.cls}">
                                <i class="fas fa-circle" style="font-size:.45rem" aria-hidden="true"></i>
                                ${st.texto}
                            </span>
                            <a href="passeio?id=${r.passeio?.id}" class="pf-btn-sm pf-btn-outline-sm">
                                <i class="fas fa-eye" aria-hidden="true"></i> Ver
                            </a>
                            ${podeCancel(r.status_reserva)
                                ? `<button class="pf-btn-sm pf-btn-cancel js-cancel"
                                           data-id="${r.id}"
                                           data-codigo="${escHtml(r.codigo_reserva)}"
                                           type="button">
                                       <i class="fas fa-times-circle" aria-hidden="true"></i> Cancelar
                                   </button>` : ''}
                            ${podeReportar(r)
                                ? `<button class="pf-btn-sm pf-btn-warn-sm js-reportar"
                                           data-id="${r.id}"
                                           data-codigo="${escHtml(r.codigo_reserva)}"
                                           data-passeio="${escHtml(r.passeio?.titulo || '')}"
                                           type="button">
                                       <i class="fas fa-exclamation-triangle" aria-hidden="true"></i> Problema
                                   </button>` : ''}
                        </div>
                    </div>
                </article>`;
            }).join('');

            list.querySelectorAll('.js-cancel').forEach(btn => {
                btn.addEventListener('click', function () {
                    abrirModalCancelar(this.dataset.id, this.dataset.codigo);
                });
            });

            list.querySelectorAll('.js-reportar').forEach(btn => {
                btn.addEventListener('click', function () {
                    abrirModalOcorrencia(this.dataset.id, this.dataset.codigo, this.dataset.passeio);
                });
            });

        } catch (err) {
            skeleton?.remove();
            empty.hidden = false;
            toast('error', 'Erro ao carregar reservas', err.message);
        }
    }

    // ── Próximos Passeios ──────────────────────────────────────────────────────

    async function loadProximos() {
        const skeleton = document.getElementById('pfProximosSkeleton');
        const list     = document.getElementById('pfProximosList');
        const empty    = document.getElementById('pfProximosEmpty');
        if (!list) return;

        try {
            const reservas = await apiFetch('/api/reservas/proximos');
            skeleton?.remove();

            if (reservas.length === 0) {
                empty.hidden = false;
                return;
            }

            list.innerHTML = reservas.map(r => {
                const imgSrc = r.passeio?.imagem_principal_url
                    ? resolveImg(r.passeio.imagem_principal_url)
                    : 'assets/images/avatar-placeholder.svg';

                const data = r.data_disponivel?.data_hora_inicio
                    ? new Date(r.data_disponivel.data_hora_inicio).toLocaleString('pt-BR', {
                        weekday: 'long', day: '2-digit', month: 'long',
                        year: 'numeric', hour: '2-digit', minute: '2-digit'
                      })
                    : 'Data indisponível';

                const guiaNome = r.passeio?.guia?.nome_publico || 'Guia';

                return `
                <article class="pf-proximo-card" role="listitem">
                    <div class="pf-proximo-img">
                        <img src="${imgSrc}" alt="${escHtml(r.passeio?.titulo || 'Passeio')}"
                             loading="lazy"
                             onerror="this.src='assets/images/avatar-placeholder.svg'">
                    </div>
                    <div class="pf-proximo-body">
                        <h3 class="pf-proximo-title">${escHtml(r.passeio?.titulo || 'Passeio')}</h3>
                        <div class="pf-proximo-meta">
                            <span><i class="fas fa-calendar-alt" aria-hidden="true"></i> ${data}</span>
                            <span><i class="fas fa-map-marker-alt" aria-hidden="true"></i> ${escHtml(r.passeio?.localizacao_geral || '')}</span>
                            <span><i class="fas fa-user-tie" aria-hidden="true"></i> Guia: ${escHtml(guiaNome)}</span>
                        </div>
                        <button class="pf-btn-codigo js-ver-codigo" type="button"
                                data-codigo="${escHtml(r.codigo_reserva)}"
                                data-passeio="${escHtml(r.passeio?.titulo || '')}"
                                data-data="${escHtml(data)}">
                            <i class="fas fa-qrcode" aria-hidden="true"></i> Ver Código
                        </button>
                    </div>
                </article>`;
            }).join('');

            list.querySelectorAll('.js-ver-codigo').forEach(btn => {
                btn.addEventListener('click', function () {
                    abrirModalCodigo(this.dataset.codigo, this.dataset.passeio, this.dataset.data);
                });
            });

        } catch {
            skeleton?.remove();
            empty.hidden = false;
        }
    }

    // ── Avaliações count ───────────────────────────────────────────────────────

    async function loadAvaliacoesCount() {
        try {
            const data = await apiFetch('/api/minhas-avaliacoes/count');
            setText('pfStatAvaliacoes', data.total ?? 0);
        } catch { /* não crítico */ }
    }

    // ── Favoritos ──────────────────────────────────────────────────────────────

    async function loadFavoritos() {
        const skeleton = document.getElementById('pfFavoritosSkeleton');
        const list     = document.getElementById('pfFavoritosList');
        const empty    = document.getElementById('pfFavoritosEmpty');
        if (!list) return;

        try {
            const passeios = await apiFetch('/api/favoritos/passeios');
            skeleton?.remove();

            setText('pfStatFavoritos', passeios.length);

            if (passeios.length === 0) {
                empty.hidden = false;
                return;
            }

            const DIFF_MAP = {
                facil:    ['Fácil',    'pf-fav-diff--facil'],
                moderado: ['Moderado', 'pf-fav-diff--moderado'],
                dificil:  ['Difícil',  'pf-fav-diff--dificil'],
            };

            list.innerHTML = passeios.map(p => {
                const imgSrc = p.imagem_principal_url
                    ? resolveImg(p.imagem_principal_url)
                    : 'assets/images/avatar-placeholder.svg';

                const preco = parseFloat(p.preco || 0)
                    .toLocaleString('pt-BR', { style: 'currency', currency: 'BRL' });

                const notaMedia = p.avaliacoes?.length
                    ? (p.avaliacoes.reduce((a, b) => a + b.nota, 0) / p.avaliacoes.length).toFixed(1)
                    : null;

                const [diffLabel, diffCls] = DIFF_MAP[p.dificuldade] || ['', ''];

                const horas = p.duracao_horas
                    ? (parseFloat(p.duracao_horas) >= 1
                        ? `${parseFloat(p.duracao_horas).toFixed(0)}h`
                        : `${Math.round(parseFloat(p.duracao_horas) * 60)}min`)
                    : '';

                return `
                <a href="passeio?id=${p.id}" class="pf-fav-card" role="listitem"
                   aria-label="${escHtml(p.titulo)}">
                    <div class="pf-fav-img">
                        <img src="${imgSrc}" alt="${escHtml(p.titulo)}"
                             loading="lazy"
                             onerror="this.src='assets/images/avatar-placeholder.svg'">
                        ${diffLabel
                            ? `<span class="pf-fav-diff ${diffCls}" aria-label="Dificuldade: ${diffLabel}">${diffLabel}</span>`
                            : ''}
                    </div>
                    <div class="pf-fav-body">
                        <h3 class="pf-fav-title">${escHtml(p.titulo)}</h3>
                        <p class="pf-fav-loc">
                            <i class="fas fa-map-marker-alt" aria-hidden="true"></i>
                            ${escHtml(p.localizacao_geral || '')}
                            ${horas ? `<span aria-label="Duração">· ${horas}</span>` : ''}
                        </p>
                    </div>
                    <div class="pf-fav-footer">
                        <span class="pf-fav-price">${preco}<small style="font-weight:400;font-size:.75em;color:#888"> /pessoa</small></span>
                        ${notaMedia
                            ? `<span class="pf-fav-rating">
                                   <i class="fas fa-star" aria-hidden="true"></i>
                                   ${notaMedia}
                               </span>`
                            : ''}
                    </div>
                </a>`;
            }).join('');

        } catch (err) {
            skeleton?.remove();
            empty.hidden = false;
            if (err.message && !err.message.includes('404')) {
                toast('error', 'Erro ao carregar favoritos', err.message);
            }
        }
    }

    // ── Modal: Código Check-in ─────────────────────────────────────────────────

    function initModalCodigo() {
        const modal     = document.getElementById('pfModalCodigo');
        const btnFechar = document.getElementById('pfBtnFecharCodigo');
        const btnFooter = document.getElementById('pfBtnFecharCodigoFooter');
        const btnCopiar = document.getElementById('pfBtnCopiarCodigo');
        if (!modal) return;

        const fechar = () => { modal.hidden = true; };

        btnFechar?.addEventListener('click', fechar);
        btnFooter?.addEventListener('click', fechar);
        modal.addEventListener('click', e => { if (e.target === modal) fechar(); });
        document.addEventListener('keydown', e => {
            if (e.key === 'Escape' && !modal.hidden) fechar();
        });

        btnCopiar?.addEventListener('click', async function () {
            const codigo = document.getElementById('pfCodigoTexto')?.textContent || '';
            try {
                await navigator.clipboard.writeText(codigo);
                this.innerHTML = '<i class="fas fa-check" aria-hidden="true"></i> Copiado!';
                setTimeout(() => {
                    this.innerHTML = '<i class="fas fa-copy" aria-hidden="true"></i> Copiar Código';
                }, 2000);
            } catch {
                toast('error', 'Não foi possível copiar', 'Selecione e copie manualmente.');
            }
        });
    }

    function abrirModalCodigo(codigo, passeioNome, data) {
        setText('pfCodigoTexto',       codigo      || '—');
        setText('pfCodigoPasseioNome', passeioNome || '');
        setText('pfCodigoData',        data        || '');
        document.getElementById('pfModalCodigo').hidden = false;
    }

    // ── Modal: Ocorrência ──────────────────────────────────────────────────────

    function initModalOcorrencia() {
        const modal     = document.getElementById('pfModalOcorrencia');
        const btnFechar = document.getElementById('pfBtnFecharOcorrencia');
        const btnCancel = document.getElementById('pfBtnCancelarOcorrencia');
        const btnEnviar = document.getElementById('pfBtnEnviarOcorrencia');
        if (!modal) return;

        const fechar = () => {
            modal.hidden = true;
            _ocorrenciaReservaId = null;
        };

        btnFechar?.addEventListener('click', fechar);
        btnCancel?.addEventListener('click', fechar);
        modal.addEventListener('click', e => { if (e.target === modal) fechar(); });
        document.addEventListener('keydown', e => {
            if (e.key === 'Escape' && !modal.hidden) fechar();
        });

        btnEnviar?.addEventListener('click', async () => {
            const tipo      = document.getElementById('pfOcorrenciaTipo')?.value;
            const descricao = document.getElementById('pfOcorrenciaDescricao')?.value.trim();
            const errEl     = document.getElementById('pfOcorrenciaErro');

            errEl.hidden = true;

            if (!tipo) {
                showError(errEl, 'Selecione o tipo do problema.');
                return;
            }
            if (!descricao || descricao.length < 10) {
                showError(errEl, 'Descreva o problema com pelo menos 10 caracteres.');
                return;
            }

            setLoading(btnEnviar, true, 'Enviando...');
            try {
                await apiFetch(`/api/reservas/${_ocorrenciaReservaId}/ocorrencia`, {
                    method: 'POST',
                    body: JSON.stringify({ tipo, descricao }),
                });
                fechar();
                toast('success', 'Ocorrência registrada!', 'Nossa equipe analisará em breve.');
            } catch (err) {
                showError(errEl, err.message || 'Erro ao enviar. Tente novamente.');
            } finally {
                setLoading(btnEnviar, false,
                    '<i class="fas fa-paper-plane" aria-hidden="true"></i> Enviar Ocorrência');
            }
        });
    }

    function abrirModalOcorrencia(reservaId, codigo, passeio) {
        _ocorrenciaReservaId = reservaId;
        setText('pfOcorrenciaCodigo',  codigo  || '—');
        setText('pfOcorrenciaPasseio', passeio || '');
        const tipoEl = document.getElementById('pfOcorrenciaTipo');
        const descEl = document.getElementById('pfOcorrenciaDescricao');
        const errEl  = document.getElementById('pfOcorrenciaErro');
        if (tipoEl) tipoEl.value = '';
        if (descEl) descEl.value = '';
        if (errEl)  errEl.hidden = true;
        document.getElementById('pfModalOcorrencia').hidden = false;
    }

    // ── Modal: Cancelar Reserva ────────────────────────────────────────────────

    function initModalCancelar() {
        const modal     = document.getElementById('pfModalCancelar');
        const btnFechar = document.getElementById('pfBtnFecharCancelar');
        const btnVoltar = document.getElementById('pfBtnFecharCancelarFooter');
        const btnConf   = document.getElementById('pfBtnConfirmarCancelar');
        if (!modal) return;

        const fechar = () => {
            modal.hidden = true;
            _cancelarReservaId = null;
            const errEl = document.getElementById('pfCancelarErro');
            if (errEl) errEl.hidden = true;
        };

        btnFechar?.addEventListener('click', fechar);
        btnVoltar?.addEventListener('click', fechar);
        modal.addEventListener('click', e => { if (e.target === modal) fechar(); });
        document.addEventListener('keydown', e => {
            if (e.key === 'Escape' && !modal.hidden) fechar();
        });

        btnConf?.addEventListener('click', async function () {
            if (!_cancelarReservaId) return;
            const errEl = document.getElementById('pfCancelarErro');
            errEl.hidden = true;

            setLoading(btnConf, true, 'Cancelando...');
            try {
                await apiFetch(`/api/reservas/${_cancelarReservaId}/cancelar`, { method: 'PATCH' });
                fechar();
                toast('success', 'Reserva cancelada.');
                await loadReservas();
            } catch (err) {
                showError(errEl, err.message || 'Erro ao cancelar. Tente novamente.');
            } finally {
                setLoading(btnConf, false,
                    '<i class="fas fa-times" aria-hidden="true"></i> Sim, cancelar');
            }
        });
    }

    function abrirModalCancelar(reservaId, codigo) {
        _cancelarReservaId = reservaId;
        setText('pfCancelarCodigo', codigo || '—');
        const errEl = document.getElementById('pfCancelarErro');
        if (errEl) errEl.hidden = true;
        document.getElementById('pfModalCancelar').hidden = false;
    }

    // ── Toast ──────────────────────────────────────────────────────────────────

    function toast(type, title, msg = '') {
        const c = document.getElementById('pfToastContainer');
        if (!c) return;

        const ICONS = {
            success: 'fa-check-circle',
            error:   'fa-exclamation-circle',
            info:    'fa-info-circle',
        };

        const t = document.createElement('div');
        t.className = `pf-toast ${type}`;
        t.setAttribute('role', 'status');
        t.innerHTML = `
            <i class="fas ${ICONS[type] || ICONS.info} pf-toast-icon" aria-hidden="true"></i>
            <div class="pf-toast-body">
                <p class="pf-toast-title">${escHtml(title)}</p>
                ${msg ? `<p class="pf-toast-msg">${escHtml(msg)}</p>` : ''}
            </div>
            <button class="pf-toast-close" aria-label="Fechar notificação">&times;</button>`;

        let dismissed = false;
        const dismiss = () => {
            if (dismissed) return;
            dismissed = true;
            t.classList.add('hiding');
            t.addEventListener('animationend', () => t.remove(), { once: true });
        };

        t.querySelector('.pf-toast-close').addEventListener('click', dismiss);
        c.appendChild(t);
        setTimeout(dismiss, 4500);
    }

    // ── Helpers ────────────────────────────────────────────────────────────────

    function resolveImg(path) {
        if (!path) return 'assets/images/avatar-placeholder.svg';
        if (/^https?:\/\//i.test(path)) return path;
        return path.replace(/^\.\.\//, '/').replace(/^([^/])/, '/$1');
    }

    function setText(id, value) {
        const el = document.getElementById(id);
        if (el) el.textContent = value;
    }

    function setVal(id, value) {
        const el = document.getElementById(id);
        if (el) el.value = value;
    }

    function getVal(id) {
        return (document.getElementById(id)?.value || '').trim();
    }

    function showError(el, msg) {
        if (!el) return;
        el.textContent = msg;
        el.hidden = false;
    }

    function setLoading(btn, loading, label) {
        if (!btn) return;
        btn.disabled = loading;
        if (loading) {
            btn.dataset.originalHtml = btn.innerHTML;
            btn.innerHTML = `<i class="fas fa-spinner fa-spin" aria-hidden="true"></i> ${label}`;
        } else {
            btn.innerHTML = btn.dataset.originalHtml || label;
        }
    }

    function cap(str) {
        return str.charAt(0).toUpperCase() + str.slice(1);
    }

    function escHtml(str) {
        const d = document.createElement('div');
        d.textContent = String(str || '');
        return d.innerHTML;
    }

})();
