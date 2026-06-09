// backend/prisma/seed-blog.js
const { PrismaClient } = require('@prisma/client');
const prisma = new PrismaClient();

async function main() {
  console.log('🌱 Populando blog...\n');

  // ── CATEGORIAS ───────────────────────────────────────────────────────────────
  const [trilhas, gastronomia, cultura, dicas, aventura] = await Promise.all([
    prisma.categoriaBlog.upsert({ where: { slug: 'trilhas' },    update: {}, create: { nome: 'Trilhas e Caminhadas', slug: 'trilhas',    cor: '#2D6A4F', icone: 'fas fa-hiking' } }),
    prisma.categoriaBlog.upsert({ where: { slug: 'gastronomia' },update: {}, create: { nome: 'Gastronomia Local',    slug: 'gastronomia',cor: '#C49A6C', icone: 'fas fa-utensils' } }),
    prisma.categoriaBlog.upsert({ where: { slug: 'cultura' },    update: {}, create: { nome: 'Cultura e História',   slug: 'cultura',    cor: '#5B4FCF', icone: 'fas fa-landmark' } }),
    prisma.categoriaBlog.upsert({ where: { slug: 'dicas' },      update: {}, create: { nome: 'Dicas de Viagem',      slug: 'dicas',      cor: '#1877F2', icone: 'fas fa-lightbulb' } }),
    prisma.categoriaBlog.upsert({ where: { slug: 'aventura' },   update: {}, create: { nome: 'Aventura na Serra',    slug: 'aventura',   cor: '#E63946', icone: 'fas fa-mountain' } }),
  ]);
  console.log('✓ 5 categorias de blog\n--- Posts ---');

  // ── 10 POSTS ─────────────────────────────────────────────────────────────────
  const posts = [
    // 1
    {
      titulo: 'Guia Completo: Trilha da Pedra do Baú para Iniciantes e Experientes',
      slug: 'guia-trilha-pedra-bau',
      resumo: 'A Pedra do Baú é um dos cartões postais da Mantiqueira. Saiba como se preparar, o que esperar e dicas essenciais para uma aventura segura.',
      conteudo: `<p>A Pedra do Baú é um dos símbolos mais emblemáticos da Serra da Mantiqueira, localizada em São Bento do Sapucaí, a cerca de 60 km de Campos do Jordão. Com seus 1.950 metros de altitude, oferece uma das vistas mais espetaculares de toda a região serrana.</p>

<h2>Sobre a Trilha</h2>
<p>A trilha tem aproximadamente 5 km (ida) e é classificada como <strong>moderada a difícil</strong>. O percurso leva em média 3 horas para subida e 2 horas para descida, com desnível de cerca de 600 metros.</p>

<h2>O Que Levar</h2>
<ul>
  <li>Água (mínimo 1,5 litro por pessoa)</li>
  <li>Lanche energético (frutas, barras de cereal)</li>
  <li>Protetor solar e boné</li>
  <li>Calçado com boa tração</li>
  <li>Roupas em camadas (o cume é mais frio)</li>
  <li>Repelente de insetos</li>
</ul>

<h2>Melhor Época para Visitar</h2>
<p>A melhor época é entre <strong>abril e setembro</strong>, durante o período de estiagem. No verão, o risco de chuvas e névoa é maior.</p>

<blockquote>"O cume da Pedra do Baú é uma das experiências mais gratificantes que você pode ter na Mantiqueira. A vista compensa cada passo do esforço."</blockquote>

<h2>Dicas de Segurança</h2>
<p>Nunca suba com tempo nublado ou após chuvas recentes. As rochas ficam escorregadias e perigosas. Sempre informe alguém sobre seus planos. Contrate um guia local se for sua primeira vez.</p>`,
      imagem_destaque: 'assets/images/ImagenPasseioTrilhaPedraDoBau.jpeg',
      imagem_alt: 'Vista da Pedra do Baú, monolito rochoso na Serra da Mantiqueira',
      autor_nome: 'Yohan Montanhista',
      autor_bio: 'Guia certificado com mais de 10 anos explorando trilhas da Serra da Mantiqueira.',
      categoria_id: trilhas.id,
      tags: JSON.stringify(['Mantiqueira', 'Trilhas', 'Aventura', 'Pedra do Baú', 'São Bento do Sapucaí']),
      status: 'publicado', tempo_leitura: 8,
      seo_title: 'Trilha da Pedra do Baú: Guia Completo 2026 | Passeios da Mantiqueira',
      seo_descricao: 'Tudo sobre a trilha da Pedra do Baú: dificuldade, o que levar, como chegar e melhores épocas.',
      publicado_em: new Date('2025-05-28'),
    },
    // 2
    {
      titulo: 'Sabores da Montanha: Tour Gastronômico Inesquecível por Campos do Jordão',
      slug: 'tour-gastronomico-campos-do-jordao',
      resumo: 'Descubra os restaurantes, chocolaterias e empórios que fazem de Campos do Jordão um paraíso gastronômico. Roteiro com os melhores pontos.',
      conteudo: `<p>Campos do Jordão não é apenas um destino para amantes da natureza — é também um paraíso gastronômico. A cidade abriga alguns dos melhores restaurantes e chocolaterias do estado de São Paulo.</p>

<h2>O Café da Manhã Perfeito</h2>
<p>Comece o dia com um café colonial completo: pães artesanais, queijos mineiros, geleias caseiras, frios, ovos caipiras e o famoso leite quente da região. Uma experiência que aquece a alma nas manhãs frias da serra.</p>

<h2>Chocolaterias que Vale a Visita</h2>
<p>Campos do Jordão é conhecida como a "capital do chocolate" do Brasil. As principais chocolaterias estão concentradas no Capivari. Experimente as trufas artesanais e o chocolate quente cremoso.</p>

<h2>Restaurantes Imperdíveis</h2>
<p>Para um jantar especial, as opções variam de fondue a pratos contemporâneos com ingredientes da serra. Não deixe de experimentar a truta, cultivada nas águas cristalinas da região.</p>

<blockquote>"Comer em Campos do Jordão é uma extensão da experiência sensorial da serra — cada prato conta a história da montanha."</blockquote>`,
      imagem_destaque: 'assets/images/ImagemTourGastronomico.jpg',
      imagem_alt: 'Mesa de gastronomia serrana com queijos, doces e chocolates artesanais',
      autor_nome: 'Ana Gourmet',
      autor_bio: 'Especialista em gastronomia local e guia de roteiros culinários na Serra da Mantiqueira.',
      categoria_id: gastronomia.id,
      tags: JSON.stringify(['Campos do Jordão', 'Gastronomia', 'Restaurantes', 'Chocolate', 'Turismo']),
      status: 'publicado', tempo_leitura: 6,
      seo_title: 'Tour Gastronômico em Campos do Jordão: Melhores Restaurantes e Chocolaterias',
      seo_descricao: 'Guia completo da gastronomia de Campos do Jordão: chocolaterias, fondue, truta e café colonial da serra.',
      publicado_em: new Date('2025-05-22'),
    },
    // 3
    {
      titulo: 'Viajando no Tempo: A História Contada pelo Passeio de Trem na Serra',
      slug: 'historia-passeio-trem-serra',
      resumo: 'Embarque numa jornada nostálgica pela antiga ferrovia que serpenteia a Mantiqueira. Conheça a história, as paisagens e o charme do trem.',
      conteudo: `<p>Um dos passeios mais emblemáticos de Campos do Jordão, o trem da Serra da Mantiqueira conecta o visitante não apenas a paisagens deslumbrantes, mas a toda a história da região.</p>

<h2>A História da Ferrovia</h2>
<p>A Estrada de Ferro Campos do Jordão foi construída entre 1914 e 1924, com o objetivo inicial de transportar madeira e servir ao incipiente turismo. Ao longo do século, tornou-se um ícone da cidade.</p>

<h2>O Percurso Atual</h2>
<p>Hoje, o trem opera nos fins de semana e feriados, percorrendo cerca de 9 km entre as estações de Campos do Jordão e Capivari. A viagem dura aproximadamente 40 minutos em cada sentido.</p>

<h2>Dicas Práticas</h2>
<ul>
  <li>Compre os ingressos com antecedência, especialmente em julho</li>
  <li>Chegue 30 minutos antes da partida</li>
  <li>Leve agasalho — os vagões antigos são mais frios</li>
  <li>Sente-se do lado esquerdo (sentido Capivari) para as melhores vistas</li>
</ul>`,
      imagem_destaque: 'assets/images/ImagemPasseioTremPasseiosDaSerra.jpg',
      imagem_alt: 'Trem histórico percorrendo a serra entre Campos do Jordão e Capivari',
      autor_nome: 'Carlos Historiador',
      autor_bio: 'Historiador e guia especializado em patrimônio histórico da Serra da Mantiqueira.',
      categoria_id: cultura.id,
      tags: JSON.stringify(['Passeio de Trem', 'História', 'Cultura', 'Campos do Jordão', 'Ferrovia']),
      status: 'publicado', tempo_leitura: 5,
      seo_title: 'Passeio de Trem em Campos do Jordão: História e Dicas Completas',
      seo_descricao: 'Tudo sobre o trem histórico de Campos do Jordão: horários, ingressos, percurso e curiosidades.',
      publicado_em: new Date('2025-05-15'),
    },
    // 4
    {
      titulo: '5 Dicas Essenciais para Sua Primeira Viagem à Serra da Mantiqueira',
      slug: 'dicas-viagem-mantiqueira',
      resumo: 'Planejando sua aventura na serra? Confira dicas sobre o que levar, melhor época, como se locomover e muito mais.',
      conteudo: `<p>A Serra da Mantiqueira é um destino que surpreende qualquer viajante — independentemente da estação do ano. Mas, como todo destino de montanha, requer planejamento cuidadoso.</p>

<h2>1. Escolha a Época Certa para Você</h2>
<p>O <strong>inverno (junho a agosto)</strong> é ideal para curtir o frio e o festival de inverno de Campos do Jordão. O <strong>verão</strong>, apesar das chuvas, é perfeito para ver a natureza exuberante. A primavera traz flores e temperaturas amenas.</p>

<h2>2. Planeje sua Hospedagem com Antecedência</h2>
<p>Reserve com pelo menos 2 meses de antecedência para feriados e julho. Pousadas nas montanhas se esgotam rapidamente.</p>

<h2>3. Vista-se em Camadas</h2>
<p>O clima da serra muda rapidamente. Camiseta, moletom e jaqueta impermeável — a regra de ouro. À noite, pode ser necessário um casaco mais pesado mesmo no verão.</p>

<h2>4. Contrate um Guia Local para Trilhas</h2>
<p>Para as trilhas mais desafiadoras, um guia local é <strong>fortemente recomendado</strong>. Eles conhecem as rotas, as condições do tempo e transformam a experiência.</p>

<h2>5. Experimente a Culinária Local</h2>
<p>Não vá embora sem provar: café colonial, truta fresca, fondue de queijo e chocolate artesanal. A gastronomia da serra é parte fundamental da experiência.</p>

<blockquote>"A melhor viagem à serra é aquela onde você desacelera, respira fundo e deixa a montanha contar suas histórias."</blockquote>`,
      imagem_destaque: 'assets/images/BannerPasseiosDaMantiqueira.jpg',
      imagem_alt: 'Paisagem da Serra da Mantiqueira com montanhas e vegetação de Mata Atlântica',
      autor_nome: 'Mariana Viajante',
      autor_bio: 'Viajante apaixonada e criadora de conteúdo sobre ecoturismo na Serra da Mantiqueira.',
      categoria_id: dicas.id,
      tags: JSON.stringify(['Dicas', 'Planejamento', 'Mantiqueira', 'Primeira Viagem', 'Turismo']),
      status: 'publicado', tempo_leitura: 5,
      seo_title: '5 Dicas para sua Primeira Viagem à Serra da Mantiqueira | Guia Completo',
      seo_descricao: 'Tudo o que você precisa saber antes de visitar a Mantiqueira: épocas, hospedagem, trilhas e gastronomia.',
      publicado_em: new Date('2025-05-10'),
    },
    // 5
    {
      titulo: 'Cachoeiras Escondidas: As 7 Quedas Secretas da Mantiqueira',
      slug: 'cachoeiras-escondidas-mantiqueira',
      resumo: 'Descubra sete cachoeiras pouco conhecidas da Serra da Mantiqueira que vão tirar seu fôlego. Acesso e o que esperar em cada uma.',
      conteudo: `<p>A Serra da Mantiqueira esconde, entre suas dobras de granito e Mata Atlântica, dezenas de cachoeiras de tirar o fôlego. Algumas permanecem verdadeiras jóias ocultas, conhecidas apenas pelos moradores locais.</p>

<h2>1. Cachoeira do Beija-Flor</h2>
<p>Com uma queda de 40 metros cercada por bromélias e orquídeas silvestres, é um espetáculo da biodiversidade serrana. O acesso envolve uma caminhada de 2 horas por trilha sinalizada em Monte Verde.</p>

<h2>2. Véu de Noiva de Camanducaia</h2>
<p>Uma queda delicada que forma uma névoa de gotículas na base. O contraste entre a rocha escura e a água branca cria uma composição fotográfica perfeita, especialmente ao entardecer.</p>

<h2>3. Salto das Andorinhas</h2>
<p>Nomeada pela presença de andorinhas-do-campo que nidificam nas fendas da rocha. Esta cachoeira de 25 metros está em propriedade privada com acesso controlado. Recomende visitar com guia local.</p>

<h2>Dicas Gerais para Visitar Cachoeiras</h2>
<ul>
  <li>Evite visitas após chuvas intensas</li>
  <li>Nunca vá sozinho a cachoeiras remotas</li>
  <li>Leve protetor solar biodegradável</li>
  <li>Sapatos com boa tração para terreno molhado</li>
</ul>`,
      imagem_destaque: 'assets/images/ImagemTrilha1.jpeg',
      imagem_alt: 'Cachoeira entre pedras e vegetação nativa da Serra da Mantiqueira',
      autor_nome: 'Yohan Montanhista',
      autor_bio: 'Guia certificado com mais de 10 anos explorando trilhas da Serra da Mantiqueira.',
      categoria_id: aventura.id,
      tags: JSON.stringify(['Cachoeiras', 'Aventura', 'Mantiqueira', 'Ecoturismo', 'Trilhas']),
      status: 'publicado', tempo_leitura: 7,
      seo_title: '7 Cachoeiras Secretas da Serra da Mantiqueira: Guia Completo',
      seo_descricao: 'Descubra as cachoeiras escondidas da Mantiqueira: como chegar, melhor época e dicas de segurança.',
      publicado_em: new Date('2025-04-28'),
    },
    // 6
    {
      titulo: 'Monte Verde: O Charme da Vila Europeia Escondida na Mantiqueira',
      slug: 'monte-verde-vila-europeia-mantiqueira',
      resumo: 'Monte Verde é um destino que encanta pela arquitetura de chalés, clima europeu e natureza preservada. Saiba o que fazer nessa vila única.',
      conteudo: `<p>Encravada na Serra da Mantiqueira a 1.450 metros de altitude, Monte Verde é uma das vilas mais charmosas do Brasil. Com sua arquitetura inspirada nos chalés europeus, ruas de pedra e neblina constante, o vilarejo parece transportar o visitante para a Suíça ou Áustria.</p>

<h2>Principais Atrações</h2>
<p>A <strong>Rua Coronel José Justino</strong>, a principal rua comercial, concentra lojas de artesanato, chocolaterias, empórios e restaurantes. Um passeio a pé por ela já vale a viagem.</p>

<h2>Pico do Selado</h2>
<p>Para os mais aventureiros, o Pico do Selado oferece uma vista de 360° de toda a região. A trilha tem cerca de 5 km (ida e volta) e dificuldade moderada. Leve agasalho — no cume sempre ventila.</p>

<h2>Artesanato Local</h2>
<p>Monte Verde é famosa pelos seus artesãos: patchwork, tricô, crochê e madeira trabalhada à mão. Os produtos de lã são especialmente apreciados nas estações frias.</p>

<blockquote>"Monte Verde tem a capacidade de fazer o tempo parar. Você chega pensando em ficar um dia e vai embora planejando a próxima visita."</blockquote>

<h2>Como Chegar</h2>
<p>Monte Verde fica no município de Camanducaia, MG, a cerca de 200 km de São Paulo. Acesso pela Rodovia Fernão Dias (BR-381) até Extrema, depois estrada municipal.</p>`,
      imagem_destaque: 'assets/images/ImagemTrilha2.jpeg',
      imagem_alt: 'Chalés europeus entre neblina e pinheiros em Monte Verde',
      autor_nome: 'Carlos Historiador',
      autor_bio: 'Historiador e guia especializado em patrimônio histórico e cultural da Serra da Mantiqueira.',
      categoria_id: cultura.id,
      tags: JSON.stringify(['Monte Verde', 'Cultura', 'Arquitetura', 'Camanducaia', 'Viagem']),
      status: 'publicado', tempo_leitura: 6,
      seo_title: 'Monte Verde MG: O Que Fazer, Como Chegar e Dicas de Viagem',
      seo_descricao: 'Guia completo de Monte Verde: atrações, chalés, trilhas, artesanato e tudo o que você precisa saber.',
      publicado_em: new Date('2025-04-15'),
    },
    // 7
    {
      titulo: 'Como Escolher um Guia de Turismo: 7 Perguntas que Você Deve Fazer',
      slug: 'como-escolher-guia-turismo-mantiqueira',
      resumo: 'Contratar o guia certo pode transformar sua experiência na serra. Veja as perguntas essenciais e o que observar antes de fechar.',
      conteudo: `<p>Um guia de turismo experiente e comprometido pode transformar completamente sua experiência na Serra da Mantiqueira. Mas como escolher o certo entre tantas opções? Aqui estão as perguntas que você deve fazer.</p>

<h2>1. O guia é credenciado no Cadastur?</h2>
<p>O Cadastur é o cadastro oficial de guias do Ministério do Turismo. Um guia cadastrado passou por formação específica e está habilitado legalmente para exercer a profissão. Sempre peça o número de registro.</p>

<h2>2. Qual é a experiência específica com a região?</h2>
<p>Conhecer as trilhas, a fauna, a flora e a história local faz toda a diferença. Um guia especializado sabe onde as flores desabrocham primeiro, qual trilha evitar após a chuva e onde ficam os mirantes secretos.</p>

<h2>3. O grupo é pequeno?</h2>
<p>Grupos menores (até 10 pessoas) permitem uma experiência mais personalizada e segura, especialmente em trilhas e passeios de aventura. Desconfie de grupos muito grandes.</p>

<h2>4. Qual é a política de cancelamento?</h2>
<p>Verifique as condições de cancelamento antes de reservar, especialmente em períodos de chuva. Um guia sério tem política clara e transparente.</p>

<h2>5. O seguro está incluso?</h2>
<p>Para trilhas e atividades de aventura, o seguro é obrigatório. Confirme que o passeio inclui seguro de responsabilidade civil e acidente pessoal.</p>

<h2>6. Quais são as avaliações de outros clientes?</h2>
<p>Leia as avaliações com atenção, especialmente as mais recentes. Guias de qualidade constroem reputação ao longo do tempo.</p>

<h2>7. O guia responde suas dúvidas com clareza?</h2>
<p>Um bom guia é acessível e comunicativo. Se as respostas forem vagas ou evasivas antes da contratação, provavelmente continuarão assim durante o passeio.</p>`,
      imagem_destaque: 'assets/images/BannerPasseiosDaMantiqueira.jpg',
      imagem_alt: 'Guia conduzindo grupo em trilha na Serra da Mantiqueira',
      autor_nome: 'Mariana Viajante',
      autor_bio: 'Viajante apaixonada e criadora de conteúdo sobre ecoturismo na Serra da Mantiqueira.',
      categoria_id: dicas.id,
      tags: JSON.stringify(['Dicas', 'Guia Turístico', 'Cadastur', 'Segurança', 'Planejamento']),
      status: 'publicado', tempo_leitura: 6,
      seo_title: 'Como Escolher um Guia de Turismo na Mantiqueira: 7 Perguntas Essenciais',
      seo_descricao: 'Aprenda a escolher o guia de turismo ideal para sua aventura na Serra da Mantiqueira com estas 7 perguntas.',
      publicado_em: new Date('2025-04-05'),
    },
    // 8
    {
      titulo: 'Pico dos Marins: A Grande Montanha nos Limites de SP e MG',
      slug: 'pico-dos-marins-montanha-sp-mg',
      resumo: 'Com 2.420 metros de altitude, o Pico dos Marins é uma das montanhas mais desafiadoras e belas da Mantiqueira. Guia completo para a ascensão.',
      conteudo: `<p>Com 2.420 metros de altitude, o Pico dos Marins é uma das montanhas mais imponentes da Serra da Mantiqueira, localizado nos limites dos estados de São Paulo e Minas Gerais, próximo à cidade de Piquete.</p>

<h2>A Trilha</h2>
<p>A trilha principal tem cerca de 8 km (ida) e é classificada como <strong>difícil</strong>. O desnível acumulado é de aproximadamente 1.200 metros — uma das ascensões mais desafiadoras da região. Reserve de 4 a 6 horas para subir e 3 a 4 horas para descer.</p>

<h2>Vista do Cume</h2>
<p>No cume, em dia claro, é possível enxergar o Oceano Atlântico, o Vale do Paraíba, Campos do Jordão e, em dias excepcionais, até o litoral sul de Minas. A experiência é única.</p>

<h2>Flora Típica</h2>
<p>Os campos de altitude do Pico dos Marins abrigam espécies raras como a sempre-viva, o capim-dourado e diversas orquídeas endêmicas. A diversidade botânica é impressionante.</p>

<h2>Quando Ir</h2>
<p>A melhor época é de <strong>abril a setembro</strong> (período seco). Evite os meses de verão, quando as chuvas e nevoeiros são intensos e frequentes.</p>

<h2>Equipamentos Essenciais</h2>
<ul>
  <li>Botas de trilha com sola antiderrapante</li>
  <li>Bastões de caminhada</li>
  <li>Mínimo 2 litros de água por pessoa</li>
  <li>Comida suficiente para o dia inteiro</li>
  <li>Casaco impermeável (o tempo muda rápido no cume)</li>
</ul>

<blockquote>"O Pico dos Marins não é para quem quer conforto — é para quem quer se sentir vivo de verdade."</blockquote>`,
      imagem_destaque: 'assets/images/ImagenPasseioTrilhaPedraDoBau.jpeg',
      imagem_alt: 'Cume do Pico dos Marins com vista panorâmica da Serra da Mantiqueira',
      autor_nome: 'Yohan Montanhista',
      autor_bio: 'Guia certificado com mais de 10 anos explorando trilhas da Serra da Mantiqueira.',
      categoria_id: aventura.id,
      tags: JSON.stringify(['Pico dos Marins', 'Montanhismo', 'Trilhas', 'Aventura', 'SP', 'MG']),
      status: 'publicado', tempo_leitura: 8,
      seo_title: 'Pico dos Marins: Guia Completo para Ascensão | Mantiqueira',
      seo_descricao: 'Guia completo do Pico dos Marins: trilha, dificuldade, equipamentos e melhores épocas para subir.',
      publicado_em: new Date('2025-03-20'),
    },
    // 9
    {
      titulo: 'O Fondue Perfeito: A Tradição Suíça que Conquistou a Serra Brasileira',
      slug: 'fondue-tradicao-suica-campos-do-jordao',
      resumo: 'O fondue virou sinônimo de Campos do Jordão. Conheça a história desse prato na cidade, os melhores lugares para experimentar e como fazer em casa.',
      conteudo: `<p>Nas noites frias da Serra da Mantiqueira, nada é mais reconfortante do que se reunir em torno de uma panela de fondue fumegante. Em Campos do Jordão, essa tradição suíça ganhou raízes profundas e se tornou parte da identidade gastronômica da cidade.</p>

<h2>A História do Fondue em Campos do Jordão</h2>
<p>O fondue chegou à cidade nos anos 1970, trazido pelos primeiros turistas europeus e pelos hoteleiros que buscavam uma experiência gastronômica à altura do clima alpino da serra. Em pouco tempo, tornou-se o prato mais pedido nos restaurantes da cidade.</p>

<h2>Tipos de Fondue que Você Vai Encontrar</h2>
<ul>
  <li><strong>Fondue de queijo:</strong> o clássico suíço, com queijos gruyère e emmental fundidos com vinho branco e kirsch</li>
  <li><strong>Fondue de carne:</strong> pedaços de filé mignon mergulhados em óleo quente, acompanhados de molhos variados</li>
  <li><strong>Fondue de chocolate:</strong> a versão sobremesa, com chocolate amargo ou ao leite e frutas para mergulhar</li>
</ul>

<h2>Onde Comer o Melhor Fondue da Cidade</h2>
<p>Os melhores restaurantes de fondue estão concentrados nos bairros de Capivari e Jaguaribe. A maioria trabalha com reservas, especialmente em julho e feriados de inverno.</p>

<blockquote>"Um bom fondue em Campos do Jordão não é apenas uma refeição — é um ritual de convivência."</blockquote>

<h2>Dicas para Aproveitar ao Máximo</h2>
<p>Reserve com antecedência. Opte por restaurantes que utilizam queijos locais. Peça um vinho branco da região para harmonizar. E, acima de tudo, aproveite sem pressa — o fondue não tem hora para terminar.</p>`,
      imagem_destaque: 'assets/images/ImagemTourGastronomico.jpg',
      imagem_alt: 'Panela de fondue de queijo com pão artesanal em restaurante serrano',
      autor_nome: 'Ana Gourmet',
      autor_bio: 'Especialista em gastronomia local e guia de roteiros culinários na Serra da Mantiqueira.',
      categoria_id: gastronomia.id,
      tags: JSON.stringify(['Fondue', 'Gastronomia', 'Campos do Jordão', 'Inverno', 'Restaurantes']),
      status: 'publicado', tempo_leitura: 6,
      seo_title: 'Fondue em Campos do Jordão: História, Tipos e Onde Comer | Guia 2026',
      seo_descricao: 'Tudo sobre o fondue em Campos do Jordão: história, onde comer o melhor da cidade e dicas para aproveitar.',
      publicado_em: new Date('2025-03-10'),
    },
    // 10
    {
      titulo: 'Birdwatching na Mantiqueira: 12 Pássaros Que Você Pode Avistar nas Trilhas',
      slug: 'birdwatching-passaros-mantiqueira',
      resumo: 'A Serra da Mantiqueira é um santuário de aves. Conheça 12 espécies fascinantes que habitam a região e dicas para observá-las com sucesso.',
      conteudo: `<p>A Serra da Mantiqueira abriga uma das maiores diversidades de aves do Brasil, com mais de 400 espécies catalogadas. Para os apreciadores de birdwatching, é um destino de classe mundial — e um dos mais acessíveis para quem está começando.</p>

<h2>Espécies que Você Pode Avistar</h2>

<h3>1. Beija-flor-de-veste-preta (Florisuga fusca)</h3>
<p>Uma das joias da Mata Atlântica de altitude. O macho tem plumagem azul-metálica com garganta verde e brilhante. Frequente em jardins e bordas de mata entre 1.000 e 1.800 metros.</p>

<h3>2. Tucano-de-bico-verde (Ramphastos dicolorus)</h3>
<p>Inconfundível pelo enorme bico colorido e pelo canto que ressoa pela mata. Frequente em florestas de araucária e mata ombrófila mista.</p>

<h3>3. Saíra-sete-cores (Tangara seledon)</h3>
<p>Uma das aves mais coloridas do Brasil. Com verde, azul, preto e laranja, é um verdadeiro espetáculo visual. Vive em grupos nas bordas de mata.</p>

<h3>4. Gavião-pato (Spizaetus melanoleucus)</h3>
<p>Uma das maiores aves de rapina da região, com 65 cm de envergadura. Costuma ser avistado planando sobre os vales entre as montanhas.</p>

<h3>5. Sanhaço-cinza (Thraupis sayaca)</h3>
<p>Uma das espécies mais comuns e amigáveis da serra. Frequenta quintais, praças e bordas de mata, facilitando a observação para iniciantes.</p>

<h2>Dicas para um Birdwatching Bem-sucedido</h2>
<ul>
  <li>Saia cedo (entre 6h e 9h) — as aves são mais ativas nas primeiras horas do dia</li>
  <li>Vista roupas discretas (verde, marrom, bege)</li>
  <li>Leve um binóculo de pelo menos 8×42</li>
  <li>Use um aplicativo de identificação (Merlin Bird ID é excelente)</li>
  <li>Faça silêncio e mova-se devagar</li>
</ul>

<blockquote>"Observar aves é um exercício de presença e paciência que transforma qualquer trilha em uma experiência meditativa."</blockquote>

<h2>Melhores Trilhas para Birdwatching</h2>
<p>As trilhas do Parque Estadual de Campos do Jordão e as bordas do Horto Florestal são excelentes pontos de partida. O guia local pode direcionar para locais específicos de acordo com a época do ano.</p>`,
      imagem_destaque: 'assets/images/ImagemTrilha1.jpeg',
      imagem_alt: 'Beija-flor pousado em flor nativa da Serra da Mantiqueira',
      autor_nome: 'Yohan Montanhista',
      autor_bio: 'Guia certificado com mais de 10 anos explorando trilhas e fauna da Serra da Mantiqueira.',
      categoria_id: trilhas.id,
      tags: JSON.stringify(['Birdwatching', 'Pássaros', 'Natureza', 'Trilhas', 'Ecoturismo', 'Mantiqueira']),
      status: 'publicado', tempo_leitura: 9,
      seo_title: 'Birdwatching na Serra da Mantiqueira: 12 Pássaros Para Avistar | Guia',
      seo_descricao: 'Descubra as melhores aves da Serra da Mantiqueira e dicas para um birdwatching bem-sucedido nas trilhas da região.',
      publicado_em: new Date('2025-02-25'),
    },
  ];

  let created = 0;
  for (const post of posts) {
    const exists = await prisma.postBlog.findUnique({ where: { slug: post.slug } });
    if (!exists) {
      await prisma.postBlog.create({ data: post });
      created++;
      console.log(`✓ Criado: "${post.titulo.substring(0, 55)}"`);
    } else {
      console.log(`↩ Já existe: "${post.slug}"`);
    }
  }

  console.log(`\n✅ Blog seed concluído: 5 categorias, ${created} posts novos criados.`);
}

main()
  .catch(e => { console.error('❌ Erro:', e); process.exit(1); })
  .finally(() => prisma.$disconnect());
