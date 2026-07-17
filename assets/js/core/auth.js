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
            const response = await fetch('/api/usuarios', {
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
            const response = await fetch('/api/login', {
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

                const profileResponse = await fetch('/api/perfil', {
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
                fetch('/api/perfil', {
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

// ── Cookie Consent Banner (redesign) ──────────────────────────────────────────
(function () {
    const CONSENT_KEY = 'pm_cookie_consent';
    const PREFS_KEY   = 'pm_cookie_prefs';
    if (localStorage.getItem(CONSENT_KEY)) return;

    // ── Inject CSS ────────────────────────────────────────────────────────────
    const css = `
#pm-cookie-banner{position:fixed;bottom:1.25rem;left:50%;transform:translateX(-50%) translateY(0);z-index:9999;width:min(calc(100vw - 2.5rem),680px);background:rgba(14,30,22,.95);backdrop-filter:blur(20px);-webkit-backdrop-filter:blur(20px);border:1px solid rgba(82,183,136,.2);border-radius:18px;box-shadow:0 8px 40px rgba(0,0,0,.45),0 0 0 1px rgba(255,255,255,.04) inset;font-family:'Poppins',sans-serif;color:#fff;overflow:hidden;animation:pmBIn 400ms cubic-bezier(0.23,1,0.32,1) both}
@keyframes pmBIn{from{transform:translateX(-50%) translateY(28px);opacity:0}to{transform:translateX(-50%) translateY(0);opacity:1}}
@media(prefers-reduced-motion:reduce){#pm-cookie-banner{animation:none}}
.pm-main{display:flex;gap:.75rem;align-items:center;padding:1.1rem 1.3rem;flex-wrap:wrap}
.pm-icon{width:34px;height:34px;background:rgba(82,183,136,.14);border-radius:9px;display:flex;align-items:center;justify-content:center;color:#52B788;font-size:.85rem;flex-shrink:0}
.pm-text{flex:1 1 240px;font-size:.76rem;line-height:1.6;color:rgba(255,255,255,.78);margin:0}
.pm-text a{color:#C49A6C;text-underline-offset:2px}
.pm-btns{display:flex;gap:.45rem;align-items:center;flex-wrap:wrap;flex-shrink:0}
.pm-btn{border:none;border-radius:8px;padding:.46rem .95rem;font-size:.74rem;font-weight:600;cursor:pointer;font-family:inherit;transition:opacity 140ms,transform 160ms cubic-bezier(0.34,1.08,0.64,1);white-space:nowrap}
.pm-btn:active{transform:scale(0.96)}
.pm-accept{background:#2D6A4F;color:#fff;box-shadow:0 2px 8px rgba(45,106,79,.35)}
.pm-accept:hover{opacity:.88}
.pm-reject{background:rgba(255,255,255,.09);color:rgba(255,255,255,.82);border:1px solid rgba(255,255,255,.14)}
.pm-reject:hover{background:rgba(255,255,255,.15)}
.pm-settings-btn{background:transparent;color:rgba(255,255,255,.45);font-size:.7rem;text-decoration:underline;text-underline-offset:2px;padding:.46rem .5rem;border:none;cursor:pointer;font-family:inherit}
.pm-settings-btn:hover{color:rgba(255,255,255,.78)}
.pm-panel{border-top:1px solid rgba(255,255,255,.07);padding:.95rem 1.3rem 1.2rem;display:none}
.pm-panel.open{display:block}
.pm-panel-title{font-size:.66rem;font-weight:700;letter-spacing:.12em;text-transform:uppercase;color:rgba(255,255,255,.38);margin-bottom:.8rem}
.pm-pref-list{display:flex;flex-direction:column;gap:.6rem;margin-bottom:.95rem}
.pm-pref-row{display:flex;align-items:center;justify-content:space-between;gap:.75rem}
.pm-pref-name{font-size:.78rem;font-weight:600;color:rgba(255,255,255,.88);display:block}
.pm-pref-desc{font-size:.67rem;color:rgba(255,255,255,.4);display:block;margin-top:.08rem}
.pm-always{font-size:.65rem;font-weight:600;color:#52B788;background:rgba(82,183,136,.12);padding:.18rem .58rem;border-radius:50px;flex-shrink:0;white-space:nowrap}
.pm-pt{cursor:pointer;flex-shrink:0;display:inline-flex}
.pm-pt input{position:absolute;opacity:0;width:0;height:0}
.pm-pt-track{display:flex;align-items:center;width:42px;height:22px;background:rgba(255,255,255,.14);border-radius:50px;padding:2px;transition:background 220ms cubic-bezier(0.34,1.08,0.64,1)}
.pm-pt-thumb{width:18px;height:18px;border-radius:50%;background:rgba(255,255,255,.55);box-shadow:0 1px 4px rgba(0,0,0,.3);transition:transform 220ms cubic-bezier(0.34,1.08,0.64,1)}
.pm-pt input:checked+.pm-pt-track{background:#2D6A4F}
.pm-pt input:checked+.pm-pt-track .pm-pt-thumb{transform:translateX(20px);background:#fff}
.pm-pt:active .pm-pt-track{transform:scale(0.94)}
.pm-save{width:100%;background:#2D6A4F;color:#fff;border:none;border-radius:9px;padding:.62rem 1rem;font-family:inherit;font-size:.8rem;font-weight:600;cursor:pointer;transition:background 200ms,transform 160ms cubic-bezier(0.34,1.08,0.64,1)}
.pm-save:hover{background:#1B4332}
.pm-save:active{transform:scale(0.98)}
@media(max-width:480px){.pm-main{padding:.9rem 1rem}.pm-panel{padding:.85rem 1rem 1rem}.pm-btns{width:100%}.pm-btn,.pm-settings-btn{flex:1;text-align:center}}`;

    const style = document.createElement('style');
    style.textContent = css;
    document.head.appendChild(style);

    // ── Build HTML ────────────────────────────────────────────────────────────
    const banner = document.createElement('div');
    banner.id = 'pm-cookie-banner';
    banner.setAttribute('role', 'dialog');
    banner.setAttribute('aria-modal', 'true');
    banner.setAttribute('aria-label', 'Preferências de cookies');
    banner.innerHTML = `
      <div class="pm-main">
        <div class="pm-icon" aria-hidden="true">
          <svg width="16" height="16" fill="none" viewBox="0 0 24 24" stroke="currentColor" stroke-width="2"><path stroke-linecap="round" stroke-linejoin="round" d="M9 12l2 2 4-4m5.618-4.016A11.955 11.955 0 0112 2.944a11.955 11.955 0 01-8.618 3.04A12.02 12.02 0 003 9c0 5.591 3.824 10.29 9 11.622 5.176-1.332 9-6.03 9-11.622 0-1.042-.133-2.052-.382-3.016z"/></svg>
        </div>
        <p class="pm-text">Usamos cookies essenciais para o funcionamento do site e, com sua autorização, cookies analíticos e de marketing. Veja nossa <a href="politica-cookies.html">Política de Cookies</a>.</p>
        <div class="pm-btns">
          <button class="pm-btn pm-accept" id="pm-accept-btn">Aceitar todos</button>
          <button class="pm-btn pm-reject" id="pm-reject-btn">Somente essenciais</button>
          <button class="pm-settings-btn" id="pm-settings-btn" aria-expanded="false" aria-controls="pm-panel">Configurar</button>
        </div>
      </div>
      <div class="pm-panel" id="pm-panel" role="region" aria-label="Configurar preferências de cookies">
        <p class="pm-panel-title">Configurar preferências</p>
        <div class="pm-pref-list">
          <div class="pm-pref-row">
            <div><span class="pm-pref-name">Essenciais</span><span class="pm-pref-desc">Login, sessão e segurança — sempre ativos</span></div>
            <span class="pm-always">Sempre ativos</span>
          </div>
          <div class="pm-pref-row">
            <div><span class="pm-pref-name">Desempenho e Análise</span><span class="pm-pref-desc">Ajudam a melhorar o site com dados anônimos</span></div>
            <label class="pm-pt" aria-label="Ativar cookies de desempenho">
              <input type="checkbox" id="pm-pref-performance" checked>
              <span class="pm-pt-track"><span class="pm-pt-thumb"></span></span>
            </label>
          </div>
          <div class="pm-pref-row">
            <div><span class="pm-pref-name">Funcionalidade</span><span class="pm-pref-desc">Lembram preferências de idioma e acessibilidade</span></div>
            <label class="pm-pt" aria-label="Ativar cookies de funcionalidade">
              <input type="checkbox" id="pm-pref-functionality" checked>
              <span class="pm-pt-track"><span class="pm-pt-thumb"></span></span>
            </label>
          </div>
          <div class="pm-pref-row">
            <div><span class="pm-pref-name">Publicidade e Marketing</span><span class="pm-pref-desc">Anúncios relevantes com base nos seus interesses</span></div>
            <label class="pm-pt" aria-label="Ativar cookies de marketing">
              <input type="checkbox" id="pm-pref-marketing">
              <span class="pm-pt-track"><span class="pm-pt-thumb"></span></span>
            </label>
          </div>
        </div>
        <button class="pm-save" id="pm-save-btn">Salvar preferências</button>
      </div>`;

    // ── Logic ─────────────────────────────────────────────────────────────────
    function saveToApi(marketing) {
        const token = localStorage.getItem('passeios-da-serra-token');
        if (!token) return;
        fetch('/api/consentimento', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${token}` },
            body: JSON.stringify({ tipo_consentimento: 'COMUNICACOES_MARKETING', status: marketing, versao: '1.0' }),
        }).catch(() => {});
    }

    function dismiss(prefs) {
        const marketing = prefs.marketing || false;
        localStorage.setItem(CONSENT_KEY, marketing ? 'accepted' : 'rejected');
        localStorage.setItem(PREFS_KEY, JSON.stringify(prefs));
        saveToApi(marketing);
        // Emil: exit faster than enter — ease-in, shorter duration
        banner.style.transition = 'transform 220ms cubic-bezier(0.55,0,1,0.45), opacity 220ms ease-in';
        banner.style.transform  = 'translateX(-50%) translateY(20px)';
        banner.style.opacity    = '0';
        setTimeout(() => banner.remove(), 230);
    }

    document.addEventListener('DOMContentLoaded', () => {
        document.body.appendChild(banner);

        document.getElementById('pm-accept-btn')?.addEventListener('click', () => {
            dismiss({ performance: true, functionality: true, marketing: true });
        });

        document.getElementById('pm-reject-btn')?.addEventListener('click', () => {
            dismiss({ performance: false, functionality: false, marketing: false });
        });

        const settingsBtn = document.getElementById('pm-settings-btn');
        const panel       = document.getElementById('pm-panel');
        settingsBtn?.addEventListener('click', () => {
            const open = panel.classList.toggle('open');
            settingsBtn.setAttribute('aria-expanded', String(open));
            settingsBtn.textContent = open ? 'Fechar' : 'Configurar';
        });

        document.getElementById('pm-save-btn')?.addEventListener('click', () => {
            dismiss({
                performance:   document.getElementById('pm-pref-performance')?.checked  ?? true,
                functionality: document.getElementById('pm-pref-functionality')?.checked ?? true,
                marketing:     document.getElementById('pm-pref-marketing')?.checked     ?? false,
            });
        });
    });
})();