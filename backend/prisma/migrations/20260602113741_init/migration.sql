-- CreateTable
CREATE TABLE "Usuario" (
    "id" INTEGER NOT NULL PRIMARY KEY AUTOINCREMENT,
    "nome_completo" TEXT NOT NULL,
    "email" TEXT NOT NULL,
    "senha_hash" TEXT NOT NULL,
    "telefone" TEXT,
    "cpf" TEXT,
    "data_nascimento" DATETIME,
    "avatar_url" TEXT,
    "bio" TEXT,
    "endereco_cep" TEXT,
    "endereco_logradouro" TEXT,
    "endereco_numero" TEXT,
    "endereco_complemento" TEXT,
    "endereco_bairro" TEXT,
    "endereco_cidade" TEXT,
    "endereco_estado" TEXT,
    "tipo_de_usuario" TEXT NOT NULL DEFAULT 'cliente',
    "preferencias_notificacao" JSONB,
    "email_verificado_em" DATETIME,
    "criado_em" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "atualizado_em" DATETIME NOT NULL,
    "deleted_at" DATETIME
);

-- CreateTable
CREATE TABLE "Dependente" (
    "id" INTEGER NOT NULL PRIMARY KEY AUTOINCREMENT,
    "responsavel_usuario_id" INTEGER NOT NULL,
    "nome_completo" TEXT NOT NULL,
    "data_nascimento" DATETIME NOT NULL,
    "documento_identidade" TEXT,
    "observacoes_medicas" TEXT,
    "criado_em" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT "Dependente_responsavel_usuario_id_fkey" FOREIGN KEY ("responsavel_usuario_id") REFERENCES "Usuario" ("id") ON DELETE RESTRICT ON UPDATE CASCADE
);

-- CreateTable
CREATE TABLE "PerfilDeGuia" (
    "id" INTEGER NOT NULL PRIMARY KEY AUTOINCREMENT,
    "usuario_id" INTEGER NOT NULL,
    "nome_publico" TEXT NOT NULL,
    "tagline" TEXT,
    "bio_publica" TEXT,
    "numero_cadastur" TEXT,
    "status_verificacao" TEXT NOT NULL DEFAULT 'pendente',
    "criado_em" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "atualizado_em" DATETIME NOT NULL,
    CONSTRAINT "PerfilDeGuia_usuario_id_fkey" FOREIGN KEY ("usuario_id") REFERENCES "Usuario" ("id") ON DELETE RESTRICT ON UPDATE CASCADE
);

-- CreateTable
CREATE TABLE "Documento" (
    "id" INTEGER NOT NULL PRIMARY KEY AUTOINCREMENT,
    "perfil_de_guia_id" INTEGER NOT NULL,
    "tipo_documento" TEXT NOT NULL,
    "url_arquivo" TEXT NOT NULL,
    "status_verificacao" TEXT NOT NULL DEFAULT 'pendente',
    "observacoes_admin" TEXT,
    "criado_em" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "atualizado_em" DATETIME NOT NULL,
    CONSTRAINT "Documento_perfil_de_guia_id_fkey" FOREIGN KEY ("perfil_de_guia_id") REFERENCES "PerfilDeGuia" ("id") ON DELETE RESTRICT ON UPDATE CASCADE
);

-- CreateTable
CREATE TABLE "Categoria" (
    "id" INTEGER NOT NULL PRIMARY KEY AUTOINCREMENT,
    "nome" TEXT NOT NULL,
    "slug" TEXT NOT NULL,
    "icone" TEXT
);

-- CreateTable
CREATE TABLE "Tag" (
    "id" INTEGER NOT NULL PRIMARY KEY AUTOINCREMENT,
    "nome" TEXT NOT NULL,
    "slug" TEXT NOT NULL
);

-- CreateTable
CREATE TABLE "Passeio" (
    "id" INTEGER NOT NULL PRIMARY KEY AUTOINCREMENT,
    "guia_id" INTEGER NOT NULL,
    "categoria_id" INTEGER NOT NULL,
    "titulo" TEXT NOT NULL,
    "descricao_curta" TEXT NOT NULL,
    "descricao_longa" TEXT NOT NULL,
    "preco" DECIMAL NOT NULL,
    "duracao_horas" DECIMAL NOT NULL,
    "dificuldade" TEXT NOT NULL,
    "localizacao_geral" TEXT NOT NULL,
    "localizacao_detalhada" TEXT,
    "link_Maps" TEXT,
    "politica_cancelamento" TEXT NOT NULL,
    "status" TEXT NOT NULL DEFAULT 'rascunho',
    "itens_inclusos" JSONB,
    "requisitos" TEXT,
    "imagem_principal_url" TEXT,
    "galeria_imagens_urls" JSONB,
    "criado_em" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "atualizado_em" DATETIME NOT NULL,
    "deleted_at" DATETIME,
    CONSTRAINT "Passeio_guia_id_fkey" FOREIGN KEY ("guia_id") REFERENCES "PerfilDeGuia" ("id") ON DELETE RESTRICT ON UPDATE CASCADE,
    CONSTRAINT "Passeio_categoria_id_fkey" FOREIGN KEY ("categoria_id") REFERENCES "Categoria" ("id") ON DELETE RESTRICT ON UPDATE CASCADE
);

-- CreateTable
CREATE TABLE "PasseioTag" (
    "passeio_id" INTEGER NOT NULL,
    "tag_id" INTEGER NOT NULL,

    PRIMARY KEY ("passeio_id", "tag_id"),
    CONSTRAINT "PasseioTag_passeio_id_fkey" FOREIGN KEY ("passeio_id") REFERENCES "Passeio" ("id") ON DELETE RESTRICT ON UPDATE CASCADE,
    CONSTRAINT "PasseioTag_tag_id_fkey" FOREIGN KEY ("tag_id") REFERENCES "Tag" ("id") ON DELETE RESTRICT ON UPDATE CASCADE
);

-- CreateTable
CREATE TABLE "DataDisponivel" (
    "id" INTEGER NOT NULL PRIMARY KEY AUTOINCREMENT,
    "passeio_id" INTEGER NOT NULL,
    "data_hora_inicio" DATETIME NOT NULL,
    "vagas_maximas" INTEGER NOT NULL,
    "vagas_ocupadas" INTEGER NOT NULL DEFAULT 0,
    CONSTRAINT "DataDisponivel_passeio_id_fkey" FOREIGN KEY ("passeio_id") REFERENCES "Passeio" ("id") ON DELETE RESTRICT ON UPDATE CASCADE
);

-- CreateTable
CREATE TABLE "Reserva" (
    "id" INTEGER NOT NULL PRIMARY KEY AUTOINCREMENT,
    "codigo_reserva" TEXT NOT NULL,
    "usuario_id" INTEGER NOT NULL,
    "passeio_id" INTEGER NOT NULL,
    "data_disponivel_id" INTEGER NOT NULL,
    "valor_total" DECIMAL NOT NULL,
    "status_reserva" TEXT NOT NULL DEFAULT 'pendente_pagamento',
    "observacoes_cliente" TEXT,
    "data_reserva" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "atualizado_em" DATETIME NOT NULL,
    CONSTRAINT "Reserva_usuario_id_fkey" FOREIGN KEY ("usuario_id") REFERENCES "Usuario" ("id") ON DELETE RESTRICT ON UPDATE CASCADE,
    CONSTRAINT "Reserva_passeio_id_fkey" FOREIGN KEY ("passeio_id") REFERENCES "Passeio" ("id") ON DELETE RESTRICT ON UPDATE CASCADE,
    CONSTRAINT "Reserva_data_disponivel_id_fkey" FOREIGN KEY ("data_disponivel_id") REFERENCES "DataDisponivel" ("id") ON DELETE RESTRICT ON UPDATE CASCADE
);

-- CreateTable
CREATE TABLE "ReservaParticipante" (
    "id" INTEGER NOT NULL PRIMARY KEY AUTOINCREMENT,
    "reserva_id" INTEGER NOT NULL,
    "usuario_id" INTEGER,
    "dependente_id" INTEGER,
    CONSTRAINT "ReservaParticipante_reserva_id_fkey" FOREIGN KEY ("reserva_id") REFERENCES "Reserva" ("id") ON DELETE RESTRICT ON UPDATE CASCADE,
    CONSTRAINT "ReservaParticipante_usuario_id_fkey" FOREIGN KEY ("usuario_id") REFERENCES "Usuario" ("id") ON DELETE SET NULL ON UPDATE CASCADE,
    CONSTRAINT "ReservaParticipante_dependente_id_fkey" FOREIGN KEY ("dependente_id") REFERENCES "Dependente" ("id") ON DELETE SET NULL ON UPDATE CASCADE
);

-- CreateTable
CREATE TABLE "Pagamento" (
    "id" INTEGER NOT NULL PRIMARY KEY AUTOINCREMENT,
    "reserva_id" INTEGER NOT NULL,
    "gateway_nome" TEXT NOT NULL,
    "gateway_transacao_id" TEXT NOT NULL,
    "status" TEXT NOT NULL DEFAULT 'pendente',
    "valor" DECIMAL NOT NULL,
    "metodo_pagamento" TEXT,
    "dados_pagamento" JSONB,
    "criado_em" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "atualizado_em" DATETIME NOT NULL,
    CONSTRAINT "Pagamento_reserva_id_fkey" FOREIGN KEY ("reserva_id") REFERENCES "Reserva" ("id") ON DELETE RESTRICT ON UPDATE CASCADE
);

-- CreateTable
CREATE TABLE "Repasse" (
    "id" INTEGER NOT NULL PRIMARY KEY AUTOINCREMENT,
    "pagamento_id" INTEGER NOT NULL,
    "reserva_id" INTEGER NOT NULL,
    "guia_id" INTEGER NOT NULL,
    "valor_bruto_transacao" DECIMAL NOT NULL,
    "percentual_comissao_aplicado" DECIMAL NOT NULL,
    "valor_comissao_sistema" DECIMAL NOT NULL,
    "valor_liquido_guia" DECIMAL NOT NULL,
    "status_repasse" TEXT NOT NULL DEFAULT 'pendente',
    "data_prevista_repasse" DATETIME,
    "data_efetiva_repasse" DATETIME,
    "gateway_repasse_id" TEXT,
    "criado_em" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "atualizado_em" DATETIME NOT NULL,
    CONSTRAINT "Repasse_pagamento_id_fkey" FOREIGN KEY ("pagamento_id") REFERENCES "Pagamento" ("id") ON DELETE RESTRICT ON UPDATE CASCADE,
    CONSTRAINT "Repasse_reserva_id_fkey" FOREIGN KEY ("reserva_id") REFERENCES "Reserva" ("id") ON DELETE RESTRICT ON UPDATE CASCADE,
    CONSTRAINT "Repasse_guia_id_fkey" FOREIGN KEY ("guia_id") REFERENCES "PerfilDeGuia" ("id") ON DELETE RESTRICT ON UPDATE CASCADE
);

-- CreateTable
CREATE TABLE "Avaliacao" (
    "id" INTEGER NOT NULL PRIMARY KEY AUTOINCREMENT,
    "usuario_id" INTEGER NOT NULL,
    "passeio_id" INTEGER NOT NULL,
    "reserva_id" INTEGER,
    "nota" INTEGER NOT NULL,
    "titulo" TEXT,
    "comentario" TEXT,
    "resposta_do_guia" TEXT,
    "status" TEXT NOT NULL DEFAULT 'pendente_aprovacao',
    "data_avaliacao" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "data_resposta" DATETIME,
    CONSTRAINT "Avaliacao_usuario_id_fkey" FOREIGN KEY ("usuario_id") REFERENCES "Usuario" ("id") ON DELETE RESTRICT ON UPDATE CASCADE,
    CONSTRAINT "Avaliacao_passeio_id_fkey" FOREIGN KEY ("passeio_id") REFERENCES "Passeio" ("id") ON DELETE RESTRICT ON UPDATE CASCADE,
    CONSTRAINT "Avaliacao_reserva_id_fkey" FOREIGN KEY ("reserva_id") REFERENCES "Reserva" ("id") ON DELETE SET NULL ON UPDATE CASCADE
);

-- CreateTable
CREATE TABLE "Favorito" (
    "usuario_id" INTEGER NOT NULL,
    "passeio_id" INTEGER NOT NULL,
    "criado_em" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,

    PRIMARY KEY ("usuario_id", "passeio_id"),
    CONSTRAINT "Favorito_usuario_id_fkey" FOREIGN KEY ("usuario_id") REFERENCES "Usuario" ("id") ON DELETE RESTRICT ON UPDATE CASCADE,
    CONSTRAINT "Favorito_passeio_id_fkey" FOREIGN KEY ("passeio_id") REFERENCES "Passeio" ("id") ON DELETE RESTRICT ON UPDATE CASCADE
);

-- CreateTable
CREATE TABLE "Conversa" (
    "id" INTEGER NOT NULL PRIMARY KEY AUTOINCREMENT,
    "passeio_id" INTEGER,
    "criado_em" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "atualizado_em" DATETIME NOT NULL,
    CONSTRAINT "Conversa_passeio_id_fkey" FOREIGN KEY ("passeio_id") REFERENCES "Passeio" ("id") ON DELETE SET NULL ON UPDATE CASCADE
);

-- CreateTable
CREATE TABLE "ConversaParticipante" (
    "conversa_id" INTEGER NOT NULL,
    "usuario_id" INTEGER NOT NULL,
    "data_ultima_leitura" DATETIME,

    PRIMARY KEY ("conversa_id", "usuario_id"),
    CONSTRAINT "ConversaParticipante_conversa_id_fkey" FOREIGN KEY ("conversa_id") REFERENCES "Conversa" ("id") ON DELETE RESTRICT ON UPDATE CASCADE,
    CONSTRAINT "ConversaParticipante_usuario_id_fkey" FOREIGN KEY ("usuario_id") REFERENCES "Usuario" ("id") ON DELETE RESTRICT ON UPDATE CASCADE
);

-- CreateTable
CREATE TABLE "Mensagem" (
    "id" INTEGER NOT NULL PRIMARY KEY AUTOINCREMENT,
    "conversa_id" INTEGER NOT NULL,
    "remetente_id" INTEGER NOT NULL,
    "conteudo" TEXT NOT NULL,
    "criado_em" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT "Mensagem_conversa_id_fkey" FOREIGN KEY ("conversa_id") REFERENCES "Conversa" ("id") ON DELETE RESTRICT ON UPDATE CASCADE,
    CONSTRAINT "Mensagem_remetente_id_fkey" FOREIGN KEY ("remetente_id") REFERENCES "Usuario" ("id") ON DELETE RESTRICT ON UPDATE CASCADE
);

-- CreateTable
CREATE TABLE "Notificacao" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "destinatario_id" INTEGER NOT NULL,
    "tipo_notificacao" TEXT,
    "mensagem" TEXT NOT NULL,
    "link_url" TEXT,
    "data_leitura" DATETIME,
    "criado_em" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT "Notificacao_destinatario_id_fkey" FOREIGN KEY ("destinatario_id") REFERENCES "Usuario" ("id") ON DELETE RESTRICT ON UPDATE CASCADE
);

-- CreateTable
CREATE TABLE "CustoOperacional" (
    "id" INTEGER NOT NULL PRIMARY KEY AUTOINCREMENT,
    "descricao" TEXT NOT NULL,
    "valor" DECIMAL NOT NULL,
    "categoria" TEXT NOT NULL,
    "data_custo" DATETIME NOT NULL,
    "comprovante_url" TEXT,
    "observacoes" TEXT,
    "criado_em" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP
);

-- CreateTable
CREATE TABLE "PasswordReset" (
    "email" TEXT NOT NULL PRIMARY KEY,
    "token_hash" TEXT NOT NULL,
    "expires_at" DATETIME NOT NULL,
    "criado_em" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT "PasswordReset_email_fkey" FOREIGN KEY ("email") REFERENCES "Usuario" ("email") ON DELETE RESTRICT ON UPDATE CASCADE
);

-- CreateTable
CREATE TABLE "ConsentimentoUsuario" (
    "id" INTEGER NOT NULL PRIMARY KEY AUTOINCREMENT,
    "usuario_id" INTEGER NOT NULL,
    "tipo_consentimento" TEXT NOT NULL,
    "versao" TEXT,
    "status" BOOLEAN NOT NULL,
    "ip_address" TEXT,
    "user_agent" TEXT,
    "data_registro" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT "ConsentimentoUsuario_usuario_id_fkey" FOREIGN KEY ("usuario_id") REFERENCES "Usuario" ("id") ON DELETE RESTRICT ON UPDATE CASCADE
);

-- CreateTable
CREATE TABLE "HistoricoAlteracao" (
    "id" INTEGER NOT NULL PRIMARY KEY AUTOINCREMENT,
    "usuario_modificador_id" INTEGER,
    "tabela_modificada" TEXT NOT NULL,
    "registro_id" INTEGER NOT NULL,
    "valor_antigo" TEXT,
    "valor_novo" TEXT,
    "data_modificacao" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT "HistoricoAlteracao_usuario_modificador_id_fkey" FOREIGN KEY ("usuario_modificador_id") REFERENCES "Usuario" ("id") ON DELETE SET NULL ON UPDATE CASCADE
);

-- CreateIndex
CREATE UNIQUE INDEX "Usuario_email_key" ON "Usuario"("email");

-- CreateIndex
CREATE UNIQUE INDEX "Usuario_cpf_key" ON "Usuario"("cpf");

-- CreateIndex
CREATE UNIQUE INDEX "PerfilDeGuia_usuario_id_key" ON "PerfilDeGuia"("usuario_id");

-- CreateIndex
CREATE UNIQUE INDEX "PerfilDeGuia_numero_cadastur_key" ON "PerfilDeGuia"("numero_cadastur");

-- CreateIndex
CREATE UNIQUE INDEX "Categoria_nome_key" ON "Categoria"("nome");

-- CreateIndex
CREATE UNIQUE INDEX "Categoria_slug_key" ON "Categoria"("slug");

-- CreateIndex
CREATE UNIQUE INDEX "Tag_nome_key" ON "Tag"("nome");

-- CreateIndex
CREATE UNIQUE INDEX "Tag_slug_key" ON "Tag"("slug");

-- CreateIndex
CREATE UNIQUE INDEX "Passeio_titulo_key" ON "Passeio"("titulo");

-- CreateIndex
CREATE UNIQUE INDEX "DataDisponivel_passeio_id_data_hora_inicio_key" ON "DataDisponivel"("passeio_id", "data_hora_inicio");

-- CreateIndex
CREATE UNIQUE INDEX "Reserva_codigo_reserva_key" ON "Reserva"("codigo_reserva");

-- CreateIndex
CREATE INDEX "ReservaParticipante_usuario_id_idx" ON "ReservaParticipante"("usuario_id");

-- CreateIndex
CREATE INDEX "ReservaParticipante_dependente_id_idx" ON "ReservaParticipante"("dependente_id");

-- CreateIndex
CREATE UNIQUE INDEX "Pagamento_reserva_id_key" ON "Pagamento"("reserva_id");

-- CreateIndex
CREATE UNIQUE INDEX "Pagamento_gateway_transacao_id_key" ON "Pagamento"("gateway_transacao_id");

-- CreateIndex
CREATE UNIQUE INDEX "Repasse_pagamento_id_key" ON "Repasse"("pagamento_id");

-- CreateIndex
CREATE UNIQUE INDEX "Avaliacao_reserva_id_key" ON "Avaliacao"("reserva_id");

-- CreateIndex
CREATE UNIQUE INDEX "Conversa_passeio_id_key" ON "Conversa"("passeio_id");

-- CreateIndex
CREATE INDEX "Notificacao_destinatario_id_data_leitura_idx" ON "Notificacao"("destinatario_id", "data_leitura");

-- CreateIndex
CREATE UNIQUE INDEX "PasswordReset_email_key" ON "PasswordReset"("email");
