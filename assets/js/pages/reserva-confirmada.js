document.addEventListener('DOMContentLoaded', async function () {
    const API_BASE_URL = 'http://localhost:3001';

    const estadoCarregando = document.getElementById('estadoCarregando');
    const estadoSucesso   = document.getElementById('estadoSucesso');
    const estadoErro      = document.getElementById('estadoErro');

    function mostrar(estado) {
        estadoCarregando.style.display = 'none';
        estadoSucesso.style.display   = 'none';
        estadoErro.style.display      = 'none';
        estado.style.display = 'flex';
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
    const sessionId = urlParams.get('session_id');

    if (!sessionId || !sessionId.startsWith('cs_')) {
        mostrar(estadoErro);
        document.getElementById('erroTitulo').textContent = 'Link inválido';
        document.getElementById('erroMensagem').textContent = 'Este link de confirmação não é válido.';
        return;
    }

    try {
        const response = await fetch(`${API_BASE_URL}/api/verificar-pagamento?session_id=${encodeURIComponent(sessionId)}`);
        const data = await response.json();

        if (!response.ok || !data.sucesso) {
            mostrar(estadoErro);
            const isPendente = response.status === 402;
            document.getElementById('erroTitulo').textContent = isPendente
                ? 'Pagamento em processamento'
                : 'Pagamento não confirmado';
            document.getElementById('erroMensagem').textContent = data.message ||
                (isPendente
                    ? 'Seu pagamento está sendo processado. Aguarde alguns instantes e recarregue a página.'
                    : 'Não foi possível confirmar o pagamento. Entre em contato com o suporte.');
            return;
        }

        const { reserva, pagamento } = data;

        document.getElementById('codigoReserva').textContent   = reserva.codigo_reserva;
        document.getElementById('detTitulo').textContent        = reserva.passeio?.titulo || '—';
        document.getElementById('detData').textContent          = formatarData(reserva.data_disponivel?.data_hora_inicio);
        document.getElementById('detLocal').textContent         = reserva.passeio?.localizacao_geral || '—';
        document.getElementById('detPagamento').textContent     = nomearMetodo(pagamento?.metodo);
        document.getElementById('detTotal').textContent         =
            `R$ ${parseFloat(reserva.valor_total).toFixed(2).replace('.', ',')}`;

        const qtdParticipantes = parseInt(urlParams.get('participantes')) || 1;
        document.getElementById('detParticipantes').textContent =
            `${qtdParticipantes} pessoa${qtdParticipantes > 1 ? 's' : ''}`;

        mostrar(estadoSucesso);

        // Limpa o session_id da URL sem recarregar
        history.replaceState({}, '', window.location.pathname);

    } catch (err) {
        console.error('Erro ao verificar pagamento:', err);
        mostrar(estadoErro);
        document.getElementById('erroTitulo').textContent = 'Erro de conexão';
        document.getElementById('erroMensagem').textContent =
            'Não foi possível se conectar ao servidor. Verifique sua conexão e tente novamente.';
    }
});
