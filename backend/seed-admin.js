// backend/seed-admin.js — cria/atualiza usuário administrador
require('dotenv').config();
const { PrismaClient } = require('@prisma/client');
const bcrypt = require('bcrypt');

const prisma = new PrismaClient();

async function main() {
  const email = 'admin@passeiosdamantiqueira.com.br';
  const senha = 'Admin@2024';
  const senha_hash = await bcrypt.hash(senha, 10);

  const admin = await prisma.usuario.upsert({
    where:  { email },
    update: { tipo_de_usuario: 'admin', senha_hash },
    create: {
      nome_completo: 'Administrador',
      email,
      senha_hash,
      tipo_de_usuario: 'admin',
    },
  });

  console.log('✅ Admin criado/atualizado:');
  console.log('   Email:', admin.email);
  console.log('   Senha:', senha);
  console.log('   Tipo: ', admin.tipo_de_usuario);
}

main()
  .catch((e) => { console.error('❌ Erro:', e); process.exit(1); })
  .finally(() => prisma.$disconnect());
