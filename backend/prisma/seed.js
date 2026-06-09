// backend/prisma/seed.js
const {
  PrismaClient, TipoUsuario, DificuldadePasseio,
  PoliticaCancelamento, StatusPasseio, StatusReserva, StatusAvaliacao,
} = require('@prisma/client');
const bcrypt = require('bcrypt');
const prisma = new PrismaClient();

async function main() {
  console.log('🌱 Iniciando seed completo...\n');

  const SALT = 10;
  const senhaCliente = await bcrypt.hash('cliente123', SALT);
  const senhaGuia    = await bcrypt.hash('guia123', SALT);
  const senhaAdmin   = await bcrypt.hash('Admin@2024', SALT);

  // ── 1. USUÁRIOS (10 total: 1 admin + 3 guias + 6 clientes) ──────────────────
  console.log('--- Usuários ---');

  await prisma.usuario.upsert({
    where:  { email: 'admin@passeiosdamantiqueira.com.br' },
    update: {},
    create: {
      nome_completo:   'Administrador',
      email:           'admin@passeiosdamantiqueira.com.br',
      senha_hash:      senhaAdmin,
      tipo_de_usuario: TipoUsuario.admin,
    },
  });
  console.log('✓ Admin: admin@passeiosdamantiqueira.com.br / Admin@2024');

  const guiasData = [
    { nome_completo: 'Yohan Montanhista',  email: 'yohan@mantiqueira.com',  telefone: '(12) 99999-1111', cpf: '111.111.111-11', data_nascimento: new Date('1990-05-15') },
    { nome_completo: 'Ana Gourmet',         email: 'ana@mantiqueira.com',    telefone: '(12) 99999-2222', cpf: '222.222.222-22', data_nascimento: new Date('1988-03-20') },
    { nome_completo: 'Carlos Historiador',  email: 'carlos@mantiqueira.com', telefone: '(12) 99999-3333', cpf: '333.333.333-33', data_nascimento: new Date('1985-11-08') },
  ];
  const guias = [];
  for (const g of guiasData) {
    const u = await prisma.usuario.upsert({
      where:  { email: g.email },
      update: {},
      create: { ...g, senha_hash: senhaGuia, tipo_de_usuario: TipoUsuario.guia },
    });
    guias.push(u);
    console.log(`✓ Guia: ${u.nome_completo}`);
  }

  const clientesData = [
    { nome_completo: 'Maria Silva',     email: 'maria@cliente.com',  telefone: '(11) 98888-1111' },
    { nome_completo: 'João Souza',      email: 'joao@cliente.com',   telefone: '(11) 98888-2222' },
    { nome_completo: 'Paula Alves',     email: 'paula@cliente.com',  telefone: '(11) 98888-3333' },
    { nome_completo: 'Lucas Ferreira',  email: 'lucas@cliente.com',  telefone: '(11) 98888-4444' },
    { nome_completo: 'Carla Rodrigues', email: 'carla@cliente.com',  telefone: '(11) 98888-5555' },
    { nome_completo: 'Pedro Mendes',    email: 'pedro@cliente.com',  telefone: '(11) 98888-6666' },
  ];
  const clientes = [];
  for (const c of clientesData) {
    const u = await prisma.usuario.upsert({
      where:  { email: c.email },
      update: {},
      create: { ...c, senha_hash: senhaCliente, tipo_de_usuario: TipoUsuario.cliente },
    });
    clientes.push(u);
    console.log(`✓ Cliente: ${u.nome_completo}`);
  }

  // ── 2. PERFIS DE GUIA ────────────────────────────────────────────────────────
  console.log('\n--- Perfis de Guia ---');
  const perfisData = [
    {
      usuario_id:        guias[0].id,
      nome_publico:      'Yohan Montanhista',
      tagline:           'Especialista em Trilhas e Aventuras na Serra da Mantiqueira',
      bio_publica:       'Guia profissional credenciado desde 2015. Apaixonado pela Mantiqueira, ofereço experiências autênticas e seguras em trilhas de todos os níveis. Especializado em ecoturismo e fauna local.',
      numero_cadastur:   '11111111111111-1',
      status_verificacao: 'verificado',
    },
    {
      usuario_id:        guias[1].id,
      nome_publico:      'Ana Gourmet',
      tagline:           'Roteiros Gastronômicos Exclusivos na Serra',
      bio_publica:       'Especialista em gastronomia local com 8 anos de experiência. Levo grupos a descobrir os sabores únicos da Mantiqueira: chocolates, queijos, geleias e muito mais.',
      numero_cadastur:   '22222222222222-2',
      status_verificacao: 'verificado',
    },
    {
      usuario_id:        guias[2].id,
      nome_publico:      'Carlos Historiador',
      tagline:           'Cultura, História e Natureza da Mantiqueira',
      bio_publica:       'Historiador e guia certificado. Conheça a riqueza cultural e histórica da Serra da Mantiqueira de um jeito que só os locais conhecem. Cada passeio é uma aula viva.',
      numero_cadastur:   '33333333333333-3',
      status_verificacao: 'verificado',
    },
  ];
  const perfisGuia = [];
  for (const p of perfisData) {
    const perfil = await prisma.perfilDeGuia.upsert({
      where:  { usuario_id: p.usuario_id },
      update: { status_verificacao: p.status_verificacao },
      create: p,
    });
    perfisGuia.push(perfil);
    console.log(`✓ Perfil: ${perfil.nome_publico}`);
  }

  // ── 3. CATEGORIAS ────────────────────────────────────────────────────────────
  console.log('\n--- Categorias e Tags ---');
  const categoriasData = [
    { nome: 'Aventura',    slug: 'aventura',    icone: 'fa-hiking' },
    { nome: 'Cultural',    slug: 'cultural',    icone: 'fa-landmark' },
    { nome: 'Gastronomia', slug: 'gastronomia', icone: 'fa-utensils' },
    { nome: 'Natureza',    slug: 'natureza',    icone: 'fa-leaf' },
    { nome: 'Família',     slug: 'familia',     icone: 'fa-users' },
  ];
  const cats = {};
  for (const c of categoriasData) {
    const cat = await prisma.categoria.upsert({ where: { slug: c.slug }, update: {}, create: c });
    cats[c.slug] = cat;
  }
  console.log(`✓ ${Object.keys(cats).length} categorias`);

  // ── 4. TAGS ──────────────────────────────────────────────────────────────────
  const tagsData = [
    { nome: 'Trilha',           slug: 'trilha' },
    { nome: 'Montanha',         slug: 'montanha' },
    { nome: 'Vista Panorâmica', slug: 'vista-panoramica' },
    { nome: 'Pôr do Sol',       slug: 'por-do-sol' },
    { nome: 'Culinária Local',  slug: 'culinaria-local' },
    { nome: 'Degustação',       slug: 'degustacao' },
    { nome: 'Histórico',        slug: 'historico' },
    { nome: 'Trem',             slug: 'trem' },
  ];
  const tags = {};
  for (const t of tagsData) {
    const tag = await prisma.tag.upsert({ where: { slug: t.slug }, update: {}, create: t });
    tags[t.slug] = tag;
  }
  console.log(`✓ ${Object.keys(tags).length} tags`);

  // ── 5. PASSEIOS (10) ─────────────────────────────────────────────────────────
  console.log('\n--- Passeios ---');
  const passeiosData = [
    // Yohan — Aventura (4 passeios)
    {
      guia_id: perfisGuia[0].id, categoria_id: cats['aventura'].id,
      titulo: 'Trilha da Pedra do Baú com Pôr do Sol',
      descricao_curta: 'Aventura emocionante com escalaminhada e vista inesquecível no Complexo do Baú.',
      descricao_longa: 'Uma das trilhas mais icônicas da Mantiqueira! Subiremos a Pedra do Baú por sua face sul, utilizando escadas metálicas para alcançar o cume. A recompensa é uma vista 360º espetacular da região, especialmente ao pôr do sol. Requer bom condicionamento físico.',
      preco: 135.00, duracao_horas: 6.0, dificuldade: DificuldadePasseio.dificil,
      localizacao_geral: 'São Bento do Sapucaí, SP', localizacao_detalhada: 'Estacionamento do Bauzinho',
      politica_cancelamento: PoliticaCancelamento.moderada, status: StatusPasseio.ativo,
      itens_inclusos: ['Equipamentos de segurança', 'Seguro Aventura', 'Guia Credenciado'],
      requisitos: 'Idade mínima 12 anos. Tênis com boa tração. Água (1,5L mín.), lanche e protetor solar.',
      imagem_principal_url: 'uploads/pedra_bau_principal.jpeg',
      galeria_imagens_urls: ['uploads/pedra_bau_galeria1.jpeg', 'uploads/pedra_bau_galeria2.jpeg'],
      tagSlugs: ['trilha', 'montanha', 'vista-panoramica', 'por-do-sol'],
    },
    {
      guia_id: perfisGuia[0].id, categoria_id: cats['aventura'].id,
      titulo: 'Cachoeira do Pary e Trilha Encantada',
      descricao_curta: 'Trilha leve com banho em cachoeira cristalina em São Bento do Sapucaí.',
      descricao_longa: 'Um passeio refrescante para toda a família! Caminhamos por mata nativa até a Cachoeira do Pary, onde poderemos nos banhar em suas águas geladas e cristalinas. Ideal para quem quer contato com a natureza sem grandes exigências físicas. O trajeto passa por mirantes com vistas belíssimas do vale.',
      preco: 90.00, duracao_horas: 4.0, dificuldade: DificuldadePasseio.facil,
      localizacao_geral: 'São Bento do Sapucaí, SP', localizacao_detalhada: 'Portaria da Fazenda Boa Vista',
      politica_cancelamento: PoliticaCancelamento.flexivel, status: StatusPasseio.ativo,
      itens_inclusos: ['Lanche de frutas da estação', 'Guia local', 'Seguro básico'],
      requisitos: 'Roupa de banho e toalha. Crianças a partir de 5 anos.',
      imagem_principal_url: 'uploads/cachoeira_pary.jpeg',
      galeria_imagens_urls: ['uploads/cachoeira_galeria1.jpeg'],
      tagSlugs: ['trilha', 'montanha'],
    },
    {
      guia_id: perfisGuia[0].id, categoria_id: cats['aventura'].id,
      titulo: 'Escalada no Morro das Pedras com Rapel',
      descricao_curta: 'Escalada técnica com rapel em rocha granítica e vistas espetaculares da serra.',
      descricao_longa: 'Para os amantes de emoção intensa! Escalamos as paredes de granito do Morro das Pedras em vias iniciante/intermediário, com total segurança e todos os equipamentos fornecidos. O rapel na descida é a cereja do bolo. Instrutor certificado pela Confederação Brasileira de Montanhismo.',
      preco: 180.00, duracao_horas: 7.0, dificuldade: DificuldadePasseio.dificil,
      localizacao_geral: 'São Bento do Sapucaí, SP', localizacao_detalhada: 'Base do Morro das Pedras',
      politica_cancelamento: PoliticaCancelamento.rigorosa, status: StatusPasseio.ativo,
      itens_inclusos: ['Todos os equipamentos de escalada e rapel', 'Instrutor certificado', 'Lanche energético', 'Seguro'],
      requisitos: 'Idade mínima 16 anos. Não requer experiência prévia.',
      imagem_principal_url: 'uploads/escalada_morro.jpeg',
      galeria_imagens_urls: ['uploads/escalada_galeria1.jpeg'],
      tagSlugs: ['montanha', 'vista-panoramica'],
    },
    {
      guia_id: perfisGuia[0].id, categoria_id: cats['familia'].id,
      titulo: 'Piquenique na Serra com Vista 360°',
      descricao_curta: 'Caminhada leve até mirante exclusivo com piquenique artesanal e vista panorâmica.',
      descricao_longa: 'Um programa perfeito para famílias e casais! Subimos por trilha sinalizada e de fácil acesso até um mirante com vista 360º da Serra da Mantiqueira. Lá, aproveitamos um piquenique com produtos artesanais locais: queijos, frios, pães e sucos naturais da estação.',
      preco: 110.00, duracao_horas: 3.5, dificuldade: DificuldadePasseio.facil,
      localizacao_geral: 'Campos do Jordão, SP', localizacao_detalhada: 'Praça do Capivari (saída)',
      politica_cancelamento: PoliticaCancelamento.flexivel, status: StatusPasseio.ativo,
      itens_inclusos: ['Piquenique artesanal completo', 'Bebidas não alcoólicas', 'Guia'],
      requisitos: 'Para todas as idades. Calçado confortável.',
      imagem_principal_url: 'uploads/piquenique_serra.jpeg',
      galeria_imagens_urls: [],
      tagSlugs: ['vista-panoramica', 'por-do-sol'],
    },
    // Ana — Gastronomia (3 passeios)
    {
      guia_id: perfisGuia[1].id, categoria_id: cats['gastronomia'].id,
      titulo: 'Tour Gastronômico Sabores da Serra',
      descricao_curta: 'Descubra chocolaterias, produtores de queijo e restaurantes únicos de Campos do Jordão.',
      descricao_longa: 'Um passeio para aguçar o paladar! Visitaremos uma fábrica de chocolates artesanais, uma produção de queijos locais e finalizamos com almoço especial em restaurante que valoriza ingredientes da Mantiqueira. Inclui degustações e transporte entre os pontos.',
      preco: 190.00, duracao_horas: 4.5, dificuldade: DificuldadePasseio.facil,
      localizacao_geral: 'Campos do Jordão, SP', localizacao_detalhada: 'Praça do Capivari (encontro)',
      politica_cancelamento: PoliticaCancelamento.flexivel, status: StatusPasseio.ativo,
      itens_inclusos: ['Transporte entre os pontos', 'Degustações inclusas', 'Almoço (bebidas à parte)', 'Guia'],
      requisitos: 'Informar restrições alimentares com antecedência.',
      imagem_principal_url: 'uploads/tour_gastronomico.jpeg',
      galeria_imagens_urls: ['uploads/gastronomia_galeria1.jpeg'],
      tagSlugs: ['culinaria-local', 'degustacao'],
    },
    {
      guia_id: perfisGuia[1].id, categoria_id: cats['gastronomia'].id,
      titulo: 'Degustação de Queijos e Vinhos da Mantiqueira',
      descricao_curta: 'Harmonização exclusiva de queijos artesanais serranos com vinhos e cervejas locais.',
      descricao_longa: 'Uma experiência sensorial única! Visitamos uma queijaria artesanal para conhecer o processo de produção e participamos de uma sessão guiada de harmonização de queijos com vinhos e cervejas produzidas na região. Perfeito para apreciadores de gastronomia.',
      preco: 150.00, duracao_horas: 3.0, dificuldade: DificuldadePasseio.facil,
      localizacao_geral: 'Campos do Jordão, SP', localizacao_detalhada: 'Queijaria Mantiqueira',
      politica_cancelamento: PoliticaCancelamento.moderada, status: StatusPasseio.ativo,
      itens_inclusos: ['Visita guiada à queijaria', 'Degustação de 6 queijos', '3 taças de bebidas'],
      requisitos: 'Somente maiores de 18 anos (bebidas alcoólicas).',
      imagem_principal_url: 'uploads/degustacao_queijos.jpeg',
      galeria_imagens_urls: [],
      tagSlugs: ['culinaria-local', 'degustacao'],
    },
    {
      guia_id: perfisGuia[1].id, categoria_id: cats['gastronomia'].id,
      titulo: 'Café Colonial e Visita a Produtores Locais',
      descricao_curta: 'Café colonial farto em pousada serrana seguido de visita a produtores de geleia e mel.',
      descricao_longa: 'Comece o dia com um autêntico café colonial serrano: pães artesanais, queijos, geleias, bolos e ovos caipiras. Em seguida, visitamos pequenos produtores locais de geleia, mel nativo e doces artesanais. Uma manhã que une gastronomia e cultura local.',
      preco: 95.00, duracao_horas: 3.0, dificuldade: DificuldadePasseio.facil,
      localizacao_geral: 'Santo Antônio do Pinhal, SP', localizacao_detalhada: 'Pousada da Mantiqueira',
      politica_cancelamento: PoliticaCancelamento.flexivel, status: StatusPasseio.ativo,
      itens_inclusos: ['Café colonial completo', 'Visita guiada a produtores', 'Transporte entre pontos'],
      requisitos: 'Para todas as idades.',
      imagem_principal_url: 'uploads/cafe_colonial.jpeg',
      galeria_imagens_urls: [],
      tagSlugs: ['culinaria-local'],
    },
    // Carlos — Cultural/Natureza (3 passeios)
    {
      guia_id: perfisGuia[2].id, categoria_id: cats['cultural'].id,
      titulo: 'Passeio de Trem Histórico na Montanha',
      descricao_curta: 'Viagem nostálgica pela antiga ferrovia de Campos do Jordão, apreciando história e paisagens.',
      descricao_longa: 'Embarque em um charmoso trem de época para um passeio tranquilo pela Serra da Mantiqueira. O trajeto percorre belas paisagens, pontes e túneis, enquanto o guia conta histórias sobre a construção da ferrovia e sua importância para o desenvolvimento da cidade.',
      preco: 95.00, duracao_horas: 2.0, dificuldade: DificuldadePasseio.facil,
      localizacao_geral: 'Campos do Jordão, SP', localizacao_detalhada: 'Estação Emílio Ribas (Capivari)',
      politica_cancelamento: PoliticaCancelamento.rigorosa, status: StatusPasseio.ativo,
      itens_inclusos: ['Bilhete do trem', 'Guia de bordo'],
      requisitos: 'Chegar com 20 minutos de antecedência.',
      imagem_principal_url: 'uploads/passeio_trem.jpeg',
      galeria_imagens_urls: ['uploads/trem_galeria1.jpeg'],
      tagSlugs: ['historico', 'trem'],
    },
    {
      guia_id: perfisGuia[2].id, categoria_id: cats['natureza'].id,
      titulo: 'Rota das Hortênsias e Flores de Inverno',
      descricao_curta: 'Passeio de van pelos jardins floridos de Campos do Jordão na época das hortênsias.',
      descricao_longa: 'Entre junho e agosto, Campos do Jordão vira um jardim! Este passeio de van percorre os pontos mais floridos da cidade, incluindo o Horto Florestal, parques e propriedades rurais com hortênsias, azaleias e outras flores de altitude.',
      preco: 80.00, duracao_horas: 3.0, dificuldade: DificuldadePasseio.facil,
      localizacao_geral: 'Campos do Jordão, SP', localizacao_detalhada: 'Hotel Toriba (saída)',
      politica_cancelamento: PoliticaCancelamento.flexivel, status: StatusPasseio.ativo,
      itens_inclusos: ['Transporte em van', 'Guia', 'Chocolate quente na parada'],
      requisitos: 'Para todas as idades. Ideal de junho a agosto.',
      imagem_principal_url: 'uploads/hortensia_rota.jpeg',
      galeria_imagens_urls: [],
      tagSlugs: ['vista-panoramica'],
    },
    {
      guia_id: perfisGuia[2].id, categoria_id: cats['cultural'].id,
      titulo: 'Centro Histórico e Arquitetura Europeia de Campos do Jordão',
      descricao_curta: 'Caminhada guiada pelo centro histórico com arquitetura bávara e história local.',
      descricao_longa: 'Campos do Jordão foi construída sob forte influência europeia, visível em sua arquitetura única. Neste tour a pé pelo centro histórico, descobrimos a história da cidade, seus personagens marcantes, construções históricas e a evolução urbana ao longo do século XX.',
      preco: 70.00, duracao_horas: 2.5, dificuldade: DificuldadePasseio.facil,
      localizacao_geral: 'Campos do Jordão, SP', localizacao_detalhada: 'Praça do Capivari (encontro)',
      politica_cancelamento: PoliticaCancelamento.flexivel, status: StatusPasseio.ativo,
      itens_inclusos: ['Tour a pé guiado', 'Mapa histórico impresso', 'Degustação de chocolate ao final'],
      requisitos: 'Calçado confortável. Para todas as idades.',
      imagem_principal_url: 'uploads/centro_historico.jpeg',
      galeria_imagens_urls: [],
      tagSlugs: ['historico'],
    },
  ];

  const passeios = [];
  for (const p of passeiosData) {
    const { tagSlugs, ...data } = p;
    const passeio = await prisma.passeio.upsert({
      where:  { titulo: data.titulo },
      update: {},
      create: {
        ...data,
        tags: { create: tagSlugs.map(s => ({ tag: { connect: { id: tags[s].id } } })) },
      },
    });
    passeios.push(passeio);
    console.log(`✓ Passeio: ${passeio.titulo.substring(0, 55)}`);
  }

  // ── 6. DATAS DISPONÍVEIS (2 por passeio = 20 total) ─────────────────────────
  console.log('\n--- Datas Disponíveis ---');
  const datasBase = [
    ['2026-07-12', '09:00'], ['2026-07-19', '13:00'],
    ['2026-07-26', '09:00'], ['2026-08-02', '09:00'],
    ['2026-08-09', '09:00'], ['2026-08-16', '13:00'],
    ['2026-08-23', '09:00'], ['2026-09-05', '09:00'],
    ['2026-09-12', '09:00'], ['2026-09-19', '13:00'],
    ['2026-09-26', '09:00'], ['2026-10-03', '09:00'],
    ['2026-10-10', '09:00'], ['2026-10-17', '13:00'],
    ['2026-10-24', '09:00'], ['2026-10-31', '09:00'],
    ['2026-11-07', '09:00'], ['2026-11-14', '13:00'],
    ['2026-11-21', '09:00'], ['2026-11-28', '09:00'],
  ];

  const datasDisponiveis = [];
  for (let i = 0; i < passeios.length; i++) {
    for (const offset of [0, 1]) {
      const [data, hora] = datasBase[i * 2 + offset];
      const dt = await prisma.dataDisponivel.upsert({
        where: {
          passeio_id_data_hora_inicio: {
            passeio_id:       passeios[i].id,
            data_hora_inicio: new Date(`${data}T${hora}:00.000Z`),
          },
        },
        update: {},
        create: {
          passeio_id:       passeios[i].id,
          data_hora_inicio: new Date(`${data}T${hora}:00.000Z`),
          vagas_maximas:    10,
        },
      });
      datasDisponiveis.push(dt);
    }
  }
  console.log(`✓ ${datasDisponiveis.length} datas criadas`);

  // ── 7. RESERVAS (10) ─────────────────────────────────────────────────────────
  console.log('\n--- Reservas ---');
  // Cada reserva usa a primeira data (índice par) do passeio correspondente
  const reservasConfig = [
    { clienteIdx: 0, passeioIdx: 0, valor: 270,  status: StatusReserva.confirmada },
    { clienteIdx: 1, passeioIdx: 1, valor: 180,  status: StatusReserva.confirmada },
    { clienteIdx: 2, passeioIdx: 2, valor: 360,  status: StatusReserva.confirmada },
    { clienteIdx: 3, passeioIdx: 3, valor: 220,  status: StatusReserva.confirmada },
    { clienteIdx: 4, passeioIdx: 4, valor: 380,  status: StatusReserva.confirmada },
    { clienteIdx: 5, passeioIdx: 5, valor: 300,  status: StatusReserva.concluida  },
    { clienteIdx: 0, passeioIdx: 6, valor: 190,  status: StatusReserva.concluida  },
    { clienteIdx: 1, passeioIdx: 7, valor: 190,  status: StatusReserva.concluida  },
    { clienteIdx: 2, passeioIdx: 8, valor: 160,  status: StatusReserva.concluida  },
    { clienteIdx: 3, passeioIdx: 9, valor: 140,  status: StatusReserva.concluida  },
  ];

  const reservas = [];
  for (let i = 0; i < reservasConfig.length; i++) {
    const rc = reservasConfig[i];
    const dataDisponivel = datasDisponiveis[rc.passeioIdx * 2]; // primeira data do passeio
    const r = await prisma.reserva.create({
      data: {
        codigo_reserva:     `PSR-${String(1001 + i)}`,
        usuario_id:         clientes[rc.clienteIdx].id,
        passeio_id:         passeios[rc.passeioIdx].id,
        data_disponivel_id: dataDisponivel.id,
        valor_total:        rc.valor,
        status_reserva:     rc.status,
        participantes:      { create: [{ usuario_id: clientes[rc.clienteIdx].id }] },
      },
    });
    await prisma.dataDisponivel.update({
      where: { id: dataDisponivel.id },
      data:  { vagas_ocupadas: { increment: 2 } },
    });
    reservas.push(r);
    console.log(`✓ ${r.codigo_reserva} — ${clientes[rc.clienteIdx].nome_completo} → ${passeios[rc.passeioIdx].titulo.substring(0, 40)}`);
  }

  // ── 8. AVALIAÇÕES (10) ───────────────────────────────────────────────────────
  console.log('\n--- Avaliações ---');
  const avaliacoesData = [
    { nota: 5, titulo: 'Experiência incrível!',          comentario: 'O passeio superou todas as expectativas. Yohan é um guia excepcional, paciente e muito conhecedor. A vista do pôr do sol foi de arrepiar!', comGuia: true },
    { nota: 5, titulo: 'Perfeito para a família!',       comentario: 'Levei minha esposa e filhos. A cachoeira é linda e a trilha é acessível. O lanche foi delicioso. Com certeza voltaremos!', comGuia: false },
    { nota: 4, titulo: 'Adrenalina garantida!',          comentario: 'A escalada foi desafiadora mas muito segura. O instrutor explicou tudo com calma. O rapel foi o ponto alto. Voltarei para o nível avançado!', comGuia: false },
    { nota: 5, titulo: 'Piquenique perfeito!',           comentario: 'Os produtos artesanais eram deliciosos e a vista é de tirar o fôlego. Romântico e ótimo para família ao mesmo tempo. Parabéns!', comGuia: true },
    { nota: 5, titulo: 'Tour gastronômico 10/10!',       comentario: 'A Ana nos levou a lugares que jamais encontraríamos sozinhos. Cada parada foi uma descoberta. O almoço no restaurante foi incrível!', comGuia: false },
    { nota: 4, titulo: 'Degustação sensacional!',        comentario: 'A sessão de queijos e vinhos foi excepcional. Ana conhece cada produto em detalhes. Tiraria meia estrela só pelo tempo que pareceu curto.', comGuia: true },
    { nota: 5, titulo: 'Café colonial inesquecível!',    comentario: 'Mesa farta, produtos fresquíssimos e a visita aos produtores foi muito educativa. Voltarei na estação das frutas com certeza!', comGuia: false },
    { nota: 5, titulo: 'Viagem no tempo!',               comentario: 'O trem histórico é mágico. Carlos contou histórias fantásticas durante todo o percurso. Já indiquei para todos os amigos!', comGuia: true },
    { nota: 5, titulo: 'As flores são espetaculares!',   comentario: 'Fui em julho e as hortênsias estavam em plena floração. Carlos sabe os melhores ângulos para fotos. Uma tarde inesquecível!', comGuia: false },
    { nota: 5, titulo: 'História viva da cidade!',       comentario: 'Aprendi mais sobre Campos do Jordão em 2 horas do que em todas as visitas anteriores. Carlos é apaixonado e transmite isso.', comGuia: true },
  ];

  for (let i = 0; i < reservas.length; i++) {
    const aData   = avaliacoesData[i];
    const rc      = reservasConfig[i];
    await prisma.avaliacao.create({
      data: {
        usuario_id:      clientes[rc.clienteIdx].id,
        passeio_id:      passeios[rc.passeioIdx].id,
        reserva_id:      reservas[i].id,
        nota:            aData.nota,
        titulo:          aData.titulo,
        comentario:      aData.comentario,
        status:          StatusAvaliacao.aprovada,
        resposta_do_guia: aData.comGuia
          ? 'Muito obrigado pelo carinho! Foi um prazer guiá-lo(a). Esperamos te ver em breve por aqui!'
          : null,
      },
    });
    console.log(`✓ Avaliação ${i + 1}: ${aData.nota}⭐ — "${aData.titulo}"`);
  }

  // ── RESUMO FINAL ─────────────────────────────────────────────────────────────
  console.log('\n✅ Seed completo!');
  console.log('   Usuários:          10  (1 admin, 3 guias, 6 clientes)');
  console.log('   Passeios:          10');
  console.log('   Datas disponíveis: 20');
  console.log('   Reservas:          10');
  console.log('   Avaliações:        10');
  console.log('\n   Credenciais:');
  console.log('   Admin:   admin@passeiosdamantiqueira.com.br / Admin@2024');
  console.log('   Guias:   yohan@mantiqueira.com, ana@mantiqueira.com, carlos@mantiqueira.com / guia123');
  console.log('   Cliente: maria@cliente.com ... pedro@cliente.com / cliente123');
}

main()
  .catch(e => { console.error('❌ Erro no seed:', e); process.exit(1); })
  .finally(() => prisma.$disconnect());
