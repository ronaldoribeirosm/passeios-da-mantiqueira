document.addEventListener('DOMContentLoaded', function () {
    const API_BASE = '/api';

    const conversationsListElem   = document.getElementById('conversationsList');
    const searchConversationsInput = document.getElementById('searchConversationsInput');
    const filterMessageType       = document.getElementById('filterMessageType');
    const emptyConversationsState = document.getElementById('emptyConversationsState');
    const emptyMessageViewState   = document.getElementById('emptyMessageViewState');
    const messageHistoryElem      = document.getElementById('messageHistory');
    const messageReplyInput       = document.getElementById('messageReplyInput');
    const sendMessageBtn          = document.getElementById('sendMessageBtn');
    const headerBadge             = document.getElementById('headerMessagesBadge');
    const currentChatAvatarElem   = document.getElementById('currentChatAvatar');
    const currentChatNameElem     = document.getElementById('currentChatName');
    const currentChatStatusElem   = document.getElementById('currentChatStatus');
    const chatArea                = document.getElementById('gmChatArea');
    const chatPanel               = document.getElementById('gmChatPanel');
    const backBtn                 = document.getElementById('gmBackBtn');
    const heroBadge               = document.getElementById('gmHeroBadge');
    const heroBadgeNum            = document.getElementById('gmHeroBadgeNum');
    const typingIndicator         = document.getElementById('gmTypingIndicator');
    const typingName              = document.getElementById('gmTypingName');

    const auth        = new Auth();
    const currentUser = auth.getCurrentUser();
    const token       = localStorage.getItem('passeios-da-serra-token');

    let allConversations     = [];
    let activeConversationId = null;
    let pollingInterval      = null;
    let typingClearTimer     = null; // auto-hide typing indicator after 3s
    let typingThrottle       = null; // throttle typing POST to once per 2s

    function authHeaders() {
        return { 'Content-Type': 'application/json', 'Authorization': `Bearer ${token}` };
    }

    function avatarUrl(url) {
        if (!url) return '../assets/images/avatar-placeholder.svg';
        if (url.startsWith('http')) return url;
        return url;
    }

    function formatTime(iso) {
        if (!iso) return '';
        const date      = new Date(iso);
        const today     = new Date();
        const yesterday = new Date(today);
        yesterday.setDate(today.getDate() - 1);
        if (date.toDateString() === today.toDateString())
            return date.toLocaleTimeString('pt-BR', { hour: '2-digit', minute: '2-digit' });
        if (date.toDateString() === yesterday.toDateString())
            return 'Ontem';
        return date.toLocaleDateString('pt-BR', { day: '2-digit', month: 'short' });
    }

    function escapeHtml(text) {
        const div = document.createElement('div');
        div.appendChild(document.createTextNode(text));
        return div.innerHTML;
    }

    /* ── Toast ──────────────────────────────────────────────── */
    function gmToast(msg, type = 'info', ms = 3500) {
        const area = document.getElementById('gmToastArea');
        if (!area) return;
        const icons = { success: 'fa-check-circle', error: 'fa-exclamation-circle', info: 'fa-info-circle' };
        const t = document.createElement('div');
        t.className = `gm-toast gm-toast--${type}`;
        t.innerHTML = `<i class="fas ${icons[type] || icons.info} gm-toast-icon"></i><span>${escapeHtml(msg)}</span>`;
        area.appendChild(t);
        requestAnimationFrame(() => requestAnimationFrame(() => t.classList.add('gm-show')));
        setTimeout(() => {
            t.classList.remove('gm-show');
            setTimeout(() => t.remove(), 400);
        }, ms);
    }

    /* ── Badge ──────────────────────────────────────────────── */
    function updateBadge(count) {
        if (headerBadge) {
            headerBadge.textContent = count;
            headerBadge.style.display = count > 0 ? 'inline-block' : 'none';
        }
        if (heroBadge && heroBadgeNum) {
            heroBadgeNum.textContent = count;
            heroBadge.style.display = count > 0 ? 'block' : 'none';
        }
    }

    /* ── Skeleton ───────────────────────────────────────────── */
    function renderSkeleton() {
        if (!conversationsListElem) return;
        conversationsListElem.innerHTML = Array.from({ length: 5 }, () => `
            <li class="gm-skel-item">
                <div class="gm-skel gm-skel-avatar"></div>
                <div class="gm-skel-body">
                    <div class="gm-skel gm-skel-name"></div>
                    <div class="gm-skel gm-skel-preview"></div>
                </div>
            </li>
        `).join('');
    }

    /* ── Load conversations ─────────────────────────────────── */
    async function loadConversations() {
        try {
            const res = await fetch(`${API_BASE}/conversas`, { headers: authHeaders() });
            if (!res.ok) throw new Error('Erro ao buscar conversas');
            const data = await res.json();
            allConversations = data.conversas || [];
            updateBadge(data.totalNaoLidas || 0);
            renderList();
        } catch (e) {
            console.error(e);
        }
    }

    /* ── Render list ────────────────────────────────────────── */
    function renderList() {
        if (!conversationsListElem) return;
        const search = searchConversationsInput ? searchConversationsInput.value.toLowerCase() : '';
        const filter = filterMessageType ? filterMessageType.value : 'all';

        const list = allConversations.filter(conv => {
            const nome    = conv.outroUsuario ? conv.outroUsuario.nome.toLowerCase() : '';
            const preview = conv.ultimaMensagem ? conv.ultimaMensagem.conteudo.toLowerCase() : '';
            const matchSearch = nome.includes(search) || preview.includes(search);
            const isClient = conv.outroUsuario && conv.outroUsuario.tipo_usuario === 'cliente';
            const matchFilter =
                filter === 'all'      ||
                (filter === 'unread'   && conv.naoLidas > 0) ||
                (filter === 'client'   && isClient)          ||
                (filter === 'platform' && !isClient);
            return matchSearch && matchFilter;
        });

        conversationsListElem.innerHTML = '';

        if (list.length === 0) {
            if (emptyConversationsState) emptyConversationsState.style.display = 'block';
            return;
        }
        if (emptyConversationsState) emptyConversationsState.style.display = 'none';

        list.forEach((conv, i) => {
            const outro   = conv.outroUsuario;
            const nome    = outro ? outro.nome : 'Desconhecido';
            const avatar  = avatarUrl(outro ? outro.avatar_url : null);
            const preview = conv.ultimaMensagem ? conv.ultimaMensagem.conteudo : 'Sem mensagens ainda';
            const tempo   = formatTime(conv.atualizadoEm);
            const unread  = conv.naoLidas > 0;

            const item = document.createElement('li');
            item.className = 'gm-conv-item' +
                (conv.id === activeConversationId ? ' active-conversation' : '') +
                (unread ? ' unread' : '');
            item.dataset.conversationId = conv.id;
            item.style.transitionDelay  = `${i * 35}ms`;

            item.innerHTML = `
                <img src="${avatar}" alt="${escapeHtml(nome)}" class="gm-conv-avatar" onerror="this.src='../assets/images/avatar-placeholder.svg'">
                <div class="gm-conv-body">
                    <div class="gm-conv-head">
                        <span class="gm-conv-name">${escapeHtml(nome)}</span>
                        <span class="gm-conv-time">${tempo}</span>
                    </div>
                    <p class="gm-conv-preview">${escapeHtml(preview.substring(0, 55))}${preview.length > 55 ? '…' : ''}</p>
                </div>
                ${unread ? '<span class="gm-unread-dot"></span>' : ''}
            `;

            item.addEventListener('click', () => openConversation(conv.id));
            conversationsListElem.appendChild(item);
            requestAnimationFrame(() => requestAnimationFrame(() => item.classList.add('gm-in')));
        });
    }

    /* ── Open conversation ──────────────────────────────────── */
    async function openConversation(conversaId) {
        activeConversationId = conversaId;
        hideTyping(); // clear any typing indicator from previous conversation
        renderList();

        const conv = allConversations.find(c => c.id === conversaId);
        if (!conv) return;

        const outro = conv.outroUsuario;
        if (currentChatAvatarElem) {
            currentChatAvatarElem.src = avatarUrl(outro ? outro.avatar_url : null);
            currentChatAvatarElem.onerror = () => { currentChatAvatarElem.src = '../assets/images/avatar-placeholder.svg'; };
        }
        if (currentChatNameElem)   currentChatNameElem.textContent   = outro ? outro.nome : 'Desconhecido';
        if (currentChatStatusElem) currentChatStatusElem.textContent = 'Guia Verificado';

        if (emptyMessageViewState) emptyMessageViewState.style.display = 'none';
        if (chatArea) chatArea.style.display = 'flex';
        if (chatPanel) chatPanel.classList.add('gm-chat-active');

        await fetchMessages(conversaId);

        conv.naoLidas = 0;
        const totalNaoLidas = allConversations.reduce((s, c) => s + (c.naoLidas || 0), 0);
        updateBadge(totalNaoLidas);
        renderList();
    }

    /* ── Fetch messages ─────────────────────────────────────── */
    async function fetchMessages(conversaId) {
        if (!messageHistoryElem) return;
        try {
            const res = await fetch(`${API_BASE}/conversas/${conversaId}/mensagens`, { headers: authHeaders() });
            if (!res.ok) throw new Error('Erro ao buscar mensagens');
            const data = await res.json();
            renderMessages(data.mensagens || []);
        } catch (e) {
            console.error(e);
        }
    }

    /* ── Render messages ────────────────────────────────────── */
    function renderMessages(mensagens) {
        if (!messageHistoryElem) return;
        messageHistoryElem.innerHTML = '';
        mensagens.forEach(msg => {
            const isMine = msg.remetente_id === (currentUser ? currentUser.id : -1);
            const bubble = document.createElement('div');
            bubble.className = 'message-bubble ' + (isMine ? 'sent' : 'received');
            bubble.innerHTML = `<p>${escapeHtml(msg.conteudo)}</p><span class="message-time">${formatTime(msg.criado_em)}</span>`;
            messageHistoryElem.appendChild(bubble);
        });
        messageHistoryElem.scrollTop = messageHistoryElem.scrollHeight;
    }

    /* ── Typing indicator (show/hide) ───────────────────────── */
    function showTyping(nome) {
        if (!typingIndicator || !typingName) return;
        typingName.textContent = `${escapeHtml(nome)} está digitando...`;
        typingIndicator.hidden = false;
        // Scroll so indicator is visible
        if (messageHistoryElem)
            messageHistoryElem.scrollTop = messageHistoryElem.scrollHeight;
        // Auto-hide after 3 s if no new typing event arrives
        clearTimeout(typingClearTimer);
        typingClearTimer = setTimeout(hideTyping, 3000);
    }

    function hideTyping() {
        clearTimeout(typingClearTimer);
        if (typingIndicator) typingIndicator.hidden = true;
    }

    /* ── Typing emit (throttled to once per 2 s) ────────────── */
    function emitTyping() {
        if (!activeConversationId || typingThrottle) return;
        typingThrottle = setTimeout(() => { typingThrottle = null; }, 2000);
        fetch(`${API_BASE}/conversas/${activeConversationId}/typing`, {
            method: 'POST',
            headers: authHeaders(),
        }).catch(() => {});
    }

    /* ── Send message ───────────────────────────────────────── */
    async function sendMessage() {
        if (!activeConversationId || !messageReplyInput) return;
        const text = messageReplyInput.value.trim();
        if (!text) return;

        hideTyping();
        if (sendMessageBtn) sendMessageBtn.disabled = true;
        messageReplyInput.value = '';
        autoResize(messageReplyInput);

        try {
            const res = await fetch(`${API_BASE}/conversas/${activeConversationId}/mensagens`, {
                method: 'POST',
                headers: authHeaders(),
                body: JSON.stringify({ conteudo: text })
            });
            if (!res.ok) throw new Error('Erro ao enviar mensagem');
            const data = await res.json();

            if (messageHistoryElem) {
                const bubble = document.createElement('div');
                bubble.className = 'message-bubble sent';
                bubble.innerHTML = `<p>${escapeHtml(data.mensagem.conteudo)}</p><span class="message-time">${formatTime(data.mensagem.criado_em)}</span>`;
                messageHistoryElem.appendChild(bubble);
                messageHistoryElem.scrollTop = messageHistoryElem.scrollHeight;
            }

            const conv = allConversations.find(c => c.id === activeConversationId);
            if (conv) {
                conv.ultimaMensagem = data.mensagem;
                conv.atualizadoEm   = data.mensagem.criado_em;
            }
            renderList();
        } catch (e) {
            console.error(e);
            messageReplyInput.value = text;
            gmToast('Erro ao enviar mensagem. Tente novamente.', 'error');
        } finally {
            if (sendMessageBtn) sendMessageBtn.disabled = false;
            if (messageReplyInput) messageReplyInput.focus();
        }
    }

    /* ── Auto-resize textarea ───────────────────────────────── */
    function autoResize(el) {
        el.style.height = 'auto';
        el.style.height = Math.min(el.scrollHeight, 120) + 'px';
    }

    /* ── Push notification permission bar ───────────────────── */
    function maybeShowPushBar() {
        if (!('Notification' in window)) return;
        if (Notification.permission !== 'default') return;
        if (localStorage.getItem('gm-push-dismissed')) return;

        const bar = document.createElement('div');
        bar.id = 'gmPushBar';
        bar.innerHTML = `
          <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M18 8A6 6 0 0 0 6 8c0 7-3 9-3 9h18s-3-2-3-9"/><path d="M13.73 21a2 2 0 0 1-3.46 0"/></svg>
          <span>Receba notificações quando chegar uma nova mensagem.</span>
          <button id="gmPushBarBtn">Ativar</button>
          <button id="gmPushBarDismiss">Agora não</button>
        `;

        // Insert before the chat panel or at top of main
        const wrap = document.querySelector('.gm-wrap') || document.querySelector('main');
        if (wrap) wrap.prepend(bar);

        document.getElementById('gmPushBarBtn')?.addEventListener('click', async () => {
            const result = await Notification.requestPermission();
            bar.remove();
            if (result === 'granted') gmToast('Notificações ativadas!', 'success');
        });
        document.getElementById('gmPushBarDismiss')?.addEventListener('click', () => {
            bar.remove();
            localStorage.setItem('gm-push-dismissed', '1');
        });
    }

    /* ── Back button (mobile) ───────────────────────────────── */
    if (backBtn) {
        backBtn.addEventListener('click', () => {
            if (chatPanel)             chatPanel.classList.remove('gm-chat-active');
            if (chatArea)              chatArea.style.display = 'none';
            if (emptyMessageViewState) emptyMessageViewState.style.display = 'flex';
            hideTyping();
            activeConversationId = null;
            renderList();
        });
    }

    /* ── Event listeners ────────────────────────────────────── */
    if (searchConversationsInput) searchConversationsInput.addEventListener('input', renderList);
    if (filterMessageType)        filterMessageType.addEventListener('change', renderList);
    if (sendMessageBtn)           sendMessageBtn.addEventListener('click', sendMessage);
    if (messageReplyInput) {
        messageReplyInput.addEventListener('input', () => {
            autoResize(messageReplyInput);
            if (messageReplyInput.value.trim()) emitTyping();
        });
        messageReplyInput.addEventListener('keypress', e => {
            if (e.key === 'Enter' && !e.shiftKey) { e.preventDefault(); sendMessage(); }
        });
    }

    /* ── SSE: typing event ──────────────────────────────────── */
    document.addEventListener('sse:typing', (e) => {
        const { conversa_id, nome } = e.detail || {};
        // Only show if this typing is for the currently open conversation
        if (conversa_id === activeConversationId) showTyping(nome);
    });

    /* ── SSE: nova mensagem ─────────────────────────────────── */
    document.addEventListener('sse:nova-mensagem', async (e) => {
        const { conversa_id } = e.detail || {};
        hideTyping(); // sender sent, stop indicator
        await loadConversations();
        if (activeConversationId && conversa_id === activeConversationId)
            await fetchMessages(activeConversationId);
    });

    /* ── SSE: open conversation from notification click ─────── */
    document.addEventListener('sse:open-conversa', (e) => {
        const { conversa_id } = e.detail || {};
        if (conversa_id) openConversation(conversa_id);
    });

    /* ── Auth check ─────────────────────────────────────────── */
    if (!currentUser || !token) {
        window.location.href = '../login.html';
        return;
    }

    /* ── Init ───────────────────────────────────────────────── */
    renderSkeleton();
    loadConversations();
    maybeShowPushBar();

    // Fallback polling at 60 s (handles SSE disconnects / reconnect gaps)
    pollingInterval = setInterval(async () => {
        if (window._sseConnected) return;
        await loadConversations();
        if (activeConversationId) await fetchMessages(activeConversationId);
    }, 60000);
});
