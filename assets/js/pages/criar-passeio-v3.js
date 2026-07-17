/* criar-passeio-v3.js — create + edit mode */
/* jshint esversion: 9 */
'use strict';

(function () {

/* ── Constants ───────────────────────────────────────────────── */
const API = '/api';
const MAX_TAGS = 10;
const MAX_GALLERY = 5;
const DIFF_LABELS = { facil: 'Fácil', moderado: 'Moderado', dificil: 'Difícil' };
const CANCEL_LABELS = {
    flexivel: 'Flexível — reembolso total até 24h antes',
    moderada: 'Moderada — reembolso total até 72h antes',
    rigorosa: 'Rigorosa — reembolso 50% até 7 dias antes',
    nao_reembolsavel: 'Não Reembolsável',
};

/* ── State ───────────────────────────────────────────────────── */
let currentStep   = 1;
const TOTAL_STEPS = 5;
let tags          = [];
let dates         = [];
let galleryFiles  = [];
let galleryURLs   = [];   // existing URLs when editing
let mainImageFile = null;
let mainImageURL  = null; // existing URL when editing
let editMode      = false;
let editId        = null;

/* ── Auth ────────────────────────────────────────────────────── */
const auth   = typeof Auth !== 'undefined' ? new Auth() : null;
const getToken = () => auth?.getTokenFromStorage?.() || localStorage.getItem('passeios-da-serra-token');
const authHeaders = (json = false) => {
    const h = { Authorization: `Bearer ${getToken()}` };
    if (json) h['Content-Type'] = 'application/json';
    return h;
};

/* ── Toast ───────────────────────────────────────────────────── */
const ICONS = { success: 'fa-circle-check', error: 'fa-circle-xmark', warning: 'fa-triangle-exclamation', info: 'fa-circle-info' };
function toast(message, type = 'info', duration = 4500) {
    const wrap = document.getElementById('cpToastWrap');
    if (!wrap) return;
    const el = document.createElement('div');
    el.className = `cp-toast ${type}`;
    el.innerHTML = `
        <i class="fas ${ICONS[type] || ICONS.info} cp-toast__icon" aria-hidden="true"></i>
        <span class="cp-toast__body">${message}</span>
        <button class="cp-toast__close" aria-label="Fechar"><i class="fas fa-xmark"></i></button>`;
    const dismiss = () => {
        el.classList.add('removing');
        el.addEventListener('animationend', () => el.remove(), { once: true });
    };
    el.querySelector('.cp-toast__close').addEventListener('click', dismiss);
    wrap.appendChild(el);
    if (duration > 0) setTimeout(dismiss, duration);
    return el;
}

/* ── Steps ───────────────────────────────────────────────────── */
function goTo(step) {
    if (step < 1 || step > TOTAL_STEPS) return;
    if (step > currentStep && !validateStep(currentStep)) return;

    document.querySelectorAll('.cp-panel').forEach(p => p.classList.remove('active'));
    document.querySelectorAll('.cp-step').forEach((s, i) => {
        const n = i + 1;
        s.classList.toggle('active', n === step);
        s.classList.toggle('done',   n < step);
        s.setAttribute('aria-current', n === step ? 'step' : 'false');
    });

    const panel = document.querySelector(`.cp-panel[data-step="${step}"]`);
    if (panel) panel.classList.add('active');

    if (step === TOTAL_STEPS) buildSummary();
    currentStep = step;
    window.scrollTo({ top: document.querySelector('.cp-steps')?.offsetTop - 80 || 0, behavior: 'smooth' });
}

/* ── Validation ──────────────────────────────────────────────── */
function setErr(id, msg) {
    const el = document.getElementById(id);
    if (!el) return;
    el.textContent = msg;
    if (msg) {
        const inp = document.getElementById(id.replace('Err', '').replace('Error', ''));
        inp?.classList.toggle('error', !!msg);
    }
}
function clearErr(id) { setErr(id, ''); }

function validateStep(step) {
    let ok = true;
    const req = (id, errId, msg) => {
        const el = document.getElementById(id);
        const v  = el?.value?.trim() || '';
        if (!v) { setErr(errId, msg); ok = false; }
        else clearErr(errId);
    };

    if (step === 1) {
        const title = document.getElementById('fTitle')?.value?.trim() || '';
        if (title.length < 10) { setErr('fTitleErr', 'Mínimo 10 caracteres.'); ok = false; }
        else clearErr('fTitleErr');
        req('fCategory', 'fCategoryErr', 'Selecione uma categoria.');
        const sd = document.getElementById('fShortDesc')?.value?.trim() || '';
        if (!sd) { setErr('fShortDescErr', 'Campo obrigatório.'); ok = false; }
        else clearErr('fShortDescErr');
    }

    if (step === 2) {
        const ld = document.getElementById('fLongDesc')?.value?.trim() || '';
        if (ld.length < 50) { setErr('fLongDescErr', 'Mínimo 50 caracteres.'); ok = false; }
        else clearErr('fLongDescErr');
    }

    if (step === 3) {
        if (!mainImageFile && !mainImageURL) { setErr('fMainImageErr', 'Imagem principal obrigatória.'); ok = false; }
        else clearErr('fMainImageErr');
    }

    if (step === 4) {
        req('fLocation',     'fLocationErr',     'Campo obrigatório.');
        req('fDuration',     'fDurationErr',     'Campo obrigatório.');
        req('fDifficulty',   'fDifficultyErr',   'Selecione a dificuldade.');
        req('fPrice',        'fPriceErr',        'Campo obrigatório.');
        req('fMaxPart',      'fMaxPartErr',      'Campo obrigatório.');
        req('fCancelPolicy', 'fCancelPolicyErr', 'Selecione uma política.');
        if (dates.length === 0) { setErr('fDatesErr', 'Adicione ao menos uma data.'); ok = false; }
        else clearErr('fDatesErr');
    }

    if (step === TOTAL_STEPS) {
        if (!document.getElementById('fConfirm')?.checked) {
            setErr('fConfirmErr', 'Você deve confirmar os termos para publicar.');
            ok = false;
        } else clearErr('fConfirmErr');
    }

    if (!ok) {
        const panel = document.querySelector(`.cp-panel[data-step="${step}"]`);
        panel?.querySelector('.cp-err:not(:empty)')?.scrollIntoView({ behavior: 'smooth', block: 'center' });
    }
    return ok;
}

/* ── Categories ──────────────────────────────────────────────── */
async function loadCategories(currentSlug) {
    const sel = document.getElementById('fCategory');
    if (!sel) return;
    const fallback = [
        { value: 'aventura',    label: 'Aventura' },
        { value: 'cultural',    label: 'Cultural' },
        { value: 'gastronomia', label: 'Gastronomia' },
        { value: 'natureza',    label: 'Natureza' },
        { value: 'familia',     label: 'Família' },
    ];
    function populate(cats) {
        sel.innerHTML = '<option value="">Selecione uma categoria</option>';
        cats.forEach(c => {
            const o = document.createElement('option');
            o.value = c.value || c.slug || '';
            o.textContent = c.label || c.nome || c.name || c;
            sel.appendChild(o);
        });
        if (currentSlug) sel.value = currentSlug;
    }
    try {
        const res = await fetch(`${API}/categorias`, { headers: authHeaders() });
        const data = await res.json();
        if (Array.isArray(data) && data.length) {
            populate(typeof data[0] === 'string'
                ? data.map(d => ({ value: d.toLowerCase().replace(/\s+/g, '_'), label: d }))
                : data);
            return;
        }
    } catch (_) {}
    populate(fallback);
}

/* ── Tags ────────────────────────────────────────────────────── */
function renderTags() {
    const wrap = document.getElementById('fTagsContainer');
    if (!wrap) return;
    wrap.innerHTML = '';
    tags.forEach((t, i) => {
        const el = document.createElement('span');
        el.className = 'cp-tag';
        el.innerHTML = `${t}<button class="cp-tag__remove" aria-label="Remover ${t}" data-i="${i}"><i class="fas fa-xmark"></i></button>`;
        wrap.appendChild(el);
    });
}

function addTag(raw) {
    const t = raw.trim().toLowerCase().replace(/\s+/g, ' ');
    if (!t || tags.includes(t) || tags.length >= MAX_TAGS) return;
    tags.push(t);
    renderTags();
    updatePreview();
}

/* ── Dates ───────────────────────────────────────────────────── */
function renderDates() {
    const wrap = document.getElementById('datesContainer');
    if (!wrap) return;
    wrap.innerHTML = '';
    dates.forEach((d, i) => {
        const dt   = new Date(`${d.date}T${d.time}`);
        const fmt  = dt.toLocaleString('pt-BR', { dateStyle: 'short', timeStyle: 'short' });
        const el   = document.createElement('div');
        el.className = 'cp-date-pill';
        el.innerHTML = `<i class="fas fa-calendar-day"></i>${fmt}<button class="cp-date-pill__rm" aria-label="Remover data" data-i="${i}"><i class="fas fa-xmark"></i></button>`;
        wrap.appendChild(el);
    });
    if (dates.length) clearErr('fDatesErr');
}

/* ── Image upload ─────────────────────────────────────────────── */
function setupMainImage() {
    const input   = document.getElementById('fMainImage');
    const zone    = document.getElementById('mainDropzone');
    const prevImg = document.getElementById('mainPreviewImg');
    const phld    = document.getElementById('mainPlaceholder');
    const actions = document.getElementById('mainDropzoneActions');
    const nameEl  = document.getElementById('mainImageName');
    const rmBtn   = document.getElementById('removeMainImage');

    function showPreview(src, name) {
        prevImg.src = src;
        prevImg.hidden = false;
        phld.hidden = true;
        actions.hidden = false;
        if (nameEl) nameEl.textContent = name || '';
        clearErr('fMainImageErr');
        updatePreview();
    }

    function clearPreview() {
        prevImg.src = '';
        prevImg.hidden = true;
        phld.hidden = false;
        actions.hidden = true;
        mainImageFile = null;
        mainImageURL  = null;
        input.value   = '';
        updatePreview();
    }

    input.addEventListener('change', () => {
        const f = input.files[0];
        if (!f) return;
        if (f.size > 5 * 1024 * 1024) { toast('Imagem muito grande. Máximo 5 MB.', 'error'); return; }
        mainImageFile = f;
        showPreview(URL.createObjectURL(f), f.name);
    });

    rmBtn?.addEventListener('click', clearPreview);

    // Drag & drop
    ['dragenter','dragover'].forEach(ev => zone.addEventListener(ev, e => { e.preventDefault(); zone.classList.add('dragover'); }));
    ['dragleave','drop'].forEach(ev => zone.addEventListener(ev, e => { e.preventDefault(); zone.classList.remove('dragover'); }));
    zone.addEventListener('drop', e => {
        const f = e.dataTransfer.files[0];
        if (!f || !f.type.startsWith('image/')) return;
        if (f.size > 5 * 1024 * 1024) { toast('Imagem muito grande. Máximo 5 MB.', 'error'); return; }
        mainImageFile = f;
        showPreview(URL.createObjectURL(f), f.name);
    });

    zone.addEventListener('keydown', e => { if (e.key === 'Enter' || e.key === ' ') input.click(); });

    // Show existing image in edit mode
    if (mainImageURL) showPreview(mainImageURL, 'imagem atual');
}

function setupGallery() {
    const input     = document.getElementById('fGalleryImages');
    const container = document.getElementById('galleryContainer');
    const emptyEl   = document.getElementById('galleryEmpty');

    function renderGallery() {
        container.innerHTML = '';
        const total = galleryURLs.length + galleryFiles.length;
        if (!total) { container.appendChild(emptyEl); return; }

        galleryURLs.forEach((url, i) => addThumb(url, i, 'url'));
        galleryFiles.forEach((f, i) => addThumb(URL.createObjectURL(f), i, 'file'));
    }

    function addThumb(src, i, type) {
        const div = document.createElement('div');
        div.className = 'cp-gallery__thumb';
        div.setAttribute('role', 'listitem');
        div.innerHTML = `
            <img src="${src}" alt="Imagem da galeria ${i + 1}" loading="lazy">
            <button class="cp-gallery__thumb-rm" aria-label="Remover imagem" data-i="${i}" data-type="${type}">
                <i class="fas fa-xmark"></i>
            </button>`;
        div.querySelector('.cp-gallery__thumb-rm').addEventListener('click', () => {
            if (type === 'url') galleryURLs.splice(i, 1);
            else galleryFiles.splice(i, 1);
            renderGallery();
        });
        container.appendChild(div);
    }

    input.addEventListener('change', () => {
        const files = Array.from(input.files);
        const remaining = MAX_GALLERY - galleryURLs.length - galleryFiles.length;
        if (files.length > remaining) toast(`Máximo ${MAX_GALLERY} imagens na galeria.`, 'warning');
        files.slice(0, remaining).forEach(f => {
            if (f.size > 2 * 1024 * 1024) { toast(`${f.name} supera 2 MB.`, 'warning'); return; }
            galleryFiles.push(f);
        });
        input.value = '';
        renderGallery();
    });

    document.querySelector('.cp-gallery-add')?.addEventListener('keydown', e => {
        if (e.key === 'Enter' || e.key === ' ') input.click();
    });

    // Show existing gallery
    renderGallery();
}

/* ── Live preview ────────────────────────────────────────────── */
function updatePreview() {
    const title = document.getElementById('fTitle')?.value || '';
    const desc  = document.getElementById('fShortDesc')?.value || '';
    const cat   = document.getElementById('fCategory');
    const catLabel = cat?.options[cat.selectedIndex]?.text || 'Categoria';
    const price = parseFloat(document.getElementById('fPrice')?.value) || 0;
    const dur   = document.getElementById('fDuration')?.value || '';
    const diff  = document.getElementById('fDifficulty')?.value || '';

    setText('pvTitle',  title || 'Título do Seu Passeio');
    setText('pvDesc',   desc  || 'Sua descrição curta aparecerá aqui após você preencher o campo.');
    setText('pvBadge',  catLabel !== 'Selecione uma categoria' ? catLabel : 'Categoria');
    setText('pvPrice',  price ? `R$ ${price.toLocaleString('pt-BR', { minimumFractionDigits: 2 })}` : 'R$ —');
    setText('pvDuration', dur ? `${dur}h` : '—');
    setText('pvDiff',    diff ? DIFF_LABELS[diff] || diff : '—');

    const imgWrap = document.getElementById('pvImg');
    const ph      = document.getElementById('pvImgPlaceholder');
    if (mainImageFile) {
        const src = URL.createObjectURL(mainImageFile);
        let img = imgWrap.querySelector('img');
        if (!img) { img = document.createElement('img'); imgWrap.appendChild(img); }
        img.src = src;
        img.alt = title || 'Imagem';
        if (ph) ph.hidden = true;
    } else if (mainImageURL) {
        let img = imgWrap.querySelector('img');
        if (!img) { img = document.createElement('img'); imgWrap.appendChild(img); }
        img.src = mainImageURL;
        img.alt = title || 'Imagem';
        if (ph) ph.hidden = true;
    }
}
function setText(id, v) { const el = document.getElementById(id); if (el) el.textContent = v; }

/* ── Summary (step 5) ────────────────────────────────────────── */
function buildSummary() {
    const wrap = document.getElementById('cpSummary');
    if (!wrap) return;

    const val  = id => document.getElementById(id)?.value?.trim() || '—';
    const selLabel = id => {
        const el = document.getElementById(id);
        return el?.options[el.selectedIndex]?.text || '—';
    };

    const rows = [
        { k: 'Título',           v: val('fTitle') },
        { k: 'Categoria',        v: selLabel('fCategory') },
        { k: 'Descrição curta',  v: val('fShortDesc') },
        { k: 'Tags',             v: tags.length ? tags.join(', ') : '—' },
        { k: 'Descrição longa',  v: val('fLongDesc') },
        { k: 'Requisitos',       v: val('fRequirements') },
        { k: 'Itens inclusos',   v: getChecked('includedItems') || '—' },
        { k: 'Ponto de encontro',v: val('fLocation') },
        { k: 'Google Maps',      v: val('fMapsLink') },
        { k: 'Como chegar',      v: val('fLocationInstructions') },
        { k: 'Duração',          v: val('fDuration') ? `${val('fDuration')}h` : '—' },
        { k: 'Dificuldade',      v: DIFF_LABELS[val('fDifficulty')] || '—' },
        { k: 'Preço / pessoa',   v: val('fPrice') ? `R$ ${parseFloat(val('fPrice')).toLocaleString('pt-BR', { minimumFractionDigits: 2 })}` : '—' },
        { k: 'Máx. participantes', v: val('fMaxPart') },
        { k: 'Cancelamento',     v: CANCEL_LABELS[val('fCancelPolicy')] || '—' },
        { k: 'Datas',            v: dates.length ? dates.map(d => `${d.date} às ${d.time}`).join('\n') : '—' },
    ];

    wrap.innerHTML = rows.map((r, i) => `
        <div class="cp-sum-row" style="--i:${i}">
            <span class="cp-sum-row__key">${r.k}</span>
            <span class="cp-sum-row__val">${r.v}</span>
        </div>`).join('');

    // Images row
    const allImgs = [];
    if (mainImageFile) allImgs.push(URL.createObjectURL(mainImageFile));
    else if (mainImageURL) allImgs.push(mainImageURL);
    galleryFiles.forEach(f => allImgs.push(URL.createObjectURL(f)));
    galleryURLs.forEach(u => allImgs.push(u));

    if (allImgs.length) {
        const div = document.createElement('div');
        div.className = 'cp-sum-row';
        div.style.setProperty('--i', rows.length);
        div.innerHTML = `
            <span class="cp-sum-row__key">Imagens</span>
            <div class="cp-sum-imgs">${allImgs.map(s => `<img src="${s}" alt="" loading="lazy">`).join('')}</div>`;
        wrap.appendChild(div);
    }
}

function getChecked(name) {
    return Array.from(document.querySelectorAll(`[name="${name}"]:checked`))
        .map(el => el.value).join(', ');
}

/* ── Char counter ────────────────────────────────────────────── */
function setupCharCount(textareaId, countId, max) {
    const ta = document.getElementById(textareaId);
    const ct = document.getElementById(countId);
    if (!ta || !ct) return;
    const update = () => {
        const len = ta.value.length;
        ct.textContent = `${len}`;
        ct.parentElement?.classList?.toggle('warn', len > max * .8);
        ct.parentElement?.classList?.toggle('over', len >= max);
    };
    ta.addEventListener('input', update);
    update();
}

/* ── Submit ──────────────────────────────────────────────────── */
async function handleSubmit(saveAsDraft = false) {
    if (!saveAsDraft && !validateStep(TOTAL_STEPS)) return;

    const btn = document.getElementById(saveAsDraft ? 'btnDraft' : 'btnPublish');
    btn?.classList.add('cp-btn--loading');
    btn && (btn.disabled = true);

    const fd = new FormData();
    fd.append('title',              document.getElementById('fTitle')?.value?.trim() || '');
    fd.append('category',           document.getElementById('fCategory')?.value || '');
    fd.append('shortDesc',          document.getElementById('fShortDesc')?.value?.trim() || '');
    fd.append('tags',               tags.join(','));
    fd.append('longDesc',           document.getElementById('fLongDesc')?.value?.trim() || '');
    fd.append('requirements',       document.getElementById('fRequirements')?.value?.trim() || '');
    fd.append('locationDetailed',   document.getElementById('fLocation')?.value?.trim() || '');
    fd.append('mapsLink',           document.getElementById('fMapsLink')?.value?.trim() || '');
    fd.append('locationInstructions', document.getElementById('fLocationInstructions')?.value?.trim() || '');
    fd.append('duration',           document.getElementById('fDuration')?.value || '');
    fd.append('difficulty',         document.getElementById('fDifficulty')?.value || '');
    fd.append('price',              document.getElementById('fPrice')?.value || '');
    fd.append('maxParticipants',    document.getElementById('fMaxPart')?.value || '');
    fd.append('cancelationPolicy',  document.getElementById('fCancelPolicy')?.value || '');
    fd.append('status',             saveAsDraft ? 'rascunho' : 'pendente_aprovacao');
    fd.append('datesAvailability',  JSON.stringify(dates));
    document.querySelectorAll('[name="includedItems"]:checked').forEach(el => fd.append('includedItems', el.value));

    if (mainImageFile) fd.append('mainImageFile', mainImageFile);
    else if (editMode && mainImageURL) fd.append('keepExistingMainImage', 'true');

    galleryFiles.forEach(f => fd.append('galleryImageFiles', f));
    if (editMode && galleryURLs.length) fd.append('keepExistingGallery', 'true');

    try {
        const url    = editMode ? `${API}/passeios/${editId}` : `${API}/passeios`;
        const method = editMode ? 'PUT' : 'POST';
        const res    = await fetch(url, { method, headers: authHeaders(), body: fd });
        const data   = await res.json();
        if (!res.ok) throw new Error(data.message || 'Erro ao salvar.');

        showGlobalMsg(editMode
            ? 'Passeio atualizado com sucesso! Voltou para revisão.'
            : (saveAsDraft ? 'Rascunho salvo com sucesso!' : 'Passeio enviado para revisão!'),
            'success');
        toast(saveAsDraft ? 'Rascunho salvo!' : (editMode ? 'Passeio atualizado!' : 'Passeio enviado para revisão!'), 'success');

        setTimeout(() => {
            window.location.href = 'guia-painel/meus-passeios.html';
        }, 2000);
    } catch (err) {
        showGlobalMsg(err.message || 'Erro ao salvar passeio.', 'error');
        toast(err.message || 'Erro ao salvar.', 'error');
    } finally {
        btn?.classList.remove('cp-btn--loading');
        if (btn) btn.disabled = false;
    }
}

function showGlobalMsg(msg, type) {
    const el = document.getElementById('cpGlobalMsg');
    if (!el) return;
    el.textContent = msg;
    el.className = `cp-msg cp-msg--${type}`;
    el.hidden = false;
    el.scrollIntoView({ behavior: 'smooth', block: 'center' });
}

/* ── Edit mode: load existing passeio ───────────────────────── */
async function loadForEdit(id) {
    try {
        const res  = await fetch(`${API}/guia/passeios/${id}`, { headers: authHeaders() });
        if (!res.ok) throw new Error('Passeio não encontrado ou acesso negado.');
        const p = await res.json();

        // Hero
        setText('pageTitle',    'Editar Passeio');
        setText('pageSubtitle', `Editando: ${p.titulo}`);
        setText('heroEyebrow',  'Painel do Guia · Editar');
        setText('btnPublishLabel', 'Salvar Alterações');
        const notice = document.getElementById('approvalNotice');
        if (notice) notice.querySelector('.cp-notice__body strong').textContent = 'Alterações enviadas para revisão';

        // Fill step 1
        const setVal = (id, v) => { const el = document.getElementById(id); if (el) el.value = v || ''; };
        setVal('fTitle',    p.titulo);
        setVal('fShortDesc', p.descricao_curta);

        // Category (after loadCategories)
        await loadCategories(p.categoria?.slug);

        // Tags
        if (Array.isArray(p.tags)) {
            tags = p.tags.map(t => (t.tag?.nome || t.nome || t).toLowerCase());
            renderTags();
        }

        // Step 2
        setVal('fLongDesc',    p.descricao_longa);
        setVal('fRequirements', p.requisitos);
        if (p.itens_inclusos?.length) {
            p.itens_inclusos.forEach(v => {
                const cb = document.querySelector(`[name="includedItems"][value="${v}"]`);
                if (cb) cb.checked = true;
            });
        }

        // Step 3 – existing images
        if (p.imagem_principal_url) {
            mainImageURL = p.imagem_principal_url;
            const zone    = document.getElementById('mainDropzone');
            const prevImg = document.getElementById('mainPreviewImg');
            const phld    = document.getElementById('mainPlaceholder');
            const actions = document.getElementById('mainDropzoneActions');
            if (prevImg) { prevImg.src = mainImageURL; prevImg.hidden = false; }
            if (phld)    phld.hidden = true;
            if (actions) actions.hidden = false;
        }
        if (p.galeria_imagens_urls?.length) {
            galleryURLs = [...p.galeria_imagens_urls];
            setupGallery();
        }

        // Step 4
        setVal('fLocation',    p.localizacao_detalhada || p.localizacao_geral);
        setVal('fMapsLink',    p.link_Maps);
        setVal('fLocationInstructions', p.instrucoes_localizacao);
        setVal('fDuration',    p.duracao_horas);
        setVal('fDifficulty',  p.dificuldade);
        setVal('fPrice',       p.preco);
        setVal('fCancelPolicy', p.politica_cancelamento);

        if (p.datas_disponiveis?.length) {
            dates = p.datas_disponiveis.map(d => {
                const dt = new Date(d.data_hora_inicio);
                const date = dt.toISOString().slice(0, 10);
                const time = dt.toTimeString().slice(0, 5);
                return { date, time };
            });
            renderDates();
        }
        if (p.datas_disponiveis?.[0]?.vagas_maximas) {
            setVal('fMaxPart', p.datas_disponiveis[0].vagas_maximas);
        }

        updatePreview();
    } catch (err) {
        toast(err.message || 'Erro ao carregar passeio.', 'error');
        console.error(err);
    }
}

/* ── Auth guard ──────────────────────────────────────────────── */
async function checkAuth() {
    const token = getToken();
    if (!token) { window.location.href = `login.html?redirect=${encodeURIComponent(location.pathname + location.search)}`; return false; }
    try {
        const res  = await fetch(`${API}/perfil`, { headers: authHeaders() });
        const user = await res.json();
        if (!res.ok || !['guia','admin'].includes(user.tipo_de_usuario)) {
            toast('Acesso restrito a guias credenciados.', 'error');
            setTimeout(() => { window.location.href = 'index.html'; }, 2500);
            return false;
        }
    } catch (_) {}
    return true;
}

/* ── Boot ────────────────────────────────────────────────────── */
document.addEventListener('DOMContentLoaded', async () => {

    const ok = await checkAuth();
    if (!ok) return;

    // Detect edit mode
    const params = new URLSearchParams(location.search);
    editId = params.get("id") ? parseInt(params.get("id")) : (params.get("edit") ? parseInt(params.get("edit")) : null);
    editMode = !!editId;

    // Load categories (before edit load so we can set the value)
    if (!editMode) await loadCategories();

    // Step navigation
    document.querySelectorAll('[data-next]').forEach(btn =>
        btn.addEventListener('click', () => goTo(currentStep + 1)));
    document.querySelectorAll('[data-prev]').forEach(btn =>
        btn.addEventListener('click', () => goTo(currentStep - 1)));
    document.querySelectorAll('.cp-step').forEach((btn, i) =>
        btn.addEventListener('click', () => { if (i + 1 <= currentStep) goTo(i + 1); }));

    // Tags input
    const tagInput = document.getElementById('fTagsInput');
    tagInput?.addEventListener('keydown', e => {
        if (e.key === 'Enter' || e.key === ',') {
            e.preventDefault();
            addTag(tagInput.value.replace(',', ''));
            tagInput.value = '';
        }
    });
    document.getElementById('fTagsContainer')?.addEventListener('click', e => {
        const rmBtn = e.target.closest('.cp-tag__remove');
        if (rmBtn) { tags.splice(+rmBtn.dataset.i, 1); renderTags(); }
    });

    // Char count
    setupCharCount('fShortDesc', 'fShortDescCount', 200);

    // Images
    setupMainImage();
    setupGallery();

    // Dates
    document.getElementById('btnAddDate')?.addEventListener('click', () => {
        const date = document.getElementById('fNewDate')?.value;
        const time = document.getElementById('fNewTime')?.value || '08:00';
        if (!date) { toast('Selecione uma data.', 'warning'); return; }
        if (dates.some(d => d.date === date && d.time === time)) { toast('Data/hora já adicionada.', 'warning'); return; }
        dates.push({ date, time });
        dates.sort((a, b) => `${a.date}T${a.time}` > `${b.date}T${b.time}` ? 1 : -1);
        renderDates();
        document.getElementById('fNewDate').value = '';
    });
    document.getElementById('datesContainer')?.addEventListener('click', e => {
        const rm = e.target.closest('.cp-date-pill__rm');
        if (rm) { dates.splice(+rm.dataset.i, 1); renderDates(); }
    });

    // Live preview
    ['fTitle','fShortDesc','fCategory','fPrice','fDuration','fDifficulty'].forEach(id =>
        document.getElementById(id)?.addEventListener('input', updatePreview));
    document.getElementById('fCategory')?.addEventListener('change', updatePreview);
    document.getElementById('fDifficulty')?.addEventListener('change', updatePreview);

    // Submit
    document.getElementById('cpForm')?.addEventListener('submit', e => { e.preventDefault(); handleSubmit(false); });
    document.getElementById('btnDraft')?.addEventListener('click', () => handleSubmit(true));

    // Edit mode: load data
    if (editMode) await loadForEdit(editId);

    updatePreview();
});

})();
