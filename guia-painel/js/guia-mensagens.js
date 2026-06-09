document.addEventListener('DOMContentLoaded', function () {
    const API_BASE = 'http://localhost:3001/api';

    const conversationsListElem = document.getElementById('conversationsList');
    const searchConversationsInput = document.getElementById('searchConversationsInput');
    const filterMessageType = document.getElementById('filterMessageType');
    const emptyConversationsState = document.getElementById('emptyConversationsState');
    const messageViewColumn = document.getElementById('messageViewColumn');
    const currentChatAvatarElem = document.getElementById('currentChatAvatar');
    const currentChatNameElem = document.getElementById('currentChatName');
    const currentChatStatusElem = document.getElementById('currentChatStatus');
    const messageHistoryElem = document.getElementById('messageHistory');
    const emptyMessageViewState = document.getElementById('emptyMessageViewState');
    const messageReplyInput = document.getElementById('messageReplyInput');
    const sendMessageBtn = document.getElementById('sendMessageBtn');
    const headerBadge = document.getElementById('headerMessagesBadge');

    const auth = new Auth();
    const currentUser = auth.getCurrentUser();
    const token = localStorage.getItem('passeios-da-serra-token');

    let allConversations = [];
    let activeConversationId = null;
    let pollingInterval = null;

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
        const date = new Date(iso);
        const today = new Date();
        const yesterday = new Date(today);
        yesterday.setDate(today.getDate() - 1);
        if (date.toDateString() === today.toDateString())
            return date.toLocaleTimeString('pt-BR', { hour: '2-digit', minute: '2-digit' });
        if (date.toDateString() === yesterday.toDateString())
            return 'Ontem';
        return date.toLocaleDateString('pt-BR', { day: '2-digit', month: 'short' });
    }

    function updateBadge(count) {
        if (!headerBadge) return;
        if (count > 0) {
            headerBadge.textContent = count;
            headerBadge.style.display = 'inline-block';
        } else {
            headerBadge.style.display = 'none';
        }
    }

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

    function renderList() {
        if (!conversationsListElem) return;
        const search = searchConversationsInput ? searchConversationsInput.value.toLowerCase() : '';
        const filter = filterMessageType ? filterMessageType.value : 'all';

        let list = allConversations.filter(conv => {
            const nome = conv.outroUsuario ? conv.outroUsuario.nome.toLowerCase() : '';
            const preview = conv.ultimaMensagem ? conv.ultimaMensagem.conteudo.toLowerCase() : '';
            const matchSearch = nome.includes(search) || preview.includes(search);
            const isClient = conv.outroUsuario && conv.outroUsuario.tipo_usuario === 'cliente';
            const matchFilter =
                filter === 'all' ||
                (filter === 'unread' && conv.naoLidas > 0) ||
                (filter === 'client' && isClient) ||
                (filter === 'platform' && !isClient);
            return matchSearch && matchFilter;
        });

        conversationsListElem.innerHTML = '';

        if (list.length === 0) {
            if (emptyConversationsState) emptyConversationsState.style.display = 'block';
            return;
        }
        if (emptyConversationsState) emptyConversationsState.style.display = 'none';

        list.forEach(conv => {
            const outro = conv.outroUsuario;
            const nome = outro ? outro.nome : 'Desconhecido';
            const avatar = avatarUrl(outro ? outro.avatar_url : null);
            const preview = conv.ultimaMensagem ? conv.ultimaMensagem.conteudo : 'Sem mensagens ainda';
            const tempo = formatTime(conv.atualizadoEm);
            const unread = conv.naoLidas > 0;

            const item = document.createElement('li');
            item.className = 'conversation-item' + (conv.id === activeConversationId ? ' active-conversation' : '') + (unread ? ' unread' : '');
            item.dataset.conversationId = conv.id;
            item.innerHTML = `
                <img src="${avatar}" alt="${nome}" class="conversation-avatar" onerror="this.src='../assets/images/avatar-placeholder.svg'">
                <div class="conversation-summary">
                    <div class="conversation-header-line">
                        <span class="conversation-name">${nome}</span>
                        <span class="conversation-time">${tempo}</span>
                    </div>
                    <p class="conversation-preview">${preview.substring(0, 55)}${preview.length > 55 ? '…' : ''}</p>
                </div>
                ${unread ? '<span class="unread-dot"></span>' : ''}
            `;
            item.addEventListener('click', () => openConversation(conv.id));
            conversationsListElem.appendChild(item);
        });
    }

    async function openConversation(conversaId) {
        activeConversationId = conversaId;
        renderList();

        const conv = allConversations.find(c => c.id === conversaId);
        if (!conv) return;

        const outro = conv.outroUsuario;
        if (currentChatAvatarElem) {
            currentChatAvatarElem.src = avatarUrl(outro ? outro.avatar_url : null);
            currentChatAvatarElem.onerror = () => { currentChatAvatarElem.src = '../assets/images/avatar-placeholder.svg'; };
        }
        if (currentChatNameElem) currentChatNameElem.textContent = outro ? outro.nome : 'Desconhecido';
        if (currentChatStatusElem) currentChatStatusElem.textContent = 'Guia Verificado';

        if (emptyMessageViewState) emptyMessageViewState.style.display = 'none';
        if (messageHistoryElem) messageHistoryElem.style.display = 'flex';
        const replyArea = document.querySelector('.message-reply-area');
        if (replyArea) replyArea.style.display = 'flex';

        await fetchMessages(conversaId);

        // Marca conversa como lida localmente
        conv.naoLidas = 0;
        const totalNaoLidas = allConversations.reduce((s, c) => s + (c.naoLidas || 0), 0);
        updateBadge(totalNaoLidas);
        renderList();
    }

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

    function escapeHtml(text) {
        const div = document.createElement('div');
        div.appendChild(document.createTextNode(text));
        return div.innerHTML;
    }

    async function sendMessage() {
        if (!activeConversationId || !messageReplyInput) return;
        const text = messageReplyInput.value.trim();
        if (!text) return;

        sendMessageBtn.disabled = true;
        messageReplyInput.value = '';

        try {
            const res = await fetch(`${API_BASE}/conversas/${activeConversationId}/mensagens`, {
                method: 'POST',
                headers: authHeaders(),
                body: JSON.stringify({ conteudo: text })
            });
            if (!res.ok) throw new Error('Erro ao enviar');
            const data = await res.json();

            // Adiciona bolha otimisticamente
            if (messageHistoryElem) {
                const bubble = document.createElement('div');
                bubble.className = 'message-bubble sent';
                bubble.innerHTML = `<p>${escapeHtml(data.mensagem.conteudo)}</p><span class="message-time">${formatTime(data.mensagem.criado_em)}</span>`;
                messageHistoryElem.appendChild(bubble);
                messageHistoryElem.scrollTop = messageHistoryElem.scrollHeight;
            }

            // Atualiza preview na lista
            const conv = allConversations.find(c => c.id === activeConversationId);
            if (conv) {
                conv.ultimaMensagem = data.mensagem;
                conv.atualizadoEm = data.mensagem.criado_em;
            }
            renderList();
        } catch (e) {
            console.error(e);
            messageReplyInput.value = text;
        } finally {
            sendMessageBtn.disabled = false;
            messageReplyInput.focus();
        }
    }

    // Event listeners
    if (searchConversationsInput) searchConversationsInput.addEventListener('input', renderList);
    if (filterMessageType) filterMessageType.addEventListener('change', renderList);
    if (sendMessageBtn) sendMessageBtn.addEventListener('click', sendMessage);
    if (messageReplyInput) {
        messageReplyInput.addEventListener('keypress', e => {
            if (e.key === 'Enter' && !e.shiftKey) { e.preventDefault(); sendMessage(); }
        });
    }

    // Init
    if (!currentUser || !token) {
        window.location.href = '../login.html';
        return;
    }

    if (emptyMessageViewState) emptyMessageViewState.style.display = 'flex';
    if (messageHistoryElem) messageHistoryElem.style.display = 'none';
    const replyArea = document.querySelector('.message-reply-area');
    if (replyArea) replyArea.style.display = 'none';

    loadConversations();

    // Polling a cada 15s para novas mensagens
    pollingInterval = setInterval(async () => {
        await loadConversations();
        if (activeConversationId) await fetchMessages(activeConversationId);
    }, 15000);
});
