// backend/seed.js — Popular o banco com dados de demonstração
const { PrismaClient } = require('@prisma/client');
const bcrypt = require('bcrypt');

const prisma = new PrismaClient();

// Helpers
const hash = (s) => bcrypt.hashSync(s, 10);
const d = (y, mo, day, h = 8, min = 0) => new Date(y, mo - 1, day, h, min, 0);

async function limpar() {
    console.log('🗑  Limpando banco...');
    await prisma.$executeRawUnsafe('PRAGMA foreign_keys = OFF');
    await prisma.mensagem.deleteMany();
    await prisma.conversaParticipante.deleteMany();
    await prisma.conversa.deleteMany();
    await prisma.repasse.deleteMany();
    await prisma.pagamento.deleteMany();
    await prisma.avaliacao.deleteMany();
    await prisma.ocorrencia.deleteMany();
    await prisma.reserva.deleteMany();
    await prisma.dataDisponivel.deleteMany();
    await prisma.passeoTag?.deleteMany().catch(() => {});
    await prisma.passeoTag?.deleteMany().catch(() => {});
    // Limpar PasseioTag via raw para compatibilidade de nome
    try { await prisma.$executeRawUnsafe('DELETE FROM "PasseioTag"'); } catch {}
    await prisma.passeio.deleteMany();
    await prisma.bloqueioCalendario.deleteMany();
    await prisma.documento.deleteMany();
    await prisma.perfilDeGuia.deleteMany();
    await prisma.favorito.deleteMany();
    await prisma.notificacao.deleteMany();
    await prisma.passwordReset.deleteMany();
    await prisma.consentimentoUsuario.deleteMany();
    await prisma.historicoAlteracao.deleteMany();
    await prisma.dependente.deleteMany();
    await prisma.usuario.deleteMany();
    await prisma.tag.deleteMany();
    await prisma.categoria.deleteMany();
    await prisma.$executeRawUnsafe('PRAGMA foreign_keys = ON');
    console.log('✅ Banco limpo.\n');
}

async function main() {
    await limpar();

    // ── 1. CATEGORIAS ─────────────────────────────────────────────
    console.log('📂 Criando categorias...');
    const categorias = await Promise.all([
        prisma.categoria.create({ data: { nome: 'Trilha / Caminhada', slug: 'trilha-caminhada', icone: 'fas fa-hiking' } }),
        prisma.categoria.create({ data: { nome: 'Gastronomia',        slug: 'gastronomia',     icone: 'fas fa-utensils' } }),
        prisma.categoria.create({ data: { nome: 'Esportes / Aventura',slug: 'esportes-aventura',icone: 'fas fa-bicycle' } }),
        prisma.categoria.create({ data: { nome: 'Contemplação',       slug: 'contemplacao',    icone: 'fas fa-mountain' } }),
        prisma.categoria.create({ data: { nome: 'Natureza',           slug: 'natureza',        icone: 'fas fa-leaf' } }),
        prisma.categoria.create({ data: { nome: 'Aventura',           slug: 'aventura',        icone: 'fas fa-horse' } }),
    ]);
    const [catTrilha, catGastro, catEsporte, catContemp, catNatureza, catAventura] = categorias;
    console.log('✅ Categorias criadas.\n');

    // ── 2. TAGS ───────────────────────────────────────────────────
    console.log('🏷  Criando tags...');
    const tagNomes = ['Família','Aventura','Gastronomia','Natureza','Fotografia','Fácil','Moderado','Difícil','Grupo Pequeno'];
    const tags = await Promise.all(tagNomes.map(nome =>
        prisma.tag.create({ data: { nome, slug: nome.toLowerCase().replace(/\s+/g,'-').replace(/[^a-z0-9-]/g,'') } })
    ));
    const [tFamilia, tAventura, tGastro, tNatureza, tFoto, tFacil, tModerado, tDificil, tGrupo] = tags;
    console.log('✅ Tags criadas.\n');

    // ── 3. USUÁRIOS ───────────────────────────────────────────────
    console.log('👤 Criando usuários...');

    const yohan = await prisma.usuario.create({
        data: {
            nome_completo:  'Yohan Espinoza',
            email:          'yohan.guia@exemplo.com',
            senha_hash:     hash('senha123'),
            telefone:       '(24) 99999-9999',
            cpf:            '12345678900',
            bio:            'Guia experiente em Campos do Jordão há 5 anos. Especialista em trilhas e aventuras na Serra da Mantiqueira.',
            tipo_de_usuario: 'guia',
            endereco_cidade: 'Campos do Jordão',
            endereco_estado: 'SP',
        }
    });

    const ana = await prisma.usuario.create({
        data: {
            nome_completo:  'Ana Silva',
            email:          'ana.silva@exemplo.com',
            senha_hash:     hash('senha123'),
            telefone:       '(24) 98888-8888',
            bio:            'Apaixonada por viagens e natureza. Sempre em busca de novas aventuras!',
            tipo_de_usuario: 'cliente',
            endereco_cidade: 'São Paulo',
            endereco_estado: 'SP',
        }
    });

    const carlos = await prisma.usuario.create({
        data: {
            nome_completo:  'Carlos Mendes',
            email:          'carlos.mendes@exemplo.com',
            senha_hash:     hash('senha123'),
            telefone:       '(24) 97777-7777',
            bio:            'Guia especializado em trilhas com cachoeiras e aventuras na natureza.',
            tipo_de_usuario: 'guia',
            endereco_cidade: 'Campos do Jordão',
            endereco_estado: 'SP',
        }
    });

    console.log('✅ Usuários criados.\n');

    // ── 4. PERFIS DE GUIA ─────────────────────────────────────────
    console.log('🧭 Criando perfis de guia...');

    const guiaYohan = await prisma.perfilDeGuia.create({
        data: {
            usuario_id:        yohan.id,
            nome_publico:      'Yohan Espinoza',
            tagline:           'Especialista em Trilhas e Aventuras na Serra da Mantiqueira',
            bio_publica:       'Guia certificado com 5 anos de experiência em Campos do Jordão. Apaixonado pela natureza e por compartilhar a beleza da Serra da Mantiqueira com visitantes de todo o Brasil.',
            numero_cadastur:   'CSTR-2024-001',
            status_verificacao: 'verificado',
        }
    });

    const guiaCarlos = await prisma.perfilDeGuia.create({
        data: {
            usuario_id:        carlos.id,
            nome_publico:      'Carlos Mendes',
            tagline:           'Trilhas, Cachoeiras e Aventuras Inesquecíveis',
            bio_publica:       'Especialista em trilhas com cachoeiras e natureza. Mais de 3 anos guiando grupos na região de Campos do Jordão.',
            numero_cadastur:   'CSTR-2024-002',
            status_verificacao: 'verificado',
        }
    });

    console.log('✅ Perfis de guia criados.\n');

    // ── 5. PASSEIOS ───────────────────────────────────────────────
    console.log('🗺  Criando passeios...');

    const passeioBau = await prisma.passeio.create({
        data: {
            guia_id:             guiaYohan.id,
            categoria_id:        catTrilha.id,
            titulo:              'Trilha Pedra do Baú',
            descricao_curta:     'Caminhada moderada até o topo da Pedra do Baú com vista panorâmica.',
            descricao_longa:     'Explore a famosa Pedra do Baú em uma jornada inesquecível. A trilha oferece vistas de tirar o fôlego e uma experiência completa da natureza de Campos do Jordão. Subida de 4h com paradas em mirantes e formações rochosas únicas.',
            preco:               150.00,
            duracao_horas:       4,
            dificuldade:         'moderado',
            localizacao_geral:   'Pedra do Baú, Campos do Jordão - SP',
            localizacao_detalhada: 'Rua das Flores, 123 - Ponto de encontro no Portão de Pedra',
            politica_cancelamento: 'flexivel',
            status:              'ativo',
            requisitos:          'Leve água, protetor solar e tênis de trilha. Experiência mínima de caminhada recomendada.',
            itens_inclusos:      JSON.stringify(['Guia certificado', 'Kit primeiros socorros', 'Mapa da trilha']),
            imagem_principal_url: '../assets/images/trilha-pedra-bau.jpg',
        }
    });

    const passeioGastro = await prisma.passeio.create({
        data: {
            guia_id:             guiaYohan.id,
            categoria_id:        catGastro.id,
            titulo:              'Tour Gastronômico pela Vila',
            descricao_curta:     'Passeio degustação por restaurantes típicos e casarões históricos.',
            descricao_longa:     'Descubra o melhor da gastronomia local visitando restaurantes selecionados e conhecendo histórias dos casarões antigos. Uma experiência que combina cultura e sabores únicos de Campos do Jordão.',
            preco:               180.00,
            duracao_horas:       3,
            dificuldade:         'facil',
            localizacao_geral:   'Vila Capivari, Campos do Jordão - SP',
            localizacao_detalhada: 'Ponto de encontro: Praça Central da Vila',
            politica_cancelamento: 'moderada',
            status:              'ativo',
            requisitos:          'Leve dinheiro ou cartão. Consumações adicionais não incluídas.',
            itens_inclusos:      JSON.stringify(['Guia especializado', '3 degustações incluídas', 'Roteiro histórico impresso']),
            imagem_principal_url: '../assets/images/tour-gastronomico.jpg',
        }
    });

    const passeioBike = await prisma.passeio.create({
        data: {
            guia_id:             guiaYohan.id,
            categoria_id:        catEsporte.id,
            titulo:              'Passeio de Bicicleta Montanha',
            descricao_curta:     'Mountain bike em trilhas moderadas com paisagens incríveis.',
            descricao_longa:     'Aventura sobre duas rodas nas trilhas de Campos do Jordão com orientação completa e paisagens memoráveis. Bicicletas fornecidas com capacetes e equipamentos de segurança.',
            preco:               120.00,
            duracao_horas:       2.5,
            dificuldade:         'moderado',
            localizacao_geral:   'Parque Estadual, Campos do Jordão - SP',
            localizacao_detalhada: 'Centro de Atividades, Portão 2',
            politica_cancelamento: 'moderada',
            status:              'ativo',
            requisitos:          'Bicicleta fornecida. Capacete obrigatório. Experiência básica com bike exigida.',
            itens_inclusos:      JSON.stringify(['Bicicleta e capacete', 'Guia de trilhas', 'Água mineral']),
            imagem_principal_url: '../assets/images/bike-montanha.jpg',
        }
    });

    const passeioPorDeSol = await prisma.passeio.create({
        data: {
            guia_id:             guiaYohan.id,
            categoria_id:        catContemp.id,
            titulo:              'Pôr do Sol no Mirante',
            descricao_curta:     'Passeio relaxante com vista do pôr do sol e conversa sobre constelações.',
            descricao_longa:     'Acompanhe o melhor espetáculo natural do dia em um dos mais belos mirantes de Campos do Jordão. Após o pôr do sol, uma conversa sobre constelações e o céu noturno da Serra.',
            preco:               90.00,
            duracao_horas:       1.5,
            dificuldade:         'facil',
            localizacao_geral:   'Mirante do Horto, Campos do Jordão - SP',
            localizacao_detalhada: 'Estrada do Horto, km 3 — ponto de encontro no estacionamento',
            politica_cancelamento: 'flexivel',
            status:              'ativo',
            requisitos:          'Leve casaco. Câmera fotográfica recomendada.',
            itens_inclusos:      JSON.stringify(['Guia especializado', 'Mapa de constelações', 'Chocolate quente']),
            imagem_principal_url: '../assets/images/por-do-sol.jpg',
        }
    });

    const passeioCachoeiras = await prisma.passeio.create({
        data: {
            guia_id:             guiaCarlos.id,
            categoria_id:        catNatureza.id,
            titulo:              'Trilha das Cachoeiras',
            descricao_curta:     'Trilha com paradas em 3 cachoeiras cristalinas para banho.',
            descricao_longa:     'Mergulhe em cachoeiras cristalinas em uma das trilhas mais procuradas de Campos do Jordão. Três paradas com banho, paisagens deslumbrantes e muita natureza preservada.',
            preco:               140.00,
            duracao_horas:       5,
            dificuldade:         'moderado',
            localizacao_geral:   'Trilhas do Vale Verde, Campos do Jordão - SP',
            localizacao_detalhada: 'Entrada da trilha: Estrada Velha de Campos, km 8',
            politica_cancelamento: 'moderada',
            status:              'ativo',
            requisitos:          'Leve roupa de banho e chinelo d\'água. Não recomendado para gestantes.',
            itens_inclusos:      JSON.stringify(['Guia de trilhas', 'Kit primeiros socorros', 'Lanche na trilha']),
            imagem_principal_url: '../assets/images/trilha-cachoeiras.jpg',
        }
    });

    const passeioEquitacao = await prisma.passeio.create({
        data: {
            guia_id:             guiaCarlos.id,
            categoria_id:        catAventura.id,
            titulo:              'Cavalgada pelas Fazendas',
            descricao_curta:     'Cavalgada relaxante pelas fazendas históricas da região.',
            descricao_longa:     'Experimente a tradicional cavalgada pelas terras do interior de Campos do Jordão. Cavalos bem treinados e experiência não é necessária. Inclui visita a fazenda histórica.',
            preco:               200.00,
            duracao_horas:       3,
            dificuldade:         'facil',
            localizacao_geral:   'Fazendas do Vale, Campos do Jordão - SP',
            localizacao_detalhada: 'Fazenda Boa Vista, Estrada Rural km 4',
            politica_cancelamento: 'rigorosa',
            status:              'ativo',
            requisitos:          'Experiência com cavalos não é necessária. Leve sapato fechado.',
            itens_inclusos:      JSON.stringify(['Cavalo e equipamentos', 'Guia e instrutor', 'Café colonial da fazenda']),
            imagem_principal_url: '../assets/images/cavalgada.jpg',
        }
    });

    console.log('✅ Passeios criados.\n');

    // ── 6. DATAS DISPONÍVEIS ──────────────────────────────────────
    console.log('📅 Criando datas disponíveis...');

    // Pedra do Baú: 04/06 8h, 04/06 14h, 07/06 8h, 10/06 8h, 14/06 8h
    const dtBau04M  = await prisma.dataDisponivel.create({ data: { passeio_id: passeioBau.id, data_hora_inicio: d(2026,6,4,8),  vagas_maximas: 8, vagas_ocupadas: 0 } });
    const dtBau04T  = await prisma.dataDisponivel.create({ data: { passeio_id: passeioBau.id, data_hora_inicio: d(2026,6,4,14), vagas_maximas: 8, vagas_ocupadas: 0 } });
    const dtBau07M  = await prisma.dataDisponivel.create({ data: { passeio_id: passeioBau.id, data_hora_inicio: d(2026,6,7,8),  vagas_maximas: 8, vagas_ocupadas: 0 } });
    const dtBau10M  = await prisma.dataDisponivel.create({ data: { passeio_id: passeioBau.id, data_hora_inicio: d(2026,6,10,8), vagas_maximas: 8, vagas_ocupadas: 0 } });
    const dtBau11   = await prisma.dataDisponivel.create({ data: { passeio_id: passeioBau.id, data_hora_inicio: d(2026,6,11,8), vagas_maximas: 8, vagas_ocupadas: 0 } });

    // Tour Gastronômico: 05/06 19h, 07/06 19h
    const dtGastro05 = await prisma.dataDisponivel.create({ data: { passeio_id: passeioGastro.id, data_hora_inicio: d(2026,6,5,19), vagas_maximas: 6, vagas_ocupadas: 0 } });
    const dtGastro07 = await prisma.dataDisponivel.create({ data: { passeio_id: passeioGastro.id, data_hora_inicio: d(2026,6,7,19), vagas_maximas: 6, vagas_ocupadas: 0 } });

    // Bicicleta: 08/06 7h, 08/06 15h, 11/06 7h
    const dtBike08M  = await prisma.dataDisponivel.create({ data: { passeio_id: passeioBike.id, data_hora_inicio: d(2026,6,8,7),  vagas_maximas: 10, vagas_ocupadas: 0 } });
    const dtBike08T  = await prisma.dataDisponivel.create({ data: { passeio_id: passeioBike.id, data_hora_inicio: d(2026,6,8,15), vagas_maximas: 10, vagas_ocupadas: 0 } });

    // Pôr do Sol: 06/06 17h30, 09/06 17h30
    const dtSol06    = await prisma.dataDisponivel.create({ data: { passeio_id: passeioPorDeSol.id, data_hora_inicio: d(2026,6,6,17,30),  vagas_maximas: 12, vagas_ocupadas: 0 } });
    const dtSol09    = await prisma.dataDisponivel.create({ data: { passeio_id: passeioPorDeSol.id, data_hora_inicio: d(2026,6,9,17,30),  vagas_maximas: 12, vagas_ocupadas: 0 } });

    // Cachoeiras: 10/06 8h, 12/06 8h
    const dtCach10   = await prisma.dataDisponivel.create({ data: { passeio_id: passeioCachoeiras.id, data_hora_inicio: d(2026,6,10,8), vagas_maximas: 8, vagas_ocupadas: 0 } });
    const dtCach12   = await prisma.dataDisponivel.create({ data: { passeio_id: passeioCachoeiras.id, data_hora_inicio: d(2026,6,12,8), vagas_maximas: 8, vagas_ocupadas: 0 } });

    // Equitação: 11/06 10h, 13/06 10h
    const dtEqui11   = await prisma.dataDisponivel.create({ data: { passeio_id: passeioEquitacao.id, data_hora_inicio: d(2026,6,11,10), vagas_maximas: 6, vagas_ocupadas: 0 } });
    const dtEqui13   = await prisma.dataDisponivel.create({ data: { passeio_id: passeioEquitacao.id, data_hora_inicio: d(2026,6,13,10), vagas_maximas: 6, vagas_ocupadas: 0 } });

    console.log('✅ Datas disponíveis criadas.\n');

    // ── 7. RESERVAS + PAGAMENTOS ──────────────────────────────────
    console.log('📋 Criando reservas...');

    async function criarReservaCompleta({ codigo, usuarioId, passeioId, dataDisponivelId, participantes, valor, status, metodoPagamento = 'pix', repasse_status = null, data_repasse = null, data_prevista = null }) {
        // Incrementar vagas
        await prisma.dataDisponivel.update({ where: { id: dataDisponivelId }, data: { vagas_ocupadas: { increment: participantes } } });

        const reserva = await prisma.reserva.create({
            data: {
                codigo_reserva:    codigo,
                usuario_id:        usuarioId,
                passeio_id:        passeioId,
                data_disponivel_id: dataDisponivelId,
                valor_total:       valor,
                status_reserva:    status,
                observacoes_cliente: null,
            }
        });

        const pagamento = await prisma.pagamento.create({
            data: {
                reserva_id:           reserva.id,
                gateway_nome:         'stripe',
                gateway_transacao_id: `sim_${codigo.toLowerCase()}`,
                status:               'aprovado',
                valor:                valor,
                metodo_pagamento:     metodoPagamento,
                dados_pagamento:      JSON.stringify({ participantes, simulado: true }),
            }
        });

        if (repasse_status) {
            const comissao   = parseFloat((valor * 0.10).toFixed(2));
            const liquido    = parseFloat((valor - comissao).toFixed(2));
            await prisma.repasse.create({
                data: {
                    pagamento_id:                pagamento.id,
                    reserva_id:                  reserva.id,
                    guia_id:                     (await prisma.passeio.findUnique({ where: { id: passeioId } })).guia_id,
                    valor_bruto_transacao:       valor,
                    percentual_comissao_aplicado: 10,
                    valor_comissao_sistema:      comissao,
                    valor_liquido_guia:          liquido,
                    status_repasse:              repasse_status,
                    data_prevista_repasse:        data_prevista || null,
                    data_efetiva_repasse:         data_repasse || null,
                }
            });
        }

        return reserva;
    }

    // Ana — reservas dos passeios de Yohan
    const resAna1 = await criarReservaCompleta({
        codigo: 'RSV-ANA0001', usuarioId: ana.id, passeioId: passeioBau.id,
        dataDisponivelId: dtBau04M.id, participantes: 1, valor: 150.00,
        status: 'confirmada', metodoPagamento: 'pix',
        repasse_status: 'pago', data_repasse: d(2026,6,5,9),
    });

    const resAna2 = await criarReservaCompleta({
        codigo: 'RSV-ANA0002', usuarioId: ana.id, passeioId: passeioGastro.id,
        dataDisponivelId: dtGastro05.id, participantes: 2, valor: 360.00,
        status: 'confirmada', metodoPagamento: 'cartao',
        repasse_status: 'pago', data_repasse: d(2026,6,6,10),
    });

    const resAna3 = await criarReservaCompleta({
        codigo: 'RSV-ANA0003', usuarioId: ana.id, passeioId: passeioPorDeSol.id,
        dataDisponivelId: dtSol06.id, participantes: 1, valor: 90.00,
        status: 'confirmada', metodoPagamento: 'pix',
        repasse_status: 'pendente',
    });

    const resAna4 = await criarReservaCompleta({
        codigo: 'RSV-ANA0004', usuarioId: ana.id, passeioId: passeioCachoeiras.id,
        dataDisponivelId: dtCach10.id, participantes: 1, valor: 140.00,
        status: 'confirmada', metodoPagamento: 'cartao',
        repasse_status: 'pendente',  // Carlos recebe pendente
    });

    // Reserva agendada para Yohan — próximo repasse em 11/06
    const resAna5 = await criarReservaCompleta({
        codigo: 'RSV-ANA0005', usuarioId: ana.id, passeioId: passeioBau.id,
        dataDisponivelId: dtBau11.id, participantes: 1, valor: 140.00,
        status: 'confirmada', metodoPagamento: 'cartao',
        repasse_status: 'agendado', data_prevista: d(2026,6,11,9),
    });

    // Carlos — reservas dos passeios de Yohan
    const resCar1 = await criarReservaCompleta({
        codigo: 'RSV-CAR0001', usuarioId: carlos.id, passeioId: passeioBau.id,
        dataDisponivelId: dtBau04T.id, participantes: 2, valor: 300.00,
        status: 'confirmada', metodoPagamento: 'cartao',
        repasse_status: 'pago', data_repasse: d(2026,6,5,9),
    });

    const resCar2 = await criarReservaCompleta({
        codigo: 'RSV-CAR0002', usuarioId: carlos.id, passeioId: passeioGastro.id,
        dataDisponivelId: dtGastro07.id, participantes: 3, valor: 540.00,
        status: 'confirmada', metodoPagamento: 'pix',
        repasse_status: 'pago', data_repasse: d(2026,6,8,10),
    });

    const resCar3 = await criarReservaCompleta({
        codigo: 'RSV-CAR0003', usuarioId: carlos.id, passeioId: passeioBike.id,
        dataDisponivelId: dtBike08T.id, participantes: 4, valor: 480.00,
        status: 'confirmada', metodoPagamento: 'cartao',
        repasse_status: 'pendente',
    });

    // Repasses históricos adicionais para Yohan (maio)
    async function repasseHistorico({ valor, status, data_repasse, data_prevista, passeioId, guiaId }) {
        const codR  = `RSV-HIST${Date.now()}${Math.random().toString(36).slice(2,6).toUpperCase()}`;
        const codP  = `sim_${codR.toLowerCase()}`;
        const usuR  = await prisma.reserva.create({
            data: {
                codigo_reserva: codR, usuario_id: ana.id,
                passeio_id: passeioId,
                data_disponivel_id: dtBau07M.id,
                valor_total: valor, status_reserva: 'concluida',
            }
        });
        const pag = await prisma.pagamento.create({
            data: {
                reserva_id: usuR.id, gateway_nome: 'stripe',
                gateway_transacao_id: codP, status: 'aprovado',
                valor, metodo_pagamento: 'cartao',
                dados_pagamento: JSON.stringify({ participantes: 1, simulado: true }),
            }
        });
        const comissao = parseFloat((valor * 0.10).toFixed(2));
        await prisma.repasse.create({
            data: {
                pagamento_id: pag.id, reserva_id: usuR.id, guia_id: guiaId,
                valor_bruto_transacao: valor,
                percentual_comissao_aplicado: 10,
                valor_comissao_sistema: comissao,
                valor_liquido_guia: parseFloat((valor - comissao).toFixed(2)),
                status_repasse: status,
                data_prevista_repasse: data_prevista || null,
                data_efetiva_repasse: data_repasse || null,
            }
        });
    }

    await repasseHistorico({ valor: 1200, status: 'pago', data_repasse: d(2026,6,1,9),  passeioId: passeioBau.id,    guiaId: guiaYohan.id });
    await repasseHistorico({ valor: 1800, status: 'pago', data_repasse: d(2026,5,25,9), passeioId: passeioGastro.id, guiaId: guiaYohan.id });
    await repasseHistorico({ valor: 950,  status: 'pago', data_repasse: d(2026,5,20,9), passeioId: passeioBike.id,   guiaId: guiaYohan.id });

    console.log('✅ Reservas, pagamentos e repasses criados.\n');

    // ── 8. AVALIAÇÕES ─────────────────────────────────────────────
    console.log('⭐ Criando avaliações...');

    await prisma.avaliacao.createMany({
        data: [
            {
                usuario_id:  ana.id,
                passeio_id:  passeioBau.id,
                reserva_id:  resAna1.id,
                nota: 5,
                titulo: 'Experiência Incrível!',
                comentario: 'O passeio da Pedra do Baú foi incrível! Yohan é muito atencioso e conhecedor da região. Super recomendo para toda a família!',
                status: 'aprovada',
                data_avaliacao: d(2026,6,5,14),
            },
            {
                usuario_id:  ana.id,
                passeio_id:  passeioGastro.id,
                reserva_id:  resAna2.id,
                nota: 5,
                titulo: 'Tour gastronômico perfeito!',
                comentario: 'Yohan conhece todos os donos dos restaurantes e nos tratou como VIPs em cada local. Uma experiência cultural e gastronômica única.',
                status: 'aprovada',
                data_avaliacao: d(2026,6,6,20),
            },
            {
                usuario_id:  carlos.id,
                passeio_id:  passeioBau.id,
                reserva_id:  resCar1.id,
                nota: 4,
                titulo: 'Mountain bike muito bom',
                comentario: 'Mountain bike foi ótimo, mas faltou um pouco mais de paradas para fotos. Mesmo assim, adorei a experiência e o nível técnico das trilhas!',
                status: 'aprovada',
                data_avaliacao: d(2026,6,5,18),
            },
            {
                usuario_id:  carlos.id,
                passeio_id:  passeioGastro.id,
                reserva_id:  resCar2.id,
                nota: 5,
                titulo: 'Pôr do sol lindíssimo!',
                comentario: 'A explicação sobre constelações foi educativa e emocionante. Yohan transforma um simples passeio em uma experiência memorável. Voltarei com certeza!',
                status: 'aprovada',
                data_avaliacao: d(2026,6,8,22),
            },
            // Avaliações para Carlos
            {
                usuario_id:  ana.id,
                passeio_id:  passeioCachoeiras.id,
                nota: 4,
                titulo: 'Cachoeiras incríveis!',
                comentario: 'Trilha das cachoeiras foi ótima, água muito fria mas super refrescante! Carlos conhece bem o caminho e cuida da segurança do grupo.',
                status: 'aprovada',
                data_avaliacao: d(2026,5,20,16),
            },
            {
                usuario_id:  carlos.id,
                passeio_id:  passeioEquitacao.id,
                nota: 5,
                titulo: 'Cavalgada relaxante e especial',
                comentario: 'Carlos é experiente e deixou todos confortáveis. O café colonial da fazenda foi um presente! Recomendo muito.',
                status: 'aprovada',
                data_avaliacao: d(2026,5,28,18),
            },
        ]
    });

    console.log('✅ Avaliações criadas.\n');

    // ── 9. CONVERSAS + MENSAGENS ──────────────────────────────────
    console.log('💬 Criando conversas e mensagens...');

    // Conversa 1: Yohan ↔ Ana (sobre Pedra do Baú)
    const conv1 = await prisma.conversa.create({
        data: {
            passeio_id: passeioBau.id,
            participantes: {
                create: [
                    { usuario_id: yohan.id },
                    { usuario_id: ana.id }
                ]
            }
        }
    });

    const msgC1 = [
        { remetente_id: ana.id,   conteudo: 'Olá Yohan! Gostaria de fazer uma reserva para o próximo sábado na Pedra do Baú.',  criado_em: d(2026,6,3,14,30) },
        { remetente_id: yohan.id, conteudo: 'Oi Ana! Temos horários disponíveis às 8h e às 14h. Qual você prefere?',              criado_em: d(2026,6,3,14,45) },
        { remetente_id: ana.id,   conteudo: 'Prefiro no início da manhã, às 8h! Será só eu mesma.',                               criado_em: d(2026,6,3,15,0)  },
        { remetente_id: yohan.id, conteudo: 'Perfeito! Ponto de encontro: Rua das Flores, 123. Leve água e protetor solar! 🌿',   criado_em: d(2026,6,3,15,15) },
        { remetente_id: ana.id,   conteudo: 'Ótimo, anotado! Até sábado então 😊',                                                criado_em: d(2026,6,3,15,20) },
        { remetente_id: yohan.id, conteudo: 'Até lá! Vai ser incrível, prometo. ⛰️',                                              criado_em: d(2026,6,3,15,22) },
    ];
    for (const m of msgC1) await prisma.mensagem.create({ data: { conversa_id: conv1.id, ...m } });
    await prisma.conversa.update({ where: { id: conv1.id }, data: { atualizado_em: msgC1[msgC1.length-1].criado_em } });

    // Conversa 2: Ana ↔ Carlos (sobre Cachoeiras)
    const conv2 = await prisma.conversa.create({
        data: {
            passeio_id: passeioCachoeiras.id,
            participantes: {
                create: [
                    { usuario_id: ana.id },
                    { usuario_id: carlos.id }
                ]
            }
        }
    });

    const msgC2 = [
        { remetente_id: ana.id,    conteudo: 'Oi Carlos! Soube falar muito bem sobre suas trilhas com cachoeiras.',           criado_em: d(2026,6,4,10,0)  },
        { remetente_id: carlos.id, conteudo: 'Olá Ana! Obrigado 😄 Você tem interesse em alguma trilha específica?',         criado_em: d(2026,6,4,10,15) },
        { remetente_id: ana.id,    conteudo: 'Sim! A Trilha das Cachoeiras me interessa muito. Tem vagas para semana que vem?', criado_em: d(2026,6,4,10,30) },
        { remetente_id: carlos.id, conteudo: 'Temos para dia 10/06 às 8h! Quer levar acompanhante?',                          criado_em: d(2026,6,4,10,45) },
        { remetente_id: ana.id,    conteudo: 'Vou ir sozinha mesmo. Já reservei pelo site! 🎉',                               criado_em: d(2026,6,4,11,0)  },
        { remetente_id: carlos.id, conteudo: 'Ótimo! Vi a reserva aqui. Até dia 10! Não esquece o protetor solar 😎',         criado_em: d(2026,6,4,11,5)  },
    ];
    for (const m of msgC2) await prisma.mensagem.create({ data: { conversa_id: conv2.id, ...m } });
    await prisma.conversa.update({ where: { id: conv2.id }, data: { atualizado_em: msgC2[msgC2.length-1].criado_em } });

    // Conversa 3: Yohan ↔ Carlos (guias conversando — sem passeio específico)
    // Sem passeio_id porque podem ter múltiplas convesas sem passeio
    const conv3 = await prisma.conversa.create({
        data: {
            participantes: {
                create: [
                    { usuario_id: yohan.id },
                    { usuario_id: carlos.id }
                ]
            }
        }
    });

    const msgC3 = [
        { remetente_id: yohan.id,  conteudo: 'E aí Carlos! Como está a temporada?',                         criado_em: d(2026,6,2,9,0)  },
        { remetente_id: carlos.id, conteudo: 'Tranquilo! Bastante movimento. Como está com você, Yohan?',    criado_em: d(2026,6,2,9,15) },
        { remetente_id: yohan.id,  conteudo: 'Cheio de reservas essa semana! Bom sinal 😄 Vamos tomar um café?', criado_em: d(2026,6,2,9,30) },
        { remetente_id: carlos.id, conteudo: 'Claro! Essa semana estou liberado na quinta depois das 15h.',   criado_em: d(2026,6,2,9,45) },
        { remetente_id: yohan.id,  conteudo: 'Combinado! Cafeteria Serra, quinta às 16h então! ☕',            criado_em: d(2026,6,2,9,50) },
    ];
    for (const m of msgC3) await prisma.mensagem.create({ data: { conversa_id: conv3.id, ...m } });
    await prisma.conversa.update({ where: { id: conv3.id }, data: { atualizado_em: msgC3[msgC3.length-1].criado_em } });

    console.log('✅ Conversas e mensagens criadas.\n');

    // ── 10. BLOQUEIOS DE CALENDÁRIO ───────────────────────────────
    console.log('🔒 Criando bloqueios de calendário...');
    await prisma.bloqueioCalendario.createMany({
        data: [
            { guia_id: guiaYohan.id, data_inicio: d(2026,6,15), data_fim: d(2026,6,17), tipo: 'ferias',     motivo: 'Férias pessoais' },
            { guia_id: guiaYohan.id, data_inicio: d(2026,6,22), data_fim: d(2026,6,22), tipo: 'dia_inteiro', motivo: 'Compromisso familiar' },
            { guia_id: guiaCarlos.id, data_inicio: d(2026,6,20), data_fim: d(2026,6,21), tipo: 'manutencao', motivo: 'Manutenção de equipamentos' },
        ]
    });
    console.log('✅ Bloqueios criados.\n');

    // ── RESUMO ────────────────────────────────────────────────────
    console.log('═══════════════════════════════════════════════════');
    console.log('🎉 SEED CONCLUÍDO COM SUCESSO!');
    console.log('───────────────────────────────────────────────────');
    console.log('Contas criadas:');
    console.log('  📧 yohan.guia@exemplo.com  / senha123  (guia)');
    console.log('  📧 ana.silva@exemplo.com   / senha123  (cliente)');
    console.log('  📧 carlos.mendes@exemplo.com / senha123 (guia)');
    console.log('───────────────────────────────────────────────────');
    console.log('Passeios: 6 (4 de Yohan, 2 de Carlos)');
    console.log('Reservas: 7 (4 de Ana, 3 de Carlos)');
    console.log('Avaliações: 6');
    console.log('Conversas: 3 com mensagens reais');
    console.log('═══════════════════════════════════════════════════');
}

main()
    .catch(e => { console.error('❌ Erro no seed:', e); process.exit(1); })
    .finally(() => prisma.$disconnect());
