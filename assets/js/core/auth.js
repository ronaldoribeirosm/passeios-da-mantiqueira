// /js/auth.js

class Auth {
    constructor() {
        this.currentUser = JSON.parse(localStorage.getItem('passeios-da-serra-current-user')) || null;
    }

    /**
     * Obtém o token JWT do localStorage.
     * @returns {string|null} O token ou null se não existir.
     */
    getTokenFromStorage() {
        return localStorage.getItem('passeios-da-serra-token');
    }

    /**
     * Tenta registrar um novo usuário na API.
     * @param {string} nome_completo - O nome completo do usuário.
     * @param {string} email - O email do usuário.
     * @param {string} senha - A senha do usuário.
     * @returns {Promise<{success: boolean, message: string}>} Um objeto indicando o sucesso da operação.
     */
    async register(nome_completo, email, senha) {
        try {
            const response = await fetch('http://localhost:3001/api/usuarios', {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({ nome_completo, email, senha }),
            });

            const data = await response.json();

            if (!response.ok) {
                throw new Error(data.message || 'Erro desconhecido ao cadastrar.');
            }
            
            return { success: true, message: 'Cadastro realizado com sucesso!' };

        } catch (error) {
            console.error('Erro na requisição de cadastro:', error);
            return { success: false, message: error.message };
        }
    }

    /**
     * Tenta autenticar um usuário e, se bem-sucedido, armazena o token e os dados do perfil.
     * @param {string} email - O email do usuário.
     * @param {string} senha - A senha do usuário.
     * @returns {Promise<{success: boolean, message?: string, user?: object}>} Um objeto indicando o sucesso e os dados do usuário.
     */
    async login(email, senha) {
        try {
            const response = await fetch('http://localhost:3001/api/login', {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({ email, senha: senha }),
            });

            const data = await response.json();
            if (!response.ok) {
                return { success: false, message: data.message || 'Erro no login.' };
            }
            
            if (data.token) {
                localStorage.setItem('passeios-da-serra-token', data.token);

                const profileResponse = await fetch('http://localhost:3001/api/perfil', {
                    headers: { 'Authorization': `Bearer ${data.token}` }
                });

                if (!profileResponse.ok) {
                    return { success: false, message: 'Login bem-sucedido, mas não foi possível buscar o perfil.' };
                }

                const userProfile = await profileResponse.json();
                this.currentUser = userProfile;
                localStorage.setItem('passeios-da-serra-current-user', JSON.stringify(this.currentUser));
                
                return { success: true, user: this.currentUser };
            }
            return { success: false, message: 'Token não recebido do servidor.' };

        } catch (error) {
            console.error('Erro de conexão no login:', error);
            return { success: false, message: 'Não foi possível conectar ao servidor.' };
        }
    }

    /**
     * Atualiza os dados do usuário no localStorage e, em segundo plano, na API.
     * Campos com avatar (base64) são salvos apenas localmente.
     * @param {object} updatedFields - Campos a atualizar (nomes conforme a API: nome_completo, telefone, etc.)
     * @returns {boolean} true se o localStorage foi atualizado com sucesso.
     */
    updateCurrentUserData(updatedFields) {
        const current = this.getCurrentUser();
        if (!current) return false;
        const updated = { ...current, ...updatedFields };
        this.currentUser = updated;
        localStorage.setItem('passeios-da-serra-current-user', JSON.stringify(updated));

        // Tenta persistir no servidor em segundo plano (ignora erros silenciosamente)
        const hasAvatarBase64 = updatedFields.avatar_url && updatedFields.avatar_url.startsWith('data:');
        if (!hasAvatarBase64) {
            const token = this.getTokenFromStorage();
            if (token) {
                fetch('http://localhost:3001/api/perfil', {
                    method: 'PUT',
                    headers: {
                        'Content-Type': 'application/json',
                        'Authorization': `Bearer ${token}`
                    },
                    body: JSON.stringify(updatedFields)
                }).then(res => {
                    if (res.ok) return res.json();
                }).then(data => {
                    if (data) {
                        // Atualiza o cache com os dados mais recentes do servidor
                        const { senha_hash, ...perfil } = data;
                        this.currentUser = perfil;
                        localStorage.setItem('passeios-da-serra-current-user', JSON.stringify(perfil));
                    }
                }).catch(() => {});
            }
        }
        return true;
    }

    /**
     * Desloga o usuário, limpando o token e os dados do localStorage.
     */
    logout() {
        this.currentUser = null;
        localStorage.removeItem('passeios-da-serra-current-user');
        localStorage.removeItem('passeios-da-serra-token');
        console.log('Usuário deslogado, localStorage limpo.');
    }

    /**
     * Verifica se o usuário está autenticado (se existe um token).
     * @returns {boolean}
     */
    isAuthenticated() {
        return !!this.getTokenFromStorage();
    }

    /**
     * Obtém os dados do usuário logado diretamente do localStorage.
     * @returns {object|null}
     */
    getCurrentUser() {
        return JSON.parse(localStorage.getItem('passeios-da-serra-current-user')) || null;
    }
}

// ── Cookie Consent Banner ──────────────────────────────────────────────────────
(function () {
    const STORAGE_KEY = 'pm_cookie_consent';
    if (localStorage.getItem(STORAGE_KEY)) return;

    const css = `
#pm-cookie-banner{position:fixed;bottom:0;left:0;right:0;z-index:9999;background:#1B5E20;color:#fff;padding:1rem 1.25rem;display:flex;gap:.75rem;align-items:center;flex-wrap:wrap;font-family:'Poppins',sans-serif;font-size:.8rem;line-height:1.5;box-shadow:0 -2px 12px rgba(0,0,0,.3);animation:pmCBIn .35s cubic-bezier(0.23,1,0.32,1)}
@keyframes pmCBIn{from{transform:translateY(100%);opacity:0}to{transform:translateY(0);opacity:1}}
#pm-cookie-banner p{margin:0;flex:1 1 260px}
#pm-cookie-banner a{color:#C49A6C;text-underline-offset:2px}
#pm-cookie-banner .pm-cb-btns{display:flex;gap:.5rem;flex-shrink:0}
#pm-cookie-banner button{border:none;border-radius:6px;padding:.45rem .9rem;font-size:.75rem;font-weight:600;cursor:pointer;font-family:inherit;transition:opacity .15s}
#pm-cookie-banner .pm-accept{background:#C49A6C;color:#fff}
#pm-cookie-banner .pm-reject{background:rgba(255,255,255,.15);color:#fff}
#pm-cookie-banner button:hover{opacity:.85}
@media(prefers-reduced-motion:reduce){#pm-cookie-banner{animation:none}}`;

    const style = document.createElement('style');
    style.textContent = css;
    document.head.appendChild(style);

    const banner = document.createElement('div');
    banner.id = 'pm-cookie-banner';
    banner.setAttribute('role', 'dialog');
    banner.setAttribute('aria-label', 'Aviso de cookies');
    banner.innerHTML = `
      <p>Usamos cookies essenciais para o funcionamento do site e, com sua autorização, cookies analíticos para melhorar sua experiência. Consulte nossa <a href="politica-cookies.html">Política de Cookies</a> e <a href="politica-privacidade.html">Privacidade</a>.</p>
      <div class="pm-cb-btns">
        <button class="pm-accept" id="pm-accept-btn">Aceitar cookies</button>
        <button class="pm-reject" id="pm-reject-btn">Somente essenciais</button>
      </div>`;

    function dismiss(accepted) {
        localStorage.setItem(STORAGE_KEY, accepted ? 'accepted' : 'rejected');
        banner.style.transition = 'transform .25s ease-in, opacity .25s ease-in';
        banner.style.transform = 'translateY(100%)';
        banner.style.opacity = '0';
        setTimeout(() => banner.remove(), 280);

        // Registra consentimento na API se usuário estiver logado
        const token = localStorage.getItem('passeios-da-serra-token');
        if (token) {
            fetch('http://localhost:3001/api/consentimento', {
                method: 'POST',
                headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${token}` },
                body: JSON.stringify({
                    tipo_consentimento: 'COMUNICACOES_MARKETING',
                    status: accepted,
                    versao: '1.0',
                }),
            }).catch(() => {});
        }
    }

    document.getElementById && document.addEventListener('DOMContentLoaded', () => {
        document.body.appendChild(banner);
        document.getElementById('pm-accept-btn')?.addEventListener('click', () => dismiss(true));
        document.getElementById('pm-reject-btn')?.addEventListener('click', () => dismiss(false));
    });
})();