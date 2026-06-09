// ARQUIVO: backend/server.js

// 1. CARREGA AS VARIÁVEIS DE AMBIENTE DO ARQUIVO .env
require('dotenv').config();

// 2. IMPORTAÇÃO DAS BIBLIOTECAS
const express = require('express');
const { PrismaClient } = require('@prisma/client');
const bcrypt = require('bcrypt');
const cors = require('cors');
const helmet = require('helmet');
const rateLimit = require('express-rate-limit');
const authMiddleware = require('./middlewares/authMiddleware');
const jwt = require('jsonwebtoken');
const multer = require('multer');
const path = require('path');
const fs = require('fs');
const stripe = require('stripe')(process.env.STRIPE_SECRET_KEY);
const crypto = require('crypto');
const IS_PROD = process.env.NODE_ENV === 'production';

// 3. INICIALIZAÇÃO
const app = express();
const prisma = new PrismaClient();
const port = process.env.PORT || 3001;
const FRONTEND_URL = process.env.FRONTEND_URL || 'http://localhost:8080';


// 4. MIDDLEWARES GLOBAIS

// ── Helmet: segurança de cabeçalhos HTTP ─────────────────────
app.use(helmet({
    crossOriginResourcePolicy: { policy: 'same-site' },
    contentSecurityPolicy: false, // Ajustar quando tiver domínio definitivo
}));

// ── CORS: apenas origens autorizadas ─────────────────────────
const ALLOWED_ORIGINS = IS_PROD
    ? [process.env.FRONTEND_URL].filter(Boolean)
    : ['http://localhost:8080', 'http://127.0.0.1:8080',
       'http://localhost:3000', 'http://127.0.0.1:5500',
       'http://localhost:5500'];

app.use(cors({
    origin: (origin, cb) => {
        // Permite requisições sem origin (Postman, mobile) em dev
        if (!origin && !IS_PROD) return cb(null, true);
        if (!origin || ALLOWED_ORIGINS.includes(origin)) return cb(null, true);
        cb(new Error(`Origin bloqueada pelo CORS: ${origin}`));
    },
    credentials: true,
    methods: ['GET', 'POST', 'PUT', 'PATCH', 'DELETE', 'OPTIONS'],
    allowedHeaders: ['Content-Type', 'Authorization'],
}));

// ── Limita payload JSON (evita memory bomb) ───────────────────
app.use(express.json({ limit: '2mb' }));

// ── Rate limiting global (todas as rotas) ────────────────────
const globalLimiter = rateLimit({
    windowMs: 15 * 60 * 1000, // 15 minutos
    max: 300,
    standardHeaders: true,
    legacyHeaders: false,
    message: { message: 'Muitas requisições. Tente novamente em 15 minutos.' },
});
app.use('/api', globalLimiter);

// ── Rate limiting estrito em autenticação ─────────────────────
const authLimiter = rateLimit({
    windowMs: 15 * 60 * 1000,
    max: 10, // 10 tentativas de login/cadastro por 15min por IP
    standardHeaders: true,
    legacyHeaders: false,
    message: { message: 'Muitas tentativas. Aguarde 15 minutos e tente novamente.' },
    skipSuccessfulRequests: true, // não conta logins bem-sucedidos
});

const resetLimiter = rateLimit({
    windowMs: 60 * 60 * 1000, // 1 hora
    max: 5, // 5 solicitações de reset por hora por IP
    message: { message: 'Muitas solicitações de redefinição. Tente novamente em 1 hora.' },
});
app.use('/uploads', express.static(path.join(__dirname, 'uploads')));
// Fallback: serve placeholder SVG for any missing upload image
app.use('/uploads', (req, res) => {
    res.setHeader('Content-Type', 'image/svg+xml');
    res.sendFile(path.join(__dirname, '..', 'assets', 'images', 'placeholder-passeio.svg'));
});

// 5. CONFIGURAÇÃO DO MULTER (UPLOAD DE ARQUIVOS)
const uploadDir = 'uploads/';
if (!fs.existsSync(uploadDir)){
    fs.mkdirSync(uploadDir);
}

const storage = multer.diskStorage({
    destination: function (req, file, cb) {
        cb(null, 'uploads/');
    },
    filename: function (req, file, cb) {
        cb(null, file.fieldname + '-' + Date.now() + path.extname(file.originalname));
    }
});
const ALLOWED_MIME_TYPES = ['image/jpeg', 'image/png', 'image/webp', 'image/gif'];
const fileFilter = (req, file, cb) => {
    ALLOWED_MIME_TYPES.includes(file.mimetype)
        ? cb(null, true)
        : cb(new Error('Tipo de arquivo não permitido. Use JPEG, PNG, WebP ou GIF.'));
};
const upload = multer({ storage, fileFilter, limits: { fileSize: 5 * 1024 * 1024 } });


// --- ROTAS DA API ---

app.get('/', (req, res) => {
    res.send('Servidor do Passeios da Serra está no ar!');
});

// Rota de Cadastro de Usuários (PÚBLICA)
app.post('/api/usuarios', authLimiter, async (req, res) => {
    try {
        const { nome_completo, email, senha } = req.body;
        
        if (!nome_completo || !email || !senha) {
            return res.status(400).json({ message: 'Todos os campos são obrigatórios.' });
        }
        if (senha.length < 8) {
            return res.status(400).json({ message: 'A senha deve ter no mínimo 8 caracteres.' });
        }

        const saltRounds = 10;
        const senha_hash = await bcrypt.hash(senha, saltRounds);
        const novoUsuario = await prisma.usuario.create({
            data: { nome_completo, email, senha_hash },
        });
        const { senha_hash: _, ...usuarioSemSenha } = novoUsuario;
        res.status(201).json(usuarioSemSenha);
    } catch (error) {
        if (error.code === 'P2002') {
            return res.status(400).json({ message: 'O e-mail fornecido já está em uso.' });
        }
        console.error("Erro no cadastro:", error);
        res.status(500).json({ message: 'Não foi possível criar o usuário.' });
    }
});

// Rota de Login (PÚBLICA)
app.post('/api/login', authLimiter, async (req, res) => {
    try {
        const { email, senha } = req.body;
        const usuario = await prisma.usuario.findUnique({ where: { email } });
        if (!usuario) {
            return res.status(401).json({ message: "Email ou senha inválidos." });
        }
        const senhaValida = await bcrypt.compare(senha, usuario.senha_hash);
        if (!senhaValida) {
            return res.status(401).json({ message: "Email ou senha inválidos." });
        }
        
        const token = jwt.sign(
            { userId: usuario.id.toString() },
            process.env.JWT_SECRET,
            { expiresIn: '8h' }
        );

        res.status(200).json({ message: "Login bem-sucedido!", token: token });
    } catch (error) {
        console.error('Erro na rota de login:', error); 
        res.status(500).json({ message: "Ocorreu um erro no servidor." });
    }
});

// ── REDEFINIÇÃO DE SENHA ──────────────────────────────────────────────────────

// POST /api/auth/solicitar-redefinicao
// Gera token de reset e salva hash no banco. Retorna _dev_token para testes locais.
app.post('/api/auth/solicitar-redefinicao', resetLimiter, async (req, res) => {
    try {
        const { email } = req.body || {};
        if (!email || typeof email !== 'string' || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email.trim())) {
            return res.status(400).json({ message: 'Informe um e-mail válido.' });
        }

        const emailNorm = email.trim().toLowerCase();

        // Gera token aleatório de 32 bytes
        const plainToken = crypto.randomBytes(32).toString('hex');
        const tokenHash  = await bcrypt.hash(plainToken, 10);
        const expiresAt  = new Date(Date.now() + 60 * 60 * 1000); // 1 hora

        // Verifica se o usuário existe (sem revelar para o cliente)
        const usuario = await prisma.usuario.findUnique({ where: { email: emailNorm } });

        if (usuario) {
            // Upsert: 1 registro por e-mail
            await prisma.passwordReset.upsert({
                where:  { email: emailNorm },
                create: { email: emailNorm, token_hash: tokenHash, expires_at: expiresAt },
                update: { token_hash: tokenHash, expires_at: expiresAt, criado_em: new Date() },
            });

            // Em produção: enviar e-mail com link. Em dev: retorna o token diretamente.
            if (!IS_PROD) console.log(`[DEV] Link de reset para ${emailNorm}: redefinir-senha.html?token=${plainToken}`);
            const resposta = { message: 'Se este e-mail estiver cadastrado, as instruções foram enviadas.' };
            if (!IS_PROD) resposta._dev_token = plainToken;
            return res.status(200).json(resposta);
        }

        // Resposta idêntica mesmo quando o e-mail não existe (evita enumeração de usuários)
        res.status(200).json({ message: 'Se este e-mail estiver cadastrado, as instruções foram enviadas.' });
    } catch (error) {
        console.error('Erro ao solicitar redefinição:', error);
        res.status(500).json({ message: 'Erro interno. Tente novamente mais tarde.' });
    }
});

// POST /api/auth/validar-token-reset
// Verifica se o token é válido e não expirou (sem consumir o token).
app.post('/api/auth/validar-token-reset', resetLimiter, async (req, res) => {
    try {
        const { token } = req.body || {};
        if (!token) return res.status(400).json({ message: 'Token ausente.' });

        const records = await prisma.passwordReset.findMany({
            where: { expires_at: { gt: new Date() } },
        });

        for (const record of records) {
            const match = await bcrypt.compare(token, record.token_hash);
            if (match) return res.status(200).json({ valid: true });
        }

        res.status(400).json({ message: 'Token inválido ou expirado.' });
    } catch (error) {
        console.error('Erro ao validar token de reset:', error);
        res.status(500).json({ message: 'Erro interno.' });
    }
});

// POST /api/auth/redefinir-senha
// Valida token, redefine senha e remove o registro de reset.
app.post('/api/auth/redefinir-senha', resetLimiter, async (req, res) => {
    try {
        const { token, novaSenha } = req.body || {};
        if (!token || !novaSenha) {
            return res.status(400).json({ message: 'Token e nova senha são obrigatórios.' });
        }
        if (novaSenha.length < 8 || !/[A-Z]/.test(novaSenha) || !/[a-z]/.test(novaSenha) || !/[0-9]/.test(novaSenha)) {
            return res.status(400).json({ message: 'A senha deve ter ao menos 8 caracteres, incluindo maiúscula, minúscula e número.' });
        }

        const records = await prisma.passwordReset.findMany({
            where: { expires_at: { gt: new Date() } },
        });

        let matchedRecord = null;
        for (const record of records) {
            const match = await bcrypt.compare(token, record.token_hash);
            if (match) { matchedRecord = record; break; }
        }

        if (!matchedRecord) {
            return res.status(400).json({ message: 'Link de redefinição inválido ou expirado. Solicite um novo.' });
        }

        const novoHash = await bcrypt.hash(novaSenha, 10);
        await prisma.$transaction([
            prisma.usuario.update({
                where: { email: matchedRecord.email },
                data:  { senha_hash: novoHash },
            }),
            prisma.passwordReset.delete({ where: { email: matchedRecord.email } }),
        ]);

        res.status(200).json({ message: 'Senha redefinida com sucesso. Faça login com sua nova senha.' });
    } catch (error) {
        console.error('Erro ao redefinir senha:', error);
        res.status(500).json({ message: 'Erro interno. Tente novamente mais tarde.' });
    }
});

// Rota para um usuário se candidatar a ser guia
app.post('/api/candidatar-guia', authMiddleware, upload.fields([
  { name: 'docIdFront', maxCount: 1 },
  { name: 'docIdBack', maxCount: 1 },
  { name: 'docProofAddress', maxCount: 1 },
  { name: 'docSelfie', maxCount: 1 },
  { name: 'docCertificates', maxCount: 10 }
]), async (req, res) => {
    try {
        const userId = req.usuario.id;
        const {
            creatorFullname, creatorCpf, creatorPhone, creatorBirthdate,
            creatorCep, creatorStreet, creatorNumber, creatorComplement,
            creatorNeighborhood, creatorCity, creatorState,
            creatorCadastur, creatorExperience
        } = req.body;

        // Build user update payload (only defined fields)
        const userUpdate = { tipo_de_usuario: 'guia' };
        if (creatorPhone)       userUpdate.telefone            = creatorPhone;
        if (creatorBirthdate)   userUpdate.data_nascimento     = new Date(creatorBirthdate);
        if (creatorCep)         userUpdate.endereco_cep        = creatorCep;
        if (creatorStreet)      userUpdate.endereco_logradouro = creatorStreet;
        if (creatorNumber)      userUpdate.endereco_numero     = creatorNumber;
        if (creatorComplement)  userUpdate.endereco_complemento = creatorComplement;
        if (creatorNeighborhood) userUpdate.endereco_bairro    = creatorNeighborhood;
        if (creatorCity)        userUpdate.endereco_cidade     = creatorCity;
        if (creatorState)       userUpdate.endereco_estado     = creatorState;

        // CPF — only set if not already taken by another user
        if (creatorCpf) {
            const cpfClean = creatorCpf.replace(/\D/g, '');
            const existing = await prisma.usuario.findFirst({ where: { cpf: cpfClean, NOT: { id: userId } } });
            if (existing) return res.status(400).json({ message: 'Este CPF já está cadastrado em outra conta.' });
            userUpdate.cpf = cpfClean;
        }

        await prisma.usuario.update({ where: { id: userId }, data: userUpdate });

        // Determine public name
        const usuario = await prisma.usuario.findUnique({ where: { id: userId }, select: { nome_completo: true } });
        const nomePub = (creatorFullname || usuario.nome_completo || '').trim();

        // Create or update PerfilDeGuia
        const perfilGuia = await prisma.perfilDeGuia.upsert({
            where:  { usuario_id: userId },
            create: {
                usuario_id:        userId,
                nome_publico:      nomePub,
                bio_publica:       creatorExperience || null,
                numero_cadastur:   (creatorCadastur && creatorCadastur.trim()) ? creatorCadastur.trim() : null,
                status_verificacao: 'pendente',
            },
            update: {
                nome_publico:    nomePub,
                bio_publica:     creatorExperience || undefined,
                numero_cadastur: (creatorCadastur && creatorCadastur.trim()) ? creatorCadastur.trim() : undefined,
            }
        });

        // Save uploaded documents
        const docMap = {
            docIdFront:      'RG_FRENTE',
            docIdBack:       'RG_VERSO',
            docProofAddress: 'COMPROVANTE_RESIDENCIA',
            docSelfie:       'SELFIE_COM_DOC',
        };
        for (const [field, tipo] of Object.entries(docMap)) {
            if (req.files?.[field]?.[0]) {
                await prisma.documento.create({
                    data: {
                        perfil_de_guia_id: perfilGuia.id,
                        tipo_documento:    tipo,
                        url_arquivo:       req.files[field][0].path,
                        status_verificacao: 'pendente',
                    }
                });
            }
        }
        if (req.files?.docCertificates) {
            for (const file of req.files.docCertificates) {
                await prisma.documento.create({
                    data: {
                        perfil_de_guia_id: perfilGuia.id,
                        tipo_documento:    'CERTIFICADO_CURSO',
                        url_arquivo:       file.path,
                        status_verificacao: 'pendente',
                    }
                });
            }
        }

        res.status(200).json({ message: 'Cadastro de guia enviado com sucesso! Bem-vindo ao time.' });
    } catch (error) {
        console.error('Erro ao candidatar guia:', error);
        res.status(500).json({ message: error.message || 'Erro ao processar o cadastro.' });
    }
});

// Rota para um guia criar um novo passeio (PROTEGIDA E COM LOGS)
app.post('/api/passeios', authMiddleware, upload.fields([
    { name: 'mainImageFile', maxCount: 1 },
    { name: 'galleryImageFiles', maxCount: 5 },
]), async (req, res) => {
    try {
        const guia = await prisma.perfilDeGuia.findUnique({
            where: { usuario_id: req.usuario.id }
        });

        if (!guia) {
            return res.status(403).json({ message: 'Acesso negado. Perfil de guia não encontrado.' });
        }

        const {
            title, category, shortDesc, tags, longDesc, requirements,
            locationDetailed, mapsLink, locationInstructions, duration,
            difficulty, // Variável `difficulty` agora está aqui
            price, maxParticipants, cancelationPolicy,
            status, datesAvailability
        } = req.body;

        const includedItems = req.body.includedItems ? (Array.isArray(req.body.includedItems) ? req.body.includedItems : [req.body.includedItems]) : [];

        const categoriaPasseio = await prisma.categoria.findUnique({
            where: { slug: category }
        });
        if (!categoriaPasseio) {
            return res.status(400).json({ message: 'Categoria inválida.' });
        }

        let imagemPrincipalUrl = null;
        if (req.files && req.files.mainImageFile) {
            imagemPrincipalUrl = req.files.mainImageFile[0].path;
        }

        let galeriaImagensUrls = [];
        if (req.files && req.files.galleryImageFiles) {
            galeriaImagensUrls = req.files.galleryImageFiles.map(file => file.path);
        }
        
        const novoPasseio = await prisma.passeio.create({
            data: {
                guia_id: guia.id,
                categoria_id: categoriaPasseio.id,
                titulo: title,
                descricao_curta: shortDesc,
                descricao_longa: longDesc,
                preco: parseFloat(price),
                duracao_horas: parseFloat(duration),
                dificuldade: difficulty, // Agora a variável existe
                localizacao_geral: locationDetailed.split(',')[0],
                localizacao_detalhada: locationDetailed,
                link_Maps: mapsLink || null,
                politica_cancelamento: cancelationPolicy,
                status: status,
                itens_inclusos: includedItems,
                requisitos: requirements || null,
                imagem_principal_url: imagemPrincipalUrl,
                galeria_imagens_urls: galeriaImagensUrls,
            }
        });

        if (tags && tags.length > 0) {
            const tagsArray = tags.split(',');
            for (const tagName of tagsArray) {
                const slug = tagName.trim().toLowerCase().replace(/\s+/g, '-');
                const tag = await prisma.tag.upsert({
                    where: { slug: slug },
                    update: {},
                    create: { nome: tagName.trim(), slug: slug }
                });
                await prisma.passeioTag.create({
                    data: {
                        passeio_id: novoPasseio.id,
                        tag_id: tag.id
                    }
                });
            }
        }

        if (datesAvailability) {
            const dates = JSON.parse(datesAvailability);
            for (const item of dates) {
                await prisma.dataDisponivel.create({
                    data: {
                        passeio_id: novoPasseio.id,
                        data_hora_inicio: new Date(`${item.date}T${item.time}`),
                        vagas_maximas: parseInt(maxParticipants),
                        vagas_ocupadas: 0
                    }
                });
            }
        }

        console.log(`Passeio '${novoPasseio.titulo}' criado com sucesso pelo guia ID: ${guia.id}.`);
        res.status(201).json({ message: 'Passeio criado com sucesso!', passeio: novoPasseio });

    } catch (error) {
        console.error("Erro ao criar passeio:", error);
        if (req.files) {
            if (req.files.mainImageFile) fs.unlinkSync(req.files.mainImageFile[0].path);
            if (req.files.galleryImageFiles) req.files.galleryImageFiles.forEach(f => fs.unlinkSync(f.path));
        }
        res.status(500).json({ message: 'Erro interno ao criar o passeio.' });
    }
});

// Rota de Perfil (PROTEGIDA)
app.get('/api/perfil', authMiddleware, async (req, res) => {
    try {
        const { senha_hash: _, ...perfil } = req.usuario;
        res.status(200).json(perfil);
    } catch (error) {
        res.status(500).json({ message: 'Erro ao buscar perfil.' });
    }
});

// Rota para Atualizar Perfil (PROTEGIDA)
app.put('/api/perfil', authMiddleware, async (req, res) => {
    try {
        const {
            nome_completo, telefone, data_nascimento, bio,
            endereco_cep, endereco_logradouro, endereco_numero,
            endereco_complemento, endereco_bairro, endereco_cidade, endereco_estado,
        } = req.body;
        const updateData = {};
        if (nome_completo !== undefined)      updateData.nome_completo = nome_completo;
        if (telefone !== undefined)           updateData.telefone = telefone;
        if (data_nascimento !== undefined)    updateData.data_nascimento = data_nascimento ? new Date(data_nascimento) : null;
        if (bio !== undefined)                updateData.bio = bio;
        if (endereco_cep !== undefined)       updateData.endereco_cep = endereco_cep;
        if (endereco_logradouro !== undefined)updateData.endereco_logradouro = endereco_logradouro;
        if (endereco_numero !== undefined)    updateData.endereco_numero = endereco_numero;
        if (endereco_complemento !== undefined)updateData.endereco_complemento = endereco_complemento;
        if (endereco_bairro !== undefined)    updateData.endereco_bairro = endereco_bairro;
        if (endereco_cidade !== undefined)    updateData.endereco_cidade = endereco_cidade;
        if (endereco_estado !== undefined)    updateData.endereco_estado = endereco_estado;

        const usuarioAtualizado = await prisma.usuario.update({
            where: { id: req.usuario.id },
            data: updateData
        });
        const { senha_hash: _, ...perfil } = usuarioAtualizado;
        res.status(200).json(perfil);
    } catch (error) {
        console.error('Erro ao atualizar perfil:', error);
        res.status(500).json({ message: 'Erro ao atualizar perfil.' });
    }
});

// POST /api/avatar — Upload de foto de perfil do usuário comum
app.post('/api/avatar', authMiddleware, upload.single('avatar'), async (req, res) => {
    try {
        if (!req.file) return res.status(400).json({ message: 'Nenhum arquivo enviado.' });
        const avatar_url = `/uploads/${req.file.filename}`;
        await prisma.usuario.update({ where: { id: req.usuario.id }, data: { avatar_url } });
        res.json({ message: 'Foto de perfil atualizada.', avatar_url });
    } catch (error) {
        console.error('Erro ao fazer upload de avatar:', error);
        res.status(500).json({ message: 'Erro ao atualizar foto de perfil.' });
    }
});

// ── CONFIGURAÇÕES DO USUÁRIO ──────────────────────────────────────────────────

// PUT /api/senha — Alterar senha do usuário logado
app.put('/api/senha', authMiddleware, async (req, res) => {
    try {
        const { senhaAtual, novaSenha } = req.body;
        if (!senhaAtual || !novaSenha) {
            return res.status(400).json({ message: 'Informe a senha atual e a nova senha.' });
        }
        if (novaSenha.length < 8) {
            return res.status(400).json({ message: 'A nova senha deve ter no mínimo 8 caracteres.' });
        }
        const usuario = await prisma.usuario.findUnique({ where: { id: req.usuario.id } });
        const senhaValida = await bcrypt.compare(senhaAtual, usuario.senha_hash);
        if (!senhaValida) {
            return res.status(400).json({ message: 'Senha atual incorreta. Tente novamente.' });
        }
        const novoHash = await bcrypt.hash(novaSenha, 10);
        await prisma.usuario.update({ where: { id: req.usuario.id }, data: { senha_hash: novoHash } });
        prisma.historicoAlteracao.create({
            data: {
                usuario_modificador_id: req.usuario.id,
                tabela_modificada: 'Usuario',
                registro_id: req.usuario.id,
                valor_antigo: 'senha_hash alterada',
                valor_novo: 'senha_hash atualizada',
            }
        }).catch(() => {});
        res.json({ message: 'Senha alterada com sucesso.' });
    } catch (error) {
        console.error('Erro ao alterar senha:', error);
        res.status(500).json({ message: 'Erro interno ao alterar a senha.' });
    }
});

// GET /api/preferencias — Buscar preferências de notificação do usuário logado
app.get('/api/preferencias', authMiddleware, async (req, res) => {
    try {
        const usuario = await prisma.usuario.findUnique({
            where: { id: req.usuario.id },
            select: { preferencias_notificacao: true }
        });
        res.json(usuario.preferencias_notificacao || {});
    } catch (error) {
        console.error('Erro ao buscar preferências:', error);
        res.status(500).json({ message: 'Erro ao buscar preferências.' });
    }
});

// PUT /api/preferencias — Salvar preferências de notificação do usuário logado
app.put('/api/preferencias', authMiddleware, async (req, res) => {
    try {
        const prefs = req.body;
        if (typeof prefs !== 'object' || Array.isArray(prefs)) {
            return res.status(400).json({ message: 'Formato de preferências inválido.' });
        }
        await prisma.usuario.update({
            where: { id: req.usuario.id },
            data: { preferencias_notificacao: prefs }
        });
        res.json({ message: 'Preferências salvas com sucesso.', preferencias: prefs });
    } catch (error) {
        console.error('Erro ao salvar preferências:', error);
        res.status(500).json({ message: 'Erro ao salvar preferências.' });
    }
});

// DELETE /api/conta — Solicitar exclusão definitiva da conta (soft delete)
app.delete('/api/conta', authMiddleware, async (req, res) => {
    try {
        await prisma.usuario.update({
            where: { id: req.usuario.id },
            data: { deleted_at: new Date() }
        });
        prisma.historicoAlteracao.create({
            data: {
                usuario_modificador_id: req.usuario.id,
                tabela_modificada: 'Usuario',
                registro_id: req.usuario.id,
                valor_antigo: 'deleted_at: null',
                valor_novo: `deleted_at: ${new Date().toISOString()}`,
            }
        }).catch(() => {});
        res.json({ message: 'Conta marcada para exclusão. Você será deslogado.' });
    } catch (error) {
        console.error('Erro ao excluir conta:', error);
        res.status(500).json({ message: 'Erro ao processar a exclusão da conta.' });
    }
});

// ROTA PARA BUSCAR PASSEIOS DO GUIA LOGADO (PROTEGIDA)
app.get('/api/meus-passeios', authMiddleware, async (req, res) => {
    try {
        const guia = await prisma.perfilDeGuia.findUnique({
            where: { usuario_id: req.usuario.id }
        });
        if (!guia) return res.status(200).json([]);
        const passeios = await prisma.passeio.findMany({
            where: { guia_id: guia.id },
            include: {
                categoria: { select: { nome: true, slug: true } },
                datas_disponiveis: { select: { id: true, data_hora_inicio: true, vagas_maximas: true, vagas_ocupadas: true } }
            },
            orderBy: { criado_em: 'desc' }
        });
        res.status(200).json(passeios);
    } catch (error) {
        console.error('Erro ao buscar meus passeios:', error);
        res.status(500).json({ message: 'Erro ao buscar passeios.' });
    }
});

// ── GUIA: ROTAS DO PAINEL ────────────────────────────────────────────────────

// Helper: busca o guia a partir do token, lança 403 se não for guia
async function getGuia(usuarioId) {
    const guia = await prisma.perfilDeGuia.findUnique({ where: { usuario_id: usuarioId } });
    if (!guia) throw { status: 403, message: 'Apenas guias têm acesso a este recurso.' };
    return guia;
}

// Dashboard — KPIs + lista rápida de próximas reservas + chart mensal
app.get('/api/guia/dashboard', authMiddleware, async (req, res) => {
    try {
        const guia = await getGuia(req.usuario.id);

        const hoje = new Date(); hoje.setHours(0, 0, 0, 0);
        const em7dias = new Date(hoje); em7dias.setDate(hoje.getDate() + 7);
        const em7diasFim = new Date(em7dias); em7diasFim.setHours(23, 59, 59, 999);

        const [
            passeiosAtivos,
            proximasReservas,
            todasAvaliacoes,
            repassesPendentes,
            proximosEventos,
        ] = await Promise.all([
            prisma.passeio.count({ where: { guia_id: guia.id, status: 'ativo' } }),
            prisma.reserva.count({
                where: {
                    passeio: { guia_id: guia.id },
                    status_reserva: 'confirmada',
                    data_disponivel: { data_hora_inicio: { gte: hoje, lte: em7diasFim } },
                }
            }),
            prisma.avaliacao.findMany({
                where: { passeio: { guia_id: guia.id }, status: 'aprovada' },
                select: { nota: true }
            }),
            prisma.repasse.findMany({
                where: { guia_id: guia.id, status_repasse: { in: ['pendente', 'agendado'] } },
                select: { valor_liquido_guia: true }
            }),
            prisma.reserva.findMany({
                where: {
                    passeio: { guia_id: guia.id },
                    status_reserva: 'confirmada',
                    data_disponivel: { data_hora_inicio: { gte: hoje } },
                },
                include: {
                    passeio:        { select: { titulo: true } },
                    data_disponivel: { select: { data_hora_inicio: true } },
                    pagamento:      { select: { dados_pagamento: true } },
                },
                orderBy: { data_disponivel: { data_hora_inicio: 'asc' } },
                take: 6,
            }),
        ]);

        const mediaAvaliacao = todasAvaliacoes.length > 0
            ? (todasAvaliacoes.reduce((s, a) => s + a.nota, 0) / todasAvaliacoes.length).toFixed(1)
            : null;
        const ganhosAPagar = repassesPendentes.reduce((s, r) => s + parseFloat(r.valor_liquido_guia), 0);

        // Chart: reservas por dia nos últimos 30 dias
        const inicio30 = new Date(hoje); inicio30.setDate(hoje.getDate() - 29);
        const reservas30 = await prisma.reserva.findMany({
            where: {
                passeio: { guia_id: guia.id },
                data_reserva: { gte: inicio30 },
                status_reserva: { notIn: ['pendente_pagamento'] },
            },
            select: { data_reserva: true }
        });
        const chartMap = {};
        for (let i = 0; i < 30; i++) {
            const d = new Date(inicio30); d.setDate(inicio30.getDate() + i);
            chartMap[d.toISOString().slice(0, 10)] = 0;
        }
        reservas30.forEach(r => {
            const key = new Date(r.data_reserva).toISOString().slice(0, 10);
            if (chartMap[key] !== undefined) chartMap[key]++;
        });

        res.json({
            passeiosAtivos,
            proximasReservas,
            mediaAvaliacao,
            ganhosAPagar: parseFloat(ganhosAPagar.toFixed(2)),
            totalAvaliacoes: todasAvaliacoes.length,
            proximosEventos: proximosEventos.map(r => ({
                id:          r.id,
                passeio:     r.passeio.titulo,
                dataHora:    r.data_disponivel.data_hora_inicio,
                participantes: r.pagamento?.dados_pagamento?.participantes || 1,
            })),
            chartLabels: Object.keys(chartMap).map(d => d.slice(5)),
            chartData:   Object.values(chartMap),
        });
    } catch (e) {
        if (e.status) return res.status(e.status).json({ message: e.message });
        console.error('Erro /api/guia/dashboard:', e);
        res.status(500).json({ message: 'Erro interno.' });
    }
});

// Reservas do guia (paginadas, filtráveis)
app.get('/api/guia/reservas', authMiddleware, async (req, res) => {
    try {
        const guia = await getGuia(req.usuario.id);
        const { page = 1, status, passeioId, busca, dataInicio, dataFim, all } = req.query;
        const take = all === '1' ? 500 : 10;
        const skip = all === '1' ? 0 : (parseInt(page) - 1) * take;

        const where = { passeio: { guia_id: guia.id } };
        if (status && status !== 'all')   where.status_reserva = status;
        if (passeioId && passeioId !== 'all') where.passeio_id = parseInt(passeioId);
        if (dataInicio || dataFim) {
            where.data_disponivel = { data_hora_inicio: {} };
            if (dataInicio) where.data_disponivel.data_hora_inicio.gte = new Date(dataInicio);
            if (dataFim)    where.data_disponivel.data_hora_inicio.lte = new Date(dataFim + 'T23:59:59');
        }
        if (busca && busca.trim()) {
            const t = busca.trim();
            where.OR = [
                { codigo_reserva:  { contains: t.toUpperCase() } },
                { usuario:         { nome_completo: { contains: t } } },
                { passeio:         { titulo: { contains: t }, guia_id: guia.id } },
            ];
        }

        const [total, reservas] = await Promise.all([
            prisma.reserva.count({ where }),
            prisma.reserva.findMany({
                where,
                include: {
                    passeio:        { select: { id: true, titulo: true } },
                    data_disponivel: { select: { data_hora_inicio: true } },
                    usuario:        { select: { nome_completo: true, email: true } },
                    pagamento:      { select: { metodo_pagamento: true, dados_pagamento: true, status: true } },
                },
                orderBy: { data_disponivel: { data_hora_inicio: 'desc' } },
                skip, take,
            })
        ]);

        const STATUS_LABEL = {
            confirmada: 'Confirmada', pendente_pagamento: 'Aguardando Pagamento',
            cancelada_pelo_usuario: 'Cancelada pelo Cliente', cancelada_pelo_guia: 'Cancelada pelo Guia',
            concluida: 'Concluída', nao_compareceu: 'Não Compareceu',
        };

        res.json({
            total, page: parseInt(page), pages: Math.ceil(total / take),
            reservas: reservas.map(r => {
                const nome = r.usuario.nome_completo;
                const partes = nome.trim().split(/\s+/);
                const nomeExib = partes.length > 1 ? `${partes[0]} ${partes[partes.length - 1][0]}.` : partes[0];
                return {
                    id:          r.id,
                    codigo:      r.codigo_reserva,
                    passeio:     r.passeio.titulo,
                    passeioId:   r.passeio.id,
                    dataHora:    r.data_disponivel.data_hora_inicio,
                    cliente:     nomeExib,
                    email:       r.usuario.email,
                    participantes: r.pagamento?.dados_pagamento?.participantes || 1,
                    valor:       parseFloat(r.valor_total),
                    status:      r.status_reserva,
                    statusLabel: STATUS_LABEL[r.status_reserva] || r.status_reserva,
                    metodoPagamento: r.pagamento?.metodo_pagamento || '—',
                };
            }),
        });
    } catch (e) {
        if (e.status) return res.status(e.status).json({ message: e.message });
        console.error('Erro /api/guia/reservas:', e);
        res.status(500).json({ message: 'Erro interno.' });
    }
});

// Financeiro do guia
app.get('/api/guia/financeiro', authMiddleware, async (req, res) => {
    try {
        const guia = await getGuia(req.usuario.id);

        const agora   = new Date();
        const inicioMes = new Date(agora.getFullYear(), agora.getMonth(), 1);
        const inicioAno = new Date(agora.getFullYear(), 0, 1);

        const repasses = await prisma.repasse.findMany({
            where: { guia_id: guia.id },
            include: {
                reserva: {
                    include: {
                        passeio:        { select: { titulo: true } },
                        data_disponivel: { select: { data_hora_inicio: true } },
                    }
                },
                pagamento: { select: { metodo_pagamento: true } },
            },
            orderBy: { criado_em: 'desc' },
        });

        const saldoPendente = repasses
            .filter(r => ['pendente', 'agendado'].includes(r.status_repasse))
            .reduce((s, r) => s + parseFloat(r.valor_liquido_guia), 0);

        const totalMes = repasses
            .filter(r => r.status_repasse === 'pago' && new Date(r.data_efetiva_repasse || r.criado_em) >= inicioMes)
            .reduce((s, r) => s + parseFloat(r.valor_liquido_guia), 0);

        const totalAno = repasses
            .filter(r => r.status_repasse === 'pago' && new Date(r.data_efetiva_repasse || r.criado_em) >= inicioAno)
            .reduce((s, r) => s + parseFloat(r.valor_liquido_guia), 0);

        const proximoRepasse = repasses.find(r => r.status_repasse === 'agendado');

        res.json({
            saldoPendente:  parseFloat(saldoPendente.toFixed(2)),
            totalMes:       parseFloat(totalMes.toFixed(2)),
            totalAno:       parseFloat(totalAno.toFixed(2)),
            proximoRepasseData:  proximoRepasse?.data_prevista_repasse || null,
            proximoRepasseValor: proximoRepasse ? parseFloat(proximoRepasse.valor_liquido_guia) : null,
            mesReferencia: agora.toLocaleString('pt-BR', { month: 'long', year: 'numeric' }),
            transacoes: repasses.map(r => ({
                id:              r.id,
                passeio:         r.reserva.passeio.titulo,
                dataPasseio:     r.reserva.data_disponivel.data_hora_inicio,
                valorBruto:      parseFloat(r.valor_bruto_transacao),
                comissao:        parseFloat(r.valor_comissao_sistema),
                valorLiquido:    parseFloat(r.valor_liquido_guia),
                status:          r.status_repasse,
                dataRepasse:     r.data_efetiva_repasse,
                dataPrevista:    r.data_prevista_repasse,
                metodo:          r.pagamento?.metodo_pagamento || '—',
                codigoReserva:   r.reserva.codigo_reserva,
            })),
        });
    } catch (e) {
        if (e.status) return res.status(e.status).json({ message: e.message });
        console.error('Erro /api/guia/financeiro:', e);
        res.status(500).json({ message: 'Erro interno.' });
    }
});

// Avaliações dos passeios do guia
app.get('/api/guia/avaliacoes', authMiddleware, async (req, res) => {
    try {
        const guia = await getGuia(req.usuario.id);
        const { page = 1, passeioId, nota } = req.query;
        const take = 8, skip = (parseInt(page) - 1) * take;

        const where = { passeio: { guia_id: guia.id }, status: 'aprovada' };
        if (passeioId && passeioId !== 'all') where.passeio_id = parseInt(passeioId);
        if (nota && nota !== 'all')           where.nota = parseInt(nota);

        const [total, avaliacoes, todasNotas] = await Promise.all([
            prisma.avaliacao.count({ where }),
            prisma.avaliacao.findMany({
                where,
                include: {
                    usuario:  { select: { nome_completo: true, avatar_url: true } },
                    passeio:  { select: { id: true, titulo: true } },
                },
                orderBy: { data_avaliacao: 'desc' },
                skip, take,
            }),
            prisma.avaliacao.findMany({
                where: { passeio: { guia_id: guia.id }, status: 'aprovada' },
                select: { nota: true }
            }),
        ]);

        const mediaGeral = todasNotas.length > 0
            ? (todasNotas.reduce((s, a) => s + a.nota, 0) / todasNotas.length).toFixed(1)
            : null;
        const dist = [5, 4, 3, 2, 1].map(n => ({
            nota: n,
            count: todasNotas.filter(a => a.nota === n).length,
        }));

        res.json({
            total, page: parseInt(page), pages: Math.ceil(total / take),
            mediaGeral, totalAvaliacoes: todasNotas.length,
            estrelas5: todasNotas.filter(a => a.nota === 5).length,
            semResposta: avaliacoes.filter(a => !a.resposta_do_guia).length,
            distribuicao: dist,
            avaliacoes: avaliacoes.map(a => ({
                id:           a.id,
                passeio:      a.passeio.titulo,
                passeioId:    a.passeio.id,
                cliente:      a.usuario.nome_completo,
                avatar:       a.usuario.avatar_url,
                nota:         a.nota,
                titulo:       a.titulo,
                comentario:   a.comentario,
                resposta:     a.resposta_do_guia,
                data:         a.data_avaliacao,
            })),
        });
    } catch (e) {
        if (e.status) return res.status(e.status).json({ message: e.message });
        console.error('Erro /api/guia/avaliacoes:', e);
        res.status(500).json({ message: 'Erro interno.' });
    }
});

// Calendário do guia (reservas + bloqueios por mês)
app.get('/api/guia/calendario', authMiddleware, async (req, res) => {
    try {
        const guia = await getGuia(req.usuario.id);
        const mes = parseInt(req.query.mes) || new Date().getMonth() + 1;
        const ano = parseInt(req.query.ano) || new Date().getFullYear();

        const inicio = new Date(ano, mes - 1, 1);
        const fim    = new Date(ano, mes, 0, 23, 59, 59);

        const [reservas, bloqueios] = await Promise.all([
            prisma.reserva.findMany({
                where: {
                    passeio: { guia_id: guia.id },
                    status_reserva: { in: ['confirmada', 'concluida'] },
                    data_disponivel: { data_hora_inicio: { gte: inicio, lte: fim } },
                },
                include: {
                    passeio:        { select: { titulo: true } },
                    data_disponivel: { select: { data_hora_inicio: true } },
                    pagamento:      { select: { dados_pagamento: true } },
                },
            }),
            prisma.bloqueioCalendario.findMany({
                where: {
                    guia_id: guia.id,
                    data_inicio: { lte: fim },
                    data_fim:    { gte: inicio },
                },
            }),
        ]);

        res.json({
            reservas: reservas.map(r => ({
                id:          r.id,
                passeio:     r.passeio.titulo,
                dataHora:    r.data_disponivel.data_hora_inicio,
                participantes: r.pagamento?.dados_pagamento?.participantes || 1,
                status:      r.status_reserva,
                codigo:      r.codigo_reserva,
            })),
            bloqueios: bloqueios.map(b => ({
                id:         b.id,
                dataInicio: b.data_inicio,
                dataFim:    b.data_fim,
                tipo:       b.tipo,
                motivo:     b.motivo,
            })),
        });
    } catch (e) {
        if (e.status) return res.status(e.status).json({ message: e.message });
        console.error('Erro /api/guia/calendario:', e);
        res.status(500).json({ message: 'Erro interno.' });
    }
});

// Criar bloqueio de calendário
app.post('/api/guia/calendario/bloqueio', authMiddleware, async (req, res) => {
    try {
        const guia = await getGuia(req.usuario.id);
        const { dataInicio, dataFim, tipo, motivo } = req.body;
        if (!dataInicio || !dataFim) return res.status(400).json({ message: 'Datas obrigatórias.' });

        const inicio = new Date(dataInicio);
        const fim    = new Date(dataFim);
        if (isNaN(inicio) || isNaN(fim) || fim < inicio) {
            return res.status(400).json({ message: 'Período de datas inválido.' });
        }

        const bloqueio = await prisma.bloqueioCalendario.create({
            data: { guia_id: guia.id, data_inicio: inicio, data_fim: fim, tipo: tipo || 'dia_inteiro', motivo: motivo || null }
        });
        res.status(201).json(bloqueio);
    } catch (e) {
        if (e.status) return res.status(e.status).json({ message: e.message });
        console.error('Erro criar bloqueio:', e);
        res.status(500).json({ message: 'Erro interno.' });
    }
});

// Remover bloqueio
app.delete('/api/guia/calendario/bloqueio/:id', authMiddleware, async (req, res) => {
    try {
        const guia = await getGuia(req.usuario.id);
        const id = parseInt(req.params.id);
        const bloqueio = await prisma.bloqueioCalendario.findUnique({ where: { id } });
        if (!bloqueio || bloqueio.guia_id !== guia.id) {
            return res.status(404).json({ message: 'Bloqueio não encontrado.' });
        }
        await prisma.bloqueioCalendario.delete({ where: { id } });
        res.json({ message: 'Bloqueio removido.' });
    } catch (e) {
        if (e.status) return res.status(e.status).json({ message: e.message });
        console.error('Erro remover bloqueio:', e);
        res.status(500).json({ message: 'Erro interno.' });
    }
});

// Guia responde a uma avaliação
app.patch('/api/avaliacoes/:id/resposta', authMiddleware, async (req, res) => {
    try {
        const guia = await getGuia(req.usuario.id);
        const id = parseInt(req.params.id);
        const { resposta } = req.body;
        if (!resposta?.trim()) return res.status(400).json({ message: 'Resposta não pode ser vazia.' });

        const avaliacao = await prisma.avaliacao.findUnique({
            where: { id },
            include: { passeio: { select: { guia_id: true } } },
        });
        if (!avaliacao) return res.status(404).json({ message: 'Avaliação não encontrada.' });
        if (avaliacao.passeio.guia_id !== guia.id) return res.status(403).json({ message: 'Sem permissão.' });

        const updated = await prisma.avaliacao.update({
            where: { id },
            data: { resposta_do_guia: resposta.trim(), data_resposta: new Date() },
        });
        res.json({ message: 'Resposta salva.', resposta: updated.resposta_do_guia });
    } catch (e) {
        if (e.status) return res.status(e.status).json({ message: e.message });
        console.error('Erro resposta avaliação:', e);
        res.status(500).json({ message: 'Erro interno.' });
    }
});

// ── PERFIL PÚBLICO DE GUIA ────────────────────────────────────────────────────
app.get('/api/guias/:id', async (req, res) => {
    try {
        const guiaId = parseInt(req.params.id);
        if (isNaN(guiaId)) return res.status(400).json({ message: 'ID inválido.' });

        const perfil = await prisma.perfilDeGuia.findUnique({
            where: { id: guiaId },
            include: {
                usuario: {
                    select: {
                        avatar_url: true,
                        criado_em: true,
                        preferencias_notificacao: true,
                    }
                },
                passeios: {
                    where: { status: 'ativo', deleted_at: null },
                    orderBy: { criado_em: 'desc' },
                    take: 6,
                    select: {
                        id: true, titulo: true, descricao_curta: true,
                        preco: true, duracao_horas: true, dificuldade: true,
                        localizacao_geral: true, imagem_principal_url: true,
                        _count: { select: { avaliacoes: true } },
                        avaliacoes: {
                            where: { status: 'aprovada' },
                            select: { nota: true },
                        }
                    }
                },
            }
        });

        if (!perfil) return res.status(404).json({ message: 'Guia não encontrado.' });

        // Avaliações recentes para exibir no perfil
        const avaliacoes = await prisma.avaliacao.findMany({
            where: {
                passeio: { guia_id: perfil.id },
                status: 'aprovada',
            },
            orderBy: { data_avaliacao: 'desc' },
            take: 6,
            select: {
                id: true, nota: true, titulo: true, comentario: true, data_avaliacao: true,
                usuario: { select: { nome_completo: true, avatar_url: true } },
                passeio: { select: { titulo: true } },
            }
        });

        // Estatísticas agregadas
        const statsAgg = await prisma.avaliacao.aggregate({
            where: { passeio: { guia_id: perfil.id }, status: 'aprovada' },
            _avg: { nota: true },
            _count: { id: true },
        });

        const totalPasseios = await prisma.passeio.count({
            where: { guia_id: perfil.id, status: 'ativo', deleted_at: null }
        });

        const prefs = perfil.usuario.preferencias_notificacao || {};

        res.json({
            id: perfil.id,
            nome_publico: perfil.nome_publico,
            tagline: perfil.tagline,
            bio_publica: perfil.bio_publica,
            numero_cadastur: perfil.numero_cadastur,
            status_verificacao: perfil.status_verificacao,
            avatar_url: perfil.usuario.avatar_url,
            banner_url: prefs.banner_url || null,
            idiomas: prefs.idiomas || [],
            criado_em: perfil.usuario.criado_em,
            total_passeios: totalPasseios,
            media_nota: statsAgg._avg.nota ? parseFloat(statsAgg._avg.nota.toFixed(1)) : null,
            total_avaliacoes: statsAgg._count.id,
            passeios: perfil.passeios.map(p => ({
                ...p,
                preco: parseFloat(p.preco),
                duracao_horas: parseFloat(p.duracao_horas),
                media_nota: p.avaliacoes.length
                    ? parseFloat((p.avaliacoes.reduce((s, a) => s + a.nota, 0) / p.avaliacoes.length).toFixed(1))
                    : null,
                total_avaliacoes: p._count.avaliacoes,
            })),
            avaliacoes,
        });
    } catch (error) {
        console.error('Erro GET /api/guias/:id:', error);
        res.status(500).json({ message: 'Erro interno.' });
    }
});

// GET /api/stats/public — platform stats (no auth required)
app.get('/api/stats/public', async (req, res) => {
    try {
        const [passeios, guias, avaliacoes] = await Promise.all([
            prisma.passeio.count({ where: { status: 'ativo' } }).catch(() => 0),
            prisma.usuario.count({ where: { tipo_de_usuario: 'guia', deleted_at: null } }).catch(() => 0),
            prisma.avaliacao.count().catch(() => 0),
        ]);
        res.json({ passeios, guias, avaliacoes });
    } catch {
        res.status(500).json({ message: 'Erro interno.' });
    }
});

// ROTA PARA BUSCAR TODOS OS PASSEIOS (PÚBLICA)
app.get('/api/passeios', async (req, res) => {
    try {
        const passeios = await prisma.passeio.findMany({
            where: {
                status: {
                    in: ['ativo', 'pendente_aprovacao']
                }
            },
            include: {
                categoria: { select: { nome: true, slug: true } },
                avaliacoes: { select: { nota: true } }
            }
        });

        const passeiosComAvaliacao = passeios.map(passeio => {
            const totalAvaliacoes = passeio.avaliacoes.length;
            const somaNotas = passeio.avaliacoes.reduce((acc, avaliacao) => acc + avaliacao.nota, 0);
            const media = totalAvaliacoes > 0 ? (somaNotas / totalAvaliacoes) : 0;
            const { avaliacoes, ...restoDoPasseio } = passeio;
            return {
                ...restoDoPasseio,
                rating: parseFloat(media.toFixed(1)),
                reviews: totalAvaliacoes
            };
        });

        res.status(200).json(passeiosComAvaliacao);
    } catch (error) {
        console.error("Erro ao buscar passeios:", error);
        res.status(500).json({ message: 'Erro interno ao buscar os passeios.' });
    }
});

// ROTA PARA BUSCAR UM PASSEIO ESPECÍFICO POR ID (PÚBLICA)
app.get('/api/passeios/:id', async (req, res) => {
    try {
        const { id } = req.params;
        if (!id || isNaN(parseInt(id))) {
            return res.status(400).json({ message: 'ID de passeio inválido.' });
        }

        const passeio = await prisma.passeio.findUnique({
            where: { id: parseInt(id) },
            include: {
                categoria: { select: { nome: true, slug: true } },
                guia: { 
                    select: { 
                        id: true,
                        nome_publico: true,
                        bio_publica: true,
                        tagline: true,
                        usuario: {
                            select: {
                                avatar_url: true
                            }
                        }
                    } 
                },
                avaliacoes: {
                     select: {
                        nota: true,
                        titulo: true,
                        comentario: true,
                        data_avaliacao: true,
                        usuario: {
                            select: {
                                nome_completo: true,
                                avatar_url: true
                            }
                        }
                    },
                    orderBy: {
                        data_avaliacao: 'desc'
                    }
                },
                tags: { include: { tag: true } },
                datas_disponiveis: {
                    select: {
                        id: true,
                        data_hora_inicio: true,
                        vagas_maximas: true,
                        vagas_ocupadas: true
                    },
                    orderBy: {
                        data_hora_inicio: 'asc'
                    }
                }
            }
        });

        if (!passeio) {
            return res.status(404).json({ message: 'Passeio não encontrado.' });
        }

        const totalAvaliacoes = passeio.avaliacoes.length;
        const somaNotas = passeio.avaliacoes.reduce((acc, avaliacao) => acc + avaliacao.nota, 0);
        const media = totalAvaliacoes > 0 ? (somaNotas / totalAvaliacoes) : 0;

        const passeioFinal = {
            ...passeio,
            rating: parseFloat(media.toFixed(1)),
            reviews: totalAvaliacoes,
            tags: passeio.tags.map(t => t.tag.nome)
        };
        
        res.status(200).json(passeioFinal);
    } catch (error) {
        console.error(`Erro ao buscar passeio com ID ${req.params.id}:`, error);
        res.status(500).json({ message: 'Erro interno ao buscar o passeio.' });
    }
});

// ROTA PARA CRIAR UMA NOVA RESERVA (PROTEGIDA)
app.post('/api/reservas', authMiddleware, async (req, res) => {
    const { passeioId, dataDisponivelId, participantes, valorTotal, observacoesCliente } = req.body;
    const usuarioId = req.usuario.id;

    if (!passeioId || !dataDisponivelId || !participantes || !valorTotal) {
        return res.status(400).json({ message: 'Dados da reserva incompletos.' });
    }

    try {
        const resultado = await prisma.$transaction(async (tx) => {
            const dataDisponivel = await tx.dataDisponivel.findFirst({
                where: {
                    id: parseInt(dataDisponivelId),
                    passeio_id: parseInt(passeioId)
                },
            });
            if (!dataDisponivel) {
                throw new Error('Data ou horário não disponível para este passeio.');
            }
            const vagasDisponiveis = dataDisponivel.vagas_maximas - dataDisponivel.vagas_ocupadas;
            if (vagasDisponiveis < participantes) {
                throw new Error(`Não há vagas suficientes. Apenas ${vagasDisponiveis} disponíveis.`);
            }
            await tx.dataDisponivel.update({
                where: {
                    id: parseInt(dataDisponivelId),
                },
                data: {
                    vagas_ocupadas: {
                        increment: participantes
                    }
                }
            });
            const novaReserva = await tx.reserva.create({
                data: {
                    codigo_reserva: `PSR-${Date.now().toString().slice(-8)}`,
                    usuario_id: parseInt(usuarioId),
                    passeio_id: parseInt(passeioId),
                    data_disponivel_id: parseInt(dataDisponivelId),
                    valor_total: parseFloat(valorTotal),
                    status_reserva: 'confirmada',
                    observacoes_cliente: observacoesCliente || null,
                }
            });
            return novaReserva;
        });

        res.status(201).json({ message: 'Reserva criada com sucesso!', reserva: resultado });

    } catch (error) {
        console.error("Erro ao criar reserva:", error);
        res.status(400).json({ message: error.message || 'Não foi possível completar a reserva.' });
    }
});


// ROTA PÚBLICA: depoimentos em destaque para a home
app.get('/api/avaliacoes/destaque', async (req, res) => {
    try {
        const avaliacoes = await prisma.avaliacao.findMany({
            where: { comentario: { not: null } },
            orderBy: { nota: 'desc' },
            take: 6,
            select: {
                nota: true,
                titulo: true,
                comentario: true,
                data_avaliacao: true,
                usuario: { select: { nome_completo: true, avatar_url: true } },
                passeio: { select: { titulo: true } }
            }
        });
        res.json(avaliacoes);
    } catch (error) {
        console.error('Erro ao buscar depoimentos:', error);
        res.status(500).json({ message: 'Erro ao buscar depoimentos.' });
    }
});

// --- LISTAR RESERVAS DO USUÁRIO LOGADO (PROTEGIDA) ---
app.get('/api/reservas', authMiddleware, async (req, res) => {
    try {
        const reservas = await prisma.reserva.findMany({
            where: { usuario_id: req.usuario.id },
            include: {
                passeio: {
                    select: { id: true, titulo: true, imagem_principal_url: true, localizacao_geral: true }
                },
                data_disponivel: {
                    select: { data_hora_inicio: true }
                },
                pagamento: {
                    select: { metodo_pagamento: true, status: true, dados_pagamento: true }
                }
            },
            orderBy: { data_reserva: 'desc' }
        });

        const formatadas = reservas.map(r => ({
            ...r,
            valor_total: parseFloat(r.valor_total),
        }));

        res.json(formatadas);
    } catch (error) {
        console.error('Erro ao buscar reservas:', error);
        res.status(500).json({ message: 'Erro ao buscar suas reservas.' });
    }
});


// --- PRÓXIMOS PASSEIOS DO USUÁRIO (reservas confirmadas no futuro) ---
app.get('/api/reservas/proximos', authMiddleware, async (req, res) => {
    try {
        const agora = new Date();
        const reservas = await prisma.reserva.findMany({
            where: {
                usuario_id: req.usuario.id,
                status_reserva: 'confirmada',
                data_disponivel: { data_hora_inicio: { gte: agora } }
            },
            include: {
                passeio: {
                    select: {
                        id: true,
                        titulo: true,
                        imagem_principal_url: true,
                        localizacao_geral: true,
                        guia: { select: { nome_publico: true } }
                    }
                },
                data_disponivel: { select: { data_hora_inicio: true } }
            },
            orderBy: { data_disponivel: { data_hora_inicio: 'asc' } }
        });
        res.json(reservas.map(r => ({ ...r, valor_total: parseFloat(r.valor_total) })));
    } catch (error) {
        console.error('Erro ao buscar próximos passeios:', error);
        res.status(500).json({ message: 'Erro ao buscar seus próximos passeios.' });
    }
});


// --- CONTAR AVALIAÇÕES DO USUÁRIO (PROTEGIDA) ---
app.get('/api/minhas-avaliacoes/count', authMiddleware, async (req, res) => {
    try {
        const total = await prisma.avaliacao.count({ where: { usuario_id: req.usuario.id } });
        res.json({ total });
    } catch (error) {
        res.status(500).json({ total: 0 });
    }
});


// --- CANCELAR UMA RESERVA DO USUÁRIO (PROTEGIDA) ---
app.patch('/api/reservas/:id/cancelar', authMiddleware, async (req, res) => {
    const reservaId = parseInt(req.params.id);
    const usuarioId = req.usuario.id;

    try {
        const reserva = await prisma.reserva.findFirst({
            where: { id: reservaId, usuario_id: usuarioId }
        });

        if (!reserva) {
            return res.status(404).json({ message: 'Reserva não encontrada.' });
        }
        if (reserva.status_reserva === 'cancelada_pelo_usuario' || reserva.status_reserva === 'concluida') {
            return res.status(400).json({ message: 'Esta reserva já está cancelada ou concluída.' });
        }

        await prisma.$transaction(async (tx) => {
            await tx.reserva.update({
                where: { id: reservaId },
                data: { status_reserva: 'cancelada_pelo_usuario' }
            });
            // Devolve as vagas
            await tx.dataDisponivel.update({
                where: { id: reserva.data_disponivel_id },
                data: { vagas_ocupadas: { decrement: 1 } }
            });
        });

        res.json({ message: 'Reserva cancelada com sucesso.' });
    } catch (error) {
        console.error('Erro ao cancelar reserva:', error);
        res.status(500).json({ message: 'Erro ao cancelar a reserva.' });
    }
});


// ──────────────────────────────────────────────────
// SISTEMA DE CHECK-IN
// ──────────────────────────────────────────────────

const COMISSAO_PLATAFORMA = 0.10; // 10%

async function criarRepasse(tx, reserva) {
    const pagamento = await tx.pagamento.findUnique({ where: { reserva_id: reserva.id } });
    if (!pagamento) return null;

    const existente = await tx.repasse.findUnique({ where: { pagamento_id: pagamento.id } });
    if (existente) return existente;

    const passeio = await tx.passeio.findUnique({ where: { id: reserva.passeio_id } });
    const valorBruto      = parseFloat(reserva.valor_total);
    const valorComissao   = parseFloat((valorBruto * COMISSAO_PLATAFORMA).toFixed(2));
    const valorLiquido    = parseFloat((valorBruto - valorComissao).toFixed(2));

    return tx.repasse.create({
        data: {
            pagamento_id:                 pagamento.id,
            reserva_id:                   reserva.id,
            guia_id:                      passeio.guia_id,
            valor_bruto_transacao:        valorBruto,
            percentual_comissao_aplicado: COMISSAO_PLATAFORMA * 100,
            valor_comissao_sistema:       valorComissao,
            valor_liquido_guia:           valorLiquido,
            status_repasse:               'pendente',
        }
    });
}

// Verificar código (não altera status — só retorna detalhes)
app.post('/api/check-in/verificar', authMiddleware, async (req, res) => {
    const { codigo } = req.body;
    if (!codigo) return res.status(400).json({ message: 'Código obrigatório.' });

    try {
        const guia = await prisma.perfilDeGuia.findUnique({ where: { usuario_id: req.usuario.id } });
        if (!guia) return res.status(403).json({ message: 'Apenas guias podem fazer check-in.' });

        const reserva = await prisma.reserva.findFirst({
            where: { codigo_reserva: codigo.trim().toUpperCase() },
            include: {
                passeio: { select: { id: true, titulo: true, guia_id: true, localizacao_geral: true } },
                data_disponivel: { select: { data_hora_inicio: true, vagas_maximas: true } },
                usuario: { select: { nome_completo: true, email: true } },
                pagamento: { select: { dados_pagamento: true, metodo_pagamento: true } }
            }
        });

        if (!reserva) return res.status(404).json({ message: 'Código não encontrado. Verifique e tente novamente.' });
        if (reserva.passeio.guia_id !== guia.id) return res.status(403).json({ message: 'Este código não pertence a um dos seus passeios.' });

        const statusOk = ['confirmada', 'pendente_pagamento'];
        const jaFeito  = reserva.status_reserva === 'concluida';

        const nomeCliente = reserva.usuario.nome_completo;
        const iniciais    = nomeCliente.split(' ').filter(Boolean).slice(0, 2).map(p => p[0].toUpperCase() + '.').join(' ');
        const emailMask   = reserva.usuario.email.replace(/(.{2}).+(@.+)/, '$1***$2');
        const participantes = reserva.pagamento?.dados_pagamento?.participantes || 1;

        res.json({
            reservaId:     reserva.id,
            codigo:        reserva.codigo_reserva,
            passeio:       reserva.passeio.titulo,
            local:         reserva.passeio.localizacao_geral,
            dataHora:      reserva.data_disponivel.data_hora_inicio,
            participantes,
            valorTotal:    parseFloat(reserva.valor_total),
            metodo:        reserva.pagamento?.metodo_pagamento || 'card',
            clienteIniciais: iniciais,
            clienteEmail:  emailMask,
            status:        reserva.status_reserva,
            podeConfirmar: statusOk.includes(reserva.status_reserva),
            jaRealizado:   jaFeito,
        });
    } catch (error) {
        console.error('Erro ao verificar check-in:', error);
        res.status(500).json({ message: 'Erro interno ao verificar o código.' });
    }
});

// Confirmar check-in (altera status para concluida + cria Repasse)
app.post('/api/check-in/confirmar', authMiddleware, async (req, res) => {
    const { reservaId } = req.body;
    if (!reservaId) return res.status(400).json({ message: 'reservaId obrigatório.' });

    try {
        const guia = await prisma.perfilDeGuia.findUnique({ where: { usuario_id: req.usuario.id } });
        if (!guia) return res.status(403).json({ message: 'Apenas guias podem confirmar check-in.' });

        const reserva = await prisma.reserva.findFirst({
            where: { id: parseInt(reservaId) },
            include: { passeio: { select: { guia_id: true } } }
        });

        if (!reserva) return res.status(404).json({ message: 'Reserva não encontrada.' });
        if (reserva.passeio.guia_id !== guia.id) return res.status(403).json({ message: 'Acesso negado.' });
        if (reserva.status_reserva === 'concluida') return res.status(400).json({ message: 'Check-in já realizado para esta reserva.' });
        if (!['confirmada', 'pendente_pagamento'].includes(reserva.status_reserva)) {
            return res.status(400).json({ message: 'Esta reserva não pode ser confirmada.' });
        }

        await prisma.$transaction(async (tx) => {
            await tx.reserva.update({
                where: { id: reserva.id },
                data:  { status_reserva: 'concluida' }
            });
            await criarRepasse(tx, reserva);
        });

        res.json({ message: 'Check-in confirmado com sucesso! Cliente marcado como presente.' });
    } catch (error) {
        console.error('Erro ao confirmar check-in:', error);
        res.status(500).json({ message: 'Erro interno ao confirmar check-in.' });
    }
});

// Reportar não-comparecimento
app.post('/api/reservas/:id/nao-compareceu', authMiddleware, async (req, res) => {
    const reservaId = parseInt(req.params.id);

    try {
        const guia = await prisma.perfilDeGuia.findUnique({ where: { usuario_id: req.usuario.id } });
        if (!guia) return res.status(403).json({ message: 'Apenas guias podem reportar não-comparecimento.' });

        const reserva = await prisma.reserva.findFirst({
            where: { id: reservaId },
            include: {
                passeio:        { select: { guia_id: true, titulo: true } },
                data_disponivel: { select: { data_hora_inicio: true } }
            }
        });

        if (!reserva) return res.status(404).json({ message: 'Reserva não encontrada.' });
        if (reserva.passeio.guia_id !== guia.id) return res.status(403).json({ message: 'Acesso negado.' });
        if (reserva.status_reserva !== 'confirmada') {
            return res.status(400).json({ message: 'Apenas reservas confirmadas podem ser marcadas como não-comparecimento.' });
        }

        // Só permite após o horário do passeio (+ 30 min de tolerância)
        const inicioPasseio = new Date(reserva.data_disponivel.data_hora_inicio);
        const agora = new Date();
        const diffMin = (agora - inicioPasseio) / 60000;
        if (diffMin < 30) {
            const faltam = Math.ceil(30 - diffMin);
            return res.status(400).json({
                message: `Aguarde o início do passeio + 30 minutos para reportar não-comparecimento. Faltam ${faltam} minuto(s).`
            });
        }

        await prisma.$transaction(async (tx) => {
            await tx.reserva.update({
                where: { id: reservaId },
                data:  { status_reserva: 'nao_compareceu' }
            });
            // Guia recebe mesmo assim — cria Repasse pendente para o admin processar
            await criarRepasse(tx, reserva);
        });

        res.json({ message: 'Não-comparecimento registrado. O repasse será processado pelo administrador.' });
    } catch (error) {
        console.error('Erro ao registrar não-comparecimento:', error);
        res.status(500).json({ message: 'Erro interno.' });
    }
});

// Reservas de hoje do guia (para lista no painel de check-in)
app.get('/api/guia/reservas-hoje', authMiddleware, async (req, res) => {
    try {
        const guia = await prisma.perfilDeGuia.findUnique({ where: { usuario_id: req.usuario.id } });
        if (!guia) return res.status(403).json({ message: 'Apenas guias.' });

        const inicioDia = new Date(); inicioDia.setHours(0, 0, 0, 0);
        const fimDia    = new Date(); fimDia.setHours(23, 59, 59, 999);

        const reservas = await prisma.reserva.findMany({
            where: {
                status_reserva: { in: ['confirmada', 'concluida', 'nao_compareceu'] },
                data_disponivel: { data_hora_inicio: { gte: inicioDia, lte: fimDia } },
                passeio:         { guia_id: guia.id }
            },
            include: {
                passeio:        { select: { id: true, titulo: true } },
                data_disponivel: { select: { data_hora_inicio: true } },
                usuario:        { select: { nome_completo: true } },
                pagamento:      { select: { dados_pagamento: true } }
            },
            orderBy: { data_disponivel: { data_hora_inicio: 'asc' } }
        });

        const resultado = reservas.map(r => {
            const nome = r.usuario.nome_completo;
            const iniciais = nome.split(' ').filter(Boolean).slice(0, 2).map(p => p[0].toUpperCase() + '.').join(' ');
            const participantes = r.pagamento?.dados_pagamento?.participantes || 1;
            return {
                id:             r.id,
                codigo:         r.codigo_reserva,
                passeio:        r.passeio.titulo,
                passeioId:      r.passeio.id,
                dataHora:       r.data_disponivel.data_hora_inicio,
                clienteIniciais: iniciais,
                participantes,
                valorTotal:     parseFloat(r.valor_total),
                status:         r.status_reserva,
            };
        });

        res.json(resultado);
    } catch (error) {
        console.error('Erro ao buscar reservas de hoje:', error);
        res.status(500).json({ message: 'Erro ao buscar reservas.' });
    }
});


// ── OCORRÊNCIAS (lado do cliente) ─────────────────────────────────────────────

const TIPO_OCORRENCIA_VALIDOS = [
    'guia_nao_apareceu',
    'passeio_cancelado_sem_aviso',
    'qualidade_abaixo_esperada',
    'seguranca_comprometida',
    'outro',
];

// Abrir ocorrência (cliente)
app.post('/api/reservas/:id/ocorrencia', authMiddleware, async (req, res) => {
    const reservaId = parseInt(req.params.id);
    const { tipo, descricao } = req.body;

    if (!tipo || !TIPO_OCORRENCIA_VALIDOS.includes(tipo)) {
        return res.status(400).json({ message: 'Tipo de ocorrência inválido.' });
    }
    if (!descricao || descricao.trim().length < 10) {
        return res.status(400).json({ message: 'Descreva o problema com pelo menos 10 caracteres.' });
    }

    try {
        const reserva = await prisma.reserva.findFirst({
            where: { id: reservaId, usuario_id: req.usuario.id },
            include: { data_disponivel: true }
        });

        if (!reserva) {
            return res.status(404).json({ message: 'Reserva não encontrada.' });
        }

        // Guia não apareceu: exige que o horário do passeio já tenha passado
        if (tipo === 'guia_nao_apareceu' || tipo === 'passeio_cancelado_sem_aviso') {
            const agora = new Date();
            const inicio = new Date(reserva.data_disponivel.data_hora_inicio);
            if (agora < inicio) {
                return res.status(400).json({ message: 'Este tipo de ocorrência só pode ser aberto após o horário de início do passeio.' });
            }
        }

        // Impedir duplicata aberta para a mesma reserva+tipo
        const duplicata = await prisma.ocorrencia.findFirst({
            where: {
                reserva_id: reservaId,
                tipo,
                status: { in: ['aberta', 'em_analise'] }
            }
        });
        if (duplicata) {
            return res.status(409).json({ message: 'Já existe uma ocorrência aberta deste tipo para esta reserva.' });
        }

        const ocorrencia = await prisma.ocorrencia.create({
            data: {
                reserva_id:   reservaId,
                usuario_id:   req.usuario.id,
                tipo,
                descricao:    descricao.trim(),
                status:       'aberta',
            }
        });

        res.status(201).json({ message: 'Ocorrência registrada. Nossa equipe analisará em breve.', ocorrencia });
    } catch (error) {
        console.error('Erro ao criar ocorrência:', error);
        res.status(500).json({ message: 'Erro interno ao registrar ocorrência.' });
    }
});

// Listar ocorrências do cliente autenticado
app.get('/api/minhas-ocorrencias', authMiddleware, async (req, res) => {
    try {
        const ocorrencias = await prisma.ocorrencia.findMany({
            where: { usuario_id: req.usuario.id },
            include: {
                reserva: {
                    select: {
                        codigo_reserva: true,
                        passeio:        { select: { titulo: true } }
                    }
                }
            },
            orderBy: { criado_em: 'desc' }
        });

        res.json(ocorrencias.map(o => ({
            id:             o.id,
            tipo:           o.tipo,
            descricao:      o.descricao,
            status:         o.status,
            resolucao:      o.resolucao_admin,
            criadoEm:       o.criado_em,
            codigoReserva:  o.reserva.codigo_reserva,
            passeio:        o.reserva.passeio?.titulo || '—',
        })));
    } catch (error) {
        console.error('Erro ao listar ocorrências:', error);
        res.status(500).json({ message: 'Erro interno.' });
    }
});

// --- STRIPE: CRIAR SESSÃO DE CHECKOUT (PROTEGIDA) ---
app.post('/api/checkout-session', authMiddleware, async (req, res) => {
    const { passeioId, dataDisponivelId, participantes } = req.body;
    const usuarioId = req.usuario.id;

    if (!passeioId || !dataDisponivelId || !participantes || parseInt(participantes) <= 0) {
        return res.status(400).json({ message: 'Dados inválidos para iniciar o pagamento.' });
    }

    try {
        const passeio = await prisma.passeio.findUnique({
            where: { id: parseInt(passeioId) }
        });
        if (!passeio) return res.status(404).json({ message: 'Passeio não encontrado.' });

        const dataDisponivel = await prisma.dataDisponivel.findFirst({
            where: { id: parseInt(dataDisponivelId), passeio_id: parseInt(passeioId) }
        });
        if (!dataDisponivel) return res.status(404).json({ message: 'Data não disponível.' });

        const vagasDisponiveis = dataDisponivel.vagas_maximas - dataDisponivel.vagas_ocupadas;
        if (vagasDisponiveis < parseInt(participantes)) {
            return res.status(400).json({ message: `Vagas insuficientes. Restam apenas ${vagasDisponiveis}.` });
        }

        const usuario = await prisma.usuario.findUnique({ where: { id: usuarioId } });
        const precoUnitarioCentavos = Math.round(parseFloat(passeio.preco) * 100);

        const session = await stripe.checkout.sessions.create({
            // Para habilitar PIX e Boleto, adicione 'pix' e 'boleto' aqui
            // (requer conta Stripe ativada para o Brasil)
            payment_method_types: ['card'],
            line_items: [{
                price_data: {
                    currency: 'brl',
                    product_data: {
                        name: passeio.titulo,
                        description: `${parseInt(participantes)} participante(s) — ${passeio.descricao_curta}`.slice(0, 500),
                    },
                    unit_amount: precoUnitarioCentavos,
                },
                quantity: parseInt(participantes),
            }],
            mode: 'payment',
            customer_email: usuario.email,
            metadata: {
                passeioId: passeioId.toString(),
                dataDisponivelId: dataDisponivelId.toString(),
                participantes: participantes.toString(),
                usuarioId: usuarioId.toString(),
            },
            success_url: `${FRONTEND_URL}/reserva-confirmada?session_id={CHECKOUT_SESSION_ID}`,
            cancel_url: `${FRONTEND_URL}/passeio?id=${passeioId}`,
            locale: 'pt-BR',
        });

        res.json({ url: session.url });
    } catch (error) {
        console.error('Erro ao criar sessão Stripe:', error);
        res.status(500).json({ message: 'Erro ao iniciar o pagamento. Verifique a chave do Stripe no .env.' });
    }
});


// --- STRIPE: VERIFICAR PAGAMENTO E CRIAR RESERVA ---
app.get('/api/verificar-pagamento', async (req, res) => {
    const { session_id } = req.query;
    if (!session_id || !session_id.startsWith('cs_')) {
        return res.status(400).json({ message: 'session_id inválido.' });
    }

    try {
        // Idempotência: se a reserva já foi criada para esta sessão, retorna ela
        const pagamentoExistente = await prisma.pagamento.findUnique({
            where: { gateway_transacao_id: session_id },
            include: {
                reserva: {
                    include: {
                        passeio: { select: { titulo: true, imagem_principal_url: true, localizacao_geral: true } },
                        data_disponivel: { select: { data_hora_inicio: true } }
                    }
                }
            }
        });

        if (pagamentoExistente) {
            return res.json({
                sucesso: true,
                reserva: pagamentoExistente.reserva,
                pagamento: { metodo: pagamentoExistente.metodo_pagamento, status: pagamentoExistente.status }
            });
        }

        // Busca a sessão no Stripe
        const session = await stripe.checkout.sessions.retrieve(session_id, {
            expand: ['payment_intent', 'payment_intent.payment_method']
        });

        if (session.payment_status !== 'paid') {
            return res.status(402).json({
                message: 'Pagamento ainda não confirmado.',
                payment_status: session.payment_status
            });
        }

        const { passeioId, dataDisponivelId, participantes, usuarioId } = session.metadata;
        const valorTotal = session.amount_total / 100;

        const resultado = await prisma.$transaction(async (tx) => {
            const dataDisponivel = await tx.dataDisponivel.findFirst({
                where: { id: parseInt(dataDisponivelId), passeio_id: parseInt(passeioId) }
            });
            if (!dataDisponivel) throw new Error('Data não encontrada.');

            const vagasDisponiveis = dataDisponivel.vagas_maximas - dataDisponivel.vagas_ocupadas;
            if (vagasDisponiveis < parseInt(participantes)) {
                throw new Error('Vagas esgotadas. Entre em contato com o suporte.');
            }

            await tx.dataDisponivel.update({
                where: { id: parseInt(dataDisponivelId) },
                data: { vagas_ocupadas: { increment: parseInt(participantes) } }
            });

            const novaReserva = await tx.reserva.create({
                data: {
                    codigo_reserva: `PSR-${Date.now().toString().slice(-8)}`,
                    usuario_id: parseInt(usuarioId),
                    passeio_id: parseInt(passeioId),
                    data_disponivel_id: parseInt(dataDisponivelId),
                    valor_total: valorTotal,
                    status_reserva: 'confirmada',
                },
                include: {
                    passeio: { select: { titulo: true, imagem_principal_url: true, localizacao_geral: true } },
                    data_disponivel: { select: { data_hora_inicio: true } }
                }
            });

            const metodoPagamento = session.payment_intent?.payment_method?.type || 'card';

            const novoPagamento = await tx.pagamento.create({
                data: {
                    reserva_id: novaReserva.id,
                    gateway_nome: 'stripe',
                    gateway_transacao_id: session_id,
                    status: 'aprovado',
                    valor: valorTotal,
                    metodo_pagamento: metodoPagamento,
                    dados_pagamento: {
                        stripe_session_id: session_id,
                        stripe_payment_intent: session.payment_intent?.id || null,
                        participantes: parseInt(participantes),
                    }
                }
            });

            return { reserva: novaReserva, pagamento: novoPagamento };
        });

        res.json({
            sucesso: true,
            reserva: resultado.reserva,
            pagamento: { metodo: resultado.pagamento.metodo_pagamento, status: resultado.pagamento.status }
        });

    } catch (error) {
        console.error('Erro ao verificar pagamento:', error);
        res.status(500).json({ message: error.message || 'Erro ao confirmar o pagamento.' });
    }
});


// --- STRIPE: WEBHOOK (para uso em produção) ---
// Configure em https://dashboard.stripe.com/test/webhooks com evento checkout.session.completed
app.post('/api/stripe-webhook', express.raw({ type: 'application/json' }), async (req, res) => {
    const sig = req.headers['stripe-signature'];
    const webhookSecret = process.env.STRIPE_WEBHOOK_SECRET;

    if (!webhookSecret || !webhookSecret.startsWith('whsec_')) {
        return res.status(200).send('Webhook desabilitado (sem secret).');
    }

    let event;
    try {
        event = stripe.webhooks.constructEvent(req.body, sig, webhookSecret);
    } catch (err) {
        console.error('Webhook signature inválida:', err.message);
        return res.status(400).send(`Webhook Error: ${err.message}`);
    }

    if (event.type === 'checkout.session.completed') {
        const session = event.data.object;
        if (session.payment_status === 'paid') {
            // Dispara a mesma lógica de criação de reserva via GET interno
            try {
                await fetch(`http://localhost:${process.env.PORT || 3001}/api/verificar-pagamento?session_id=${session.id}`);
            } catch (e) {
                console.error('Webhook: erro ao processar sessão', e.message);
            }
        }
    }

    res.json({ received: true });
});


// ─────────────────────────────────────────────────────────
// ROTAS DE CONVERSAS / MENSAGENS
// ─────────────────────────────────────────────────────────

// GET /api/conversas — lista todas as conversas do usuário logado
app.get('/api/conversas', authMiddleware, async (req, res) => {
    const usuarioId = req.usuario.id;
    try {
        const participacoes = await prisma.conversaParticipante.findMany({
            where: { usuario_id: usuarioId },
            include: {
                conversa: {
                    include: {
                        participantes: {
                            include: { usuario: { select: { id: true, nome_completo: true, avatar_url: true, tipo_de_usuario: true } } }
                        },
                        mensagens: {
                            orderBy: { criado_em: 'desc' },
                            take: 1,
                            include: { remetente: { select: { id: true, nome_completo: true, avatar_url: true } } }
                        },
                        passeio: { select: { id: true, titulo: true } }
                    }
                }
            },
            orderBy: { conversa: { atualizado_em: 'desc' } }
        });

        // Para calcular "não lidas" — mensagens após data_ultima_leitura do participante
        const conversas = participacoes.map(p => {
            const conv = p.conversa;
            const outroParticipante = conv.participantes.find(cp => cp.usuario_id !== usuarioId);
            const minhaParticipacao = conv.participantes.find(cp => cp.usuario_id === usuarioId);
            const ultimaLeitura = minhaParticipacao ? minhaParticipacao.data_ultima_leitura : null;
            const naoLidas = ultimaLeitura
                ? conv.mensagens.filter(m => m.remetente_id !== usuarioId && new Date(m.criado_em) > new Date(ultimaLeitura)).length
                : conv.mensagens.filter(m => m.remetente_id !== usuarioId).length;
            const ultimo = conv.mensagens[0] || null;
            return {
                id: conv.id,
                passeio: conv.passeio,
                outroUsuario: outroParticipante ? {
                    id: outroParticipante.usuario.id,
                    nome: outroParticipante.usuario.nome_completo,
                    avatar_url: outroParticipante.usuario.avatar_url,
                    tipo_usuario: outroParticipante.usuario.tipo_de_usuario
                } : null,
                ultimaMensagem: ultimo ? { id: ultimo.id, conteudo: ultimo.conteudo, remetente_id: ultimo.remetente_id, criado_em: ultimo.criado_em } : null,
                naoLidas,
                atualizadoEm: conv.atualizado_em
            };
        });

        const totalNaoLidas = conversas.reduce((s, c) => s + c.naoLidas, 0);
        res.json({ conversas, totalNaoLidas });
    } catch (error) {
        console.error('Erro ao listar conversas:', error);
        res.status(500).json({ message: 'Erro ao listar conversas.' });
    }
});

// GET /api/conversas/:id/mensagens — mensagens de uma conversa (atualiza data_ultima_leitura)
app.get('/api/conversas/:id/mensagens', authMiddleware, async (req, res) => {
    const usuarioId = req.usuario.id;
    const conversaId = parseInt(req.params.id);
    try {
        const participacao = await prisma.conversaParticipante.findUnique({
            where: { conversa_id_usuario_id: { conversa_id: conversaId, usuario_id: usuarioId } }
        });
        if (!participacao) return res.status(403).json({ message: 'Acesso negado.' });

        const mensagens = await prisma.mensagem.findMany({
            where: { conversa_id: conversaId },
            include: { remetente: { select: { id: true, nome_completo: true, avatar_url: true } } },
            orderBy: { criado_em: 'asc' }
        });

        // Atualiza data de última leitura
        await prisma.conversaParticipante.update({
            where: { conversa_id_usuario_id: { conversa_id: conversaId, usuario_id: usuarioId } },
            data: { data_ultima_leitura: new Date() }
        });

        const formatted = mensagens.map(m => ({
            id: m.id,
            conversa_id: m.conversa_id,
            remetente_id: m.remetente_id,
            conteudo: m.conteudo,
            criado_em: m.criado_em,
            remetente: { id: m.remetente.id, nome: m.remetente.nome_completo, avatar_url: m.remetente.avatar_url }
        }));

        res.json({ mensagens: formatted });
    } catch (error) {
        console.error('Erro ao buscar mensagens:', error);
        res.status(500).json({ message: 'Erro ao buscar mensagens.' });
    }
});

// POST /api/conversas/:id/mensagens — enviar mensagem
app.post('/api/conversas/:id/mensagens', authMiddleware, async (req, res) => {
    const usuarioId = req.usuario.id;
    const conversaId = parseInt(req.params.id);
    const { conteudo } = req.body;

    if (!conteudo || !conteudo.trim()) {
        return res.status(400).json({ message: 'Mensagem não pode ser vazia.' });
    }

    try {
        const participacao = await prisma.conversaParticipante.findUnique({
            where: { conversa_id_usuario_id: { conversa_id: conversaId, usuario_id: usuarioId } }
        });
        if (!participacao) return res.status(403).json({ message: 'Acesso negado.' });

        const nova = await prisma.mensagem.create({
            data: { conversa_id: conversaId, remetente_id: usuarioId, conteudo: conteudo.trim() },
            include: { remetente: { select: { id: true, nome_completo: true, avatar_url: true } } }
        });

        // Atualiza data_ultima_leitura do remetente e atualizado_em da conversa
        await Promise.all([
            prisma.conversaParticipante.update({
                where: { conversa_id_usuario_id: { conversa_id: conversaId, usuario_id: usuarioId } },
                data: { data_ultima_leitura: new Date() }
            }),
            prisma.conversa.update({ where: { id: conversaId }, data: { atualizado_em: new Date() } })
        ]);

        const mensagem = {
            id: nova.id, conversa_id: nova.conversa_id, remetente_id: nova.remetente_id,
            conteudo: nova.conteudo, criado_em: nova.criado_em,
            remetente: { id: nova.remetente.id, nome: nova.remetente.nome_completo, avatar_url: nova.remetente.avatar_url }
        };
        res.status(201).json({ mensagem });
    } catch (error) {
        console.error('Erro ao enviar mensagem:', error);
        res.status(500).json({ message: 'Erro ao enviar mensagem.' });
    }
});

// POST /api/conversas — criar ou encontrar conversa entre dois usuários
app.post('/api/conversas', authMiddleware, async (req, res) => {
    const usuarioId = req.usuario.id;
    const { outroUsuarioId, passeioId } = req.body;

    if (!outroUsuarioId) {
        return res.status(400).json({ message: 'outroUsuarioId é obrigatório.' });
    }

    try {
        // Procura conversa existente entre os dois usuários
        const conversaExistente = await prisma.conversa.findFirst({
            where: {
                AND: [
                    { participantes: { some: { usuario_id: usuarioId } } },
                    { participantes: { some: { usuario_id: parseInt(outroUsuarioId) } } }
                ]
            }
        });

        if (conversaExistente) {
            return res.json({ conversaId: conversaExistente.id, nova: false });
        }

        // Cria nova conversa
        const novaConversa = await prisma.conversa.create({
            data: {
                passeio_id: passeioId ? parseInt(passeioId) : null,
                participantes: {
                    create: [
                        { usuario_id: usuarioId },
                        { usuario_id: parseInt(outroUsuarioId) }
                    ]
                }
            }
        });

        res.status(201).json({ conversaId: novaConversa.id, nova: true });
    } catch (error) {
        console.error('Erro ao criar/encontrar conversa:', error);
        res.status(500).json({ message: 'Erro ao criar conversa.' });
    }
});

// ================================================================
//  BLOG ROUTES
// ================================================================

// GET /api/blog — lista posts publicados com paginação e filtros
app.get('/api/blog', async (req, res) => {
    try {
        const pagina = Math.max(1, parseInt(req.query.pagina) || 1);
        const limite = Math.min(50, Math.max(1, parseInt(req.query.limite) || 9));
        const skip   = (pagina - 1) * limite;
        const { categoria, busca, tag } = req.query;

        const where = { status: 'publicado' };
        if (categoria) where.categoria = { slug: categoria };
        if (tag) where.tags = { contains: tag };
        if (busca) {
            where.OR = [
                { titulo:     { contains: busca } },
                { resumo:     { contains: busca } },
                { tags:       { contains: busca } },
                { autor_nome: { contains: busca } },
            ];
        }

        const [posts, total] = await Promise.all([
            prisma.postBlog.findMany({
                where,
                include: { categoria: true },
                orderBy: { publicado_em: 'desc' },
                skip,
                take: limite,
            }),
            prisma.postBlog.count({ where }),
        ]);

        res.json({
            posts,
            total,
            paginas: Math.ceil(total / limite),
            pagina,
        });
    } catch (error) {
        console.error('Erro ao buscar posts do blog:', error);
        res.status(500).json({ message: 'Erro interno ao buscar posts.' });
    }
});

// GET /api/blog/categorias — lista categorias com contagem de posts publicados
app.get('/api/blog/categorias', async (req, res) => {
    try {
        const categorias = await prisma.categoriaBlog.findMany({
            include: {
                _count: { select: { posts: { where: { status: 'publicado' } } } },
            },
            orderBy: { nome: 'asc' },
        });
        res.json(categorias);
    } catch (error) {
        console.error('Erro ao buscar categorias do blog:', error);
        res.status(500).json({ message: 'Erro interno.' });
    }
});

// GET /api/blog/:slug — retorna post pelo slug e incrementa visualizações
app.get('/api/blog/:slug', async (req, res) => {
    try {
        const { slug } = req.params;

        // Busca pelo slug; tenta também pelo id numérico para compatibilidade
        let post = await prisma.postBlog.findUnique({
            where: { slug },
            include: { categoria: true },
        });
        if (!post && /^\d+$/.test(slug)) {
            post = await prisma.postBlog.findUnique({
                where: { id: parseInt(slug) },
                include: { categoria: true },
            });
        }

        if (!post || post.status !== 'publicado') {
            return res.status(404).json({ message: 'Post não encontrado.' });
        }

        // Incrementa visualizações de forma assíncrona (não bloqueia resposta)
        prisma.postBlog.update({
            where: { id: post.id },
            data: { visualizacoes: { increment: 1 } },
        }).catch(() => {});

        // Posts relacionados (mesma categoria, exceto o atual)
        const relacionados = await prisma.postBlog.findMany({
            where: {
                status: 'publicado',
                categoria_id: post.categoria_id,
                NOT: { id: post.id },
            },
            include: { categoria: true },
            orderBy: { publicado_em: 'desc' },
            take: 3,
        });

        res.json({ ...post, relacionados });
    } catch (error) {
        console.error('Erro ao buscar post:', error);
        res.status(500).json({ message: 'Erro interno.' });
    }
});

// POST /api/blog — cria novo post (somente admin)
app.post('/api/blog', authMiddleware, async (req, res) => {
    try {
        const usuario = await prisma.usuario.findUnique({ where: { id: req.usuario.id } });
        if (!usuario || usuario.tipo_de_usuario !== 'admin') {
            return res.status(403).json({ message: 'Acesso negado. Somente admins podem criar posts.' });
        }

        const {
            titulo, slug, resumo, conteudo,
            imagem_destaque, imagem_alt,
            autor_nome, autor_avatar_url, autor_bio,
            categoria_id, tags, status,
            tempo_leitura, seo_title, seo_descricao,
        } = req.body;

        if (!titulo || !slug || !resumo || !conteudo || !categoria_id) {
            return res.status(400).json({
                message: 'Campos obrigatórios: titulo, slug, resumo, conteudo, categoria_id.',
            });
        }

        const post = await prisma.postBlog.create({
            data: {
                titulo, slug, resumo, conteudo,
                imagem_destaque: imagem_destaque || null,
                imagem_alt:      imagem_alt      || null,
                autor_nome:      autor_nome      || null,
                autor_avatar_url: autor_avatar_url || null,
                autor_bio:       autor_bio       || null,
                categoria_id:    parseInt(categoria_id),
                tags:            tags ? (Array.isArray(tags) ? JSON.stringify(tags) : tags) : null,
                status:          status          || 'rascunho',
                tempo_leitura:   tempo_leitura   ? parseInt(tempo_leitura) : null,
                seo_title:       seo_title       || null,
                seo_descricao:   seo_descricao   || null,
                publicado_em:    status === 'publicado' ? new Date() : null,
            },
            include: { categoria: true },
        });

        res.status(201).json(post);
    } catch (error) {
        if (error.code === 'P2002') {
            return res.status(400).json({ message: 'Já existe um post com esse slug.' });
        }
        console.error('Erro ao criar post:', error);
        res.status(500).json({ message: 'Erro interno.' });
    }
});

// PUT /api/blog/:id — atualiza post (somente admin)
app.put('/api/blog/:id', authMiddleware, async (req, res) => {
    try {
        const usuario = await prisma.usuario.findUnique({ where: { id: req.usuario.id } });
        if (!usuario || usuario.tipo_de_usuario !== 'admin') {
            return res.status(403).json({ message: 'Acesso negado.' });
        }

        const id      = parseInt(req.params.id);
        const current = await prisma.postBlog.findUnique({ where: { id } });
        if (!current) return res.status(404).json({ message: 'Post não encontrado.' });

        const {
            titulo, slug, resumo, conteudo,
            imagem_destaque, imagem_alt,
            autor_nome, autor_avatar_url, autor_bio,
            categoria_id, tags, status,
            tempo_leitura, seo_title, seo_descricao,
        } = req.body;

        const data = {};
        if (titulo          !== undefined) data.titulo           = titulo;
        if (slug            !== undefined) data.slug             = slug;
        if (resumo          !== undefined) data.resumo           = resumo;
        if (conteudo        !== undefined) data.conteudo         = conteudo;
        if (imagem_destaque !== undefined) data.imagem_destaque  = imagem_destaque;
        if (imagem_alt      !== undefined) data.imagem_alt       = imagem_alt;
        if (autor_nome      !== undefined) data.autor_nome       = autor_nome;
        if (autor_avatar_url !== undefined) data.autor_avatar_url = autor_avatar_url;
        if (autor_bio       !== undefined) data.autor_bio        = autor_bio;
        if (categoria_id    !== undefined) data.categoria_id     = parseInt(categoria_id);
        if (tags            !== undefined) data.tags = Array.isArray(tags) ? JSON.stringify(tags) : tags;
        if (status          !== undefined) {
            data.status = status;
            if (status === 'publicado' && !current.publicado_em) {
                data.publicado_em = new Date();
            }
        }
        if (tempo_leitura   !== undefined) data.tempo_leitura    = parseInt(tempo_leitura) || null;
        if (seo_title       !== undefined) data.seo_title        = seo_title;
        if (seo_descricao   !== undefined) data.seo_descricao    = seo_descricao;

        const post = await prisma.postBlog.update({
            where: { id },
            data,
            include: { categoria: true },
        });

        res.json(post);
    } catch (error) {
        if (error.code === 'P2002') {
            return res.status(400).json({ message: 'Slug já em uso por outro post.' });
        }
        console.error('Erro ao atualizar post:', error);
        res.status(500).json({ message: 'Erro interno.' });
    }
});

// DELETE /api/blog/:id — remove post (somente admin)
app.delete('/api/blog/:id', authMiddleware, async (req, res) => {
    try {
        const usuario = await prisma.usuario.findUnique({ where: { id: req.usuario.id } });
        if (!usuario || usuario.tipo_de_usuario !== 'admin') {
            return res.status(403).json({ message: 'Acesso negado.' });
        }

        const id = parseInt(req.params.id);
        const post = await prisma.postBlog.findUnique({ where: { id } });
        if (!post) return res.status(404).json({ message: 'Post não encontrado.' });

        await prisma.postBlog.delete({ where: { id } });
        res.json({ message: 'Post removido com sucesso.' });
    } catch (error) {
        console.error('Erro ao deletar post:', error);
        res.status(500).json({ message: 'Erro interno.' });
    }
});

// POST /api/blog/categorias — cria categoria (somente admin)
app.post('/api/blog/categorias', authMiddleware, async (req, res) => {
    try {
        const usuario = await prisma.usuario.findUnique({ where: { id: req.usuario.id } });
        if (!usuario || usuario.tipo_de_usuario !== 'admin') {
            return res.status(403).json({ message: 'Acesso negado.' });
        }
        const { nome, slug, cor, icone } = req.body;
        if (!nome || !slug) return res.status(400).json({ message: 'nome e slug são obrigatórios.' });

        const cat = await prisma.categoriaBlog.create({
            data: { nome, slug, cor: cor || null, icone: icone || null },
        });
        res.status(201).json(cat);
    } catch (error) {
        if (error.code === 'P2002') return res.status(400).json({ message: 'Categoria já existe.' });
        res.status(500).json({ message: 'Erro interno.' });
    }
});

// ============================================================
// ROTAS ADMIN — requer token + tipo_de_usuario === 'admin'
// ============================================================

async function isAdmin(req, res) {
    const u = await prisma.usuario.findUnique({ where: { id: req.usuario.id } });
    if (!u || u.tipo_de_usuario !== 'admin') {
        res.status(403).json({ message: 'Acesso negado. Somente administradores.' });
        return null;
    }
    return u;
}

// GET /api/admin/stats — KPIs do dashboard
app.get('/api/admin/stats', authMiddleware, async (req, res) => {
    try {
        if (!await isAdmin(req, res)) return;

        const safe = (p) => p.catch(() => 0);

        const [
            totalUsuarios, totalGuias, totalPasseios, passeiosPendentes,
            totalReservas, reservasConfirmadas,
            totalAvaliacoes, avaliacoesPendentes,
            totalPosts, postRascunho,
            repassesPendentes,
        ] = await Promise.all([
            safe(prisma.usuario.count({ where: { deleted_at: null } })),
            safe(prisma.usuario.count({ where: { tipo_de_usuario: 'guia', deleted_at: null } })),
            safe(prisma.passeio.count({ where: { status: 'ativo' } })),
            safe(prisma.passeio.count({ where: { status: 'pendente_aprovacao' } })),
            safe(prisma.reserva.count()),
            safe(prisma.reserva.count({ where: { status_reserva: 'confirmada' } })),
            safe(prisma.avaliacao.count()),
            safe(prisma.avaliacao.count({ where: { status: 'pendente_aprovacao' } })),
            safe(prisma.postBlog.count({ where: { status: 'publicado' } })),
            safe(prisma.postBlog.count({ where: { status: 'rascunho' } })),
            safe(prisma.repasse.count({ where: { status_repasse: 'pendente' } })),
        ]);

        const receitaResult = await prisma.pagamento.aggregate({
            _sum: { valor: true },
            where: { status: 'aprovado' },
        }).catch(() => ({ _sum: { valor: 0 } }));

        const mesAtual = new Date();
        mesAtual.setDate(1); mesAtual.setHours(0,0,0,0);
        const receitaMesResult = await prisma.pagamento.aggregate({
            _sum: { valor: true },
            where: { status: 'aprovado', criado_em: { gte: mesAtual } },
        }).catch(() => ({ _sum: { valor: 0 } }));

        res.json({
            usuarios: { total: totalUsuarios, guias: totalGuias },
            passeios: { ativos: totalPasseios, pendentes: passeiosPendentes },
            reservas: { total: totalReservas, confirmadas: reservasConfirmadas },
            avaliacoes: { total: totalAvaliacoes, pendentes: avaliacoesPendentes },
            blog: { publicados: totalPosts, rascunhos: postRascunho },
            financeiro: {
                receita_total: Number(receitaResult._sum.valor || 0),
                receita_mes: Number(receitaMesResult._sum.valor || 0),
                repasses_pendentes: repassesPendentes,
            },
        });
    } catch (err) {
        console.error('Erro admin/stats:', err);
        res.status(500).json({ message: err.message || 'Erro interno.' });
    }
});

// GET /api/admin/usuarios — lista usuários com paginação e filtro
app.get('/api/admin/usuarios', authMiddleware, async (req, res) => {
    try {
        if (!await isAdmin(req, res)) return;
        const { pagina = 1, limite = 20, tipo, busca } = req.query;
        const skip = (Number(pagina) - 1) * Number(limite);
        const where = { deleted_at: null };
        if (tipo) where.tipo_de_usuario = tipo;
        if (busca) {
            where.OR = [
                { nome_completo: { contains: busca } },
                { email: { contains: busca } },
            ];
        }
        const [usuarios, total] = await Promise.all([
            prisma.usuario.findMany({
                where, skip, take: Number(limite),
                orderBy: { criado_em: 'desc' },
                select: {
                    id: true, nome_completo: true, email: true,
                    tipo_de_usuario: true, criado_em: true, avatar_url: true,
                    _count: { select: { reservas: true } },
                },
            }),
            prisma.usuario.count({ where }),
        ]);
        res.json({ usuarios, total, paginas: Math.ceil(total / Number(limite)) });
    } catch (err) {
        res.status(500).json({ message: 'Erro interno.' });
    }
});

// GET /api/admin/usuarios/:id — detalhe completo de um usuário
app.get('/api/admin/usuarios/:id', authMiddleware, async (req, res) => {
    try {
        if (!await isAdmin(req, res)) return;
        const u = await prisma.usuario.findUnique({
            where: { id: Number(req.params.id) },
            select: {
                id: true, nome_completo: true, email: true, telefone: true,
                avatar_url: true, bio: true, tipo_de_usuario: true,
                endereco_cidade: true, endereco_estado: true,
                email_verificado_em: true, criado_em: true, deleted_at: true,
                perfil_guia: { select: { nome_publico: true, numero_cadastur: true, status_verificacao: true } },
                _count: { select: { reservas: true, avaliacoes: true, favoritos: true } },
            },
        });
        if (!u) return res.status(404).json({ message: 'Usuário não encontrado.' });
        res.json(u);
    } catch (err) {
        res.status(500).json({ message: 'Erro interno.' });
    }
});

// DELETE /api/admin/usuarios/:id — soft delete
app.delete('/api/admin/usuarios/:id', authMiddleware, async (req, res) => {
    try {
        if (!await isAdmin(req, res)) return;
        const selfId = req.usuario.id;
        if (Number(req.params.id) === selfId)
            return res.status(400).json({ message: 'Não é possível excluir sua própria conta.' });
        await prisma.usuario.update({
            where: { id: Number(req.params.id) },
            data: { deleted_at: new Date() },
        });
        res.json({ message: 'Usuário removido com sucesso.' });
    } catch (err) {
        res.status(500).json({ message: 'Erro interno.' });
    }
});

// PATCH /api/admin/usuarios/:id/tipo — altera tipo do usuário
app.patch('/api/admin/usuarios/:id/tipo', authMiddleware, async (req, res) => {
    try {
        if (!await isAdmin(req, res)) return;
        const { tipo } = req.body;
        if (!['cliente','guia','admin'].includes(tipo))
            return res.status(400).json({ message: 'Tipo inválido.' });
        const u = await prisma.usuario.update({
            where: { id: Number(req.params.id) },
            data: { tipo_de_usuario: tipo },
            select: { id: true, nome_completo: true, email: true, tipo_de_usuario: true },
        });
        res.json(u);
    } catch (err) {
        res.status(500).json({ message: 'Erro interno.' });
    }
});

// GET /api/admin/passeios — lista passeios com status
app.get('/api/admin/passeios', authMiddleware, async (req, res) => {
    try {
        if (!await isAdmin(req, res)) return;
        const { pagina = 1, limite = 20, status } = req.query;
        const skip = (Number(pagina) - 1) * Number(limite);
        const where = {};
        if (status) where.status = status;
        const [passeios, total] = await Promise.all([
            prisma.passeio.findMany({
                where, skip, take: Number(limite),
                orderBy: { criado_em: 'desc' },
                include: {
                    guia: { select: { nome_publico: true, usuario: { select: { email: true } } } },
                    categoria: { select: { nome: true } },
                    _count: { select: { reservas: true } },
                },
            }),
            prisma.passeio.count({ where }),
        ]);
        res.json({ passeios, total, paginas: Math.ceil(total / Number(limite)) });
    } catch (err) {
        res.status(500).json({ message: 'Erro interno.' });
    }
});

// GET /api/admin/passeios/:id — detalhe completo de um passeio
app.get('/api/admin/passeios/:id', authMiddleware, async (req, res) => {
    try {
        if (!await isAdmin(req, res)) return;
        const p = await prisma.passeio.findUnique({
            where: { id: Number(req.params.id) },
            include: {
                guia: { select: { nome_publico: true, usuario: { select: { email: true, avatar_url: true } } } },
                categoria: { select: { nome: true, slug: true } },
                tags: { include: { tag: { select: { nome: true } } } },
                _count: { select: { reservas: true, avaliacoes: true } },
            },
        });
        if (!p) return res.status(404).json({ message: 'Passeio não encontrado.' });
        res.json(p);
    } catch (err) {
        res.status(500).json({ message: 'Erro interno.' });
    }
});

// PATCH /api/admin/passeios/:id/status — aprova/rejeita passeio
app.patch('/api/admin/passeios/:id/status', authMiddleware, async (req, res) => {
    try {
        if (!await isAdmin(req, res)) return;
        const { status, motivo } = req.body;
        const valid = ['ativo','rascunho','inativo','pendente_aprovacao','rejeitado'];
        if (!valid.includes(status)) return res.status(400).json({ message: 'Status inválido.' });
        const p = await prisma.passeio.update({
            where: { id: Number(req.params.id) },
            data: { status },
            select: { id: true, titulo: true, status: true },
        });
        res.json(p);
    } catch (err) {
        res.status(500).json({ message: 'Erro interno.' });
    }
});

// GET /api/admin/avaliacoes — lista avaliações (incluindo pendentes)
app.get('/api/admin/avaliacoes', authMiddleware, async (req, res) => {
    try {
        if (!await isAdmin(req, res)) return;
        const { pagina = 1, limite = 20, status } = req.query;
        const skip = (Number(pagina) - 1) * Number(limite);
        const where = {};
        if (status) where.status = status;
        const [avaliacoes, total] = await Promise.all([
            prisma.avaliacao.findMany({
                where, skip, take: Number(limite),
                orderBy: { data_avaliacao: 'desc' },
                include: {
                    usuario: { select: { nome_completo: true, email: true, avatar_url: true } },
                    passeio: { select: { titulo: true } },
                },
            }),
            prisma.avaliacao.count({ where }),
        ]);
        res.json({ avaliacoes, total, paginas: Math.ceil(total / Number(limite)) });
    } catch (err) {
        res.status(500).json({ message: 'Erro interno.' });
    }
});

// PATCH /api/admin/avaliacoes/:id — aprova/rejeita avaliação
app.patch('/api/admin/avaliacoes/:id', authMiddleware, async (req, res) => {
    try {
        if (!await isAdmin(req, res)) return;
        const { status } = req.body;
        if (!['aprovada','rejeitada','pendente_aprovacao'].includes(status))
            return res.status(400).json({ message: 'Status inválido.' });
        const a = await prisma.avaliacao.update({
            where: { id: Number(req.params.id) },
            data: { status },
            select: { id: true, status: true },
        });
        res.json(a);
    } catch (err) {
        res.status(500).json({ message: 'Erro interno.' });
    }
});

// GET /api/admin/repasses — lista repasses financeiros
app.get('/api/admin/repasses', authMiddleware, async (req, res) => {
    try {
        if (!await isAdmin(req, res)) return;
        const { pagina = 1, limite = 20, status } = req.query;
        const skip = (Number(pagina) - 1) * Number(limite);
        const where = {};
        if (status) where.status_repasse = status;
        const [repasses, total] = await Promise.all([
            prisma.repasse.findMany({
                where, skip, take: Number(limite),
                orderBy: { criado_em: 'desc' },
                include: {
                    guia: { select: { nome_publico: true, usuario: { select: { email: true } } } },
                    reserva: { select: { codigo_reserva: true } },
                },
            }),
            prisma.repasse.count({ where }),
        ]);
        res.json({ repasses, total, paginas: Math.ceil(total / Number(limite)) });
    } catch (err) {
        res.status(500).json({ message: 'Erro interno.' });
    }
});

// PATCH /api/admin/repasses/:id/status — processa repasse
app.patch('/api/admin/repasses/:id/status', authMiddleware, async (req, res) => {
    try {
        if (!await isAdmin(req, res)) return;
        const { status } = req.body;
        if (!['pendente','pago','agendado','falhou'].includes(status))
            return res.status(400).json({ message: 'Status inválido.' });
        const data = { status_repasse: status };
        if (status === 'pago') data.data_efetiva_repasse = new Date();
        const r = await prisma.repasse.update({
            where: { id: Number(req.params.id) },
            data,
            select: { id: true, status_repasse: true, valor_liquido_guia: true },
        });
        res.json(r);
    } catch (err) {
        res.status(500).json({ message: 'Erro interno.' });
    }
});

// GET /api/admin/blog — lista todos os posts (incluindo rascunhos)
app.get('/api/admin/blog', authMiddleware, async (req, res) => {
    try {
        if (!await isAdmin(req, res)) return;
        const { pagina = 1, limite = 30, status } = req.query;
        const skip = (Number(pagina) - 1) * Number(limite);
        const where = {};
        if (status) where.status = status;
        const [posts, total] = await Promise.all([
            prisma.postBlog.findMany({
                where, skip, take: Number(limite),
                orderBy: { criado_em: 'desc' },
                include: { categoria: { select: { nome: true, slug: true } } },
            }),
            prisma.postBlog.count({ where }),
        ]);
        res.json({ posts, total, paginas: Math.ceil(total / Number(limite)) });
    } catch (err) {
        res.status(500).json({ message: 'Erro interno.' });
    }
});

// GET /api/admin/reservas — lista todas as reservas com paginação e filtro
app.get('/api/admin/reservas', authMiddleware, async (req, res) => {
    try {
        if (!await isAdmin(req, res)) return;
        const { pagina = 1, limite = 20, status } = req.query;
        const skip = (Number(pagina) - 1) * Number(limite);
        const where = {};
        if (status) where.status_reserva = status;
        const [reservas, total] = await Promise.all([
            prisma.reserva.findMany({
                where, skip, take: Number(limite),
                orderBy: { data_reserva: 'desc' },
                include: {
                    usuario: { select: { nome_completo: true, email: true, avatar_url: true } },
                    passeio: { select: { titulo: true, preco: true } },
                    data_disponivel: { select: { data_hora_inicio: true } },
                    pagamento: { select: { status: true, valor: true, metodo_pagamento: true } },
                    _count: { select: { participantes: true } },
                },
            }),
            prisma.reserva.count({ where }),
        ]);
        res.json({ reservas, total, paginas: Math.ceil(total / Number(limite)) });
    } catch (err) {
        console.error('Erro admin/reservas:', err);
        res.status(500).json({ message: err.message || 'Erro interno.' });
    }
});

// GET /api/admin/reservas/:id — detalhe completo de uma reserva
app.get('/api/admin/reservas/:id', authMiddleware, async (req, res) => {
    try {
        if (!await isAdmin(req, res)) return;
        const reserva = await prisma.reserva.findUnique({
            where: { id: Number(req.params.id) },
            include: {
                usuario: { select: { nome_completo: true, email: true, avatar_url: true } },
                passeio: { select: { titulo: true, preco: true, duracao_horas: true } },
                data_disponivel: { select: { data_hora_inicio: true, vagas_maximas: true, vagas_ocupadas: true } },
                pagamento: { select: { status: true, valor: true, metodo_pagamento: true, criado_em: true } },
                avaliacao: { select: { nota: true, comentario: true, status: true } },
                _count: { select: { participantes: true, ocorrencias: true } },
            },
        });
        if (!reserva) return res.status(404).json({ message: 'Reserva não encontrada.' });
        res.json(reserva);
    } catch (err) {
        res.status(500).json({ message: err.message || 'Erro interno.' });
    }
});

// PATCH /api/admin/reservas/:id/status — altera status de uma reserva
app.patch('/api/admin/reservas/:id/status', authMiddleware, async (req, res) => {
    try {
        if (!await isAdmin(req, res)) return;
        const { status } = req.body;
        const valid = ['confirmada', 'concluida', 'cancelada_pelo_guia', 'nao_compareceu', 'pendente_pagamento'];
        if (!valid.includes(status))
            return res.status(400).json({ message: 'Status inválido.' });
        const r = await prisma.reserva.update({
            where: { id: Number(req.params.id) },
            data: { status_reserva: status },
            select: { id: true, codigo_reserva: true, status_reserva: true },
        });
        res.json(r);
    } catch (err) {
        res.status(500).json({ message: err.message || 'Erro interno.' });
    }
});

// ── SETTINGS: CATEGORIAS DE PASSEIOS ─────────────────────────────────────────

// GET /api/admin/categorias
app.get('/api/admin/categorias', authMiddleware, async (req, res) => {
    try {
        if (!await isAdmin(req, res)) return;
        const cats = await prisma.categoria.findMany({
            orderBy: { nome: 'asc' },
            include: { _count: { select: { passeios: true } } },
        });
        res.json(cats);
    } catch (err) { res.status(500).json({ message: 'Erro interno.' }); }
});

// POST /api/admin/categorias
app.post('/api/admin/categorias', authMiddleware, async (req, res) => {
    try {
        if (!await isAdmin(req, res)) return;
        const { nome, slug, icone } = req.body;
        if (!nome || !slug) return res.status(400).json({ message: 'nome e slug são obrigatórios.' });
        const cat = await prisma.categoria.create({ data: { nome, slug, icone: icone || null } });
        res.status(201).json(cat);
    } catch (err) {
        if (err.code === 'P2002') return res.status(400).json({ message: 'Categoria já existe.' });
        res.status(500).json({ message: 'Erro interno.' });
    }
});

// DELETE /api/admin/categorias/:id
app.delete('/api/admin/categorias/:id', authMiddleware, async (req, res) => {
    try {
        if (!await isAdmin(req, res)) return;
        const id = Number(req.params.id);
        const count = await prisma.passeio.count({ where: { categoria_id: id } });
        if (count > 0) return res.status(400).json({ message: `Categoria possui ${count} passeio(s) vinculado(s).` });
        await prisma.categoria.delete({ where: { id } });
        res.json({ message: 'Categoria removida.' });
    } catch (err) { res.status(500).json({ message: 'Erro interno.' }); }
});

// ── SETTINGS: TAGS ────────────────────────────────────────────────────────────

// GET /api/admin/tags
app.get('/api/admin/tags', authMiddleware, async (req, res) => {
    try {
        if (!await isAdmin(req, res)) return;
        const tags = await prisma.tag.findMany({
            orderBy: { nome: 'asc' },
            include: { _count: { select: { passeios: true } } },
        });
        res.json(tags);
    } catch (err) { res.status(500).json({ message: 'Erro interno.' }); }
});

// POST /api/admin/tags
app.post('/api/admin/tags', authMiddleware, async (req, res) => {
    try {
        if (!await isAdmin(req, res)) return;
        const { nome, slug } = req.body;
        if (!nome || !slug) return res.status(400).json({ message: 'nome e slug são obrigatórios.' });
        const tag = await prisma.tag.create({ data: { nome, slug } });
        res.status(201).json(tag);
    } catch (err) {
        if (err.code === 'P2002') return res.status(400).json({ message: 'Tag já existe.' });
        res.status(500).json({ message: 'Erro interno.' });
    }
});

// DELETE /api/admin/tags/:id
app.delete('/api/admin/tags/:id', authMiddleware, async (req, res) => {
    try {
        if (!await isAdmin(req, res)) return;
        const id = Number(req.params.id);
        await prisma.passeioTag.deleteMany({ where: { tag_id: id } }).catch(() => {});
        await prisma.tag.delete({ where: { id } });
        res.json({ message: 'Tag removida.' });
    } catch (err) { res.status(500).json({ message: 'Erro interno.' }); }
});

// ── SETTINGS: ALTERAR SENHA ───────────────────────────────────────────────────

// PUT /api/admin/senha
app.put('/api/admin/senha', authMiddleware, async (req, res) => {
    try {
        if (!await isAdmin(req, res)) return;
        const { senha_atual, senha_nova } = req.body;
        if (!senha_atual || !senha_nova) return res.status(400).json({ message: 'Campos obrigatórios.' });
        if (senha_nova.length < 8) return res.status(400).json({ message: 'Nova senha deve ter no mínimo 8 caracteres.' });
        const u = await prisma.usuario.findUnique({ where: { id: req.usuario.id } });
        const ok = await bcrypt.compare(senha_atual, u.senha_hash);
        if (!ok) return res.status(400).json({ message: 'Senha atual incorreta.' });
        const hash = await bcrypt.hash(senha_nova, 10);
        await prisma.usuario.update({ where: { id: req.usuario.id }, data: { senha_hash: hash } });
        res.json({ message: 'Senha alterada com sucesso.' });
    } catch (err) { res.status(500).json({ message: 'Erro interno.' }); }
});

// ── SUPPORT: CONVERSAS ADMIN ──────────────────────────────────────────────────

// GET /api/admin/conversas — todas as conversas com participantes, última mensagem e não lidas
app.get('/api/admin/conversas', authMiddleware, async (req, res) => {
    try {
        if (!await isAdmin(req, res)) return;
        const adminId = req.usuario.id;
        const conversas = await prisma.conversa.findMany({
            orderBy: { atualizado_em: 'desc' },
            include: {
                passeio: { select: { id: true, titulo: true } },
                participantes: {
                    include: {
                        usuario: { select: { id: true, nome_completo: true, avatar_url: true, tipo_de_usuario: true } }
                    }
                },
                mensagens: {
                    orderBy: { criado_em: 'desc' },
                    take: 1,
                    include: { remetente: { select: { id: true, nome_completo: true } } }
                },
                _count: { select: { mensagens: true } }
            }
        });
        const result = await Promise.all(conversas.map(async c => {
            const minhaPart = c.participantes.find(p => p.usuario_id === adminId);
            const ultimaLeitura = minhaPart?.data_ultima_leitura;
            const ultimaMensagem = c.mensagens[0] || null;
            const outrosParticipantes = c.participantes.filter(p => p.usuario_id !== adminId);
            let naoLidas = 0;
            if (!ultimaLeitura) {
                naoLidas = c._count.mensagens;
            } else {
                naoLidas = await prisma.mensagem.count({
                    where: { conversa_id: c.id, criado_em: { gt: ultimaLeitura }, remetente_id: { not: adminId } }
                });
            }
            return {
                id: c.id,
                passeio: c.passeio,
                atualizado_em: c.atualizado_em,
                criado_em: c.criado_em,
                participantes: outrosParticipantes.map(p => ({
                    id: p.usuario.id,
                    nome: p.usuario.nome_completo,
                    avatar_url: p.usuario.avatar_url,
                    tipo: p.usuario.tipo_de_usuario
                })),
                ultimaMensagem: ultimaMensagem ? {
                    conteudo: ultimaMensagem.conteudo,
                    remetente: ultimaMensagem.remetente.nome_completo,
                    criado_em: ultimaMensagem.criado_em
                } : null,
                totalMensagens: c._count.mensagens,
                naoLidas
            };
        }));
        res.json(result);
    } catch (err) {
        console.error('Erro ao listar conversas admin:', err);
        res.status(500).json({ message: 'Erro interno.' });
    }
});

// GET /api/admin/conversas/:id/mensagens — mensagens sem verificar participação
app.get('/api/admin/conversas/:id/mensagens', authMiddleware, async (req, res) => {
    try {
        if (!await isAdmin(req, res)) return;
        const conversaId = parseInt(req.params.id);
        const adminId = req.usuario.id;
        const mensagens = await prisma.mensagem.findMany({
            where: { conversa_id: conversaId },
            include: { remetente: { select: { id: true, nome_completo: true, avatar_url: true } } },
            orderBy: { criado_em: 'asc' }
        });
        await prisma.conversaParticipante.upsert({
            where: { conversa_id_usuario_id: { conversa_id: conversaId, usuario_id: adminId } },
            create: { conversa_id: conversaId, usuario_id: adminId, data_ultima_leitura: new Date() },
            update: { data_ultima_leitura: new Date() }
        });
        res.json(mensagens.map(m => ({
            id: m.id, conversa_id: m.conversa_id, remetente_id: m.remetente_id,
            conteudo: m.conteudo, criado_em: m.criado_em,
            remetente: { id: m.remetente.id, nome: m.remetente.nome_completo, avatar_url: m.remetente.avatar_url }
        })));
    } catch (err) {
        console.error('Erro ao listar mensagens admin:', err);
        res.status(500).json({ message: 'Erro interno.' });
    }
});

// POST /api/admin/conversas/:id/mensagens — admin envia mensagem (cria participação se necessário)
app.post('/api/admin/conversas/:id/mensagens', authMiddleware, async (req, res) => {
    try {
        if (!await isAdmin(req, res)) return;
        const conversaId = parseInt(req.params.id);
        const adminId = req.usuario.id;
        const { conteudo } = req.body;
        if (!conteudo?.trim()) return res.status(400).json({ message: 'Mensagem vazia.' });
        await prisma.conversaParticipante.upsert({
            where: { conversa_id_usuario_id: { conversa_id: conversaId, usuario_id: adminId } },
            create: { conversa_id: conversaId, usuario_id: adminId, data_ultima_leitura: new Date() },
            update: { data_ultima_leitura: new Date() }
        });
        const nova = await prisma.mensagem.create({
            data: { conversa_id: conversaId, remetente_id: adminId, conteudo: conteudo.trim() },
            include: { remetente: { select: { id: true, nome_completo: true, avatar_url: true } } }
        });
        await prisma.conversa.update({ where: { id: conversaId }, data: { atualizado_em: new Date() } });
        res.status(201).json({
            id: nova.id, conversa_id: nova.conversa_id, remetente_id: nova.remetente_id,
            conteudo: nova.conteudo, criado_em: nova.criado_em,
            remetente: { id: nova.remetente.id, nome: nova.remetente.nome_completo, avatar_url: nova.remetente.avatar_url }
        });
    } catch (err) {
        console.error('Erro ao enviar mensagem admin:', err);
        res.status(500).json({ message: 'Erro interno.' });
    }
});

// ── GUIA: EDITAR PERFIL ──────────────────────────────────────────────────────

// GET /api/guia/perfil — retorna dados combinados do guia logado
app.get('/api/guia/perfil', authMiddleware, async (req, res) => {
    try {
        const usuario = await prisma.usuario.findUnique({
            where: { id: req.usuario.id },
            select: {
                id: true, nome_completo: true, email: true, cpf: true,
                telefone: true, data_nascimento: true, avatar_url: true,
                preferencias_notificacao: true,
                perfil_guia: {
                    select: {
                        id: true, nome_publico: true, tagline: true,
                        bio_publica: true, numero_cadastur: true, status_verificacao: true,
                    }
                }
            }
        });
        if (!usuario) return res.status(404).json({ message: 'Usuário não encontrado.' });
        const guia = usuario.perfil_guia;
        const prefs = usuario.preferencias_notificacao || {};
        res.json({
            id: guia?.id,
            usuario_id: usuario.id,
            nome_completo: usuario.nome_completo,
            email: usuario.email,
            cpf: usuario.cpf,
            telefone: usuario.telefone,
            data_nascimento: usuario.data_nascimento,
            avatar_url: usuario.avatar_url,
            banner_url: prefs.banner_url || null,
            nome_publico: guia?.nome_publico || usuario.nome_completo,
            tagline: guia?.tagline || null,
            bio_publica: guia?.bio_publica || null,
            numero_cadastur: guia?.numero_cadastur || null,
            status_verificacao: guia?.status_verificacao || 'pendente',
            idiomas: prefs.idiomas || [],
            dados_bancarios: prefs.dados_bancarios || null,
        });
    } catch (err) {
        console.error('Erro ao buscar perfil guia:', err);
        res.status(500).json({ message: 'Erro interno.' });
    }
});

// PUT /api/guia/perfil/publico — atualiza nome_publico, tagline, bio_publica
app.put('/api/guia/perfil/publico', authMiddleware, async (req, res) => {
    try {
        const guia = await getGuia(req.usuario.id);
        const { nome_publico, tagline, bio_publica } = req.body;
        if (!nome_publico?.trim()) return res.status(400).json({ message: 'Nome de exibição é obrigatório.' });
        const updated = await prisma.perfilDeGuia.update({
            where: { id: guia.id },
            data: {
                nome_publico: nome_publico.trim(),
                tagline: tagline?.trim() || null,
                bio_publica: bio_publica?.trim() || null,
            },
        });
        res.json({ message: 'Perfil público atualizado.', perfil: updated });
    } catch (err) {
        if (err.status) return res.status(err.status).json({ message: err.message });
        console.error('Erro ao atualizar perfil público:', err);
        res.status(500).json({ message: 'Erro interno.' });
    }
});

// PUT /api/guia/perfil/pessoal — atualiza nome_completo, telefone, data_nascimento
app.put('/api/guia/perfil/pessoal', authMiddleware, async (req, res) => {
    try {
        const { nome_completo, telefone, data_nascimento } = req.body;
        if (!nome_completo?.trim()) return res.status(400).json({ message: 'Nome completo é obrigatório.' });
        const updateData = { nome_completo: nome_completo.trim() };
        if (telefone !== undefined) updateData.telefone = telefone.trim() || null;
        if (data_nascimento) updateData.data_nascimento = new Date(data_nascimento);
        const updated = await prisma.usuario.update({ where: { id: req.usuario.id }, data: updateData });
        res.json({ message: 'Dados pessoais atualizados.', nome_completo: updated.nome_completo });
    } catch (err) {
        console.error('Erro ao atualizar dados pessoais:', err);
        res.status(500).json({ message: 'Erro interno.' });
    }
});

// PUT /api/guia/perfil/profissional — atualiza numero_cadastur e idiomas
app.put('/api/guia/perfil/profissional', authMiddleware, async (req, res) => {
    try {
        const guia = await getGuia(req.usuario.id);
        const { numero_cadastur, idiomas } = req.body;
        await prisma.perfilDeGuia.update({
            where: { id: guia.id },
            data: { numero_cadastur: numero_cadastur?.trim() || null },
        });
        const usuario = await prisma.usuario.findUnique({
            where: { id: req.usuario.id },
            select: { preferencias_notificacao: true }
        });
        const prefs = { ...(usuario.preferencias_notificacao || {}), idiomas: Array.isArray(idiomas) ? idiomas : [] };
        await prisma.usuario.update({ where: { id: req.usuario.id }, data: { preferencias_notificacao: prefs } });
        res.json({ message: 'Informações profissionais atualizadas.' });
    } catch (err) {
        if (err.status) return res.status(err.status).json({ message: err.message });
        console.error('Erro ao atualizar profissional:', err);
        res.status(500).json({ message: 'Erro interno.' });
    }
});

// PUT /api/guia/perfil/bancario — salva dados bancários em preferencias_notificacao
app.put('/api/guia/perfil/bancario', authMiddleware, async (req, res) => {
    try {
        const { banco_nome, banco_agencia, banco_conta, banco_tipo, banco_documento } = req.body;
        if (!banco_nome?.trim() || !banco_agencia?.trim() || !banco_conta?.trim() || !banco_documento?.trim()) {
            return res.status(400).json({ message: 'Campos bancários obrigatórios não preenchidos.' });
        }
        const usuario = await prisma.usuario.findUnique({
            where: { id: req.usuario.id },
            select: { preferencias_notificacao: true }
        });
        const prefs = {
            ...(usuario.preferencias_notificacao || {}),
            dados_bancarios: { banco_nome, banco_agencia, banco_conta, banco_tipo: banco_tipo || 'corrente', banco_documento }
        };
        await prisma.usuario.update({ where: { id: req.usuario.id }, data: { preferencias_notificacao: prefs } });
        res.json({ message: 'Dados bancários salvos com sucesso.' });
    } catch (err) {
        console.error('Erro ao salvar dados bancários:', err);
        res.status(500).json({ message: 'Erro interno.' });
    }
});

// POST /api/guia/avatar — upload de foto de perfil
app.post('/api/guia/avatar', authMiddleware, upload.single('avatar'), async (req, res) => {
    try {
        if (!req.file) return res.status(400).json({ message: 'Nenhum arquivo enviado.' });
        const avatar_url = `/uploads/${req.file.filename}`;
        await prisma.usuario.update({ where: { id: req.usuario.id }, data: { avatar_url } });
        res.json({ message: 'Foto de perfil atualizada.', avatar_url });
    } catch (err) {
        console.error('Erro ao fazer upload de avatar:', err);
        res.status(500).json({ message: 'Erro interno.' });
    }
});

// POST /api/guia/banner — upload de imagem de capa (salvo em preferencias)
app.post('/api/guia/banner', authMiddleware, upload.single('banner'), async (req, res) => {
    try {
        if (!req.file) return res.status(400).json({ message: 'Nenhum arquivo enviado.' });
        const banner_url = `/uploads/${req.file.filename}`;
        const usuario = await prisma.usuario.findUnique({
            where: { id: req.usuario.id },
            select: { preferencias_notificacao: true }
        });
        const prefs = { ...(usuario.preferencias_notificacao || {}), banner_url };
        await prisma.usuario.update({ where: { id: req.usuario.id }, data: { preferencias_notificacao: prefs } });
        res.json({ message: 'Imagem de capa atualizada.', banner_url });
    } catch (err) {
        console.error('Erro ao fazer upload de banner:', err);
        res.status(500).json({ message: 'Erro interno.' });
    }
});

// GET /api/guia/documentos — lista documentos do guia logado
app.get('/api/guia/documentos', authMiddleware, async (req, res) => {
    try {
        const guia = await getGuia(req.usuario.id);
        const docs = await prisma.documento.findMany({
            where: { perfil_de_guia_id: guia.id },
            orderBy: { criado_em: 'desc' }
        });
        res.json(docs);
    } catch (err) {
        if (err.status) return res.status(err.status).json({ message: err.message });
        console.error('Erro ao listar documentos:', err);
        res.status(500).json({ message: 'Erro interno.' });
    }
});

// POST /api/guia/documentos — upload de documento
app.post('/api/guia/documentos', authMiddleware, upload.single('documento'), async (req, res) => {
    try {
        const guia = await getGuia(req.usuario.id);
        if (!req.file) return res.status(400).json({ message: 'Nenhum arquivo enviado.' });
        const { tipo_documento } = req.body;
        const tiposValidos = ['RG_FRENTE','RG_VERSO','CNH_FRENTE','COMPROVANTE_RESIDENCIA','SELFIE_COM_DOC','CERTIFICADO_CURSO'];
        if (!tiposValidos.includes(tipo_documento)) {
            return res.status(400).json({ message: 'Tipo de documento inválido.' });
        }
        const doc = await prisma.documento.create({
            data: {
                perfil_de_guia_id: guia.id,
                tipo_documento,
                url_arquivo: `/uploads/${req.file.filename}`,
                status_verificacao: 'pendente',
            }
        });
        res.status(201).json(doc);
    } catch (err) {
        if (err.status) return res.status(err.status).json({ message: err.message });
        console.error('Erro ao enviar documento:', err);
        res.status(500).json({ message: 'Erro interno.' });
    }
});

// DELETE /api/guia/documentos/:id — remove documento
app.delete('/api/guia/documentos/:id', authMiddleware, async (req, res) => {
    try {
        const guia = await getGuia(req.usuario.id);
        const docId = parseInt(req.params.id);
        const doc = await prisma.documento.findUnique({ where: { id: docId } });
        if (!doc || doc.perfil_de_guia_id !== guia.id) {
            return res.status(404).json({ message: 'Documento não encontrado.' });
        }
        // Remove physical file
        const filePath = path.join(__dirname, '..', doc.url_arquivo.replace(/^\//, '').replace('uploads/', 'backend/uploads/'));
        const absPath = path.join(__dirname, 'uploads', path.basename(doc.url_arquivo));
        if (fs.existsSync(absPath)) fs.unlinkSync(absPath);
        await prisma.documento.delete({ where: { id: docId } });
        res.json({ message: 'Documento removido.' });
    } catch (err) {
        if (err.status) return res.status(err.status).json({ message: err.message });
        console.error('Erro ao remover documento:', err);
        res.status(500).json({ message: 'Erro interno.' });
    }
});

// ─── FAQ ──────────────────────────────────────────────────────────────────────

const FAQ_DATA = [
    { id: 1,  categoria: 'reservas',   pergunta: 'Como faço para cancelar uma reserva?',                 resposta: 'Acesse "Meu Perfil" e depois "Minhas Reservas". Encontre a reserva desejada e clique em "Cancelar Reserva". As condições de reembolso dependem da política de cancelamento do passeio e do prazo de antecedência. Consulte a política de cancelamento específica na página do passeio.' },
    { id: 2,  categoria: 'reservas',   pergunta: 'Posso alterar a data de uma reserva já confirmada?',   resposta: 'Atualmente, alterações de data exigem cancelamento da reserva atual e uma nova reserva na data desejada. Entre em contato com o suporte antes de cancelar para verificar disponibilidade na nova data e possíveis condições especiais.' },
    { id: 3,  categoria: 'reservas',   pergunta: 'Quantas pessoas podem participar de um passeio?',      resposta: 'Cada passeio tem sua capacidade máxima definida pelo guia. Essa informação está disponível na página do passeio. Para grupos grandes, entre em contato conosco via WhatsApp — podemos arranjar datas exclusivas.' },
    { id: 4,  categoria: 'pagamentos', pergunta: 'Quais métodos de pagamento são aceitos?',              resposta: 'Aceitamos cartões de crédito (Visa, Mastercard, American Express), débito, PIX e, para alguns passeios, boleto bancário. As opções disponíveis são exibidas na etapa de finalização da reserva.' },
    { id: 5,  categoria: 'pagamentos', pergunta: 'Em quantos dias o reembolso é processado?',            resposta: 'Reembolsos via PIX são processados em até 3 dias úteis. Para cartões de crédito, o prazo pode variar de 5 a 20 dias úteis, dependendo da operadora. Boletos levam entre 5 e 10 dias úteis.' },
    { id: 6,  categoria: 'conta',      pergunta: 'Como altero minha senha?',                             resposta: 'Acesse "Configurações da Conta" pelo menu do seu perfil e clique na aba "Segurança". Você precisará informar a senha atual para definir uma nova. Se esqueceu a senha, use "Esqueci minha senha" na tela de login.' },
    { id: 7,  categoria: 'conta',      pergunta: 'Como atualizo minha foto de perfil?',                  resposta: 'Acesse seu perfil e clique sobre a foto atual ou no ícone de câmera para enviar uma nova imagem. Formatos aceitos: JPG, PNG, WEBP (máximo 5 MB).' },
    { id: 8,  categoria: 'passeios',   pergunta: 'O que devo levar para uma trilha?',                    resposta: 'Recomendamos água (no mínimo 1,5L), lanche leve (frutas, barras de cereal), protetor solar, repelente, kit básico de primeiros socorros e roupas confortáveis com calçado de trilha. Consulte as recomendações específicas do guia na página do passeio.' },
    { id: 9,  categoria: 'passeios',   pergunta: 'Os passeios acontecem mesmo com chuva?',               resposta: 'Depende do passeio e da intensidade da chuva. Chuva leve geralmente não cancela trilhas. Em caso de mau tempo severo ou risco à segurança, o guia pode cancelar ou reagendar com aviso prévio e direito a reembolso integral.' },
    { id: 10, categoria: 'guias',      pergunta: 'Como me torno um guia na plataforma?',                 resposta: 'Crie uma conta e acesse "Seja um Guia" no seu perfil. Preencha o formulário com suas informações, documentos (CADASTUR, se aplicável) e experiência. Seu perfil passará por análise e você será notificado sobre a aprovação.' },
    { id: 11, categoria: 'guias',      pergunta: 'Como e quando recebo pelos meus passeios?',            resposta: 'Os repasses são realizados automaticamente após a conclusão do passeio, com dedução da comissão da plataforma. O prazo de crédito é de até 5 dias úteis. Acompanhe tudo no Painel do Guia > Financeiro.' },
    { id: 12, categoria: 'tecnico',    pergunta: 'Não consigo fazer login. O que faço?',                 resposta: 'Tente redefinir sua senha clicando em "Esqueci minha senha" na tela de login. Se o problema persistir, limpe o cache do navegador ou acesse de outro dispositivo. Ainda com problemas? Fale conosco pelo WhatsApp.' },
];

const faqFeedback = new Map(); // in-memory: id → { util: N, nao_util: N }

// GET /api/faqs — public FAQ list (filterable)
app.get('/api/faqs', (req, res) => {
    const { categoria, q } = req.query;
    let result = FAQ_DATA;

    if (categoria && categoria !== 'all') {
        result = result.filter(f => f.categoria === categoria);
    }
    if (q) {
        const term = String(q).toLowerCase();
        result = result.filter(f =>
            f.pergunta.toLowerCase().includes(term) ||
            f.resposta.toLowerCase().includes(term)
        );
    }

    const withFeedback = result.map(f => {
        const fb = faqFeedback.get(f.id) || { util: 0, nao_util: 0 };
        return { ...f, votos_positivos: fb.util, votos_negativos: fb.nao_util };
    });

    res.json(withFeedback);
});

// POST /api/faqs/:id/feedback — record helpful/not vote
app.post('/api/faqs/:id/feedback', (req, res) => {
    const id = parseInt(req.params.id, 10);
    const { util } = req.body || {};

    if (!FAQ_DATA.find(f => f.id === id)) {
        return res.status(404).json({ message: 'FAQ não encontrada.' });
    }

    const current = faqFeedback.get(id) || { util: 0, nao_util: 0 };
    if (util === true || util === 'true') {
        current.util += 1;
    } else {
        current.nao_util += 1;
    }
    faqFeedback.set(id, current);

    res.json({ ok: true, votos_positivos: current.util, votos_negativos: current.nao_util });
});

// POST /api/contato — public contact form (no auth required)
app.post('/api/contato', async (req, res) => {
    try {
        const { nome, email, assunto, mensagem } = req.body || {};

        if (!nome || !email || !assunto || !mensagem) {
            return res.status(400).json({ message: 'Todos os campos são obrigatórios.' });
        }
        if (String(nome).trim().length < 2) {
            return res.status(400).json({ message: 'Nome deve ter pelo menos 2 caracteres.' });
        }
        if (!/^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(String(email).trim())) {
            return res.status(400).json({ message: 'Informe um e-mail válido.' });
        }
        const validAssuntos = ['duvida_geral', 'problema_reserva', 'sugestao', 'parcerias', 'suporte_tecnico', 'outro'];
        if (!validAssuntos.includes(assunto)) {
            return res.status(400).json({ message: 'Assunto inválido.' });
        }
        if (String(mensagem).trim().length < 20) {
            return res.status(400).json({ message: 'A mensagem deve ter pelo menos 20 caracteres.' });
        }

        const ip = (req.headers['x-forwarded-for'] || '').split(',')[0].trim() || req.socket?.remoteAddress || null;

        await prisma.mensagemContato.create({
            data: {
                nome:       String(nome).trim(),
                email:      String(email).trim().toLowerCase(),
                assunto,
                mensagem:   String(mensagem).trim(),
                ip_address: ip,
            },
        });

        res.status(201).json({ message: 'Mensagem enviada com sucesso! Entraremos em contato em breve.' });
    } catch (error) {
        console.error('Erro ao salvar mensagem de contato:', error);
        res.status(500).json({ message: 'Não foi possível enviar a mensagem. Tente novamente.' });
    }
});

// ── LGPD ─────────────────────────────────────────────────────────────────────

// POST /api/consentimento — registra consentimento do usuário (ou revogação)
app.post('/api/consentimento', authMiddleware, async (req, res) => {
    try {
        const { tipo_consentimento, status, versao } = req.body;
        const tipos = ['TERMOS_DE_USO', 'POLITICA_DE_PRIVACIDADE', 'COMUNICACOES_MARKETING'];
        if (!tipos.includes(tipo_consentimento)) {
            return res.status(400).json({ message: 'tipo_consentimento inválido.' });
        }
        if (typeof status !== 'boolean') {
            return res.status(400).json({ message: 'status deve ser booleano.' });
        }

        const ip = (req.headers['x-forwarded-for'] || '').split(',')[0].trim() || req.socket?.remoteAddress || null;
        const ua = req.headers['user-agent'] || null;

        const registro = await prisma.consentimentoUsuario.create({
            data: {
                usuario_id: req.usuario.id,
                tipo_consentimento,
                status,
                versao: versao || '1.0',
                ip_address: ip,
                user_agent: ua,
            }
        });

        res.status(201).json({ message: 'Consentimento registrado.', id: registro.id });
    } catch (error) {
        console.error('Erro ao registrar consentimento:', error);
        res.status(500).json({ message: 'Erro interno.' });
    }
});

// GET /api/consentimento — lista consentimentos do usuário logado
app.get('/api/consentimento', authMiddleware, async (req, res) => {
    try {
        const registros = await prisma.consentimentoUsuario.findMany({
            where: { usuario_id: req.usuario.id },
            orderBy: { data_registro: 'desc' },
        });
        res.json(registros);
    } catch (error) {
        console.error('Erro ao listar consentimentos:', error);
        res.status(500).json({ message: 'Erro interno.' });
    }
});

// GET /api/dados/exportar — exporta todos os dados pessoais do usuário (LGPD art. 18)
app.get('/api/dados/exportar', authMiddleware, async (req, res) => {
    try {
        const userId = req.usuario.id;

        const [usuario, reservas, avaliacoes, consentimentos, ocorrencias] = await Promise.all([
            prisma.usuario.findUnique({
                where: { id: userId },
                select: {
                    id: true, nome_completo: true, email: true, telefone: true,
                    data_nascimento: true, bio: true, cpf: true,
                    endereco_cep: true, endereco_logradouro: true, endereco_numero: true,
                    endereco_complemento: true, endereco_bairro: true,
                    endereco_cidade: true, endereco_estado: true,
                    tipo_de_usuario: true, criado_em: true, avatar_url: true,
                }
            }),
            prisma.reserva.findMany({
                where: { usuario_id: userId },
                select: {
                    codigo_reserva: true, data_reserva: true, valor_total: true,
                    status_reserva: true, observacoes_cliente: true,
                    passeio: { select: { titulo: true, localizacao_geral: true } },
                    data_disponivel: { select: { data_hora_inicio: true } },
                }
            }),
            prisma.avaliacao.findMany({
                where: { usuario_id: userId },
                select: {
                    nota: true, titulo: true, comentario: true,
                    data_avaliacao: true, status: true,
                    passeio: { select: { titulo: true } },
                }
            }),
            prisma.consentimentoUsuario.findMany({
                where: { usuario_id: userId },
                select: { tipo_consentimento: true, status: true, versao: true, data_registro: true }
            }),
            prisma.ocorrencia.findMany({
                where: { usuario_id: userId },
                select: { tipo: true, descricao: true, status: true, criado_em: true }
            }),
        ]);

        const pacote = {
            exportado_em: new Date().toISOString(),
            dados_pessoais: usuario,
            reservas,
            avaliacoes,
            consentimentos,
            ocorrencias,
        };

        res.setHeader('Content-Disposition', 'attachment; filename="meus-dados.json"');
        res.setHeader('Content-Type', 'application/json');
        res.json(pacote);
    } catch (error) {
        console.error('Erro ao exportar dados:', error);
        res.status(500).json({ message: 'Erro ao exportar dados. Tente novamente.' });
    }
});

// --- INICIALIZAÇÃO DO SERVIDOR ---
app.listen(port, () => {
    console.log(`Servidor rodando em http://localhost:${port}`);
});
// FIM DO ARQUIVO: backend/server.js
