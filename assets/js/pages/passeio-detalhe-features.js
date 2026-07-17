// passeio-detalhe-features.js — v2
'use strict';

document.addEventListener('DOMContentLoaded', function () {
    const API = '/api';
    const auth = new Auth();
    let currentUser = auth.getCurrentUser();
    let currentPasseio = null;
    let lbImages = [];
    let lbIndex = 0;

    // ── Image helper ────────────────────────────────────────────────
    function resolveImg(path) {
        if (!path) return 'assets/images/placeholder-passeio.svg';
        const p = path.replace(/\\/g, '/');
        if (/^https?:\/\//i.test(p)) return p;
        if (p.startsWith('../')) return p.slice(3);
        return p.replace(/^\//, '');
    }

    // ── Fetch tour details ───────────────────────────────────────────
    async function fetchPasseioDetails(id) {
        try {
            const res = await fetch(`${API}/passeios/${id}`);
            if (res.status === 404) { displayPasseioData(null); return; }
            if (!res.ok) throw new Error(`HTTP ${res.status}`);
            currentPasseio = await res.json();
            displayPasseioData(currentPasseio);
        } catch (err) {
            console.error('Erro ao buscar passeio:', err);
            showErrorState();
        } finally {
            removeSkeleton();
        }
    }

    function removeSkeleton() {
        const s = document.getElementById('pdHeroSkel');
        if (s) {
            s.style.opacity = '0';
            s.style.transition = 'opacity .4s ease';
            setTimeout(() => s.remove(), 450);
        }
        document.querySelectorAll('.pd-skel-img').forEach(el => {
            el.classList.remove('pd-skel-img');
        });
    }

    // ── Populate page ────────────────────────────────────────────────
    function displayPasseioData(passeio) {
        if (!passeio) {
            document.getElementById('passeioTitle').textContent = 'Passeio não encontrado';
            const heroEl = document.querySelector('.passeio-hero');
            if (heroEl) heroEl.hidden = true;
            const c = document.querySelector('.passeio-container');
            if (c) c.innerHTML = `
                <div class="pd-not-found">
                    <i class="fas fa-map-signs"></i>
                    <h2>Passeio não encontrado</h2>
                    <p>Este passeio não está mais disponível.</p>
                    <a href="pesquisa.html" class="btn-block btn-primary" style="max-width:180px;margin:0 auto;display:flex;align-items:center;justify-content:center;gap:.4rem;text-decoration:none;">
                        <i class="fas fa-search"></i> Ver passeios
                    </a>
                </div>`;
            return;
        }

        document.title = `${passeio.titulo} — Passeios da Mantiqueira`;

        // Breadcrumb
        setText('pdBreadcrumbTitle', passeio.titulo);

        // Hero image — Ken-Burns triggers in inline script after load
        const imgEl = document.getElementById('passeioHeroImage');
        if (imgEl) {
            imgEl.style.backgroundImage = `url('${resolveImg(passeio.imagem_principal_url)}')`;
        }

        // Tags (category + difficulty)
        const tagsEl = document.getElementById('pdHeroTags');
        if (tagsEl) {
            const cat  = passeio.categoria?.nome || '';
            const diff = passeio.dificuldade || '';
            tagsEl.innerHTML = [
                cat  ? `<span class="pd-tag pd-tag--cat"><i class="fas fa-tag" aria-hidden="true"></i> ${cat}</span>` : '',
                diff ? `<span class="pd-tag pd-tag--diff pd-tag--${diff}">${capitalize(diff)}</span>` : '',
            ].join('');
        }

        // Title
        setText('passeioTitle', passeio.titulo);

        // Rating
        const ratingEl = document.getElementById('passeioRatingOverall');
        if (ratingEl) {
            const val   = Number(passeio.rating  || 0);
            const count = Number(passeio.reviews || 0);
            const starsDiv = ratingEl.querySelector('.stars');
            if (starsDiv) {
                starsDiv.style.setProperty('--rating', val);
                starsDiv.setAttribute('aria-label', `Avaliação: ${val.toFixed(1)} de 5`);
            }
            const textEl = ratingEl.querySelector('.rating-text');
            if (textEl) textEl.textContent = `${val.toFixed(1)} (${count} ${count === 1 ? 'avaliação' : 'avaliações'})`;
        }

        // Location
        const locEl = document.getElementById('passeioLocationHeader');
        if (locEl) {
            const spanEl = locEl.querySelector('span');
            if (spanEl) spanEl.textContent = passeio.localizacao_geral || '';
        }

        // Price
        const fmtPrice = `R$ ${parseFloat(passeio.preco || 0).toFixed(2).replace('.', ',')}`;
        setText('bookingCardPrice', fmtPrice);
        setText('pdStickyAmount', fmtPrice);

        // Description
        const descEl = document.getElementById('passeioLongDesc');
        if (descEl) {
            descEl.classList.remove('pd-skel-block');
            descEl.innerHTML = passeio.descricao_longa || '<p>Descrição não disponível.</p>';
        }

        // Gallery
        buildGallery(passeio.galeria_imagens_urls);

        // Info grid
        buildInfoGrid(passeio);

        // Guide card
        buildGuideCard(passeio.guia);

        // Booking dates
        buildBookingDates(passeio);

        // Favorites
        initFavoriteBtn(passeio.id);

        // Share buttons
        setupShare(passeio.titulo);

        // Reviews
        displayReviews(passeio.avaliacoes || []);

        // Re-trigger scroll reveals now that content is populated
        document.querySelectorAll('.passeio-section').forEach(el => {
            el.style.transitionDelay = '';
        });
        setTimeout(() => {
            document.querySelectorAll('.passeio-section').forEach(el => {
                if (el.getBoundingClientRect().top < window.innerHeight) {
                    el.classList.add('visible');
                }
            });
        }, 60);
    }

    // ── Gallery ──────────────────────────────────────────────────────
    function buildGallery(rawUrls) {
        const el = document.getElementById('passeioGalleryContainer');
        if (!el) return;
        el.innerHTML = '';

        let urls = [];
        if (rawUrls) {
            if (Array.isArray(rawUrls)) urls = rawUrls;
            else {
                try {
                    const parsed = JSON.parse(rawUrls);
                    if (Array.isArray(parsed)) urls = parsed;
                } catch (_) {}
            }
        }

        lbImages = urls.map(resolveImg);

        if (!lbImages.length) {
            el.innerHTML = '<p class="pd-empty-gallery">Nenhuma imagem adicional disponível.</p>';
            return;
        }

        lbImages.forEach((src, i) => {
            const item = document.createElement('div');
            item.className = 'gallery-item';
            item.style.backgroundImage = `url('${src}')`;
            item.setAttribute('role', 'button');
            item.setAttribute('tabindex', '0');
            item.setAttribute('aria-label', `Ver imagem ${i + 1} de ${lbImages.length}`);
            item.innerHTML = '<span class="gallery-zoom" aria-hidden="true"><i class="fas fa-expand-alt"></i></span>';
            item.addEventListener('click', () => openLightbox(i));
            item.addEventListener('keydown', e => {
                if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); openLightbox(i); }
            });
            el.appendChild(item);
        });
    }

    // ── Lightbox ────────────────────────────────────────────────────
    function openLightbox(index) {
        const lb = document.getElementById('pdLightbox');
        if (!lb || !lbImages.length) return;
        lbIndex = index;
        lb.removeAttribute('hidden');
        document.body.classList.add('lb-open');
        updateLbImage();
        document.getElementById('pdLbClose')?.focus();
    }

    function closeLightbox() {
        const lb = document.getElementById('pdLightbox');
        if (!lb) return;
        lb.setAttribute('hidden', '');
        document.body.classList.remove('lb-open');
    }

    function updateLbImage() {
        const img     = document.getElementById('pdLbImg');
        const counter = document.getElementById('pdLbCounter');
        if (img) { img.src = lbImages[lbIndex]; img.alt = `Imagem ${lbIndex + 1} de ${lbImages.length}`; }
        if (counter) counter.textContent = `${lbIndex + 1} / ${lbImages.length}`;
    }

    const lbPrev = () => { lbIndex = (lbIndex - 1 + lbImages.length) % lbImages.length; updateLbImage(); };
    const lbNext = () => { lbIndex = (lbIndex + 1) % lbImages.length; updateLbImage(); };

    document.getElementById('pdLbClose')?.addEventListener('click', closeLightbox);
    document.getElementById('pdLbPrev')?.addEventListener('click', lbPrev);
    document.getElementById('pdLbNext')?.addEventListener('click', lbNext);
    document.getElementById('pdLightbox')?.addEventListener('click', e => {
        if (e.target === e.currentTarget) closeLightbox();
    });
    document.addEventListener('keydown', e => {
        const lb = document.getElementById('pdLightbox');
        if (!lb || lb.hasAttribute('hidden')) return;
        if (e.key === 'Escape')     closeLightbox();
        if (e.key === 'ArrowLeft')  { e.preventDefault(); lbPrev(); }
        if (e.key === 'ArrowRight') { e.preventDefault(); lbNext(); }
    });

    // ── Info grid ────────────────────────────────────────────────────
    function buildInfoGrid(p) {
        const el = document.getElementById('passeioInfoGrid');
        if (!el) return;

        let included = [];
        if (p.itens_inclusos) {
            if (Array.isArray(p.itens_inclusos)) included = p.itens_inclusos;
            else {
                try {
                    const r = JSON.parse(p.itens_inclusos);
                    if (Array.isArray(r)) included = r;
                } catch (_) {}
            }
        }

        const items = [
            { icon: 'fa-clock',    label: 'Duração',      val: p.duracao_horas ? `${p.duracao_horas}h` : 'N/A' },
            { icon: 'fa-hiking',   label: 'Dificuldade',  val: p.dificuldade ? capitalize(p.dificuldade) : 'N/A' },
            { icon: 'fa-list-alt', label: 'Requisitos',   val: p.requisitos || 'Nenhum requisito especial.' },
            { icon: 'fa-box-open', label: 'Incluso',      val: included.length ? included.join(', ') : 'Não especificado.' },
        ];

        el.innerHTML = items.map(it => `
            <div class="info-item">
                <i class="fas ${it.icon}" aria-hidden="true"></i>
                <div>
                    <h4>${it.label}</h4>
                    <p>${it.val}</p>
                </div>
            </div>`).join('');
    }

    // ── Guide card ───────────────────────────────────────────────────
    function buildGuideCard(guia) {
        const el = document.getElementById('guideCard');
        if (!el) return;

        if (!guia?.usuario) { el.hidden = true; return; }
        el.hidden = false;

        setText('guideName', guia.nome_publico || 'Guia');

        const avatarEl = document.getElementById('guideAvatar');
        if (avatarEl) {
            avatarEl.src = resolveImg(guia.usuario.avatar_url) || 'assets/images/avatar-placeholder.svg';
            avatarEl.alt = `Foto de ${guia.nome_publico || 'Guia'}`;
        }

        const bioEl = document.getElementById('guideBioShort');
        if (bioEl) {
            const bio = guia.bio_publica || 'Guia especialista na região da Mantiqueira.';
            bioEl.textContent = bio.length > 150 ? bio.slice(0, 150) + '...' : bio;
        }

        const linkEl = document.getElementById('guideProfileLink');
        if (linkEl) {
            if (guia.id) linkEl.href = `perfil-guia.html?id=${guia.id}`;
            else linkEl.hidden = true;
        }
    }

    // ── Booking dates ────────────────────────────────────────────────
    function buildBookingDates(passeio) {
        const dateEl = document.getElementById('booking-date');
        const partEl = document.getElementById('booking-participants');
        const totalEl = document.getElementById('bookingTotalPrice');
        const btnEl   = document.getElementById('bookNowButton');
        if (!dateEl) return;

        const agora = new Date();
        const futureDates = (passeio.datas_disponiveis || []).filter(d => {
            const dt   = new Date(d.data_hora_inicio);
            const vagas = (d.vagas_maximas || 0) - (d.vagas_ocupadas || 0);
            return dt > agora && vagas > 0;
        });

        if (!futureDates.length) {
            dateEl.innerHTML = '<option value="">Sem datas disponíveis</option>';
            dateEl.disabled = true;
            if (partEl) partEl.disabled = true;
            if (btnEl)  btnEl.disabled  = true;
            return;
        }

        dateEl.innerHTML = '<option value="">Selecione data e horário</option>';
        futureDates.forEach(d => {
            const dt   = new Date(d.data_hora_inicio);
            const vagas = (d.vagas_maximas || 0) - (d.vagas_ocupadas || 0);
            const label = `${dt.toLocaleDateString('pt-BR', { day: '2-digit', month: 'long' })} às ${dt.toLocaleTimeString('pt-BR', { hour: '2-digit', minute: '2-digit' })} (${vagas} vaga${vagas !== 1 ? 's' : ''})`;
            const opt = new Option(label, d.id);
            opt.dataset.maxVagas  = vagas;
            opt.dataset.dateTime  = d.data_hora_inicio;
            dateEl.add(opt);
        });
        dateEl.disabled = false;

        function updateTotal() {
            const opt     = dateEl.options[dateEl.selectedIndex];
            const maxVagas = opt?.value ? parseInt(opt.dataset.maxVagas || 1) : 1;

            if (partEl) {
                const prev = partEl.value;
                partEl.innerHTML = '';
                for (let i = 1; i <= maxVagas; i++) {
                    partEl.add(new Option(`${i} pessoa${i !== 1 ? 's' : ''}`, i));
                }
                if (parseInt(prev) <= maxVagas) partEl.value = prev;
                partEl.disabled = !opt?.value;
            }

            const parts = parseInt(partEl?.value || 1);
            if (opt?.value && passeio.preco) {
                const total = parseFloat(passeio.preco) * parts;
                if (totalEl) totalEl.textContent = `R$ ${total.toFixed(2).replace('.', ',')}`;
                if (btnEl)   btnEl.disabled = false;
            } else {
                if (totalEl) totalEl.textContent = 'R$ 0,00';
                if (btnEl)   btnEl.disabled = true;
            }
        }

        dateEl.addEventListener('change', updateTotal);
        partEl?.addEventListener('change', updateTotal);
        updateTotal();
    }

    // ── Confirmation modal ──────────────────────────────────────────
    function _fmtCurrencyModal(v) {
        return new Intl.NumberFormat('pt-BR', { style: 'currency', currency: 'BRL' }).format(v);
    }

    function _fmtDateModal(iso) {
        if (!iso) return '—';
        return new Intl.DateTimeFormat('pt-BR', {
            day: '2-digit', month: 'long', year: 'numeric',
            hour: '2-digit', minute: '2-digit',
            timeZone: 'America/Sao_Paulo',
        }).format(new Date(iso));
    }

    function openConfirmModal(data) {
        const { passeio, dateTimeISO, dataId, participantes } = data;
        const preco = parseFloat(passeio.preco) || 0;
        const total = preco * participantes;

        // Passeio card
        const img = document.getElementById('pdConfirmImg');
        if (img) {
            img.src = resolveImg(passeio.imagem_principal_url);
            img.alt = passeio.titulo || 'Passeio';
        }
        setText('pdConfirmPasseioName', passeio.titulo || '—');
        setText('pdConfirmLocalText', passeio.localizacao_geral || '—');

        // Booking details
        setText('pdConfirmDate', _fmtDateModal(dateTimeISO));
        setText('pdConfirmParts', `${participantes} ${participantes === 1 ? 'pessoa' : 'pessoas'}`);
        const guiaNome = passeio.guia?.nome_publico;
        const guiaRow  = document.getElementById('pdConfirmGuiaRow');
        if (guiaNome) {
            setText('pdConfirmGuia', guiaNome);
            if (guiaRow) guiaRow.hidden = false;
        } else {
            if (guiaRow) guiaRow.hidden = true;
        }

        // Pricing
        setText('pdConfirmPriceBreakdown',
            `${_fmtCurrencyModal(preco)} × ${participantes} ${participantes === 1 ? 'pessoa' : 'pessoas'}`);
        setText('pdConfirmSubtotal', _fmtCurrencyModal(total));
        setText('pdConfirmTotal', _fmtCurrencyModal(total));

        // Wire CTA
        const payBtn = document.getElementById('pdConfirmPayBtn');
        if (payBtn) {
            payBtn.dataset.passeioId    = passeio.id;
            payBtn.dataset.dataId       = dataId;
            payBtn.dataset.participantes = participantes;
        }

        // Show modal with animation
        const backdrop = document.getElementById('pdConfirmBackdrop');
        const modal    = document.getElementById('pdConfirmModal');
        if (backdrop) {
            backdrop.classList.add('is-open');
            backdrop.removeAttribute('aria-hidden');
        }
        if (modal) {
            modal.removeAttribute('aria-hidden');
            // rAF: let display kick in before adding is-open for transition to fire
            requestAnimationFrame(() => {
                modal.classList.add('is-open');
                requestAnimationFrame(() => {
                    document.getElementById('pdConfirmClose')?.focus();
                });
            });
        }
        document.body.classList.add('pd-modal-open');
    }

    function closeConfirmModal() {
        const backdrop = document.getElementById('pdConfirmBackdrop');
        const modal    = document.getElementById('pdConfirmModal');
        if (backdrop) {
            backdrop.classList.remove('is-open');
            backdrop.setAttribute('aria-hidden', 'true');
        }
        if (modal) {
            modal.classList.remove('is-open');
            modal.setAttribute('aria-hidden', 'true');
        }
        document.body.classList.remove('pd-modal-open');
        document.getElementById('bookNowButton')?.focus();
    }

    // Modal event wiring
    document.getElementById('pdConfirmClose')?.addEventListener('click', closeConfirmModal);
    document.getElementById('pdConfirmCancel')?.addEventListener('click', closeConfirmModal);
    document.getElementById('pdConfirmBackdrop')?.addEventListener('click', closeConfirmModal);

    document.addEventListener('keydown', function (e) {
        if (e.key !== 'Escape') return;
        const modal = document.getElementById('pdConfirmModal');
        if (modal && modal.classList.contains('is-open')) {
            e.stopPropagation();
            closeConfirmModal();
        }
    });

    document.getElementById('pdConfirmPayBtn')?.addEventListener('click', function () {
        const qs = new URLSearchParams({
            passeioId:     this.dataset.passeioId,
            dataId:        this.dataset.dataId,
            participantes: this.dataset.participantes,
        });
        window.location.href = `/checkout.html?${qs}`;
    });

    // ── Booking form submit ──────────────────────────────────────────
    document.getElementById('bookingForm')?.addEventListener('submit', function (e) {
        e.preventDefault();

        if (!currentUser) {
            window.location.href = `login.html?redirect=${encodeURIComponent(window.location.href)}`;
            return;
        }

        const dateEl = document.getElementById('booking-date');
        const partEl = document.getElementById('booking-participants');
        const opt    = dateEl?.options[dateEl.selectedIndex];

        if (!opt?.value || !currentPasseio) {
            alert('Por favor, selecione uma data e o número de participantes.');
            return;
        }

        openConfirmModal({
            passeio:       currentPasseio,
            dateTimeISO:   opt.dataset.dateTime,
            dataId:        opt.value,
            participantes: parseInt(partEl?.value || 1),
        });
    });

    // ── Reviews ──────────────────────────────────────────────────────
    function displayReviews(reviews) {
        const summaryEl = document.getElementById('passeioReviewsSummaryContainer');
        const listEl    = document.getElementById('passeioReviewsListContainer');
        const addEl     = document.getElementById('addReviewContainer');
        if (!summaryEl || !listEl || !addEl) return;

        const total = reviews.length;
        const avg   = total > 0 ? reviews.reduce((s, r) => s + (r.nota || 0), 0) / total : 0;

        summaryEl.innerHTML = `
            <div class="summary-overall">
                <div class="overall-rating">${avg.toFixed(1)}</div>
                <div>
                    <div class="stars" style="--rating: ${avg};" aria-label="Média ${avg.toFixed(1)} de 5 estrelas"></div>
                    <div class="total-reviews">Baseado em ${total} ${total === 1 ? 'avaliação' : 'avaliações'}</div>
                </div>
            </div>`;

        if (!total) {
            listEl.innerHTML = '<p class="pd-no-reviews">Este passeio ainda não possui avaliações. Seja o primeiro a avaliar!</p>';
        } else {
            listEl.innerHTML = reviews.map(r => {
                const date  = r.data_avaliacao
                    ? new Date(r.data_avaliacao).toLocaleDateString('pt-BR', { day: '2-digit', month: 'long', year: 'numeric' })
                    : '';
                const name  = r.usuario?.nome_completo || 'Anônimo';
                const aUrl  = resolveImg(r.usuario?.avatar_url);
                const reply = r.resposta_do_guia;
                const guiaName  = currentPasseio?.guia?.nome_publico || 'Guia';
                const guiaAvUrl = resolveImg(currentPasseio?.guia?.usuario?.avatar_url);

                return `
                <div class="review">
                    <div class="review-header">
                        <div class="review-author">
                            <img src="${aUrl}" alt="${name}" width="40" height="40"
                                 onerror="this.src='assets/images/avatar-placeholder.svg'">
                            <div>
                                <h4>${name}</h4>
                                <div class="review-meta">
                                    <div class="review-rating">
                                        <div class="stars" style="--rating: ${r.nota || 0};"
                                             aria-label="${r.nota || 0} de 5 estrelas"></div>
                                    </div>
                                    <span class="review-date">${date}</span>
                                </div>
                            </div>
                        </div>
                    </div>
                    <div class="review-content">
                        ${r.titulo ? `<h3>${r.titulo}</h3>` : ''}
                        <p>${r.comentario || ''}</p>
                    </div>
                    ${reply ? `
                    <div class="review-replies">
                        <div class="reply">
                            <div class="reply-author">
                                <img src="${guiaAvUrl}" alt="${guiaName}" width="32" height="32"
                                     onerror="this.src='assets/images/avatar-placeholder.svg'">
                                <div>
                                    <h5>${guiaName} <span class="reply-badge">Guia</span></h5>
                                    <span class="reply-date">${r.data_resposta ? new Date(r.data_resposta).toLocaleDateString('pt-BR') : ''}</span>
                                </div>
                            </div>
                            <div class="reply-content"><p>${reply}</p></div>
                        </div>
                    </div>` : ''}
                </div>`;
            }).join('');
        }

        // Review form section
        if (!currentUser) {
            addEl.innerHTML = `
                <div class="write-review--locked">
                    <i class="fas fa-user-circle" aria-hidden="true"></i>
                    <p>Faça <a href="login.html?redirect=${encodeURIComponent(window.location.href)}">login</a> para deixar sua avaliação.</p>
                </div>`;
            return;
        }

        const token = auth.getTokenFromStorage();
        fetch(`${API}/reservas`, { headers: { 'Authorization': `Bearer ${token}` } })
            .then(r => r.ok ? r.json() : [])
            .then(reservas => {
                const agora = new Date();
                const participated = Array.isArray(reservas) && reservas.some(r =>
                    r.passeio?.id === currentPasseio?.id &&
                    ['confirmada', 'concluida'].includes(r.status_reserva) &&
                    r.data_disponivel?.data_hora_inicio &&
                    new Date(r.data_disponivel.data_hora_inicio) < agora
                );

                if (participated) {
                    addEl.innerHTML = `
                        <div class="write-review">
                            <h3>Deixe sua avaliação</h3>
                            <form id="addReviewForm" class="review-form" novalidate>
                                <div class="form-group">
                                    <label for="rev-nota">Nota <span aria-hidden="true">*</span></label>
                                    <select id="rev-nota" class="form-control" required>
                                        <option value="">Selecione uma nota...</option>
                                        <option value="5">★★★★★ &nbsp;Excelente</option>
                                        <option value="4">★★★★☆ &nbsp;Muito bom</option>
                                        <option value="3">★★★☆☆ &nbsp;Bom</option>
                                        <option value="2">★★☆☆☆ &nbsp;Regular</option>
                                        <option value="1">★☆☆☆☆ &nbsp;Ruim</option>
                                    </select>
                                </div>
                                <div class="form-group">
                                    <label for="rev-titulo">Título (opcional)</label>
                                    <input type="text" id="rev-titulo" class="form-control" maxlength="100"
                                           placeholder="Resuma sua experiência">
                                </div>
                                <div class="form-group">
                                    <label for="rev-comentario">Comentário <span aria-hidden="true">*</span></label>
                                    <textarea id="rev-comentario" rows="4" class="form-control"
                                              required placeholder="Conte como foi o passeio..."></textarea>
                                </div>
                                <div id="rev-status" role="status" aria-live="polite"
                                     class="pd-form-status" style="display:none;"></div>
                                <div class="form-actions">
                                    <button type="submit" class="btn btn-primary" id="rev-submit">
                                        <i class="fas fa-paper-plane" aria-hidden="true"></i> Enviar avaliação
                                    </button>
                                </div>
                            </form>
                        </div>`;
                    wireReviewForm(token);
                } else {
                    addEl.innerHTML = `
                        <div class="write-review write-review--locked">
                            <i class="fas fa-lock" aria-hidden="true"></i>
                            <p>Avaliações são exclusivas para quem participou do passeio. Reserve sua vaga!</p>
                            <a href="#bookingCard" class="btn-block btn-primary"
                               style="max-width:180px;display:inline-flex;align-items:center;justify-content:center;gap:.4rem;text-decoration:none;">
                               <i class="fas fa-calendar-check" aria-hidden="true"></i> Reservar agora
                            </a>
                        </div>`;
                }
            })
            .catch(() => { addEl.innerHTML = ''; });
    }

    function wireReviewForm(token) {
        const form = document.getElementById('addReviewForm');
        if (!form) return;

        form.addEventListener('submit', async function (e) {
            e.preventDefault();
            const nota       = document.getElementById('rev-nota').value;
            const titulo     = document.getElementById('rev-titulo').value.trim();
            const comentario = document.getElementById('rev-comentario').value.trim();
            const statusEl   = document.getElementById('rev-status');
            const submitBtn  = document.getElementById('rev-submit');

            if (!nota || !comentario) {
                showRevStatus(statusEl, 'Por favor, selecione uma nota e escreva um comentário.', 'error');
                return;
            }

            submitBtn.disabled = true;
            submitBtn.innerHTML = '<i class="fas fa-spinner fa-spin" aria-hidden="true"></i> Enviando...';
            statusEl.style.display = 'none';

            try {
                const res = await fetch(`${API}/avaliacoes`, {
                    method:  'POST',
                    headers: { 'Content-Type': 'application/json', 'Authorization': `Bearer ${token}` },
                    body:    JSON.stringify({
                        passeio_id: currentPasseio.id,
                        nota:       parseInt(nota),
                        titulo,
                        comentario,
                    }),
                });
                const data = await res.json();
                if (!res.ok) throw new Error(data.message || 'Erro ao enviar avaliação.');
                showRevStatus(statusEl, data.message || 'Avaliação enviada! Aguardando aprovação.', 'success');
                form.reset();
                submitBtn.innerHTML = '<i class="fas fa-check" aria-hidden="true"></i> Enviado!';
            } catch (err) {
                showRevStatus(statusEl, err.message, 'error');
                submitBtn.disabled = false;
                submitBtn.innerHTML = '<i class="fas fa-paper-plane" aria-hidden="true"></i> Enviar avaliação';
            }
        });
    }

    function showRevStatus(el, msg, type) {
        el.className = `pd-form-status pd-form-status--${type}`;
        el.textContent = msg;
        el.style.display = 'block';
    }

    // ── Favorites ────────────────────────────────────────────────────
    function initFavoriteBtn(passeioId) {
        const btn = document.getElementById('favoriteButtonPasseio');
        if (!btn) return;

        if (!currentUser) {
            btn.addEventListener('click', () => {
                window.location.href = `login.html?redirect=${encodeURIComponent(window.location.href)}`;
            });
            return;
        }

        const token = auth.getTokenFromStorage();

        // Load initial state
        fetch(`${API}/favoritos`, { headers: { 'Authorization': `Bearer ${token}` } })
            .then(r => r.ok ? r.json() : [])
            .then(ids => { setFavState(btn, Array.isArray(ids) && ids.includes(passeioId)); })
            .catch(() => {});

        btn.addEventListener('click', async () => {
            btn.disabled = true;
            try {
                const res = await fetch(`${API}/favoritos/${passeioId}`, {
                    method:  'POST',
                    headers: { 'Authorization': `Bearer ${token}` },
                });
                if (res.ok) {
                    const data = await res.json();
                    setFavState(btn, data.favorited);
                }
            } catch (_) {}
            btn.disabled = false;
        });
    }

    function setFavState(btn, isFav) {
        btn.setAttribute('aria-pressed', isFav ? 'true' : 'false');
        btn.classList.toggle('favorited', isFav);
        const icon = btn.querySelector('i');
        const span = btn.querySelector('span');
        if (icon) icon.className = isFav ? 'fas fa-heart' : 'far fa-heart';
        if (span) span.textContent = isFav ? 'Favoritado' : 'Favoritar';
    }

    // ── Share ────────────────────────────────────────────────────────
    function setupShare(titulo) {
        const url = window.location.href;

        document.getElementById('pdShareWA')?.addEventListener('click', () => {
            window.open(
                `https://wa.me/?text=${encodeURIComponent(`Confira: ${titulo} — ${url}`)}`,
                '_blank',
                'noopener,noreferrer'
            );
        });

        document.getElementById('pdShareCopy')?.addEventListener('click', async () => {
            try {
                await navigator.clipboard.writeText(url);
                const btn  = document.getElementById('pdShareCopy');
                const icon = btn?.querySelector('i');
                if (icon) {
                    icon.className = 'fas fa-check';
                    setTimeout(() => { icon.className = 'fas fa-link'; }, 2000);
                }
            } catch (_) {}
        });
    }

    // ── Mobile sticky bar ────────────────────────────────────────────
    (function setupStickyBar() {
        const bookCard  = document.getElementById('bookingCard');
        const stickyBar = document.getElementById('pdStickyBar');
        if (!bookCard || !stickyBar) return;

        const io = new IntersectionObserver(([entry]) => {
            stickyBar.hidden = entry.isIntersecting;
        }, { threshold: 0 });

        io.observe(bookCard);
    })();

    // ── Error state ──────────────────────────────────────────────────
    function showErrorState() {
        const c = document.querySelector('.passeio-container');
        if (c) c.innerHTML = `
            <div class="pd-not-found">
                <i class="fas fa-exclamation-triangle" aria-hidden="true"></i>
                <h2>Erro ao carregar</h2>
                <p>Não foi possível carregar os dados do passeio.</p>
                <button onclick="location.reload()" class="btn-block btn-primary"
                        style="max-width:180px;margin:0 auto;">
                    <i class="fas fa-redo" aria-hidden="true"></i> Tentar novamente
                </button>
            </div>`;
    }

    // ── Utilities ────────────────────────────────────────────────────
    function setText(id, val) {
        const el = document.getElementById(id);
        if (el) el.textContent = val;
    }

    function capitalize(s) {
        return s ? s.charAt(0).toUpperCase() + s.slice(1) : '';
    }

    // ── Init ─────────────────────────────────────────────────────────
    const passeioId = new URLSearchParams(window.location.search).get('id');
    if (passeioId) {
        fetchPasseioDetails(passeioId);
    } else {
        removeSkeleton();
        displayPasseioData(null);
    }
});
