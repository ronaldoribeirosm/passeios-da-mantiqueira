/* ajuda.js v2 — Help Center */
document.addEventListener('DOMContentLoaded', function () {
    const API_BASE = '/api';

    const searchInput  = document.getElementById('faqSearch');
    const clearBtn     = document.getElementById('faqSearchClear');
    const catsInner    = document.getElementById('faqCatsInner');
    const topicsGrid   = document.getElementById('ajTopicsGrid');
    const faqList      = document.getElementById('faqList');
    const faqSkeleton  = document.getElementById('faqSkeleton');
    const faqEmpty     = document.getElementById('faqEmpty');
    const faqEmptyMsg  = document.getElementById('faqEmptyMsg');
    const resultsCount = document.getElementById('faqResultsCount');
    const clearSearch  = document.getElementById('faqClearSearch');

    const CATEGORIES = [
        { id: 'all',        icon: 'fas fa-border-all',     label: 'Todos' },
        { id: 'reservas',   icon: 'fas fa-calendar-check', label: 'Reservas' },
        { id: 'pagamentos', icon: 'fas fa-credit-card',    label: 'Pagamentos' },
        { id: 'conta',      icon: 'fas fa-user-cog',       label: 'Minha Conta' },
        { id: 'passeios',   icon: 'fas fa-map-signs',      label: 'Passeios' },
        { id: 'guias',      icon: 'fas fa-id-badge',       label: 'Para Guias' },
        { id: 'tecnico',    icon: 'fas fa-tools',          label: 'Suporte Técnico' },
    ];

    const CAT_LABELS = {};
    CATEGORIES.forEach(c => { CAT_LABELS[c.id] = c.label; });

    let allFaqs    = [];
    let activeCat  = 'all';
    let searchTerm = '';
    let votedItems = new Set(JSON.parse(localStorage.getItem('faq-voted') || '[]'));

    // ── Quick topic cards ─────────────────────────────────
    function buildTopicCards() {
        if (!topicsGrid) return;
        topicsGrid.innerHTML = '';
        // Skip 'all' for topic cards
        CATEGORIES.slice(1).forEach(cat => {
            const card = document.createElement('button');
            card.className = 'aj-topic-card' + (cat.id === activeCat ? ' active' : '');
            card.dataset.cat = cat.id;
            card.type = 'button';
            card.setAttribute('aria-pressed', cat.id === activeCat ? 'true' : 'false');
            card.innerHTML = `
                <div class="aj-topic-icon" aria-hidden="true">
                    <i class="${cat.icon}"></i>
                </div>
                <span>${cat.label}</span>`;
            card.addEventListener('click', () => {
                activeCat = cat.id === activeCat ? 'all' : cat.id;
                searchTerm = '';
                searchInput.value = '';
                clearBtn.hidden = true;
                buildTopicCards();
                buildCats();
                render();
            });
            topicsGrid.appendChild(card);
        });
    }

    // ── Category chips ────────────────────────────────────
    function buildCats() {
        catsInner.innerHTML = '';
        CATEGORIES.forEach(cat => {
            const btn = document.createElement('button');
            btn.className = 'aj-cat-btn' + (cat.id === activeCat ? ' active' : '');
            btn.dataset.cat = cat.id;
            btn.type = 'button';
            btn.setAttribute('aria-pressed', cat.id === activeCat ? 'true' : 'false');
            btn.innerHTML = `<i class="${cat.icon}" aria-hidden="true"></i> ${cat.label}`;
            btn.addEventListener('click', () => {
                activeCat = cat.id;
                buildCats();
                buildTopicCards();
                render();
            });
            catsInner.appendChild(btn);
        });
    }

    // ── Text helpers ──────────────────────────────────────
    function esc(s) {
        return String(s)
            .replace(/&/g, '&amp;')
            .replace(/</g, '&lt;')
            .replace(/>/g, '&gt;')
            .replace(/"/g, '&quot;');
    }

    function escRe(s) {
        return s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
    }

    function highlight(text, term) {
        if (!term) return esc(text);
        const re = new RegExp('(' + escRe(term) + ')', 'gi');
        return esc(text).replace(re, '<mark class="aj-hl">$1</mark>');
    }

    // ── Filter ────────────────────────────────────────────
    function getFiltered() {
        const term = searchTerm.toLowerCase();
        return allFaqs.filter(faq => {
            const catOk = activeCat === 'all' || faq.categoria === activeCat;
            if (!catOk) return false;
            if (!term) return true;
            return (
                faq.pergunta.toLowerCase().includes(term) ||
                faq.resposta.toLowerCase().includes(term)
            );
        });
    }

    // ── Render ────────────────────────────────────────────
    function render() {
        const filtered = getFiltered();
        faqList.innerHTML = '';

        if (filtered.length === 0) {
            resultsCount.innerHTML = '<strong>0</strong> resultados';
            faqEmpty.hidden = false;
            faqEmptyMsg.textContent = searchTerm
                ? 'Nenhuma pergunta encontrada para "' + searchTerm + '". Tente outra palavra.'
                : 'Nenhuma pergunta nesta categoria ainda.';
            return;
        }

        faqEmpty.hidden = true;
        const catLabel = activeCat === 'all' ? '' : (CAT_LABELS[activeCat] || activeCat);
        resultsCount.innerHTML =
            '<strong>' + filtered.length + '</strong> ' +
            (filtered.length === 1 ? 'pergunta' : 'perguntas') +
            (catLabel ? ' em <em>' + catLabel + '</em>' : '');

        filtered.forEach(faq => {
            const voted = votedItems.has(faq.id);
            const item  = document.createElement('div');
            item.className = 'aj-item';
            item.setAttribute('role', 'listitem');
            item.dataset.id = faq.id;

            const catLabel = CAT_LABELS[faq.categoria] || faq.categoria;
            const qHl = highlight(faq.pergunta, searchTerm);
            const aHl = faq.resposta
                .split('\n')
                .filter(l => l.trim())
                .map(l => '<p>' + highlight(l, searchTerm) + '</p>')
                .join('');

            item.innerHTML = `
                <button class="aj-q-btn" type="button" aria-expanded="false" aria-controls="aj-ans-${faq.id}">
                    <span>
                        <span class="aj-item-tag">${esc(catLabel)}</span>
                        ${qHl}
                    </span>
                    <span class="aj-q-chevron" aria-hidden="true">
                        <i class="fas fa-chevron-down"></i>
                    </span>
                </button>
                <div class="aj-answer-wrap" id="aj-ans-${faq.id}" role="region">
                    <div class="aj-answer-inner">
                        ${aHl}
                        <div class="aj-helpful">
                            <span class="aj-helpful-label">Esta resposta foi útil?</span>
                            <button class="aj-helpful-btn ${voted ? 'voted-yes' : ''}" type="button"
                                    data-vote="yes" data-faq-id="${faq.id}"
                                    ${voted ? 'disabled aria-disabled="true"' : ''}>
                                <i class="fas fa-thumbs-up" aria-hidden="true"></i> Sim
                            </button>
                            <button class="aj-helpful-btn ${voted ? 'voted-no' : ''}" type="button"
                                    data-vote="no" data-faq-id="${faq.id}"
                                    ${voted ? 'disabled aria-disabled="true"' : ''}>
                                <i class="fas fa-thumbs-down" aria-hidden="true"></i> Não
                            </button>
                        </div>
                    </div>
                </div>`;

            const qBtn      = item.querySelector('.aj-q-btn');
            const answerWrap = item.querySelector('.aj-answer-wrap');

            qBtn.addEventListener('click', () => {
                if (item.classList.contains('open')) {
                    closeItem(item, answerWrap, qBtn);
                } else {
                    openItem(item, answerWrap, qBtn);
                }
            });

            item.querySelectorAll('.aj-helpful-btn').forEach(btn => {
                btn.addEventListener('click', () => handleVote(faq.id, btn.dataset.vote, item));
            });

            faqList.appendChild(item);
        });
    }

    // ── Accordion ─────────────────────────────────────────
    function openItem(item, wrap, btn) {
        item.classList.add('open');
        btn.setAttribute('aria-expanded', 'true');
        wrap.style.maxHeight = wrap.scrollHeight + 'px';
        wrap.addEventListener('transitionend', function handler() {
            if (item.classList.contains('open')) wrap.style.maxHeight = 'none';
            wrap.removeEventListener('transitionend', handler);
        });
    }

    function closeItem(item, wrap, btn) {
        wrap.style.maxHeight = wrap.scrollHeight + 'px';
        requestAnimationFrame(() => {
            wrap.style.maxHeight = '0px';
        });
        item.classList.remove('open');
        btn.setAttribute('aria-expanded', 'false');
    }

    // ── Vote handler ──────────────────────────────────────
    async function handleVote(faqId, vote, item) {
        if (votedItems.has(faqId)) return;
        votedItems.add(faqId);
        localStorage.setItem('faq-voted', JSON.stringify([...votedItems]));

        item.querySelectorAll('.aj-helpful-btn').forEach(b => {
            b.disabled = true;
            b.setAttribute('aria-disabled', 'true');
            b.className = 'aj-helpful-btn';
            if (b.dataset.vote === vote) {
                b.classList.add(vote === 'yes' ? 'voted-yes' : 'voted-no');
            }
        });

        try {
            await fetch(`${API_BASE}/faqs/${faqId}/feedback`, {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({ util: vote === 'yes' }),
            });
        } catch {
            // Ignored — vote stored locally
        }
    }

    // ── Load FAQs ─────────────────────────────────────────
    async function loadFaqs() {
        faqSkeleton.style.display = 'flex';
        faqList.innerHTML = '';
        faqEmpty.hidden = true;
        resultsCount.innerHTML = 'Carregando...';

        try {
            const res = await fetch(`${API_BASE}/faqs`);
            if (!res.ok) throw new Error('API error');
            allFaqs = await res.json();
        } catch {
            allFaqs = FALLBACK_FAQS;
        }

        faqSkeleton.style.display = 'none';
        render();
    }

    // ── Search ────────────────────────────────────────────
    let debounceTimer;
    searchInput.addEventListener('input', () => {
        clearTimeout(debounceTimer);
        const val = searchInput.value.trim();
        clearBtn.hidden = val.length === 0;
        debounceTimer = setTimeout(() => {
            searchTerm = val;
            if (val) activeCat = 'all';
            buildCats();
            buildTopicCards();
            render();
        }, 200);
    });

    clearBtn.addEventListener('click', () => {
        searchInput.value = '';
        clearBtn.hidden = true;
        searchTerm = '';
        render();
        searchInput.focus();
    });

    if (clearSearch) {
        clearSearch.addEventListener('click', () => {
            searchInput.value = '';
            clearBtn.hidden = true;
            searchTerm = '';
            activeCat = 'all';
            buildCats();
            buildTopicCards();
            render();
        });
    }

    // ── URL query ─────────────────────────────────────────
    const urlParams = new URLSearchParams(location.search);
    const initQ = urlParams.get('q') || '';
    if (initQ) {
        searchInput.value = initQ;
        clearBtn.hidden = false;
        searchTerm = initQ;
    }

    // ── Init ──────────────────────────────────────────────
    buildTopicCards();
    buildCats();
    loadFaqs();

    // ── Fallback data ─────────────────────────────────────
    const FALLBACK_FAQS = [
        { id: 1,  categoria: 'reservas',   pergunta: 'Como faço para cancelar uma reserva?',                 resposta: 'Acesse "Meu Perfil" e depois "Minhas Reservas". Encontre a reserva desejada e clique em "Cancelar Reserva". As condições de reembolso dependem da política de cancelamento do passeio e do prazo de antecedência. Consulte a política de cancelamento específica na página do passeio.' },
        { id: 2,  categoria: 'reservas',   pergunta: 'Posso alterar a data de uma reserva já confirmada?',   resposta: 'Atualmente, alterações de data exigem cancelamento da reserva atual e uma nova reserva na data desejada. Entre em contato com o suporte antes de cancelar para verificar disponibilidade na nova data e possíveis condições especiais.' },
        { id: 3,  categoria: 'reservas',   pergunta: 'Quantas pessoas podem participar de um passeio?',      resposta: 'Cada passeio tem sua capacidade máxima definida pelo guia. Essa informação está disponível na página do passeio. Para grupos grandes, entre em contato conosco via WhatsApp — podemos arranjar datas exclusivas.' },
        { id: 4,  categoria: 'pagamentos', pergunta: 'Quais métodos de pagamento são aceitos?',              resposta: 'Aceitamos cartões de crédito (Visa, Mastercard, American Express), débito, PIX e, para alguns passeios, boleto bancário. As opções disponíveis são exibidas na etapa de finalização da reserva.' },
        { id: 5,  categoria: 'pagamentos', pergunta: 'Em quantos dias o reembolso é processado?',            resposta: 'Reembolsos via PIX são processados em até 3 dias úteis. Para cartões de crédito, o prazo pode variar de 5 a 20 dias úteis, dependendo da operadora. Boletos levam entre 5 e 10 dias úteis para crédito em conta.' },
        { id: 6,  categoria: 'conta',      pergunta: 'Como altero minha senha?',                             resposta: 'Acesse "Meu Perfil" e clique na aba "Segurança" ou use a opção de alterar senha. Você precisará informar a senha atual para definir uma nova. Se esqueceu sua senha, use a opção "Esqueci minha senha" na página de login.' },
        { id: 7,  categoria: 'conta',      pergunta: 'Como atualizo minha foto de perfil?',                  resposta: 'Acesse seu perfil clicando no seu avatar. Na aba "Dados Pessoais", clique sobre a foto atual ou no ícone de câmera para enviar uma nova imagem. Formatos aceitos: JPG, PNG, WEBP (máximo 5 MB).' },
        { id: 8,  categoria: 'passeios',   pergunta: 'O que devo levar para uma trilha?',                    resposta: 'Recomendamos água (no mínimo 1,5L), lanche leve (frutas, barras de cereal), protetor solar, repelente, kit básico de primeiros socorros e roupas confortáveis com calçado de trilha ou tênis resistente. Consulte sempre as recomendações específicas do guia na página do passeio.' },
        { id: 9,  categoria: 'passeios',   pergunta: 'Os passeios acontecem mesmo com chuva?',               resposta: 'Depende do passeio e da intensidade da chuva. Chuva leve geralmente não cancela trilhas. Em caso de mau tempo severo ou risco à segurança, o guia pode cancelar ou reagendar. Você será avisado com antecedência e terá direito a reagendamento gratuito ou reembolso integral.' },
        { id: 10, categoria: 'guias',      pergunta: 'Como me torno um guia na plataforma?',                 resposta: 'Crie uma conta de usuário e acesse a opção "Seja um Guia" no seu perfil. Preencha o formulário de cadastro com suas informações pessoais, documentos (como CADASTUR, se aplicável) e experiência profissional. Seu perfil passará por análise e você será notificado sobre a aprovação.' },
        { id: 11, categoria: 'guias',      pergunta: 'Como e quando recebo pelos meus passeios?',            resposta: 'Os repasses são realizados automaticamente após a conclusão do passeio, com dedução da comissão da plataforma. O prazo de crédito é de até 5 dias úteis. Você pode acompanhar todos os repasses no painel do guia, na seção "Financeiro".' },
        { id: 12, categoria: 'tecnico',    pergunta: 'Não consigo fazer login. O que faço?',                 resposta: 'Tente redefinir sua senha clicando em "Esqueci minha senha" na tela de login. Se o problema persistir, limpe o cache do navegador ou tente em outro dispositivo. Se ainda assim não funcionar, entre em contato conosco pelo WhatsApp ou e-mail.' },
    ];
});
