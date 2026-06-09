// js/perfil-features.js
document.addEventListener('DOMContentLoaded', function() {
    const auth = new Auth();
    let currentUser = auth.getCurrentUser();

    new SidebarMenuHandler({
        menuToggleSelector: '.page-menu-toggle',
        sidebarMenuId: 'sidebarMenuPerfil',
        menuOverlayId: 'menuOverlayPerfil'
    });

    // --- Elementos da Sidebar da Página de Perfil ---
    const sidebarProfileImgPerfil = document.getElementById('sidebarProfileImgPerfil');
    const sidebarProfileNamePerfil = document.getElementById('sidebarProfileNamePerfil');
    const sidebarProfileEmailPerfil = document.getElementById('sidebarProfileEmailPerfil');
    const sidebarLinkMeuPerfilPerfil = document.getElementById('sidebarLinkMeuPerfilPerfil');
    const sidebarLinkCriarPasseioPerfil = document.getElementById('sidebarLinkCriarPasseioPerfil');
    const sidebarLinkAvaliacoesPerfil = document.getElementById('sidebarLinkAvaliacoesPerfil');
    const sidebarLinkFavoritosPerfil = document.getElementById('sidebarLinkFavoritosPerfil');
    const sidebarLinkConfiguracoesPerfil = document.getElementById('sidebarLinkConfiguracoesPerfil');
    const sidebarLinkAuthPerfil = document.getElementById('sidebarLinkAuthPerfil');
    const profileLogoutLink = document.getElementById('profileLogoutLink');

    const userSpecificLinksPerfilPage = [
        sidebarLinkMeuPerfilPerfil, sidebarLinkCriarPasseioPerfil, sidebarLinkAvaliacoesPerfil,
        sidebarLinkFavoritosPerfil, sidebarLinkConfiguracoesPerfil
    ];

    function updateProfilePageSidebarStatus() {
        currentUser = auth.getCurrentUser();
        if (currentUser) {
            if (sidebarProfileImgPerfil) {
                sidebarProfileImgPerfil.src = currentUser.avatar_url || 'assets/images/ImagemUsuario.jpg';
                sidebarProfileImgPerfil.style.display = 'block';
            }
            if (sidebarProfileNamePerfil) sidebarProfileNamePerfil.textContent = currentUser.nome_completo;
            if (sidebarProfileEmailPerfil) sidebarProfileEmailPerfil.textContent = currentUser.email;

            userSpecificLinksPerfilPage.forEach(link => {
                if (link) {
                    if (link.id === 'sidebarLinkCriarPasseioPerfil') {
                        link.style.display = currentUser.tipo_de_usuario === 'guia' ? 'list-item' : 'none';
                    } else {
                        link.style.display = 'list-item';
                    }
                }
            });

            if (sidebarLinkAuthPerfil) {
                sidebarLinkAuthPerfil.innerHTML = `<a href="#" id="sidebarLogoutLinkPerfilPage"><i class="fas fa-sign-out-alt"></i> Sair</a>`;
                document.getElementById('sidebarLogoutLinkPerfilPage')?.addEventListener('click', handleLogout);
            }
            if (profileLogoutLink) {
                 profileLogoutLink.innerHTML = `<i class="fas fa-sign-out-alt"></i> Sair`;
                 profileLogoutLink.href = "#"; 
                 profileLogoutLink.addEventListener('click', handleLogout);
            }

        } else {
            if (sidebarProfileImgPerfil) sidebarProfileImgPerfil.style.display = 'none';
            if (sidebarProfileNamePerfil) sidebarProfileNamePerfil.textContent = 'Visitante';
            if (sidebarProfileEmailPerfil) sidebarProfileEmailPerfil.textContent = 'Faça login';
            userSpecificLinksPerfilPage.forEach(link => { if (link) link.style.display = 'none'; });
            if (sidebarLinkAuthPerfil) {
                sidebarLinkAuthPerfil.innerHTML = `<a href="login.html?redirect=perfil.html"><i class="fas fa-sign-in-alt"></i> Login / Cadastro</a>`;
            }
             if (profileLogoutLink) {
                profileLogoutLink.innerHTML = `<i class="fas fa-sign-in-alt"></i> Login / Cadastro`;
                profileLogoutLink.href = "login.html?redirect=perfil.html";
                profileLogoutLink.removeEventListener('click', handleLogout);
            }
        }
    }
    
    function handleLogout(e) {
        e.preventDefault();
        auth.logout();
        updateProfilePageSidebarStatus(); 
        window.location.href = 'login.html';
    }

    // --- Elementos do Conteúdo Principal do Perfil ---
    const profileDisplayName = document.getElementById('profileDisplayName');
    const profileDisplayEmail = document.getElementById('profileDisplayEmail');
    const profileAvatarDisplay = document.getElementById('profileAvatarDisplay');
    const avatarUploadInput = document.getElementById('avatarUploadInput');
    const editAvatarButton = document.getElementById('editAvatarButton');

    const profileEditForm = document.getElementById('profileEditForm');
    const profileNameInput = document.getElementById('profile-name');
    const profileEmailFormInput = document.getElementById('profile-email-form');
    const profilePhoneInput = document.getElementById('profile-phone');
    const profileBirthdateInput = document.getElementById('profile-birthdate');
    const profileBioInput = document.getElementById('profile-bio');
    const profileFormStatus = document.getElementById('profileFormStatus');

    const statPasseiosCriados = document.getElementById('statPasseiosCriados');
    const statPasseiosReservados = document.getElementById('statPasseiosReservados');
    const statAvaliacoesFeitas = document.getElementById('statAvaliacoesFeitas');

    const creatorStatusBanner = document.getElementById('creatorStatusBanner');

    const profileNavLinks = document.querySelectorAll('.profile-menu .profile-nav-link');
    const profileContentSections = document.querySelectorAll('.profile-content .content-section');
    const meusPasseiosNavTabs = document.querySelectorAll('#meusPasseiosContent .tabs .tab-btn');
    const meusPasseiosContentTabs = document.querySelectorAll('#meusPasseiosContent .tab-content');
    const listaPasseiosCriadosDiv = document.getElementById('listaPasseiosCriados');
    const emptyPasseiosCriadosDiv = document.getElementById('emptyPasseiosCriados');
    const listaPasseiosReservadosDiv = document.getElementById('listaPasseiosReservados');
    const emptyPasseiosReservadosDiv = document.getElementById('emptyPasseiosReservados');
    const listaProximosPasseiosDiv = document.getElementById('listaProximosPasseios');
    const emptyProximosPasseiosDiv = document.getElementById('emptyProximosPasseios');

    function displayProfileFormStatus(element, message, type) {
        if (!element) return;
        element.innerHTML = message;
        element.className = 'form-status-message-profile';
        element.classList.add(type, 'visible');
        setTimeout(() => { element.classList.remove('visible'); }, 4000);
    }
    
    function animateListItems(containerSelector) {
        const items = document.querySelectorAll(`${containerSelector} .passeio-item`);
        items.forEach((item, index) => {
            item.style.transitionDelay = `${index * 0.07}s`;
            void item.offsetWidth; 
            item.classList.add('visible');
        });
    }

    function loadProfileData() {
        currentUser = auth.getCurrentUser();
        if (!currentUser) {
            window.location.href = `login.html?redirect=perfil.html`;
            return;
        }

        if (profileDisplayName) profileDisplayName.textContent = currentUser.nome_completo;
        if (profileDisplayEmail) profileDisplayEmail.textContent = currentUser.email;
        if (profileAvatarDisplay) profileAvatarDisplay.src = currentUser.avatar_url || 'assets/images/ImagemUsuario.jpg';
        if (profileNameInput) profileNameInput.value = currentUser.nome_completo || '';
        if (profileEmailFormInput) profileEmailFormInput.value = currentUser.email || '';
        if (profilePhoneInput) profilePhoneInput.value = currentUser.telefone || '';
        if (profileBirthdateInput) profileBirthdateInput.value = currentUser.data_nascimento ? currentUser.data_nascimento.split('T')[0] : '';
        if (profileBioInput) profileBioInput.value = currentUser.bio || '';

        if (creatorStatusBanner) creatorStatusBanner.style.display = 'none';

        loadPasseiosReservados();
        loadProximosPasseios();
        updateProfilePageSidebarStatus();
        loadAvaliacoesFeitasCount();
    }

    if (profileEditForm) {
        profileEditForm.addEventListener('submit', function(e) {
            e.preventDefault();
            const updatedData = {
                nome_completo: profileNameInput.value,
                telefone: profilePhoneInput.value,
                data_nascimento: profileBirthdateInput.value || null,
                bio: profileBioInput.value
            };
            if (auth.updateCurrentUserData(updatedData)) {
                displayProfileFormStatus(profileFormStatus, '<i class="fas fa-check-circle"></i> Perfil atualizado com sucesso!', 'success');
                if (profileDisplayName) profileDisplayName.textContent = updatedData.nome_completo;
                updateProfilePageSidebarStatus();
            } else {
                displayProfileFormStatus(profileFormStatus, '<i class="fas fa-exclamation-circle"></i> Erro ao atualizar o perfil.', 'error');
            }
        });
    }

    if (editAvatarButton && avatarUploadInput && profileAvatarDisplay) {
        editAvatarButton.addEventListener('click', () => avatarUploadInput.click());
        avatarUploadInput.addEventListener('change', function(event) {
            const file = event.target.files[0];
            if (file && file.type.startsWith('image/')) {
                const reader = new FileReader();
                reader.onload = function(e) {
                    profileAvatarDisplay.src = e.target.result;
                    if (auth.updateCurrentUserData({ avatar_url: e.target.result })) {
                        updateProfilePageSidebarStatus();
                        displayProfileFormStatus(profileFormStatus, '<i class="fas fa-image"></i> Foto de perfil atualizada!', 'success');
                    }
                }
                reader.readAsDataURL(file);
            } else if (file) {
                displayProfileFormStatus(profileFormStatus, '<i class="fas fa-exclamation-triangle"></i> Selecione um arquivo de imagem válido (JPG, PNG).', 'error');
            }
        });
    }

    async function loadPasseiosCriados() {
        if (!listaPasseiosCriadosDiv || !emptyPasseiosCriadosDiv || !currentUser) return;

        const token = auth.getTokenFromStorage();
        try {
            const response = await fetch('http://localhost:3001/api/meus-passeios', {
                headers: token ? { 'Authorization': `Bearer ${token}` } : {}
            });
            if (!response.ok) throw new Error('Falha ao buscar passeios');
            const meusPasseios = await response.json();

            if (statPasseiosCriados) statPasseiosCriados.textContent = meusPasseios.length;

            if (meusPasseios.length === 0) {
                listaPasseiosCriadosDiv.innerHTML = '';
                emptyPasseiosCriadosDiv.style.display = 'block';
            } else {
                emptyPasseiosCriadosDiv.style.display = 'none';
                listaPasseiosCriadosDiv.innerHTML = meusPasseios.map(passeio => {
                    const primeiraData = passeio.datas_disponiveis?.length > 0
                        ? formatDate(passeio.datas_disponiveis[0].data_hora_inicio.split('T')[0])
                        : 'N/A';
                    const imgSrc = passeio.imagem_principal_url
                        ? `http://localhost:3001/${passeio.imagem_principal_url.replace(/\\/g, '/')}`
                        : 'assets/images/placeholder-passeio.svg';
                    return `
                    <div class="passeio-item">
                        <div class="passeio-image">
                            <img src="${imgSrc}" alt="${passeio.titulo}">
                        </div>
                        <div class="passeio-details">
                            <h3>${passeio.titulo}</h3>
                            <div class="passeio-meta">
                                <span><i class="fas fa-calendar-alt"></i> ${primeiraData}</span>
                                <span class="status ${passeio.status || 'ativo'}"><i class="fas fa-info-circle"></i> ${passeio.status ? (passeio.status.replace(/_/g, ' ').charAt(0).toUpperCase() + passeio.status.replace(/_/g, ' ').slice(1)) : 'Ativo'}</span>
                            </div>
                            <div class="passeio-actions">
                                <a href="criar-passeio?edit=${passeio.id}" class="btn btn-sm btn-secondary"><i class="fas fa-edit"></i> Editar</a>
                                <a href="passeio?id=${passeio.id}" class="btn btn-sm btn-outline"><i class="fas fa-eye"></i> Ver</a>
                                <button class="btn btn-sm btn-danger-outline btn-delete-meu-passeio" data-passeio-id="${passeio.id}"><i class="fas fa-trash"></i> Excluir</button>
                            </div>
                        </div>
                    </div>
                    `;
                }).join('');
                attachDeletePasseioListeners();
                animateListItems('#listaPasseiosCriados');
            }
        } catch (err) {
            console.error('Erro ao carregar passeios criados:', err);
            if (listaPasseiosCriadosDiv) listaPasseiosCriadosDiv.innerHTML = '';
            if (emptyPasseiosCriadosDiv) emptyPasseiosCriadosDiv.style.display = 'block';
        }
    }

    function attachDeletePasseioListeners() {
        document.querySelectorAll('.btn-delete-meu-passeio').forEach(button => {
            button.addEventListener('click', function() {
                const passeioId = this.dataset.passeioId;
                const passeio = passeiosManager.getPasseioById(passeioId);
                if (confirm(`Tem certeza que deseja excluir o passeio "${passeio ? passeio.title : 'este passeio'}"? Esta ação não pode ser desfeita.`)) {
                    passeiosManager.removePasseio(passeioId);
                    loadPasseiosCriados(); // Recarrega a lista de passeios criados
                    // Atualizar outras estatísticas se necessário
                    displayProfileFormStatus(profileFormStatus, '<i class="fas fa-trash-alt"></i> Passeio excluído com sucesso!', 'success');
                }
            });
        });
    }


    async function loadPasseiosReservados() {
        if (!listaPasseiosReservadosDiv || !emptyPasseiosReservadosDiv || !currentUser) return;

        const token = auth.getTokenFromStorage();

        const STATUS_LABEL = {
            confirmada:             { texto: 'Confirmada',            classe: 'status-confirmada' },
            pendente_pagamento:     { texto: 'Aguardando Pagamento',  classe: 'status-pendente' },
            cancelada_pelo_usuario: { texto: 'Cancelada',             classe: 'status-cancelada' },
            cancelada_pelo_guia:    { texto: 'Cancelada pelo Guia',   classe: 'status-cancelada' },
            concluida:              { texto: 'Concluída',             classe: 'status-concluida' },
            nao_compareceu:         { texto: 'Não Compareceu',        classe: 'status-cancelada' },
        };

        const METODO_LABEL = { card: 'Cartão', pix: 'PIX', boleto: 'Boleto' };

        listaPasseiosReservadosDiv.innerHTML = '<p style="color:#888; padding: 1rem 0;"><i class="fas fa-circle-notch fa-spin"></i> Carregando reservas...</p>';

        try {
            const response = await fetch('http://localhost:3001/api/reservas', {
                headers: { 'Authorization': `Bearer ${token}` }
            });
            if (!response.ok) throw new Error('Falha ao buscar reservas');
            const reservas = await response.json();

            if (statPasseiosReservados) statPasseiosReservados.textContent = reservas.length;

            if (reservas.length === 0) {
                listaPasseiosReservadosDiv.innerHTML = '';
                emptyPasseiosReservadosDiv.style.display = 'block';
                return;
            }

            emptyPasseiosReservadosDiv.style.display = 'none';

            const podeCancel = s => s === 'confirmada' || s === 'pendente_pagamento';
            const podeReportar = (r) => {
                if (r.status_reserva === 'cancelada_pelo_usuario' || r.status_reserva === 'pendente_pagamento') return false;
                if (r.status_reserva === 'concluida') return true;
                const inicio = r.data_disponivel?.data_hora_inicio;
                return inicio ? new Date() > new Date(inicio) : false;
            };
            const imgBase = 'http://localhost:3001/';

            listaPasseiosReservadosDiv.innerHTML = reservas.map(r => {
                const imgSrc = r.passeio?.imagem_principal_url
                    ? imgBase + r.passeio.imagem_principal_url.replace(/\\/g, '/')
                    : 'assets/images/placeholder-passeio.svg';

                const data = r.data_disponivel?.data_hora_inicio
                    ? new Date(r.data_disponivel.data_hora_inicio).toLocaleString('pt-BR', {
                        day: '2-digit', month: 'long', year: 'numeric',
                        hour: '2-digit', minute: '2-digit'
                      })
                    : 'Data indisponível';

                const participantes = r.pagamento?.dados_pagamento?.participantes || '—';
                const metodo = METODO_LABEL[r.pagamento?.metodo_pagamento] || 'Cartão';
                const st = STATUS_LABEL[r.status_reserva] || { texto: r.status_reserva, classe: 'status-pendente' };
                const total = `R$ ${parseFloat(r.valor_total).toFixed(2).replace('.', ',')}`;

                return `
                <div class="passeio-item" data-reserva-id="${r.id}">
                    <div class="passeio-image">
                        <img src="${imgSrc}" alt="${r.passeio?.titulo || 'Passeio'}"
                             onerror="this.src='assets/images/placeholder-passeio.svg'">
                    </div>
                    <div class="passeio-details">
                        <h3>${r.passeio?.titulo || 'Passeio'}</h3>
                        <div class="passeio-meta">
                            <span><i class="fas fa-hashtag"></i> ${r.codigo_reserva}</span>
                            <span><i class="fas fa-calendar-alt"></i> ${data}</span>
                            <span><i class="fas fa-users"></i> ${participantes} pessoa(s)</span>
                            <span><i class="fas fa-map-marker-alt"></i> ${r.passeio?.localizacao_geral || ''}</span>
                            <span><i class="fas fa-credit-card"></i> ${metodo} · ${total}</span>
                        </div>
                        <div class="passeio-meta" style="margin-top: 4px;">
                            <span class="status reserva-status ${st.classe}">
                                <i class="fas fa-circle" style="font-size:.6rem;"></i> ${st.texto}
                            </span>
                        </div>
                        <div class="passeio-actions">
                            <a href="passeio?id=${r.passeio?.id}" class="btn btn-sm btn-outline">
                                <i class="fas fa-eye"></i> Ver Passeio
                            </a>
                            ${podeCancel(r.status_reserva)
                                ? `<button class="btn btn-sm btn-danger-outline btn-cancel-booking"
                                           data-reserva-id="${r.id}"
                                           data-codigo="${r.codigo_reserva}">
                                       <i class="fas fa-times-circle"></i> Cancelar
                                   </button>`
                                : ''}
                            ${podeReportar(r)
                                ? `<button class="btn btn-sm btn-reportar-problema"
                                           data-reserva-id="${r.id}"
                                           data-codigo="${r.codigo_reserva}"
                                           data-passeio="${(r.passeio?.titulo || '').replace(/"/g, '&quot;')}"
                                           style="background:transparent;border:1px solid #f57f17;color:#f57f17;border-radius:4px;padding:4px 10px;cursor:pointer;font-size:0.8rem;display:inline-flex;align-items:center;gap:4px;transition:all .2s;">
                                       <i class="fas fa-exclamation-triangle"></i> Reportar Problema
                                   </button>`
                                : ''}
                        </div>
                    </div>
                </div>`;
            }).join('');

            animateListItems('#listaPasseiosReservados');

            document.querySelectorAll('.btn-cancel-booking').forEach(btn => {
                btn.addEventListener('click', async function () {
                    const id = this.dataset.reservaId;
                    const codigo = this.dataset.codigo;
                    if (!confirm(`Cancelar a reserva ${codigo}? Esta ação não pode ser desfeita.`)) return;

                    try {
                        const res = await fetch(`http://localhost:3001/api/reservas/${id}/cancelar`, {
                            method: 'PATCH',
                            headers: { 'Authorization': `Bearer ${token}` }
                        });
                        const data = await res.json();
                        if (!res.ok) throw new Error(data.message);
                        displayProfileFormStatus(profileFormStatus, '<i class="fas fa-check-circle"></i> Reserva cancelada.', 'success');
                        loadPasseiosReservados();
                    } catch (err) {
                        displayProfileFormStatus(profileFormStatus, `<i class="fas fa-exclamation-circle"></i> ${err.message}`, 'error');
                    }
                });
            });

            document.querySelectorAll('.btn-reportar-problema').forEach(btn => {
                btn.addEventListener('click', function () {
                    abrirModalOcorrencia(this.dataset.reservaId, this.dataset.codigo, this.dataset.passeio);
                });
            });

        } catch (err) {
            console.error('Erro ao carregar reservas:', err);
            listaPasseiosReservadosDiv.innerHTML = '';
            emptyPasseiosReservadosDiv.style.display = 'block';
        }
    }
    
    async function loadAvaliacoesFeitasCount() {
        if (!statAvaliacoesFeitas || !currentUser) return;
        try {
            const token = auth.getTokenFromStorage();
            const res = await fetch('http://localhost:3001/api/minhas-avaliacoes/count', {
                headers: { 'Authorization': `Bearer ${token}` }
            });
            if (res.ok) {
                const data = await res.json();
                statAvaliacoesFeitas.textContent = data.total ?? 0;
            }
        } catch { /* silencioso — stat não é crítico */ }
    }

    // Navegação por Abas do Perfil (Menu Lateral do Conteúdo)
    profileNavLinks.forEach(link => {
        link.addEventListener('click', function(e) {
            const targetId = this.dataset.tabTarget;
            if (!targetId) return; // Se for um link normal como Favoritos, não previne default

            e.preventDefault();
            profileNavLinks.forEach(l => l.classList.remove('active'));
            this.classList.add('active');

            profileContentSections.forEach(section => {
                if (section.id === targetId) {
                    section.style.display = 'block';
                    void section.offsetWidth; 
                    section.classList.add('active');
                } else {
                    section.classList.remove('active');
                    section.style.display = 'none';
                }
            });
             // Salva aba ativa no localStorage
            localStorage.setItem('activeProfileTab', targetId);
        });
    });

    // Navegação por Sub-Abas em "Meus Passeios"
    meusPasseiosNavTabs.forEach(btn => {
        btn.addEventListener('click', function() {
            const contentId = this.dataset.contentId;
            meusPasseiosNavTabs.forEach(t => t.classList.remove('active'));
            this.classList.add('active');
            meusPasseiosContentTabs.forEach(content => {
                content.classList.toggle('active', content.id === contentId);
            });
            if (contentId === 'passeiosCriadosTab') animateListItems('#listaPasseiosCriados');
            if (contentId === 'passeiosReservadosTab') animateListItems('#listaPasseiosReservados');
            localStorage.setItem('activeMeusPasseiosSubTab', contentId);
        });
    });
    
    function formatDate(dateString) {
        if (!dateString) return 'N/A';
        const options = { day: '2-digit', month: '2-digit', year: 'numeric' };
        return new Date(dateString + 'T00:00:00-03:00').toLocaleDateString('pt-BR', options);
    }

    // Inicialização
    if (currentUser) {
        loadProfileData(); // Isso também chama loadPasseiosCriados/Reservados e updateSidebar
        loadAvaliacoesFeitasCount();

        const activeTab = localStorage.getItem('activeProfileTab') || 'infoPessoaisContent';
        document.querySelector(`.profile-menu .profile-nav-link[data-tab-target="${activeTab}"]`)?.click();
        
        if (activeTab === 'meusPasseiosContent') {
            const activeSubTab = localStorage.getItem('activeMeusPasseiosSubTab') || 'passeiosCriadosTab';
            document.querySelector(`#meusPasseiosContent .tabs .tab-btn[data-content-id="${activeSubTab}"]`)?.click();
        }

        // Lidar com hash na URL para navegação direta (ex: de criar-passeio.html)
        if (window.location.hash === '#meusPasseiosContent') {
            document.querySelector('.profile-menu .profile-nav-link[data-tab-target="meusPasseiosContent"]')?.click();
            // Opcional: forçar a sub-aba "Criados por Mim"
             setTimeout(() => { // Pequeno delay para garantir que a aba principal já carregou
                document.querySelector('#meusPasseiosContent .tabs .tab-btn[data-content-id="passeiosCriadosTab"]')?.click();
            }, 100);
        }


    } else {
        window.location.href = 'login.html?redirect=perfil.html';
    }

    // ── Próximos Passeios ────────────────────────────────────────────────────

    async function loadProximosPasseios() {
        if (!listaProximosPasseiosDiv || !emptyProximosPasseiosDiv || !currentUser) return;

        const token = auth.getTokenFromStorage();
        listaProximosPasseiosDiv.innerHTML = '<p style="color:#888; padding:1rem 0;"><i class="fas fa-circle-notch fa-spin"></i> Carregando passeios...</p>';

        try {
            const response = await fetch('http://localhost:3001/api/reservas/proximos', {
                headers: { 'Authorization': `Bearer ${token}` }
            });
            if (!response.ok) throw new Error('Falha ao buscar próximos passeios');
            const reservas = await response.json();

            if (reservas.length === 0) {
                listaProximosPasseiosDiv.innerHTML = '';
                emptyProximosPasseiosDiv.style.display = 'block';
                return;
            }

            emptyProximosPasseiosDiv.style.display = 'none';
            const imgBase = 'http://localhost:3001/';

            listaProximosPasseiosDiv.innerHTML = reservas.map(r => {
                const imgSrc = r.passeio?.imagem_principal_url
                    ? imgBase + r.passeio.imagem_principal_url.replace(/\\/g, '/')
                    : 'assets/images/placeholder-passeio.svg';

                const data = r.data_disponivel?.data_hora_inicio
                    ? new Date(r.data_disponivel.data_hora_inicio).toLocaleString('pt-BR', {
                        weekday: 'long', day: '2-digit', month: 'long', year: 'numeric',
                        hour: '2-digit', minute: '2-digit'
                      })
                    : 'Data indisponível';

                const guiaNome = r.passeio?.guia?.nome_publico || 'Guia';

                return `
                <div class="passeio-item" style="display:flex; gap:1rem; align-items:flex-start; padding:1rem; border:1px solid #eee; border-radius:8px; margin-bottom:1rem; background:#fff;">
                    <div class="passeio-image" style="flex-shrink:0; width:90px; height:90px; border-radius:6px; overflow:hidden;">
                        <img src="${imgSrc}" alt="${r.passeio?.titulo || 'Passeio'}"
                             onerror="this.src='assets/images/placeholder-passeio.svg'"
                             style="width:100%; height:100%; object-fit:cover;">
                    </div>
                    <div style="flex:1; min-width:0;">
                        <h3 style="margin:0 0 4px; font-size:1rem;">${r.passeio?.titulo || 'Passeio'}</h3>
                        <div style="font-size:.85rem; color:#666; display:flex; flex-direction:column; gap:3px; margin-bottom:.75rem;">
                            <span><i class="fas fa-calendar-alt" style="width:14px;"></i> ${data}</span>
                            <span><i class="fas fa-map-marker-alt" style="width:14px;"></i> ${r.passeio?.localizacao_geral || ''}</span>
                            <span><i class="fas fa-user-tie" style="width:14px;"></i> Guia: ${guiaNome}</span>
                        </div>
                        <button class="btn btn-primary btn-sm btn-ver-codigo"
                                data-codigo="${r.codigo_reserva}"
                                data-passeio="${(r.passeio?.titulo || '').replace(/"/g, '&quot;')}"
                                data-data="${data}"
                                style="display:inline-flex; align-items:center; gap:6px; font-size:.85rem;">
                            <i class="fas fa-qrcode"></i> Ver Código
                        </button>
                    </div>
                </div>`;
            }).join('');

            document.querySelectorAll('.btn-ver-codigo').forEach(btn => {
                btn.addEventListener('click', function () {
                    abrirModalCodigo(this.dataset.codigo, this.dataset.passeio, this.dataset.data);
                });
            });

        } catch (err) {
            console.error('Erro ao carregar próximos passeios:', err);
            listaProximosPasseiosDiv.innerHTML = '';
            emptyProximosPasseiosDiv.style.display = 'block';
        }
    }

    // ── Modal do Código de Check-in ───────────────────────────────────────────

    function criarModalCodigoDOM() {
        if (document.getElementById('modalCodigoCheckin')) return;
        const html = `
        <div id="modalCodigoCheckin" style="display:none;position:fixed;inset:0;background:rgba(0,0,0,.55);z-index:2000;align-items:center;justify-content:center;padding:1rem;">
            <div style="background:#fff;border-radius:12px;width:100%;max-width:380px;overflow:hidden;box-shadow:0 12px 40px rgba(0,0,0,.25);">
                <div style="display:flex;align-items:center;justify-content:space-between;padding:1rem 1.25rem;border-bottom:1px solid #eee;">
                    <h3 style="margin:0;font-size:1rem;display:flex;align-items:center;gap:8px;">
                        <i class="fas fa-qrcode" style="color:#2e7d32;"></i> Código de Check-in
                    </h3>
                    <button id="btnFecharModalCodigo" style="background:none;border:none;font-size:1.4rem;cursor:pointer;color:#888;line-height:1;">&times;</button>
                </div>
                <div style="padding:1.5rem; text-align:center;">
                    <p style="margin:0 0 .25rem;font-size:.85rem;color:#777;">Mostre este código ao guia no início do passeio</p>
                    <p id="codigoPasseioNome" style="margin:0 0 1.25rem;font-size:.9rem;font-weight:600;color:#333;"></p>
                    <div style="background:#f0f7f0;border:2px dashed #4caf50;border-radius:10px;padding:1.25rem .75rem;margin-bottom:1rem;">
                        <div id="codigoCheckinTexto" style="font-size:2rem;font-weight:800;letter-spacing:4px;color:#1b5e20;font-family:monospace;word-break:break-all;"></div>
                    </div>
                    <p id="codigoDataTexto" style="font-size:.8rem;color:#888;margin:0 0 1rem;"></p>
                    <button id="btnCopiarCodigo" style="background:#e8f5e9;color:#2e7d32;border:1px solid #a5d6a7;padding:8px 20px;border-radius:6px;font-weight:600;cursor:pointer;font-size:.85rem;display:inline-flex;align-items:center;gap:6px;transition:background .2s;">
                        <i class="fas fa-copy"></i> Copiar Código
                    </button>
                </div>
            </div>
        </div>`;
        document.body.insertAdjacentHTML('beforeend', html);

        document.getElementById('btnFecharModalCodigo').addEventListener('click', fecharModalCodigo);
        document.getElementById('modalCodigoCheckin').addEventListener('click', e => {
            if (e.target === document.getElementById('modalCodigoCheckin')) fecharModalCodigo();
        });
        document.getElementById('btnCopiarCodigo').addEventListener('click', function () {
            const codigo = document.getElementById('codigoCheckinTexto').textContent;
            navigator.clipboard.writeText(codigo).then(() => {
                this.innerHTML = '<i class="fas fa-check"></i> Copiado!';
                setTimeout(() => { this.innerHTML = '<i class="fas fa-copy"></i> Copiar Código'; }, 2000);
            });
        });
    }

    function abrirModalCodigo(codigo, passeioNome, data) {
        criarModalCodigoDOM();
        document.getElementById('codigoCheckinTexto').textContent = codigo || '—';
        document.getElementById('codigoPasseioNome').textContent = passeioNome || '';
        document.getElementById('codigoDataTexto').textContent = data || '';
        const modal = document.getElementById('modalCodigoCheckin');
        modal.style.display = 'flex';
    }

    function fecharModalCodigo() {
        const modal = document.getElementById('modalCodigoCheckin');
        if (modal) modal.style.display = 'none';
    }

    // ── Modal de Ocorrência ──────────────────────────────────────────────────

    function criarModalOcorrenciaDOM() {
        if (document.getElementById('modalOcorrencia')) return;
        const TIPOS = [
            { value: 'guia_nao_apareceu',          label: 'Guia não apareceu no local combinado' },
            { value: 'passeio_cancelado_sem_aviso', label: 'Passeio cancelado sem aviso prévio'   },
            { value: 'qualidade_abaixo_esperada',   label: 'Qualidade do passeio abaixo do esperado' },
            { value: 'seguranca_comprometida',      label: 'Segurança comprometida durante o passeio' },
            { value: 'outro',                       label: 'Outro problema'                       },
        ];
        const opts = TIPOS.map(t => `<option value="${t.value}">${t.label}</option>`).join('');
        const html = `
        <div id="modalOcorrencia" style="display:none;position:fixed;inset:0;background:rgba(0,0,0,.5);z-index:2000;align-items:center;justify-content:center;padding:1rem;">
            <div style="background:#fff;border-radius:10px;width:100%;max-width:480px;overflow:hidden;box-shadow:0 8px 32px rgba(0,0,0,.2);">
                <div style="display:flex;align-items:center;justify-content:space-between;padding:1rem 1.25rem;border-bottom:1px solid #eee;">
                    <h3 style="margin:0;font-size:1rem;display:flex;align-items:center;gap:8px;">
                        <i class="fas fa-exclamation-triangle" style="color:#f57f17;"></i> Reportar Problema
                    </h3>
                    <button id="btnFecharModalOcorrencia" style="background:none;border:none;font-size:1.4rem;cursor:pointer;color:#888;line-height:1;">&times;</button>
                </div>
                <div style="padding:1.25rem;">
                    <p style="margin:0 0 .5rem;font-size:.9rem;color:#555;">
                        Reserva: <strong id="ocorrenciaCodigoLabel">—</strong> — <span id="ocorrenciaPasseioLabel" style="color:#777;"></span>
                    </p>
                    <div style="margin-bottom:1rem;">
                        <label style="display:block;font-size:.85rem;font-weight:600;margin-bottom:4px;">Tipo do problema *</label>
                        <select id="ocorrenciaTipo" style="width:100%;padding:10px;border:1px solid #ddd;border-radius:6px;font-size:.9rem;">
                            <option value="">Selecione...</option>
                            ${opts}
                        </select>
                    </div>
                    <div style="margin-bottom:1rem;">
                        <label style="display:block;font-size:.85rem;font-weight:600;margin-bottom:4px;">Descreva o que aconteceu *</label>
                        <textarea id="ocorrenciaDescricao" rows="4"
                            placeholder="Descreva o problema com o máximo de detalhes possível (mínimo 10 caracteres)..."
                            style="width:100%;padding:10px;border:1px solid #ddd;border-radius:6px;font-size:.9rem;resize:vertical;box-sizing:border-box;"></textarea>
                    </div>
                    <div id="ocorrenciaFormError" style="display:none;background:#ffebee;border:1px solid #ef9a9a;color:#c62828;border-radius:6px;padding:8px 12px;font-size:.85rem;margin-bottom:1rem;"></div>
                </div>
                <div style="display:flex;gap:.5rem;justify-content:flex-end;padding:.75rem 1.25rem;border-top:1px solid #eee;">
                    <button id="btnCancelarOcorrencia" class="btn btn-outline" style="padding:9px 18px;">Cancelar</button>
                    <button id="btnEnviarOcorrencia" style="background:#f57f17;color:#fff;border:none;padding:9px 20px;border-radius:6px;font-weight:600;cursor:pointer;display:inline-flex;align-items:center;gap:6px;transition:background .2s;">
                        <i class="fas fa-paper-plane"></i> Enviar Ocorrência
                    </button>
                </div>
            </div>
        </div>`;
        document.body.insertAdjacentHTML('beforeend', html);

        document.getElementById('btnFecharModalOcorrencia').addEventListener('click', fecharModalOcorrencia);
        document.getElementById('btnCancelarOcorrencia').addEventListener('click', fecharModalOcorrencia);
        document.getElementById('btnEnviarOcorrencia').addEventListener('click', enviarOcorrencia);
        document.getElementById('modalOcorrencia').addEventListener('click', e => {
            if (e.target === document.getElementById('modalOcorrencia')) fecharModalOcorrencia();
        });
    }

    let _ocorrenciaReservaId = null;

    function abrirModalOcorrencia(reservaId, codigo, passeio) {
        criarModalOcorrenciaDOM();
        _ocorrenciaReservaId = reservaId;
        document.getElementById('ocorrenciaCodigoLabel').textContent  = codigo || '—';
        document.getElementById('ocorrenciaPasseioLabel').textContent = passeio || '';
        document.getElementById('ocorrenciaTipo').value        = '';
        document.getElementById('ocorrenciaDescricao').value   = '';
        document.getElementById('ocorrenciaFormError').style.display = 'none';
        const modal = document.getElementById('modalOcorrencia');
        modal.style.display = 'flex';
    }

    function fecharModalOcorrencia() {
        const modal = document.getElementById('modalOcorrencia');
        if (modal) modal.style.display = 'none';
        _ocorrenciaReservaId = null;
    }

    async function enviarOcorrencia() {
        const tipo      = document.getElementById('ocorrenciaTipo').value;
        const descricao = document.getElementById('ocorrenciaDescricao').value.trim();
        const errEl     = document.getElementById('ocorrenciaFormError');
        const btnEnviar = document.getElementById('btnEnviarOcorrencia');

        errEl.style.display = 'none';

        if (!tipo) { errEl.textContent = 'Selecione o tipo do problema.'; errEl.style.display = 'block'; return; }
        if (descricao.length < 10) { errEl.textContent = 'Descreva o problema com pelo menos 10 caracteres.'; errEl.style.display = 'block'; return; }

        btnEnviar.disabled = true;
        btnEnviar.innerHTML = '<i class="fas fa-spinner fa-spin"></i> Enviando...';

        try {
            const token = auth.getTokenFromStorage();
            const res = await fetch(`http://localhost:3001/api/reservas/${_ocorrenciaReservaId}/ocorrencia`, {
                method: 'POST',
                headers: { 'Content-Type': 'application/json', 'Authorization': `Bearer ${token}` },
                body: JSON.stringify({ tipo, descricao }),
            });
            const data = await res.json();
            if (!res.ok) {
                errEl.textContent = data.message || 'Erro ao enviar ocorrência.';
                errEl.style.display = 'block';
                return;
            }
            fecharModalOcorrencia();
            displayProfileFormStatus(profileFormStatus,
                '<i class="fas fa-check-circle"></i> Ocorrência registrada! Nossa equipe analisará em breve.', 'success');
        } catch (err) {
            errEl.textContent = 'Erro de conexão. Tente novamente.';
            errEl.style.display = 'block';
        } finally {
            btnEnviar.disabled = false;
            btnEnviar.innerHTML = '<i class="fas fa-paper-plane"></i> Enviar Ocorrência';
        }
    }

});