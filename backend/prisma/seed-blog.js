// backend/prisma/seed-blog.js
// Popula categorias e posts de exemplo no blog

const { PrismaClient } = require('@prisma/client');
const prisma = new PrismaClient();

async function main() {
  console.log('🌱 Populando blog...');

  // Categorias
  const categorias = await Promise.all([
    prisma.categoriaBlog.upsert({
      where: { slug: 'trilhas' },
      update: {},
      create: { nome: 'Trilhas e Caminhadas', slug: 'trilhas', cor: '#2D6A4F', icone: 'fas fa-hiking' },
    }),
    prisma.categoriaBlog.upsert({
      where: { slug: 'gastronomia' },
      update: {},
      create: { nome: 'Gastronomia Local', slug: 'gastronomia', cor: '#C49A6C', icone: 'fas fa-utensils' },
    }),
    prisma.categoriaBlog.upsert({
      where: { slug: 'cultura' },
      update: {},
      create: { nome: 'Cultura e História', slug: 'cultura', cor: '#5B4FCF', icone: 'fas fa-landmark' },
    }),
    prisma.categoriaBlog.upsert({
      where: { slug: 'dicas' },
      update: {},
      create: { nome: 'Dicas de Viagem', slug: 'dicas', cor: '#1877F2', icone: 'fas fa-lightbulb' },
    }),
    prisma.categoriaBlog.upsert({
      where: { slug: 'aventura' },
      update: {},
      create: { nome: 'Aventura na Serra', slug: 'aventura', cor: '#E63946', icone: 'fas fa-mountain' },
    }),
  ]);

  const [trilhas, gastronomia, cultura, dicas, aventura] = categorias;

  // Posts
  const posts = [
    {
      titulo: 'Guia Completo: Trilha da Pedra do Baú para Iniciantes e Experientes',
      slug: 'guia-trilha-pedra-bau',
      resumo: 'A Pedra do Baú é um dos cartões postais da Serra da Mantiqueira. Saiba como se preparar, o que esperar e dicas essenciais para uma aventura segura e inesquecível.',
      conteudo: `<p>A Pedra do Baú é um dos símbolos mais emblemáticos da Serra da Mantiqueira, localizada no município de São Bento do Sapucaí, a cerca de 60 km de Campos do Jordão. Com seus 1950 metros de altitude, oferece uma das vistas mais espetaculares de toda a região serrana.</p>

<h2>Sobre a Trilha</h2>
<p>A trilha para a Pedra do Baú tem aproximadamente 5 km de extensão (ida) e é classificada como de dificuldade <strong>moderada a difícil</strong>. O percurso leva em média 3 horas para subida e 2 horas para descida, com desnível de cerca de 600 metros.</p>

<h2>Como Chegar</h2>
<p>A trilha começa na Fazenda Baú, de acesso pago. De Campos do Jordão, siga pela Rodovia SP-123 em direção a São José dos Alpes, depois SP-050 até São Bento do Sapucaí. Há placas indicativas no caminho.</p>

<h2>O Que Levar</h2>
<ul>
<li>Água (mínimo 1,5 litro por pessoa)</li>
<li>Lanche energético (frutas, barras de cereal)</li>
<li>Protetor solar e boné</li>
<li>Calçado com boa tração</li>
<li>Roupas em camadas</li>
<li>Repelente de insetos</li>
</ul>

<h2>Melhor Época para Visitar</h2>
<p>A melhor época é entre <strong>abril e setembro</strong>, durante o período de estiagem. Nos meses de verão, o risco de chuvas e névoa é maior, tornando a trilha mais perigosa.</p>

<blockquote>
"O cume da Pedra do Baú é uma das experiências mais gratificantes que você pode ter na Mantiqueira. A vista compensa cada passo do esforço."
</blockquote>

<h2>Dicas de Segurança</h2>
<p>Nunca suba a Pedra do Baú com tempo nublado ou após chuvas recentes. As rochas ficam escorregadias e perigosas. Sempre informe alguém sobre seus planos e horário previsto de retorno. Contrate um guia local se for sua primeira vez.</p>`,
      imagem_destaque: 'assets/images/ImagenPasseioTrilhaPedraDoBau.jpeg',
      imagem_alt: 'Vista da Pedra do Baú, um monolito rochoso na Serra da Mantiqueira',
      autor_nome: 'Yohan Montanhista',
      autor_bio: 'Guia certificado com mais de 10 anos explorando as trilhas da Serra da Mantiqueira.',
      categoria_id: trilhas.id,
      tags: JSON.stringify(['Mantiqueira', 'Trilhas', 'Aventura', 'Pedra do Baú', 'São Bento do Sapucaí']),
      status: 'publicado',
      tempo_leitura: 8,
      seo_title: 'Trilha da Pedra do Baú: Guia Completo 2025 | Passeios da Mantiqueira',
      seo_descricao: 'Tudo o que você precisa saber para fazer a trilha da Pedra do Baú com segurança: dificuldade, o que levar, como chegar e melhores épocas.',
      publicado_em: new Date('2025-05-28'),
    },
    {
      titulo: 'Sabores da Montanha: Um Tour Gastronômico Inesquecível por Campos do Jordão',
      slug: 'tour-gastronomico-campos-do-jordao',
      resumo: 'Descubra os restaurantes, chocolaterias e empórios que fazem de Campos do Jordão um destino delicioso. Roteiro com os melhores pontos para degustar a gastronomia serrana.',
      conteudo: `<p>Campos do Jordão não é apenas um destino para os amantes da natureza — é também um paraíso gastronômico. A cidade abriga alguns dos melhores restaurantes e chocolaterias do estado de São Paulo, com uma culinária que celebra os ingredientes frescos da montanha e as tradições locais.</p>

<h2>O Café da Manhã Perfeito</h2>
<p>Comece o dia com um café colonial completo. A maioria dos hotéis e pousadas oferece mesas repletas de pães artesanais, queijos mineiros, geleias caseiras, frios, ovos caipiras e claro, o famoso leite quente da região. Uma experiência que aquece a alma nas manhãs frias da serra.</p>

<h2>Chocolaterias que Vale a Visita</h2>
<p>Campos do Jordão é conhecida como a "capital do chocolate" do Brasil. As principais chocolaterias estão concentradas no Capivari, o bairro turístico da cidade. Experimente os trufas artesanais, o chocolate quente cremoso e os bombons com ingredientes locais como jabuticaba e maracujá-do-mato.</p>

<h2>Restaurantes Imperdíveis</h2>
<p>Para um jantar especial, as opções variam de fondue (perfeito para as noites frias) a pratos contemporâneos com ingredientes da serra. Não deixe de experimentar a truta, peixe cultivado nas águas cristalinas da região, preparada de diversas formas pelos chefs locais.</p>

<blockquote>
"Comer em Campos do Jordão é uma extensão da experiência sensorial da serra — cada prato conta a história da montanha."
</blockquote>

<h2>Mercado Municipal e Empórios</h2>
<p>Para levar lembranças, explore o Mercado Municipal e os empórios locais. Queijos, geleias, licores de frutas silvestres, mel de abelha nativa e doces artesanais são os souvenirs perfeitos para presentear amigos e família.</p>`,
      imagem_destaque: 'assets/images/ImagemTourGastronomico.jpg',
      imagem_alt: 'Mesa de gastronomia serrana com queijos, doces e chocolates artesanais',
      autor_nome: 'Ana Gourmet',
      autor_bio: 'Jornalista gastronômica e apaixonada pela culinária da Serra da Mantiqueira.',
      categoria_id: gastronomia.id,
      tags: JSON.stringify(['Campos do Jordão', 'Gastronomia', 'Restaurantes', 'Chocolate', 'Turismo']),
      status: 'publicado',
      tempo_leitura: 6,
      seo_title: 'Tour Gastronômico em Campos do Jordão: Melhores Restaurantes e Chocolaterias',
      seo_descricao: 'Guia completo da gastronomia de Campos do Jordão: chocolaterias, restaurantes de fondue, truta e café colonial da serra.',
      publicado_em: new Date('2025-05-22'),
    },
    {
      titulo: 'Viajando no Tempo: A História Contada pelo Passeio de Trem na Serra',
      slug: 'historia-passeio-trem-serra',
      resumo: 'Embarque numa jornada nostálgica pela antiga ferrovia que serpenteia a Mantiqueira. Conheça a história, as paisagens e o charme do tradicional passeio de trem.',
      conteudo: `<p>Um dos passeios mais emblemáticos de Campos do Jordão, o trem da Serra da Mantiqueira conecta o visitante não apenas a paisagens deslumbrantes, mas a toda a história da região. Inaugurada no início do século XX, a ferrovia foi fundamental para o desenvolvimento do turismo e da economia local.</p>

<h2>A História da Ferrovia</h2>
<p>A Estrada de Ferro Campos do Jordão foi construída entre 1914 e 1924, com o objetivo inicial de transportar madeira e servir ao incipiente turismo. Ao longo do século, tornou-se um ícone, transportando presidentes, artistas e milhares de turistas que chegavam para respirar o ar puro da serra.</p>

<h2>O Percurso Atual</h2>
<p>Hoje, o trem opera nos fins de semana e feriados, percorrendo um trecho de cerca de 9 km entre as estações de Campos do Jordão e Capivari. A viagem dura aproximadamente 40 minutos em cada sentido, com vistas deslumbrantes das montanhas, vales e da vegetação da Mata Atlântica de altitude.</p>

<h2>Dicas Práticas</h2>
<ul>
<li>Compre os ingressos com antecedência, especialmente em alta temporada (julho e janeiro)</li>
<li>Chegue 30 minutos antes da partida para garantir bons lugares</li>
<li>Leve agasalho — é mais frio dentro dos vagões antigos</li>
<li>Sente-se do lado esquerdo (sentido Capivari) para as melhores vistas</li>
</ul>

<h2>Curiosidades Históricas</h2>
<p>A locomotiva a vapor original, conhecida carinhosamente como "Mariazinha", é exibida na estação. Os vagões de madeira restaurados reproduzem fielmente o estilo dos anos 1920, tornando cada viagem uma verdadeira viagem no tempo.</p>`,
      imagem_destaque: 'assets/images/ImagemPasseioTremPasseiosDaSerra.jpg',
      imagem_alt: 'Trem histórico percorrendo a serra entre Campos do Jordão e Capivari',
      autor_nome: 'Carlos Historiador',
      autor_bio: 'Historiador e guia especializado em patrimônio histórico da Serra da Mantiqueira.',
      categoria_id: cultura.id,
      tags: JSON.stringify(['Passeio de Trem', 'História', 'Cultura', 'Campos do Jordão', 'Ferrovia']),
      status: 'publicado',
      tempo_leitura: 5,
      seo_title: 'Passeio de Trem em Campos do Jordão: História e Dicas Completas',
      seo_descricao: 'Tudo sobre o passeio de trem histórico de Campos do Jordão: horários, ingressos, percurso e curiosidades da ferrovia da serra.',
      publicado_em: new Date('2025-05-15'),
    },
    {
      titulo: '5 Dicas Essenciais para Sua Primeira Viagem à Serra da Mantiqueira',
      slug: 'dicas-viagem-mantiqueira',
      resumo: 'Planejando sua aventura na serra? Confira nossas dicas sobre o que levar na mala, melhor época para visitar, como se locomover e muito mais para aproveitar ao máximo.',
      conteudo: `<p>A Serra da Mantiqueira é um destino que surpreende qualquer viajante — independentemente da estação do ano. Mas, como todo destino de montanha, requer um planejamento cuidadoso para garantir que sua experiência seja confortável, segura e inesquecível. Confira nossas 5 dicas essenciais.</p>

<h2>1. Escolha a Época Certa para Você</h2>
<p>Cada estação do ano tem seu charme único na Mantiqueira. O <strong>inverno (junho a agosto)</strong> é ideal para curtir o frio intenso, o chocolate quente e o festival de inverno de Campos do Jordão. O <strong>verão (dezembro a março)</strong>, apesar das chuvas, é perfeito para ver a natureza exuberante e verde. A primavera traz flores e temperaturas amenas.</p>

<h2>2. Planeje sua Hospedagem com Antecedência</h2>
<p>Campos do Jordão e São Bento do Sapucaí são destinos muito procurados em feriados e julho. Reserve sua hospedagem com pelo menos 2 meses de antecedência para as melhores opções. Pousadas charmosas nas montanhas costumam se esgotar rapidamente.</p>

<h2>3. Vista-se em Camadas</h2>
<p>O clima da serra muda rapidamente. A regra de ouro é vestir-se em camadas: camiseta, moletom e jaqueta impermeável. Isso permite ajustar conforme a temperatura varia ao longo do dia. À noite, pode ser necessário um casaco mais pesado mesmo no verão.</p>

<h2>4. Contrate um Guia Local para Trilhas</h2>
<p>A Serra da Mantiqueira tem centenas de trilhas de diferentes níveis de dificuldade. Para as mais desafiadoras (como a Pedra do Baú ou o Pico dos Marins), contratar um guia local é <strong>fortemente recomendado</strong>. Os guias conhecem as rotas, as condições do tempo e podem transformar a experiência.</p>

<h2>5. Experimente a Culinária Local</h2>
<p>Não vá embora sem provar: café colonial, truta fresca, fondue de queijo, chocolate artesanal e, se tiver sorte, o autêntico arroz com feijão serrano preparado pelas vovós locais. A gastronomia da serra é parte fundamental da experiência.</p>

<blockquote>
"A melhor viagem à serra é aquela onde você desacelera, respira fundo e deixa a montanha contar suas histórias."
</blockquote>`,
      imagem_destaque: 'assets/images/BannerPasseiosDaMantiqueira.jpg',
      imagem_alt: 'Paisagem da Serra da Mantiqueira com montanhas e vegetação de Mata Atlântica',
      autor_nome: 'Mariana Viajante',
      autor_bio: 'Viajante apaixonada e criadora de conteúdo sobre ecoturismo na Serra da Mantiqueira.',
      categoria_id: dicas.id,
      tags: JSON.stringify(['Dicas', 'Planejamento', 'Mantiqueira', 'Primeira Viagem', 'Turismo']),
      status: 'publicado',
      tempo_leitura: 5,
      seo_title: '5 Dicas para sua Primeira Viagem à Serra da Mantiqueira | Guia Completo',
      seo_descricao: 'Tudo o que você precisa saber antes de visitar a Serra da Mantiqueira: melhores épocas, o que levar, hospedagem, trilhas e gastronomia.',
      publicado_em: new Date('2025-05-10'),
    },
    {
      titulo: 'Cachoeiras Escondidas: As 7 Quedas Secretas da Mantiqueira',
      slug: 'cachoeiras-escondidas-mantiqueira',
      resumo: 'Descubra sete cachoeiras pouco conhecidas da Serra da Mantiqueira que vão tirar seu fôlego. Acesso, melhores épocas e o que esperar em cada uma delas.',
      conteudo: `<p>A Serra da Mantiqueira esconde, entre suas dobras de granito e Mata Atlântica exuberante, dezenas de cachoeiras de tirar o fôlego. Enquanto algumas já entraram no roteiro turístico convencional, outras permanecem verdadeiras jóias ocultas, conhecidas apenas pelos moradores locais e pelos aventureiros mais dedicados.</p>

<h2>1. Cachoeira do Beija-Flor</h2>
<p>Com uma queda d'água de 40 metros cercada por bromélias e orquídeas silvestres, a Cachoeira do Beija-Flor é um espetáculo da biodiversidade serrana. O acesso envolve uma caminhada de 2 horas por trilha sinalizada na região de Monte Verde.</p>

<h2>2. Véu de Noiva de Camanducaia</h2>
<p>Uma queda delicada e elegante que forma uma névoa de gotículas na base. O contraste entre a rocha escura e a água branca cria uma composição fotográfica perfeita, especialmente ao entardecer quando a luz dourada atravessa a mata.</p>

<h2>3. Salto das Andorinhas</h2>
<p>Nomeada pela presença de andorinhas-do-campo que nidificam nas fendas da rocha, esta cachoeira de 25 metros está em propriedade privada com acesso controlado. Recomendamos visitar com guia local para garantir autorização.</p>

<h2>Dicas Gerais para Visitar Cachoeiras</h2>
<ul>
<li>Evite visitas após chuvas intensas — a correnteza pode ser perigosa</li>
<li>Nunca vá sozinho a cachoeiras remotas</li>
<li>Leve protetor solar biodegradável para não contaminar a água</li>
<li>Sacos plásticos para levar seu lixo de volta</li>
<li>Roupa que seque rápido e calçado apropriado para terreno molhado</li>
</ul>`,
      imagem_destaque: 'assets/images/ImagemTrilha1.jpeg',
      imagem_alt: 'Cachoeira entre pedras e vegetação nativa da Serra da Mantiqueira',
      autor_nome: 'Yohan Montanhista',
      autor_bio: 'Guia certificado com mais de 10 anos explorando as trilhas da Serra da Mantiqueira.',
      categoria_id: aventura.id,
      tags: JSON.stringify(['Cachoeiras', 'Aventura', 'Mantiqueira', 'Ecoturismo', 'Trilhas']),
      status: 'publicado',
      tempo_leitura: 7,
      seo_title: '7 Cachoeiras Secretas da Serra da Mantiqueira: Guia Completo',
      seo_descricao: 'Descubra as cachoeiras escondidas da Serra da Mantiqueira: como chegar, melhor época para visitar e dicas de segurança.',
      publicado_em: new Date('2025-04-28'),
    },
  ];

  let created = 0;
  for (const post of posts) {
    const exists = await prisma.postBlog.findUnique({ where: { slug: post.slug } });
    if (!exists) {
      await prisma.postBlog.create({ data: post });
      created++;
      console.log(`  ✓ Post criado: "${post.titulo.substring(0, 50)}..."`);
    } else {
      console.log(`  ↩ Post já existe: "${post.slug}"`);
    }
  }

  console.log(`\n✅ Blog seed concluído: ${categorias.length} categorias, ${created} posts novos criados.`);
}

main()
  .catch((e) => {
    console.error('Erro no seed do blog:', e);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
