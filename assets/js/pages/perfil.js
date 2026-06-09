// assets/js/pages/perfil.js — Página Meu Perfil
(function () {
    'use strict';

    const API = 'http://localhost:3001';
    let _auth, _token, _user;
    let _ocorrenciaReservaId = null;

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
        initAvatarUpload();
        initModalCodigo();
        initModalOcorrencia();
        loadAll();
    });

    // ── Load everything in parallel ────────────────────────────────────────────

    async function loadAll() {
        await loadProfile();
        Promise.all([
            loadReservas(),
            loadProximos(),
            loadAvaliacoesCount(),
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

        const get = id => document.getElementById(id);

        // Hero
        const avatarImg = get('pfAvatarImg');
        if (_user.avatar_url) {
            avatarImg.src = /^https?:\/\//i.test(_user.avatar_url)
                ? _user.avatar_url
                : `${API}/${_user.avatar_url.replace(/^\//, '')}`;
        }

        const name = _user.nome_completo || 'Usuário';
        setText('pfName', name);
        setText('pfEmail', _user.email || '');

        const badgeEl = get('pfTypeBadge');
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

        // Sidebar sync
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
                setLoading(btn, false, 'Salvar Alterações');
            }
        });
    }

    // ── Avatar upload (POST /api/avatar) ───────────────────────────────────────

    function initAvatarUpload() {
        const input = document.getElementById('pfAvatarInput');
        if (!input) return;

        input.addEventListener('change', async function () {
            const file = this.files[0];
            if (!file || !file.type.startsWith('image/')) {
                toast('error', 'Arquivo inválido', 'Selecione uma imagem JPG, PNG ou WEBP.');
                return;
            }

            const formData = new FormData();
            formData.append('avatar', file);

            const avatarImg = document.getElementById('pfAvatarImg');
            const prevSrc = avatarImg.src;

            // Optimistic preview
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
        const btn = document.getElementById('pfBtnBuscarCep');
        const input = document.getElementById('pfInputCep');
        if (!btn || !input) return;

        const lookup = async () => {
            const cep = input.value.replace(/\D/g, '');
            if (cep.length !== 8) { toast('error', 'CEP inválido', 'Digite 8 dígitos.'); return; }

            btn.disabled = true;
            btn.innerHTML = '<i class="fas fa-spinner fa-spin"></i>';
            try {
                const res = await fetch(`https://viacep.com.br/ws/${cep}/json/`);
                const data = await res.json();
                if (data.erro) { toast('error', 'CEP não encontrado'); return; }
                setVal('pfInputLogradouro', data.logradouro || '');
                setVal('pfInputBairro',     data.bairro     || '');
                setVal('pfInputCidade',     data.localidade || '');
                setVal('pfInputEstado',     data.uf         || '');
                document.getElementById('pfInputNumero')?.focus();
            } catch {
                toast('error', 'Não foi possível buscar o CEP', 'Verifique sua conexão.');
            } finally {
                btn.disabled = false;
                btn.innerHTML = '<i class="fas fa-search"></i> <span>Buscar</span>';
            }
        };

        btn.addEventListener('click', lookup);
        input.addEventListener('keydown', e => { if (e.key === 'Enter') { e.preventDefault(); lookup(); } });

        // Auto-format CEP as user types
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
                document.getElementById(`pfPanel${cap(target)}`)?.classList.add('active');

                sessionStorage.setItem('pfActiveTab', target);
            });
        });

        // Restore last tab
        const saved = sessionStorage.getItem('pfActiveTab');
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
                    ? `${API}/${r.passeio.imagem_principal_url.replace(/\\/g, '/')}`
                    : 'assets/images/avatar-placeholder.svg';

                const data = r.data_disponivel?.data_hora_inicio
                    ? new Date(r.data_disponivel.data_hora_inicio).toLocaleString('pt-BR', {
                        day: '2-digit', month: 'long', year: 'numeric',
                        hour: '2-digit', minute: '2-digit'
                      })
                    : 'Data indisponível';

                const participantes = r.pagamento?.dados_pagamento?.participantes || '—';
                const metodo  = METODO_LABEL[r.pagamento?.metodo_pagamento] || 'Cartão';
                const total   = parseFloat(r.valor_total || 0).toLocaleString('pt-BR', { style: 'currency', currency: 'BRL' });
                const st      = STATUS_CONFIG[r.status_reserva] || { texto: r.status_reserva, cls: 'pf-status-pendente' };

                return `
                <article class="pf-reserva-card" data-id="${r.id}">
                    <div class="pf-reserva-img">
                        <img src="${imgSrc}" alt="${escHtml(r.passeio?.titulo || 'Passeio')}"
                             loading="lazy" onerror="this.src='assets/images/avatar-placeholder.svg'">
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
                                <i class="fas fa-circle" style="font-size:.5rem;" aria-hidden="true"></i>
                                ${st.texto}
                            </span>
                            <a href="passeio?id=${r.passeio?.id}" class="pf-btn-sm pf-btn-outline-sm">
                                <i class="fas fa-eye" aria-hidden="true"></i> Ver
                            </a>
                            ${podeCancel(r.status_reserva)
                                ? `<button class="pf-btn-sm pf-btn-cancel js-cancel"
                                           data-id="${r.id}" data-codigo="${escHtml(r.codigo_reserva)}">
                                       <i class="fas fa-times-circle" aria-hidden="true"></i> Cancelar
                                   </button>` : ''}
                            ${podeReportar(r)
                                ? `<button class="pf-btn-sm pf-btn-warn-sm js-reportar"
                                           data-id="${r.id}"
                                           data-codigo="${escHtml(r.codigo_reserva)}"
                                           data-passeio="${escHtml(r.passeio?.titulo || '')}">
                                       <i class="fas fa-exclamation-triangle" aria-hidden="true"></i> Problema
                                   </button>` : ''}
                        </div>
                    </div>
                </article>`;
            }).join('');

            // Cancelar
            list.querySelectorAll('.js-cancel').forEach(btn => {
                btn.addEventListener('click', async function () {
                    const id     = this.dataset.id;
                    const codigo = this.dataset.codigo;
                    if (!confirm(`Cancelar reserva ${codigo}? Esta ação não pode ser desfeita.`)) return;
                    try {
                        await apiFetch(`/api/reservas/${id}/cancelar`, { method: 'PATCH' });
                        toast('success', 'Reserva cancelada.');
                        await loadReservas();
                    } catch (err) {
                        toast('error', 'Erro ao cancelar', err.message);
                    }
                });
            });

            // Reportar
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
                    ? `${API}/${r.passeio.imagem_principal_url.replace(/\\/g, '/')}`
                    : 'assets/images/avatar-placeholder.svg';

                const data = r.data_disponivel?.data_hora_inicio
                    ? new Date(r.data_disponivel.data_hora_inicio).toLocaleString('pt-BR', {
                        weekday: 'long', day: '2-digit', month: 'long', year: 'numeric',
                        hour: '2-digit', minute: '2-digit'
                      })
                    : 'Data indisponível';

                const guiaNome = r.passeio?.guia?.nome_publico || 'Guia';

                return `
                <article class="pf-proximo-card">
                    <div class="pf-proximo-img">
                        <img src="${imgSrc}" alt="${escHtml(r.passeio?.titulo || 'Passeio')}"
                             loading="lazy" onerror="this.src='assets/images/avatar-placeholder.svg'">
                    </div>
                    <div class="pf-proximo-body">
                        <h3 class="pf-proximo-title">${escHtml(r.passeio?.titulo || 'Passeio')}</h3>
                        <div class="pf-proximo-meta">
                            <span><i class="fas fa-calendar-alt" aria-hidden="true"></i> ${data}</span>
                            <span><i class="fas fa-map-marker-alt" aria-hidden="true"></i> ${escHtml(r.passeio?.localizacao_geral || '')}</span>
                            <span><i class="fas fa-user-tie" aria-hidden="true"></i> Guia: ${escHtml(guiaNome)}</span>
                        </div>
                        <button class="pf-btn-codigo js-ver-codigo"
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

        } catch (err) {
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

    // ── Modal Código Check-in ──────────────────────────────────────────────────

    function initModalCodigo() {
        const modal    = document.getElementById('pfModalCodigo');
        const btnFechar = document.getElementById('pfBtnFecharCodigo');
        const btnCopiar = document.getElementById('pfBtnCopiarCodigo');
        if (!modal) return;

        btnFechar?.addEventListener('click', () => { modal.hidden = true; });
        modal.addEventListener('click', e => { if (e.target === modal) modal.hidden = true; });
        document.addEventListener('keydown', e => {
            if (e.key === 'Escape' && !modal.hidden) modal.hidden = true;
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
        document.getElementById('pfCodigoTexto').textContent      = codigo || '—';
        document.getElementById('pfCodigoPasseioNome').textContent = passeioNome || '';
        document.getElementById('pfCodigoData').textContent        = data || '';
        document.getElementById('pfModalCodigo').hidden = false;
    }

    // ── Modal Ocorrência ───────────────────────────────────────────────────────

    function initModalOcorrencia() {
        const modal     = document.getElementById('pfModalOcorrencia');
        const btnFechar = document.getElementById('pfBtnFecharOcorrencia');
        const btnCancel = document.getElementById('pfBtnCancelarOcorrencia');
        const btnEnviar = document.getElementById('pfBtnEnviarOcorrencia');
        if (!modal) return;

        const fechar = () => { modal.hidden = true; _ocorrenciaReservaId = null; };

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
                errEl.textContent = 'Selecione o tipo do problema.';
                errEl.hidden = false;
                return;
            }
            if (!descricao || descricao.length < 10) {
                errEl.textContent = 'Descreva o problema com pelo menos 10 caracteres.';
                errEl.hidden = false;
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
                errEl.textContent = err.message || 'Erro ao enviar. Tente novamente.';
                errEl.hidden = false;
            } finally {
                setLoading(btnEnviar, false, '<i class="fas fa-paper-plane"></i> Enviar Ocorrência');
            }
        });
    }

    function abrirModalOcorrencia(reservaId, codigo, passeio) {
        _ocorrenciaReservaId = reservaId;
        document.getElementById('pfOcorrenciaCodigo').textContent  = codigo  || '—';
        document.getElementById('pfOcorrenciaPasseio').textContent = passeio || '';
        document.getElementById('pfOcorrenciaTipo').value          = '';
        document.getElementById('pfOcorrenciaDescricao').value     = '';
        document.getElementById('pfOcorrenciaErro').hidden         = true;
        document.getElementById('pfModalOcorrencia').hidden = false;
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
        const icon = ICONS[type] || ICONS.info;

        const t = document.createElement('div');
        t.className = `pf-toast ${type}`;
        t.innerHTML = `
            <i class="fas ${icon} pf-toast-icon" aria-hidden="true"></i>
            <div class="pf-toast-body">
                <p class="pf-toast-title">${escHtml(title)}</p>
                ${msg ? `<p class="pf-toast-msg">${escHtml(msg)}</p>` : ''}
            </div>
            <button class="pf-toast-close" aria-label="Fechar">&times;</button>`;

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

    function setLoading(btn, loading, label) {
        if (!btn) return;
        btn.disabled = loading;
        if (loading) {
            btn.dataset.originalHtml = btn.innerHTML;
            btn.innerHTML = '<i class="fas fa-spinner fa-spin" aria-hidden="true"></i> ' + label;
        } else {
            btn.innerHTML = btn.dataset.originalHtml || label;
        }
    }

    function cap(str) {
        return str.charAt(0).toUpperCase() + str.slice(1);
    }

    function escHtml(str) {
        const d = document.createElement('div');
        d.textContent = str || '';
        return d.innerHTML;
    }

})();
