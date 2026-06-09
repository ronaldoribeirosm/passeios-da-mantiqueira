/* ajuda.js — Help Center / FAQ page */
document.addEventListener('DOMContentLoaded', function () {
    const API_BASE = 'http://localhost:3001';

    // ── DOM refs ─────────────────────────────────────────
    const searchInput   = document.getElementById('faqSearch');
    const clearBtn      = document.getElementById('faqSearchClear');
    const catsInner     = document.getElementById('faqCatsInner');
    const faqList       = document.getElementById('faqList');
    const faqSkeleton   = document.getElementById('faqSkeleton');
    const faqEmpty      = document.getElementById('faqEmpty');
    const faqEmptyMsg   = document.getElementById('faqEmptyMsg');
    const resultsCount  = document.getElementById('faqResultsCount');
    const clearSearch   = document.getElementById('faqClearSearch');

    const CATEGORIES = [
        { id: 'all',       icon: 'fas fa-border-all',    label: 'Todos' },
        { id: 'reservas',  icon: 'fas fa-calendar-check', label: 'Reservas' },
        { id: 'pagamentos',icon: 'fas fa-credit-card',    label: 'Pagamentos' },
        { id: 'conta',     icon: 'fas fa-user-cog',       label: 'Minha Conta' },
        { id: 'passeios',  icon: 'fas fa-map-signs',      label: 'Passeios' },
        { id: 'guias',     icon: 'fas fa-id-badge',       label: 'Para Guias' },
        { id: 'tecnico',   icon: 'fas fa-tools',          label: 'Suporte Técnico' },
    ];

    const CAT_LABELS = {};
    CATEGORIES.forEach(c => (CAT_LABELS[c.id] = c.label));

    let allFaqs     = [];
    let activeCat   = 'all';
    let searchTerm  = '';
    let votedItems  = new Set(JSON.parse(localStorage.getItem('faq-voted') || '[]'));

    // ── Build category chips ──────────────────────────────
    function buildCats() {
        catsInner.innerHTML = '';
        CATEGORIES.forEach(cat => {
            const btn = document.createElement('button');
            btn.className = 'faq-cat-btn' + (cat.id === activeCat ? ' active' : '');
            btn.dataset.cat = cat.id;
            btn.setAttribute('aria-pressed', cat.id === activeCat ? 'true' : 'false');
            btn.innerHTML = `<i class="${cat.icon}" aria-hidden="true"></i> ${cat.label}`;
            btn.addEventListener('click', () => {
                activeCat = cat.id;
                buildCats();
                render();
            });
            catsInner.appendChild(btn);
        });
    }

    // ── Highlight matching text ───────────────────────────
    function highlight(text, term) {
        if (!term) return esc(text);
        const re = new RegExp(`(${escRe(term)})`, 'gi');
        return esc(text).replace(re, '<mark class="faq-hl">$1</mark>');
    }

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

    // ── Filter logic ──────────────────────────────────────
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

    // ── Render FAQ list ───────────────────────────────────
    function render() {
        const filtered = getFiltered();
        faqList.innerHTML = '';

        if (filtered.length === 0) {
            resultsCount.innerHTML = '0 resultados';
            faqEmpty.classList.add('visible');
            faqEmptyMsg.textContent = searchTerm
                ? `Nenhuma pergunta encontrada para "${searchTerm}". Tente outra palavra.`
                : 'Nenhuma pergunta nesta categoria ainda.';
            return;
        }

        faqEmpty.classList.remove('visible');
        const cat = activeCat === 'all' ? '' : CAT_LABELS[activeCat] || activeCat;
        resultsCount.innerHTML = `<strong>${filtered.length}</strong> ${filtered.length === 1 ? 'pergunta' : 'perguntas'}${cat ? ` em <em>${cat}</em>` : ''}`;

        filtered.forEach(faq => {
            const voted    = votedItems.has(faq.id);
            const item     = document.createElement('div');
            item.className = 'faq-item';
            item.setAttribute('role', 'listitem');
            item.dataset.id = faq.id;

            const term        = searchTerm;
            const qHighlight  = highlight(faq.pergunta, term);
            const aHighlight  = faq.resposta
                .split('\n')
                .map(l => `<p>${highlight(l, term)}</p>`)
                .join('');

            item.innerHTML = `
                <button class="faq-q-btn" aria-expanded="false" aria-controls="faq-answer-${faq.id}">
                    <span>${qHighlight}</span>
                    <span class="faq-q-icon" aria-hidden="true"><i class="fas fa-chevron-down"></i></span>
                </button>
                <div class="faq-answer-wrap" id="faq-answer-${faq.id}" role="region">
                    <div class="faq-answer-inner">
                        ${aHighlight}
                        <div class="faq-helpful">
                            <span class="faq-helpful-label">Esta resposta foi útil?</span>
                            <button class="faq-helpful-btn ${voted ? 'voted-yes' : ''}" data-vote="yes" data-faq-id="${faq.id}" ${voted ? 'disabled aria-disabled="true"' : ''}>
                                <i class="fas fa-thumbs-up" aria-hidden="true"></i> Sim
                            </button>
                            <button class="faq-helpful-btn ${voted ? 'voted-no' : ''}" data-vote="no" data-faq-id="${faq.id}" ${voted ? 'disabled aria-disabled="true"' : ''}>
                                <i class="fas fa-thumbs-down" aria-hidden="true"></i> Não
                            </button>
                        </div>
                    </div>
                </div>`;

            // Accordion toggle
            const qBtn      = item.querySelector('.faq-q-btn');
            const answerWrap = item.querySelector('.faq-answer-wrap');
            qBtn.addEventListener('click', () => {
                const isOpen = item.classList.contains('open');
                if (isOpen) {
                    closeItem(item, answerWrap, qBtn);
                } else {
                    openItem(item, answerWrap, qBtn);
                }
            });

            // Helpful vote
            item.querySelectorAll('.faq-helpful-btn').forEach(btn => {
                btn.addEventListener('click', () => handleVote(faq.id, btn.dataset.vote, item));
            });

            faqList.appendChild(item);
        });
    }

    // ── Accordion helpers ─────────────────────────────────
    function openItem(item, wrap, btn) {
        item.classList.add('open');
        btn.setAttribute('aria-expanded', 'true');
        wrap.style.maxHeight = wrap.scrollHeight + 'px';
        // Recalc after transition for dynamic content
        wrap.addEventListener('transitionend', () => {
            if (item.classList.contains('open')) wrap.style.maxHeight = 'none';
        }, { once: true });
    }

    function closeItem(item, wrap, btn) {
        // Snap back to px before animating to 0
        wrap.style.maxHeight = wrap.scrollHeight + 'px';
        requestAnimationFrame(() => {
            wrap.style.maxHeight = '0px';
        });
        item.classList.remove('open');
        btn.setAttribute('aria-expanded', 'false');
    }

    // ── Helpful vote handler ──────────────────────────────
    async function handleVote(faqId, vote, item) {
        if (votedItems.has(faqId)) return;
        votedItems.add(faqId);
        localStorage.setItem('faq-voted', JSON.stringify([...votedItems]));

        const btns = item.querySelectorAll('.faq-helpful-btn');
        btns.forEach(b => {
            b.disabled = true;
            b.setAttribute('aria-disabled', 'true');
            b.classList.remove('voted-yes', 'voted-no');
            b.classList.add(b.dataset.vote === vote ? (vote === 'yes' ? 'voted-yes' : 'voted-no') : '');
        });

        try {
            await fetch(`${API_BASE}/api/faqs/${faqId}/feedback`, {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({ util: vote === 'yes' }),
            });
        } catch {
            // silently ignore — vote is recorded locally anyway
        }
    }

    // ── Load FAQs from API ────────────────────────────────
    async function loadFaqs() {
        faqSkeleton.style.display = 'flex';
        faqList.innerHTML = '';
        faqEmpty.classList.remove('visible');
        resultsCount.innerHTML = 'Carregando...';

        try {
            const res = await fetch(`${API_BASE}/api/faqs`);
            if (!res.ok) throw new Error('API error');
            allFaqs = await res.json();
        } catch {
            // Fall back to embedded data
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
        clearBtn.classList.toggle('visible', val.length > 0);
        debounceTimer = setTimeout(() => {
            searchTerm = val;
            activeCat = 'all';
            buildCats();
            render();
        }, 200);
    });

    clearBtn.addEventListener('click', () => {
        searchInput.value = '';
        clearBtn.classList.remove('visible');
        searchTerm = '';
        render();
        searchInput.focus();
    });

    if (clearSearch) {
        clearSearch.addEventListener('click', () => {
            searchInput.value = '';
            clearBtn.classList.remove('visible');
            searchTerm = '';
            activeCat = 'all';
            buildCats();
            render();
        });
    }

    // ── URL query support ─────────────────────────────────
    const urlParams = new URLSearchParams(location.search);
    const initQ = urlParams.get('q') || '';
    if (initQ) {
        searchInput.value = initQ;
        clearBtn.classList.add('visible');
        searchTerm = initQ;
    }

    // ── Init ──────────────────────────────────────────────
    buildCats();
    loadFaqs();

    // ── Fallback FAQ data (used if API is unreachable) ────
    const FALLBACK_FAQS = [
        {
            id: 1, categoria: 'reservas',
            pergunta: 'Como faço para cancelar uma reserva?',
            resposta: 'Acesse "Meu Perfil" e depois "Minhas Reservas". Encontre a reserva desejada e clique em "Cancelar Reserva". As condições de reembolso dependem da política de cancelamento do passeio e do prazo de antecedência. Consulte a política de cancelamento específica na página do passeio.'
        },
        {
            id: 2, categoria: 'reservas',
            pergunta: 'Posso alterar a data de uma reserva já confirmada?',
            resposta: 'Atualmente, alterações de data exigem cancelamento da reserva atual e uma nova reserva na data desejada. Entre em contato com o suporte antes de cancelar para verificar disponibilidade na nova data e possíveis condições especiais.'
        },
        {
            id: 3, categoria: 'reservas',
            pergunta: 'Quantas pessoas podem participar de um passeio?',
            resposta: 'Cada passeio tem sua capacidade máxima definida pelo guia. Essa informação está disponível na página do passeio. Para grupos grandes, entre em contato conosco via WhatsApp — podemos arranjar datas exclusivas.'
        },
        {
            id: 4, categoria: 'pagamentos',
            pergunta: 'Quais métodos de pagamento são aceitos?',
            resposta: 'Aceitamos cartões de crédito (Visa, Mastercard, American Express), débito, PIX e, para alguns passeios, boleto bancário. As opções disponíveis são exibidas na etapa de finalização da reserva.'
        },
        {
            id: 5, categoria: 'pagamentos',
            pergunta: 'Em quantos dias o reembolso é processado?',
            resposta: 'Reembolsos via PIX são processados em até 3 dias úteis. Para cartões de crédito, o prazo pode variar de 5 a 20 dias úteis, dependendo da operadora. Boletos levam entre 5 e 10 dias úteis para crédito em conta.'
        },
        {
            id: 6, categoria: 'conta',
            pergunta: 'Como altero minha senha?',
            resposta: 'Acesse "Configurações da Conta" pelo menu do seu perfil e clique na aba "Segurança". Você precisará informar a senha atual para definir uma nova. Se esqueceu sua senha atual, use a opção "Esqueci minha senha" na página de login.'
        },
        {
            id: 7, categoria: 'conta',
            pergunta: 'Como atualizo minha foto de perfil?',
            resposta: 'Acesse seu perfil clicando no seu avatar no topo da página. Na aba "Dados Pessoais", clique sobre a foto atual ou no ícone de câmera para enviar uma nova imagem. Formatos aceitos: JPG, PNG, WEBP (máximo 5 MB).'
        },
        {
            id: 8, categoria: 'passeios',
            pergunta: 'O que devo levar para uma trilha?',
            resposta: 'Recomendamos água (no mínimo 1,5L), lanche leve (frutas, barras de cereal), protetor solar, repelente, kit básico de primeiros socorros e roupas confortáveis com calçado de trilha ou tênis resistente. Consulte sempre as recomendações específicas do guia na página do passeio.'
        },
        {
            id: 9, categoria: 'passeios',
            pergunta: 'Os passeios acontecem mesmo com chuva?',
            resposta: 'Depende do passeio e da intensidade da chuva. Chuva leve geralmente não cancela trilhas. Em caso de mau tempo severo ou risco à segurança, o guia pode cancelar ou reagendar. Você será avisado com antecedência e terá direito a reagendamento gratuito ou reembolso integral.'
        },
        {
            id: 10, categoria: 'guias',
            pergunta: 'Como me torno um guia na plataforma?',
            resposta: 'Crie uma conta de usuário e acesse a opção "Seja um Guia" no seu perfil. Preencha o formulário de cadastro com suas informações pessoais, documentos (como CADASTUR, se aplicável) e experiência profissional. Seu perfil passará por análise e você será notificado sobre a aprovação.'
        },
        {
            id: 11, categoria: 'guias',
            pergunta: 'Como e quando recebo pelos meus passeios?',
            resposta: 'Os repasses são realizados automaticamente após a conclusão do passeio, com dedução da comissão da plataforma. O prazo de crédito é de até 5 dias úteis. Você pode acompanhar todos os repasses no painel do guia, na seção "Financeiro".'
        },
        {
            id: 12, categoria: 'tecnico',
            pergunta: 'Não consigo fazer login. O que faço?',
            resposta: 'Tente redefinir sua senha clicando em "Esqueci minha senha" na tela de login. Se o problema persistir, limpe o cache do navegador ou tente em outro dispositivo. Se ainda assim não funcionar, entre em contato conosco pelo WhatsApp ou e-mail e informe o endereço de e-mail associado à sua conta.'
        },
    ];
});
