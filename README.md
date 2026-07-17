# Passeios da Mantiqueira

**Marketplace de turismo que conecta viajantes a guias locais em Campos do Jordão e na Serra da Mantiqueira.**

🔗 [passeiosdamantiqueira.com.br](https://passeiosdamantiqueira.com.br)

![Node.js](https://img.shields.io/badge/Node.js-20-339933?logo=node.js&logoColor=white)
![Express](https://img.shields.io/badge/Express-5-000000?logo=express&logoColor=white)
![Prisma](https://img.shields.io/badge/Prisma-6-2D3748?logo=prisma&logoColor=white)
![PostgreSQL](https://img.shields.io/badge/PostgreSQL-14-4169E1?logo=postgresql&logoColor=white)
![Stripe](https://img.shields.io/badge/Stripe-Checkout-635BFF?logo=stripe&logoColor=white)

---

## Screenshots

<table>
  <tr>
    <td><img src="docs/screenshots/site-home.jpg" alt="Home — hero com busca de passeios" width="420"></td>
    <td><img src="docs/screenshots/site-pesquisa.jpg" alt="Explorar Passeios — listagem com filtros" width="420"></td>
  </tr>
  <tr>
    <td><img src="docs/screenshots/site-blog.jpg" alt="Blog — histórias e dicas da Mantiqueira" width="420"></td>
    <td><img src="docs/screenshots/site-sobre.jpg" alt="Página Sobre" width="420"></td>
  </tr>
</table>

<img src="docs/screenshots/site-home-mobile.jpg" alt="Home em mobile" width="220">

---

## Sobre o projeto

Quem visita a região de Campos do Jordão e a Serra da Mantiqueira geralmente descobre passeios por indicação boca a boca. Os guias locais, do outro lado, não tinham vitrine digital nem forma de cobrar online — dependiam de contato direto e pagamento em espécie.

Passeios da Mantiqueira é o marketplace que resolve isso: guias cadastram seus passeios, turistas pesquisam, filtram por categoria/dificuldade, reservam e pagam com cartão — tudo em um fluxo só.

## 🎯 O problema

- **Turistas** não tinham um lugar confiável para descobrir e reservar passeios com guias locais.
- **Guias** não tinham vitrine digital, sistema de agenda ou forma de receber pagamento online.
- Sem plataforma, não existia histórico de avaliações, prova social ou garantia de que o passeio combinado ia realmente acontecer.

## 💡 A solução

Um marketplace de dois lados construído do zero:

- **Para turistas**: busca por categoria, local e dificuldade; página de detalhe com fotos, avaliações e disponibilidade; checkout com Stripe; painel de reservas com código de check-in e cancelamento.
- **Para guias**: painel próprio com dashboard, calendário de disponibilidade/bloqueios, financeiro (repasses), gestão de passeios (criar/editar/ativar/desativar) e mensagens com os viajantes.
- **Confiança**: sistema de avaliações pós-passeio, verificação de documentos do guia, consentimento LGPD registrado por usuário e um histórico de alterações auditável.
- **Conteúdo**: blog integrado com categorias, pensado tanto para SEO quanto para inspirar quem ainda está decidindo o passeio.

A decisão consciente foi **validar o MVP em Node.js/Express antes de migrar para a arquitetura mais robusta** já mapeada (ASP.NET Core 9 + PostgreSQL/PostGIS + Next.js + Flutter) — pragmatismo em vez de arquitetura bonita sem uso real por trás.

## 🛠️ Stack

**Frontend**
- HTML/CSS/JS puro (sem framework/build step), com design system próprio: Playfair Display + Lora + Poppins, paleta forest/gold
- Server-Sent Events (SSE) para notificações em tempo real

**Backend**
- Node.js 20 + Express 5
- Prisma ORM 6 sobre **PostgreSQL** (migrado de SQLite)
- Autenticação JWT + Google OAuth (`google-auth-library`)
- `bcrypt` para senhas, fluxo de redefinição via OTP (6 dígitos)
- `multer` + `sharp` para upload/processamento de imagem, com pipeline pronto para Cloudflare R2 (`@aws-sdk/client-s3`)
- `stripe` para checkout e repasses aos guias
- `nodemailer` para e-mails transacionais (verificação, redefinição de senha, notificações)
- `pino` para logging estruturado

**Modelagem de dados** (24 modelos Prisma): usuários, dependentes, perfil de guia, documentos, disponibilidade, reservas e participantes, pagamentos, repasses, avaliações, favoritos, conversas/mensagens, notificações, custos operacionais, consentimento LGPD, histórico de alterações, bloqueios de calendário, blog e mais.

**Segurança & infra**
- Nginx como proxy reverso + HTTPS, com bloqueio explícito de `.env` e arquivos sensíveis
- Helmet (CSP completo) + `express-rate-limit` em rotas críticas (contato, upload)
- Headers de segurança (HSTS, X-Frame-Options, Referrer-Policy, Permissions-Policy)
- PM2 com log rotation para o processo do backend
- Monitoramento via endpoint `/api/health` + checagem por cron + alertas (ntfy.sh)

## 📈 Resultado & aprendizados

- MVP funcional em produção, com fluxo completo turista → reserva → pagamento → avaliação, e um painel de guia com gestão real de agenda e financeiro.
- Hardening de segurança de ponta a ponta depois de identificar que `backend/.env` estava acessível publicamente via Nginx — hoje bloqueado, com `JWT_SECRET` rotacionado e permissões de arquivo restritas.
- Migração de SQLite para PostgreSQL sem downtime perceptível, preparando o projeto para o próximo salto de escala.
- Principal aprendizado: **modelar os incentivos de um marketplace de dois lados é mais difícil do que modelar o schema** — comissão, disponibilidade e política de cancelamento definiram boa parte das decisões técnicas antes de qualquer linha de código.

## Rodando localmente

```bash
git clone https://github.com/ronaldoribeirosm/passeios-da-mantiqueira.git
cd passeios-da-mantiqueira/backend
npm install
cp .env.example .env   # preencha DATABASE_URL e JWT_SECRET (veja backend/.env.example)
npx prisma migrate deploy
npx prisma db seed     # opcional: popula dados de exemplo
node server.js
```

O frontend é estático — basta servir a raiz do repositório (ex.: `npx serve .`) ou abrir os arquivos `.html` diretamente apontando `API_BASE` para o backend local.

## Autor

**Ronaldo Ribeiro** — [GitHub](https://github.com/ronaldoribeirosm) · [LinkedIn](https://linkedin.com/in/ronaldo-ribeiro-2256a43a8)
