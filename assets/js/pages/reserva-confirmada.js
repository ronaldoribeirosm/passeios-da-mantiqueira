document.addEventListener('DOMContentLoaded', async function () {
    const API_BASE_URL = '/api';

    const estadoCarregando = document.getElementById('estadoCarregando');
    const estadoSucesso   = document.getElementById('estadoSucesso');
    const estadoErro      = document.getElementById('estadoErro');
    const estadoBoleto    = document.getElementById('estadoBoleto');

    function mostrar(estado) {
        [estadoCarregando, estadoSucesso, estadoErro, estadoBoleto].forEach(el => {
            if (el) el.style.display = 'none';
        });
        if (estado) estado.style.display = 'flex';
        // Show footer hint after any non-loading state
        const hint = document.getElementById('footerHintRC');
        if (hint) hint.style.display = estado === estadoCarregando ? 'none' : '';
    }

    function formatarData(isoString) {
        if (!isoString) return 'Data indisponível';
        return new Date(isoString).toLocaleString('pt-BR', {
            day: '2-digit', month: 'long', year: 'numeric',
            hour: '2-digit', minute: '2-digit'
        });
    }

    function nomearMetodo(metodo) {
        const nomes = { card: 'Cartão de Crédito/Débito', pix: 'PIX', boleto: 'Boleto Bancário' };
        return nomes[metodo] || metodo || 'Cartão';
    }

    const urlParams = new URLSearchParams(window.location.search);
    const sessionId       = urlParams.get('session_id');
    const paymentIntentId = urlParams.get('payment_intent');
    const redirectStatus  = urlParams.get('redirect_status');
    const qtdParticipantes = parseInt(urlParams.get('participantes')) || 1;

    // ── Fluxo legado: Stripe Checkout Session ──────────────────────
    if (sessionId && sessionId.startsWith('cs_')) {
        try {
            const response = await fetch(`${API_BASE_URL}/verificar-pagamento?session_id=${encodeURIComponent(sessionId)}`);
            const data = await response.json();

            if (!response.ok || !data.sucesso) {
                mostrar(estadoErro);
                const isPendente = response.status === 402;
                document.getElementById('erroTitulo').textContent = isPendente ? 'Pagamento em processamento' : 'Pagamento não confirmado';
                document.getElementById('erroMensagem').textContent = data.message ||
                    (isPendente
                        ? 'Seu pagamento está sendo processado. Recarregue em alguns instantes.'
                        : 'Não foi possível confirmar o pagamento. Entre em contato com o suporte.');
                return;
            }

            preencherSucesso(data, qtdParticipantes);
            history.replaceState({}, '', window.location.pathname);

        } catch (err) {
            console.error('Erro ao verificar pagamento (session):', err);
            mostrar(estadoErro);
            document.getElementById('erroTitulo').textContent = 'Erro de conexão';
            document.getElementById('erroMensagem').textContent = 'Não foi possível conectar ao servidor.';
        }
        return;
    }

    // ── Fluxo novo: Stripe Payment Element (PaymentIntent) ─────────
    if (paymentIntentId && paymentIntentId.startsWith('pi_')) {
        // Boleto: redirect_status = 'succeeded' mas PI ainda requires_action
        if (redirectStatus === 'succeeded' || redirectStatus === 'processing') {
            try {
                const response = await fetch(`${API_BASE_URL}/verificar-payment-intent?payment_intent_id=${encodeURIComponent(paymentIntentId)}`);
                const data = await response.json();

                if (data.status === 'aprovado' && data.sucesso) {
                    preencherSucesso(data, qtdParticipantes);
                    history.replaceState({}, '', window.location.pathname + `?participantes=${qtdParticipantes}`);
                    return;
                }

                if (data.status === 'pendente_boleto') {
                    mostrar(estadoBoleto);
                    preencherBoleto(data.boleto);
                    history.replaceState({}, '', window.location.pathname);
                    return;
                }

                if (data.status === 'pendente_pix') {
                    // Raro chegar aqui: PIX normalmente é confirmado antes do redirect
                    mostrar(estadoErro);
                    document.getElementById('erroTitulo').textContent = 'Aguardando pagamento PIX';
                    document.getElementById('erroMensagem').textContent = 'Seu QR Code PIX ainda está aguardando pagamento. Verifique seu app de pagamento e recarregue esta página em instantes.';
                    return;
                }

                mostrar(estadoErro);
                document.getElementById('erroTitulo').textContent = 'Pagamento não confirmado';
                document.getElementById('erroMensagem').textContent = data.message || 'O pagamento não pôde ser confirmado.';

            } catch (err) {
                console.error('Erro ao verificar PaymentIntent:', err);
                mostrar(estadoErro);
                document.getElementById('erroTitulo').textContent = 'Erro de conexão';
                document.getElementById('erroMensagem').textContent = 'Não foi possível conectar ao servidor.';
            }
        } else {
            // redirect_status = 'failed' ou outro
            mostrar(estadoErro);
            document.getElementById('erroTitulo').textContent = 'Pagamento não concluído';
            document.getElementById('erroMensagem').textContent = 'Houve um problema com o pagamento. Tente novamente ou escolha outra forma de pagamento.';
        }
        return;
    }

    // Sem parâmetros válidos
    mostrar(estadoErro);
    document.getElementById('erroTitulo').textContent = 'Link inválido';
    document.getElementById('erroMensagem').textContent = 'Este link de confirmação não é válido.';

    // ── Helpers ────────────────────────────────────────────────────

    function preencherSucesso(data, numParticipantes) {
        const { reserva, pagamento } = data;
        document.getElementById('codigoReserva').textContent = reserva.codigo_reserva;
        document.getElementById('detTitulo').textContent     = reserva.passeio?.titulo || '—';
        document.getElementById('detData').textContent       = formatarData(reserva.data_disponivel?.data_hora_inicio);
        document.getElementById('detLocal').textContent      = reserva.passeio?.localizacao_geral || '—';
        document.getElementById('detPagamento').textContent  = nomearMetodo(pagamento?.metodo);
        document.getElementById('detTotal').textContent      =
            `R$ ${parseFloat(reserva.valor_total).toFixed(2).replace('.', ',')}`;
        document.getElementById('detParticipantes').textContent =
            `${numParticipantes} pessoa${numParticipantes > 1 ? 's' : ''}`;
        mostrar(estadoSucesso);
    }

    function preencherBoleto(boleto) {
        if (!boleto || !estadoBoleto) return;
        const vencEl = document.getElementById('boletoVencimento');
        const linkEl = document.getElementById('boletoLink');
        const barcEl = document.getElementById('boletoCodigoBarras');
        if (vencEl && boleto.expiracao) {
            vencEl.textContent = new Date(boleto.expiracao).toLocaleDateString('pt-BR');
        }
        if (linkEl && boleto.voucherUrl) {
            linkEl.href = boleto.voucherUrl;
        }
        if (barcEl && boleto.codigoBarras) {
            barcEl.textContent = boleto.codigoBarras;
        }
    }
});
