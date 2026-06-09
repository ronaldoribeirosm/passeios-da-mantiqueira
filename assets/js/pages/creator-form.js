'use strict';

(function () {
  const API = (window.API_BASE_URL || 'http://localhost:3001').replace(/\/$/, '');

  // ── Auth guard ──
  // Called after DOMContentLoaded so the DOM is ready before we potentially redirect.
  async function checkAccess() {
    const auth = typeof Auth !== 'undefined' ? new Auth() : null;
    const token = auth?.getTokenFromStorage?.() || localStorage.getItem('passeios-da-serra-token');
    if (!token) {
      window.location.href = 'login.html?redirect=cadastro-criador.html';
      return;
    }
    try {
      const res = await fetch(`${API}/api/perfil`, { headers: { Authorization: `Bearer ${token}` } });
      if (!res.ok) { window.location.href = 'login.html?redirect=cadastro-criador.html'; return; }
      const user = await res.json();
      if (user.tipo_de_usuario === 'guia' || user.tipo_de_usuario === 'admin') {
        window.location.href = 'guia-painel/dashboard.html';
        return;
      }
      prefillUser(user);
    } catch {
      window.location.href = 'login.html?redirect=cadastro-criador.html';
    }
  }

  function prefillUser(u) {
    setVal('ccFullname',     u.nome_completo || '');
    setVal('ccCpf',          fmtCpf(u.cpf || ''));
    setVal('ccPhone',        fmtPhone(u.telefone || ''));
    setVal('ccBirthdate',    u.data_nascimento ? u.data_nascimento.split('T')[0] : '');
    setVal('ccCep',          fmtCep(u.endereco_cep || ''));
    setVal('ccStreet',       u.endereco_logradouro || '');
    setVal('ccNumber',       u.endereco_numero || '');
    setVal('ccComplement',   u.endereco_complemento || '');
    setVal('ccNeighborhood', u.endereco_bairro || '');
    setVal('ccCity',         u.endereco_cidade || '');
    setVal('ccState',        u.endereco_estado || '');
  }

  function setVal(id, v) { const el = document.getElementById(id); if (el) el.value = v; }

  // ── Step state ──
  let currentStep = 1;
  const TOTAL = 4;

  const stepItems = document.querySelectorAll('.cc-step-item');
  const panels    = document.querySelectorAll('.cc-panel');

  function goToStep(next) {
    if (next < 1 || next > TOTAL) return;
    const curr = document.querySelector(`.cc-panel[data-step="${currentStep}"]`);
    const target = document.querySelector(`.cc-panel[data-step="${next}"]`);
    if (!curr || !target) return;

    // Animate out current
    curr.classList.add('leaving');
    curr.addEventListener('animationend', () => {
      curr.classList.remove('active', 'leaving');
    }, { once: true });

    setTimeout(() => {
      target.classList.add('active');
      currentStep = next;
      updateStepNav();
      // Scroll to top of form card
      document.querySelector('.cc-form-card')?.scrollIntoView({ behavior: 'smooth', block: 'nearest' });
      // Focus first input in new panel
      const firstInput = target.querySelector('input:not([type=file]):not([type=checkbox]), textarea');
      if (firstInput) setTimeout(() => firstInput.focus(), 320);
    }, 180);
  }

  function updateStepNav() {
    stepItems.forEach(item => {
      const s = parseInt(item.dataset.step);
      item.classList.toggle('active', s === currentStep);
      item.classList.toggle('completed', s < currentStep);
      const dot = item.querySelector('.cc-step-dot');
      if (dot) {
        dot.setAttribute('aria-current', s === currentStep ? 'step' : 'false');
        dot.innerHTML = s < currentStep
          ? '<i class="fas fa-check" aria-hidden="true" style="font-size:.65rem;"></i>'
          : String(s);
      }
    });
  }

  // ── Validation helpers ──
  function fieldErr(inputId, errId, show) {
    const input = document.getElementById(inputId);
    const err   = document.getElementById(errId);
    const field = input?.closest('.cc-field');
    if (!input || !err || !field) return;
    if (show) {
      input.classList.add('error');
      err.style.display = 'block';
      field.classList.add('has-error');
    } else {
      input.classList.remove('error');
      err.style.display = 'none';
      field.classList.remove('has-error');
    }
  }

  function clearErr(inputId, errId) { fieldErr(inputId, errId, false); }

  function showGlobalError(msg) {
    const box = document.getElementById('ccGlobalError');
    const txt = document.getElementById('ccGlobalErrorMsg');
    if (!box || !txt) return;
    txt.textContent = msg;
    box.style.display = 'flex';
    box.scrollIntoView({ behavior: 'smooth', block: 'nearest' });
  }

  function hideGlobalError() {
    const box = document.getElementById('ccGlobalError');
    if (box) box.style.display = 'none';
  }

  // ── Step 1 validation ──
  function validateStep1() {
    let ok = true;
    const checks = [
      ['ccFullname',     'ccFullnameErr',     v => v.trim().length >= 3],
      ['ccCpf',          'ccCpfErr',          v => v.replace(/\D/g,'').length === 11],
      ['ccBirthdate',    'ccBirthdateErr',    v => !!v],
      ['ccPhone',        'ccPhoneErr',        v => v.replace(/\D/g,'').length >= 10],
      ['ccCep',          'ccCepErr',          v => v.replace(/\D/g,'').length === 8],
      ['ccStreet',       'ccStreetErr',       v => v.trim().length > 0],
      ['ccNumber',       'ccNumberErr',       v => v.trim().length > 0],
      ['ccNeighborhood', 'ccNeighborhoodErr', v => v.trim().length > 0],
      ['ccCity',         'ccCityErr',         v => v.trim().length > 0],
      ['ccState',        'ccStateErr',        v => v.trim().length === 2],
    ];
    checks.forEach(([id, errId, fn]) => {
      const el = document.getElementById(id);
      if (!el) return;
      const valid = fn(el.value);
      fieldErr(id, errId, !valid);
      if (!valid && ok) { ok = false; el.focus(); }
    });
    return ok;
  }

  // ── Step 3 validation ──
  function validateStep3() {
    const exp = document.getElementById('ccExperience');
    if (!exp) return true;
    const valid = exp.value.trim().length >= 50;
    fieldErr('ccExperience', 'ccExperienceErr', !valid);
    if (!valid) exp.focus();
    return valid;
  }

  // ── Step 4 validation ──
  function validateStep4() {
    const cb = document.getElementById('agreeTerms');
    const err = document.getElementById('ccAgreeErr');
    if (!cb.checked) {
      if (err) err.style.display = 'block';
      return false;
    }
    if (err) err.style.display = 'none';
    return true;
  }

  // ── Masks ──
  function fmtCpf(v) {
    v = v.replace(/\D/g,'').slice(0,11);
    if (v.length > 9) return v.replace(/(\d{3})(\d{3})(\d{3})(\d{0,2})/,'$1.$2.$3-$4');
    if (v.length > 6) return v.replace(/(\d{3})(\d{3})(\d{0,3})/,'$1.$2.$3');
    if (v.length > 3) return v.replace(/(\d{3})(\d{0,3})/,'$1.$2');
    return v;
  }
  function fmtPhone(v) {
    v = v.replace(/\D/g,'').slice(0,11);
    if (v.length > 10) return v.replace(/(\d{2})(\d{5})(\d{4})/,'($1) $2-$3');
    if (v.length > 6)  return v.replace(/(\d{2})(\d{4,5})(\d{0,4})/,'($1) $2-$3');
    if (v.length > 2)  return v.replace(/(\d{2})(\d+)/,'($1) $2');
    return v;
  }
  function fmtCep(v) {
    v = v.replace(/\D/g,'').slice(0,8);
    if (v.length > 5) return v.replace(/(\d{5})(\d{0,3})/,'$1-$2');
    return v;
  }

  // ── CEP auto-fill ──
  async function lookupCep(cep) {
    const clean = cep.replace(/\D/g,'');
    if (clean.length !== 8) return;
    const btn = document.getElementById('ccCepBtn');
    if (btn) { btn.disabled = true; btn.innerHTML = '<i class="fas fa-spinner fa-spin"></i>'; }
    try {
      const res = await fetch(`https://viacep.com.br/ws/${clean}/json/`);
      if (!res.ok) throw new Error();
      const data = await res.json();
      if (data.erro) throw new Error('CEP não encontrado.');
      setVal('ccStreet',       data.logradouro || '');
      setVal('ccNeighborhood', data.bairro     || '');
      setVal('ccCity',         data.localidade || '');
      setVal('ccState',        data.uf         || '');
      clearErr('ccCep', 'ccCepErr');
      clearErr('ccStreet', 'ccStreetErr');
      clearErr('ccNeighborhood', 'ccNeighborhoodErr');
      clearErr('ccCity', 'ccCityErr');
      clearErr('ccState', 'ccStateErr');
      document.getElementById('ccNumber')?.focus();
    } catch (e) {
      fieldErr('ccCep', 'ccCepErr', true);
      const err = document.getElementById('ccCepErr');
      if (err) err.textContent = e.message || 'CEP não encontrado.';
    } finally {
      if (btn) { btn.disabled = false; btn.innerHTML = '<i class="fas fa-search" aria-hidden="true"></i> Buscar'; }
    }
  }

  // ── File upload UI ──
  function bindUpload(inputId, zoneId, previewId) {
    const input   = document.getElementById(inputId);
    const zone    = document.getElementById(zoneId);
    const preview = document.getElementById(previewId);
    if (!input || !zone) return;

    input.addEventListener('change', () => {
      const file = input.files[0];
      if (!file) return;
      zone.classList.add('has-file');
      const label = zone.querySelector('.cc-upload-label');
      if (label) label.textContent = file.name;

      if (preview && file.type.startsWith('image/')) {
        const reader = new FileReader();
        reader.onload = e => { preview.src = e.target.result; };
        reader.readAsDataURL(file);
      }
    });

    // drag & drop
    zone.addEventListener('dragover', e => { e.preventDefault(); zone.classList.add('dragover'); });
    zone.addEventListener('dragleave', () => zone.classList.remove('dragover'));
    zone.addEventListener('drop', e => {
      e.preventDefault(); zone.classList.remove('dragover');
      if (e.dataTransfer.files[0]) {
        const dt = new DataTransfer();
        dt.items.add(e.dataTransfer.files[0]);
        input.files = dt.files;
        input.dispatchEvent(new Event('change'));
      }
    });
  }

  // ── Certificate multi-file list ──
  function bindCertificates() {
    const input = document.getElementById('docCertificates');
    const zone  = document.getElementById('zoneCerts');
    const list  = document.getElementById('ccFileList');
    if (!input) return;

    input.addEventListener('change', () => {
      if (!list) return;
      list.innerHTML = '';
      Array.from(input.files).forEach(f => {
        const item = document.createElement('div');
        item.className = 'cc-file-item';
        item.innerHTML = `<i class="fas fa-paperclip" aria-hidden="true"></i> ${f.name}`;
        list.appendChild(item);
      });
      if (zone && input.files.length > 0) {
        zone.classList.add('has-file');
        const label = zone.querySelector('.cc-upload-label');
        if (label) label.textContent = `${input.files.length} arquivo(s) selecionado(s)`;
      }
    });
  }

  // ── Agree row (custom checkbox) ──
  function bindAgreeRow() {
    const row = document.getElementById('ccAgreeRow');
    const cb  = document.getElementById('agreeTerms');
    const err = document.getElementById('ccAgreeErr');
    if (!row || !cb) return;

    const toggle = () => {
      cb.checked = !cb.checked;
      row.classList.toggle('checked', cb.checked);
      row.setAttribute('aria-checked', String(cb.checked));
      if (err && cb.checked) err.style.display = 'none';
    };
    row.addEventListener('click', toggle);
    row.addEventListener('keydown', e => { if (e.key === ' ' || e.key === 'Enter') { e.preventDefault(); toggle(); } });
  }

  // ── Submit ──
  async function submitForm(e) {
    e.preventDefault();
    if (!validateStep4()) return;
    hideGlobalError();

    const btn = document.getElementById('ccSubmitBtn');
    if (btn) { btn.disabled = true; btn.innerHTML = '<i class="fas fa-spinner fa-spin"></i> Enviando...'; }

    try {
      const auth = typeof Auth !== 'undefined' ? new Auth() : null;
      const token = auth?.getTokenFromStorage?.() || localStorage.getItem('passeios-da-serra-token');
      const form  = document.getElementById('ccForm');
      const body  = new FormData(form);

      const res = await fetch(`${API}/api/candidatar-guia`, {
        method: 'POST',
        headers: { Authorization: `Bearer ${token}` },
        body
      });

      const data = await res.json();
      if (!res.ok) throw new Error(data.message || 'Erro ao enviar cadastro.');

      // Update sidebar without full reload
      if (typeof window.sidebarUpdateUser === 'function') window.sidebarUpdateUser();

      // Show success screen
      const success = document.getElementById('ccSuccess');
      if (success) {
        success.classList.add('visible');
        success.querySelector('h2')?.focus?.();
      }
    } catch (err) {
      showGlobalError(err.message || 'Erro inesperado. Tente novamente.');
      if (btn) { btn.disabled = false; btn.innerHTML = '<i class="fas fa-check-circle"></i> Enviar Cadastro'; }
    }
  }

  // ── Init ──
  document.addEventListener('DOMContentLoaded', () => {
    checkAccess();

    // Navigation buttons
    document.getElementById('ccNext1')?.addEventListener('click', () => { if (validateStep1()) { hideGlobalError(); goToStep(2); } });
    document.getElementById('ccNext2')?.addEventListener('click', () => { hideGlobalError(); goToStep(3); });
    document.getElementById('ccNext3')?.addEventListener('click', () => { if (validateStep3()) { hideGlobalError(); goToStep(4); } });
    document.getElementById('ccPrev2')?.addEventListener('click', () => goToStep(1));
    document.getElementById('ccPrev3')?.addEventListener('click', () => goToStep(2));
    document.getElementById('ccPrev4')?.addEventListener('click', () => goToStep(3));

    // Form submit
    document.getElementById('ccForm')?.addEventListener('submit', submitForm);

    // Masks
    document.getElementById('ccCpf')?.addEventListener('input', function () { this.value = fmtCpf(this.value); });
    document.getElementById('ccPhone')?.addEventListener('input', function () { this.value = fmtPhone(this.value); });
    document.getElementById('ccCep')?.addEventListener('input', function () { this.value = fmtCep(this.value); });

    // CEP lookup
    document.getElementById('ccCepBtn')?.addEventListener('click', () => lookupCep(document.getElementById('ccCep')?.value || ''));
    document.getElementById('ccCep')?.addEventListener('keydown', e => { if (e.key === 'Enter') { e.preventDefault(); lookupCep(e.target.value); } });

    // Blur-based validation (per field, shows error only after user leaves)
    [
      ['ccFullname', 'ccFullnameErr', v => v.trim().length >= 3],
      ['ccCpf',      'ccCpfErr',      v => v.replace(/\D/g,'').length === 11],
      ['ccPhone',    'ccPhoneErr',    v => v.replace(/\D/g,'').length >= 10],
      ['ccBirthdate','ccBirthdateErr',v => !!v],
      ['ccCep',      'ccCepErr',      v => v.replace(/\D/g,'').length === 8],
      ['ccStreet',   'ccStreetErr',   v => v.trim().length > 0],
      ['ccNumber',   'ccNumberErr',   v => v.trim().length > 0],
      ['ccNeighborhood','ccNeighborhoodErr', v => v.trim().length > 0],
      ['ccCity',     'ccCityErr',     v => v.trim().length > 0],
      ['ccState',    'ccStateErr',    v => v.trim().length === 2],
    ].forEach(([id, errId, fn]) => {
      document.getElementById(id)?.addEventListener('blur', function () {
        fieldErr(id, errId, !fn(this.value));
      });
    });

    // Experience blur validation
    document.getElementById('ccExperience')?.addEventListener('blur', function () {
      fieldErr('ccExperience', 'ccExperienceErr', this.value.trim().length < 50);
    });

    // File uploads
    bindUpload('docIdFront',      'zoneIdFront',      'previewIdFront');
    bindUpload('docIdBack',       'zoneIdBack',       'previewIdBack');
    bindUpload('docProofAddress', 'zoneProofAddress', 'previewProofAddress');
    bindUpload('docSelfie',       'zoneSelfie',       'previewSelfie');
    bindCertificates();

    // Agree row
    bindAgreeRow();
  });
})();
