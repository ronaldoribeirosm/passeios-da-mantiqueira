(function () {
  'use strict';

  const API = '';

  // ── DOM refs ──────────────────────────────────────────────────────
  const $loading   = document.getElementById('ckLoading');
  const $errorPage = document.getElementById('ckErrorPage');
  const $errorMsg  = document.getElementById('ckErrorMsg');
  const $main      = document.getElementById('ckMain');
  const $form      = document.getElementById('ckPaymentForm');
  const $payBtn    = document.getElementById('ckPayBtn');
  const $payLabel  = document.getElementById('ckPayBtnLabel');
  const $paySpinner= document.getElementById('ckPayBtnSpinner');
  const $payError  = document.getElementById('ckPayError');

  // ── URL params ────────────────────────────────────────────────────
  const params         = new URLSearchParams(window.location.search);
  const passeioId      = params.get('passeioId');
  const dataId         = params.get('dataId');
  const participantes  = parseInt(params.get('participantes') || '1');

  function showError(msg) {
    $loading.style.display   = 'none';
    $main.style.display      = 'none';
    $errorMsg.textContent    = msg;
    $errorPage.style.display = 'flex';
  }

  function fmtDate(iso) {
    if (!iso) return '—';
    return new Intl.DateTimeFormat('pt-BR', {
      day: '2-digit', month: 'long', year: 'numeric',
      hour: '2-digit', minute: '2-digit',
      timeZone: 'America/Sao_Paulo',
    }).format(new Date(iso));
  }

  function fmtCurrency(v) {
    return new Intl.NumberFormat('pt-BR', { style: 'currency', currency: 'BRL' }).format(v);
  }

  // ── Validate params ───────────────────────────────────────────────
  if (!passeioId || !dataId) {
    showError('Parâmetros de reserva inválidos. Volte para a página do passeio e tente novamente.');
    return;
  }

  // ── Auth check ────────────────────────────────────────────────────
  const token = localStorage.getItem('passeios-da-serra-token');
  if (!token) {
    window.location.href = `login.html?redirect=${encodeURIComponent(window.location.href)}`;
    return;
  }

  // ── Init ──────────────────────────────────────────────────────────
  let stripe, elements;

  async function init() {
    try {
      // Fetch Stripe publishable key + create payment intent in parallel
      const [configRes, piRes] = await Promise.all([
        fetch(`${API}/api/config/public`),
        fetch(`${API}/api/create-payment-intent`, {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
            'Authorization': `Bearer ${token}`,
          },
          body: JSON.stringify({ passeioId, dataDisponivelId: dataId, participantes }),
        }),
      ]);

      const config = await configRes.json();
      const piData = await piRes.json();

      if (!piRes.ok) throw new Error(piData.message || 'Erro ao iniciar pagamento.');
      if (!config.stripePublishableKey) throw new Error('Stripe não configurado. Adicione STRIPE_PUBLISHABLE_KEY no .env do servidor.');

      // Populate order summary
      populateSummary(piData);

      // Init Stripe
      stripe = Stripe(config.stripePublishableKey);

      const appearance = {
        theme: 'stripe',
        variables: {
          colorPrimary:     '#2D6A4F',
          colorBackground:  '#ffffff',
          colorText:        '#1A2620',
          colorDanger:      '#dc2626',
          fontFamily:       '"Poppins", system-ui, sans-serif',
          fontSizeSm:       '13px',
          borderRadius:     '10px',
          spacingUnit:      '4px',
          spacingGridRow:   '20px',
        },
        rules: {
          '.Input': {
            border:     '1.5px solid #D1E7D9',
            boxShadow:  'none',
            padding:    '12px 14px',
          },
          '.Input:focus': {
            border:     '1.5px solid #2D6A4F',
            boxShadow:  '0 0 0 3px rgba(45,106,79,.15)',
            outline:    'none',
          },
          '.Label': {
            color:      '#3D5245',
            fontWeight: '500',
            fontSize:   '13px',
          },
          '.Tab': {
            border:     '1.5px solid #D1E7D9',
            boxShadow:  'none',
            padding:    '10px 16px',
            color:      '#3D5245',
          },
          '.Tab:hover': {
            borderColor: '#52B788',
            color:       '#1B4332',
          },
          '.Tab--selected': {
            borderColor: '#2D6A4F',
            boxShadow:   '0 0 0 3px rgba(45,106,79,.15)',
            color:       '#1B4332',
          },
          '.TabIcon--selected': {
            fill: '#2D6A4F',
          },
          '.TabLabel--selected': {
            color: '#1B4332',
          },
          '.Error': {
            color: '#dc2626',
            fontSize: '12px',
          },
        },
      };

      elements = stripe.elements({
        clientSecret: piData.clientSecret,
        appearance,
        locale: 'pt-BR',
      });

      const paymentElement = elements.create('payment', {
        layout: { type: 'tabs', defaultCollapsed: false },
      });
      paymentElement.mount('#paymentElement');

      // Enable button once PE is ready
      paymentElement.on('ready', () => {
        $payBtn.disabled = false;
      });

      // Clear error on change
      paymentElement.on('change', () => {
        $payError.style.display = 'none';
      });

      // Show main
      $loading.style.display = 'none';
      $main.style.display = 'grid';

    } catch (err) {
      showError(err.message || 'Erro inesperado. Tente novamente.');
    }
  }

  function populateSummary(data) {
    const { passeio, dataDisponivel, valorTotal, participantes: n } = data;

    document.getElementById('ckPasseioTitulo').textContent = passeio.titulo || '—';
    document.getElementById('ckLocalText').textContent     = passeio.localizacao_geral || '—';
    document.getElementById('ckDataHora').textContent      = fmtDate(dataDisponivel.data_hora_inicio);
    document.getElementById('ckParticipantes').textContent = `${n} ${n === 1 ? 'pessoa' : 'pessoas'}`;
    document.getElementById('ckTotal').textContent         = fmtCurrency(valorTotal);
    document.getElementById('ckBtnTotal').textContent      = fmtCurrency(valorTotal);

    // Passeio image
    if (passeio.imagem_principal_url) {
      const img = document.getElementById('ckPasseioImg');
      const placeholder = document.getElementById('ckImgPlaceholder');
      img.src = passeio.imagem_principal_url;
      img.alt = passeio.titulo || 'Passeio';
      img.onload = () => {
        img.classList.add('loaded');
        if (placeholder) placeholder.style.display = 'none';
      };
    }
  }

  // ── Form submit ───────────────────────────────────────────────────
  $form.addEventListener('submit', async (e) => {
    e.preventDefault();
    if (!stripe || !elements) return;

    setLoading(true);
    $payError.style.display = 'none';

    const returnUrl = `${window.location.origin}/reserva-confirmada?participantes=${participantes}`;

    const { error } = await stripe.confirmPayment({
      elements,
      confirmParams: { return_url: returnUrl },
    });

    // confirmPayment either redirects or returns an error
    if (error) {
      const userMessages = {
        card_declined:               'Cartão recusado. Tente outro cartão ou forma de pagamento.',
        expired_card:                'Cartão vencido. Use um cartão válido.',
        incorrect_cvc:               'Código de segurança incorreto.',
        insufficient_funds:          'Saldo insuficiente.',
        processing_error:            'Erro ao processar. Tente novamente em alguns instantes.',
        payment_intent_incompatible_payment_method: 'Forma de pagamento inválida.',
      };
      const msg = userMessages[error.decline_code] || userMessages[error.code] || error.message || 'Erro ao processar pagamento.';
      $payError.textContent    = msg;
      $payError.style.display  = 'flex';
      setLoading(false);
    }
  });

  function setLoading(on) {
    $payBtn.disabled    = on;
    $payLabel.style.display   = on ? 'none' : 'flex';
    $paySpinner.style.display = on ? 'flex' : 'none';
  }

  // ── Start ─────────────────────────────────────────────────────────
  init();

})();
