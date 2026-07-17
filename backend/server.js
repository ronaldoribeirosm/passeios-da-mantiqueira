// ARQUIVO: backend/server.js

// 1. CARREGA AS VARIÁVEIS DE AMBIENTE DO ARQUIVO .env
require('dotenv').config();

// 2. IMPORTAÇÃO DAS BIBLIOTECAS
const express = require('express');
// PrismaClient importado via singleton com soft delete middleware
const bcrypt = require('bcrypt');
const cors = require('cors');
const helmet = require('helmet');
const rateLimit = require('express-rate-limit');
const { v, ve }  = require('./validators');
const authMiddleware = require('./middlewares/authMiddleware');
const adminMiddleware = require('./middlewares/adminMiddleware');
const jwt = require('jsonwebtoken');
const sse = require('./sse');
const multer = require('multer');
const path = require('path');
const fs = require('fs');
const stripe = require('stripe')(process.env.STRIPE_SECRET_KEY);
const crypto = require('crypto');
const nodemailer = require('nodemailer');
const { OAuth2Client: GoogleOAuth2Client } = require('google-auth-library');
const IS_PROD = process.env.NODE_ENV === 'production';

// ── Logger seguro: suprime console.log em produção ──────────────────────────
const log = IS_PROD ? () => {} : (...a) => log(...a);

// 3. INICIALIZAÇÃO
const app = express();
app.set("trust proxy", 1);
const prisma = require('./prismaClient');
const port = process.env.PORT || 3001;
const FRONTEND_URL = process.env.FRONTEND_URL || 'http://localhost:8080';

// ── Email transporter (Nodemailer) ───────────────────────────────────────────
const emailTransporter = nodemailer.createTransport({
    host: process.env.SMTP_HOST || 'smtp.gmail.com',
    port: parseInt(process.env.SMTP_PORT || '587'),
    secure: process.env.SMTP_SECURE === 'true',
    auth: { user: process.env.SMTP_USER, pass: process.env.SMTP_PASS },
});


async function sendPasswordResetCodeEmail(email, nome, otp) {
    if (!process.env.SMTP_USER) {
        log(`[DEV] OTP de reset para ${email}: ${otp}`);
        return;
    }
    const smtpFrom = process.env.SMTP_FROM || `Passeios da Mantiqueira <${process.env.SMTP_USER}>`;
    const displayNome = nome || 'Viajante';
    const html = `<!DOCTYPE html><html lang="pt-BR"><head><meta charset="UTF-8"><meta name="viewport" content="width=device-width,initial-scale=1"></head><body style="margin:0;padding:0;background:#FAF8F5;font-family:Arial,sans-serif"><div style="max-width:520px;margin:40px auto;background:#fff;border-radius:16px;overflow:hidden;box-shadow:0 4px 24px rgba(27,67,50,.1)"><div style="background:linear-gradient(135deg,#1B4332 0%,#2D6A4F 100%);padding:40px;text-align:center"><div style="color:#C49A6C;font-size:11px;font-weight:700;letter-spacing:.12em;text-transform:uppercase;margin-bottom:12px">Passeios da Mantiqueira</div><h1 style="color:#fff;font-size:24px;font-weight:700;margin:0;line-height:1.3">Código de Verificação</h1></div><div style="padding:40px"><p style="color:#1A2620;font-size:15px;line-height:1.7;margin:0 0 8px">Olá, <strong>${displayNome}</strong>!</p><p style="color:#3D5245;font-size:14px;line-height:1.7;margin:0 0 28px">Recebemos uma solicitação para redefinir a senha da sua conta. Use o código abaixo:</p><div style="background:#F0FAF4;border:2px solid #D8F3DC;border-radius:16px;padding:28px;text-align:center;margin:0 0 28px"><div style="font-size:11px;color:#52B788;font-weight:700;letter-spacing:.1em;text-transform:uppercase;margin-bottom:16px">Seu código de verificação</div><div style="font-size:44px;font-weight:800;letter-spacing:14px;color:#1B4332;font-family:'Courier New',monospace;line-height:1">${otp}</div><div style="font-size:12px;color:#7A8A80;margin-top:14px">&#9200; Válido por 10 minutos</div></div><p style="color:#7A8A80;font-size:12px;line-height:1.6;margin:0">Se você não solicitou essa ação, ignore este e-mail com segurança. Sua senha permanece protegida.</p></div><div style="background:#F5F5F0;padding:20px 40px;border-top:1px solid #E0E8E2;text-align:center"><p style="color:#7A8A80;font-size:11px;margin:0">Passeios da Mantiqueira &copy; ${new Date().getFullYear()}</p></div></div></body></html>`;
    try {
        await emailTransporter.sendMail({
            from: smtpFrom,
            to: email,
            subject: `${otp} é seu código de redefinição — Passeios da Mantiqueira`,
            html,
        });
        log(`[EMAIL] OTP de reset enviado para ${email}`);
    } catch (err) {
        console.error('[EMAIL] Erro ao enviar OTP de reset:', err.message);
    }
}


// ── Helpers ──────────────────────────────────────────────────────────────────
function fmtDate(d) {
    if (!d) return '—';
    return new Intl.DateTimeFormat('pt-BR', {
        day: '2-digit', month: 'long', year: 'numeric',
        hour: '2-digit', minute: '2-digit', timeZone: 'America/Sao_Paulo'
    }).format(new Date(d));
}
function fmtCurrency(v) {
    return new Intl.NumberFormat('pt-BR', { style: 'currency', currency: 'BRL' }).format(v || 0);
}
function emailShell(corBg, corAcento, iconSvg, titulo, corpo) {
    const smtpFrom = process.env.SMTP_FROM || `Passeios da Mantiqueira <noreply@passeiosdamantiqueira.com.br>`;
    return `<!DOCTYPE html><html lang="pt-BR"><head><meta charset="UTF-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>${titulo}</title></head><body style="margin:0;padding:0;background:#FAF8F5;font-family:Arial,sans-serif">
<div style="max-width:560px;margin:40px auto;background:#ffffff;border-radius:16px;overflow:hidden;box-shadow:0 4px 24px rgba(27,67,50,.12)">
  <div style="background:linear-gradient(135deg,${corBg} 0%,${corAcento} 100%);padding:40px 40px 32px;text-align:center">
    <div style="color:#C49A6C;font-size:10px;font-weight:700;letter-spacing:.14em;text-transform:uppercase;margin-bottom:16px">Passeios da Mantiqueira</div>
    <div style="width:60px;height:60px;background:rgba(255,255,255,.15);border-radius:50%;display:inline-flex;align-items:center;justify-content:center;margin-bottom:14px">${iconSvg}</div>
    <h1 style="color:#ffffff;font-size:22px;font-weight:700;margin:0;line-height:1.3">${titulo}</h1>
  </div>
  <div style="padding:36px 40px">${corpo}</div>
  <div style="background:#F5F3EF;padding:18px 40px;border-top:1px solid #E0E8E2;text-align:center">
    <p style="color:#9A9A8A;font-size:11px;margin:0">Passeios da Mantiqueira &copy; ${new Date().getFullYear()} — <a href="https://passeiosdamantiqueira.com.br" style="color:#2D6A4F">passeiosdamantiqueira.com.br</a></p>
  </div>
</div></body></html>`;
}
function infoRow(label, value, bg) {
    return `<tr style="background:${bg}"><td style="padding:10px 14px;font-size:12px;font-weight:700;color:#6B7A6E;width:38%">${label}</td><td style="padding:10px 14px;font-size:13px;color:#1A2620">${value}</td></tr>`;
}
function ctaBtn(href, label, cor) {
    return `<div style="text-align:center;margin:28px 0 8px"><a href="${href}" style="display:inline-block;background:${cor || '#2D6A4F'};color:#fff;text-decoration:none;padding:14px 36px;border-radius:10px;font-size:14px;font-weight:700;letter-spacing:.02em">${label}</a></div>`;
}

// ── Email 1: Reserva confirmada → cliente ─────────────────────────────────────
async function sendReservaConfirmadaEmail(email, nome, { codigoReserva, passeioTitulo, dataHora, localizacao, participantes, valorTotal, metodoPagamento }) {
    if (!process.env.SMTP_USER) return;
    const metodosLabel = { card: 'Cartão de Crédito', pix: 'PIX', boleto: 'Boleto' };
    const corpo = `
<p style="color:#3D5245;font-size:15px;line-height:1.7;margin:0 0 4px">Olá, <strong style="color:#1A2620">${nome || 'Viajante'}</strong>!</p>
<p style="color:#3D5245;font-size:14px;line-height:1.7;margin:0 0 24px">Seu pagamento foi confirmado e sua vaga está garantida. Aqui estão os detalhes da sua reserva:</p>
<div style="background:#F0FAF4;border:1.5px solid #B7E4C7;border-radius:12px;overflow:hidden;margin:0 0 24px">
  <div style="background:#2D6A4F;padding:10px 16px"><span style="color:#fff;font-size:12px;font-weight:700;letter-spacing:.08em;text-transform:uppercase">Código da Reserva</span> &nbsp;<span style="color:#C49A6C;font-size:16px;font-weight:800;font-family:'Courier New',monospace">${codigoReserva}</span></div>
  <table style="width:100%;border-collapse:collapse">
    ${infoRow('Passeio', `<strong>${passeioTitulo}</strong>`, '#fff')}
    ${infoRow('Data e Hora', fmtDate(dataHora), '#F7FAF8')}
    ${infoRow('Local de saída', localizacao || '—', '#fff')}
    ${infoRow('Participantes', participantes + (participantes > 1 ? ' pessoas' : ' pessoa'), '#F7FAF8')}
    ${infoRow('Valor pago', `<strong style="color:#2D6A4F">${fmtCurrency(valorTotal)}</strong>`, '#fff')}
    ${infoRow('Forma de pagamento', metodosLabel[metodoPagamento] || metodoPagamento || 'Cartão', '#F7FAF8')}
  </table>
</div>
${ctaBtn(`https://passeiosdamantiqueira.com.br/reserva-confirmada`, 'Ver minha reserva', '#2D6A4F')}
<p style="color:#9A9A8A;font-size:12px;line-height:1.6;margin:20px 0 0;text-align:center">Dúvidas? <a href="https://passeiosdamantiqueira.com.br/contato.html" style="color:#2D6A4F">Entre em contato</a> com nossa equipe.</p>`;
    const html = emailShell('#0d2018', '#2D6A4F',
        '<svg width="26" height="26" viewBox="0 0 24 24" fill="none" stroke="#C49A6C" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><polyline points="20 6 9 17 4 12"/></svg>',
        'Reserva Confirmada!', corpo);
    try {
        await emailTransporter.sendMail({ from: process.env.SMTP_FROM, to: email, subject: `✅ Reserva confirmada — ${passeioTitulo}`, html });
        log(`[EMAIL] Confirmação de reserva enviada para ${email}`);
    } catch (e) { console.error('[EMAIL] Erro ao enviar confirmação de reserva:', e.message); }
}

// ── Email 2: Nova reserva → guia ─────────────────────────────────────────────
async function sendNovaReservaGuiaEmail(email, nome, { codigoReserva, passeioTitulo, dataHora, clienteNome, participantes, valorTotal }) {
    if (!process.env.SMTP_USER) return;
    const corpo = `
<p style="color:#3D5245;font-size:15px;line-height:1.7;margin:0 0 4px">Olá, <strong style="color:#1A2620">${nome || 'Guia'}</strong>!</p>
<p style="color:#3D5245;font-size:14px;line-height:1.7;margin:0 0 24px">Você tem uma nova reserva confirmada para um de seus passeios. Confira os detalhes abaixo:</p>
<div style="background:#F0FAF4;border:1.5px solid #B7E4C7;border-radius:12px;overflow:hidden;margin:0 0 24px">
  <div style="background:#1B4332;padding:10px 16px"><span style="color:#fff;font-size:12px;font-weight:700;letter-spacing:.08em;text-transform:uppercase">Código da Reserva</span> &nbsp;<span style="color:#C49A6C;font-size:16px;font-weight:800;font-family:'Courier New',monospace">${codigoReserva}</span></div>
  <table style="width:100%;border-collapse:collapse">
    ${infoRow('Passeio', `<strong>${passeioTitulo}</strong>`, '#fff')}
    ${infoRow('Data e Hora', fmtDate(dataHora), '#F7FAF8')}
    ${infoRow('Cliente', clienteNome || '—', '#fff')}
    ${infoRow('Participantes', participantes + (participantes > 1 ? ' pessoas' : ' pessoa'), '#F7FAF8')}
    ${infoRow('Valor total', `<strong style="color:#2D6A4F">${fmtCurrency(valorTotal)}</strong>`, '#fff')}
  </table>
</div>
${ctaBtn('https://passeiosdamantiqueira.com.br/guia-painel/minhas-reservas.html', 'Ver minhas reservas', '#1B4332')}`;
    const html = emailShell('#0a1a10', '#1B4332',
        '<svg width="26" height="26" viewBox="0 0 24 24" fill="none" stroke="#C49A6C" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="M17 21v-2a4 4 0 0 0-4-4H5a4 4 0 0 0-4 4v2"/><circle cx="9" cy="7" r="4"/><path d="M23 21v-2a4 4 0 0 0-3-3.87"/><path d="M16 3.13a4 4 0 0 1 0 7.75"/></svg>',
        'Nova Reserva!', corpo);
    try {
        await emailTransporter.sendMail({ from: process.env.SMTP_FROM, to: email, subject: `🧭 Nova reserva — ${passeioTitulo} em ${fmtDate(dataHora)}`, html });
        log(`[EMAIL] Nova reserva notificada para guia ${email}`);
    } catch (e) { console.error('[EMAIL] Erro ao notificar guia sobre nova reserva:', e.message); }
}

// ── Email 3: Cancelamento → cliente ──────────────────────────────────────────
async function sendCancelamentoClienteEmail(email, nome, { codigoReserva, passeioTitulo, dataHora }) {
    if (!process.env.SMTP_USER) return;
    const corpo = `
<p style="color:#3D5245;font-size:15px;line-height:1.7;margin:0 0 4px">Olá, <strong style="color:#1A2620">${nome || 'Viajante'}</strong>!</p>
<p style="color:#3D5245;font-size:14px;line-height:1.7;margin:0 0 24px">Sua reserva foi cancelada com sucesso conforme solicitado. Se o reembolso foi aprovado pela política do passeio, ele será processado em até <strong>5 dias úteis</strong>.</p>
<div style="background:#FFF8F0;border:1.5px solid #FDDCAA;border-radius:12px;overflow:hidden;margin:0 0 24px">
  <table style="width:100%;border-collapse:collapse">
    ${infoRow('Código da Reserva', `<span style="font-family:'Courier New',monospace;font-weight:700;color:#92400E">${codigoReserva}</span>`, '#fff')}
    ${infoRow('Passeio', passeioTitulo, '#FFF8F0')}
    ${infoRow('Data do passeio', fmtDate(dataHora), '#fff')}
    ${infoRow('Status', '<span style="color:#92400E;font-weight:700">Cancelada</span>', '#FFF8F0')}
  </table>
</div>
${ctaBtn('https://passeiosdamantiqueira.com.br/pesquisa.html', 'Explorar outros passeios', '#D97706')}
<p style="color:#9A9A8A;font-size:12px;line-height:1.6;margin:20px 0 0;text-align:center">Precisou cancelar por algum problema? <a href="https://passeiosdamantiqueira.com.br/contato.html" style="color:#2D6A4F">Fale conosco</a>.</p>`;
    const html = emailShell('#5c3209', '#D97706',
        '<svg width="26" height="26" viewBox="0 0 24 24" fill="none" stroke="#fff" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><circle cx="12" cy="12" r="10"/><line x1="15" y1="9" x2="9" y2="15"/><line x1="9" y1="9" x2="15" y2="15"/></svg>',
        'Reserva Cancelada', corpo);
    try {
        await emailTransporter.sendMail({ from: process.env.SMTP_FROM, to: email, subject: `Reserva cancelada — ${passeioTitulo}`, html });
        log(`[EMAIL] Cancelamento enviado para ${email}`);
    } catch (e) { console.error('[EMAIL] Erro ao enviar email de cancelamento ao cliente:', e.message); }
}

// ── Email 4: Cancelamento → guia ─────────────────────────────────────────────
async function sendCancelamentoGuiaEmail(email, nome, { codigoReserva, passeioTitulo, dataHora, clienteNome }) {
    if (!process.env.SMTP_USER) return;
    const corpo = `
<p style="color:#3D5245;font-size:15px;line-height:1.7;margin:0 0 4px">Olá, <strong style="color:#1A2620">${nome || 'Guia'}</strong>!</p>
<p style="color:#3D5245;font-size:14px;line-height:1.7;margin:0 0 24px">Um cliente cancelou a reserva abaixo. As vagas foram liberadas automaticamente.</p>
<div style="background:#FFF8F0;border:1.5px solid #FDDCAA;border-radius:12px;overflow:hidden;margin:0 0 24px">
  <table style="width:100%;border-collapse:collapse">
    ${infoRow('Código da Reserva', `<span style="font-family:'Courier New',monospace;font-weight:700;color:#92400E">${codigoReserva}</span>`, '#fff')}
    ${infoRow('Passeio', passeioTitulo, '#FFF8F0')}
    ${infoRow('Data do passeio', fmtDate(dataHora), '#fff')}
    ${infoRow('Cliente', clienteNome || '—', '#FFF8F0')}
  </table>
</div>
${ctaBtn('https://passeiosdamantiqueira.com.br/guia-painel/minhas-reservas.html', 'Ver minhas reservas', '#1B4332')}`;
    const html = emailShell('#2c1a06', '#92400E',
        '<svg width="26" height="26" viewBox="0 0 24 24" fill="none" stroke="#FCD34D" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><circle cx="12" cy="12" r="10"/><line x1="12" y1="8" x2="12" y2="12"/><line x1="12" y1="16" x2="12.01" y2="16"/></svg>',
        'Reserva Cancelada pelo Cliente', corpo);
    try {
        await emailTransporter.sendMail({ from: process.env.SMTP_FROM, to: email, subject: `Cancelamento de reserva — ${passeioTitulo}`, html });
        log(`[EMAIL] Cancelamento notificado para guia ${email}`);
    } catch (e) { console.error('[EMAIL] Erro ao notificar guia sobre cancelamento:', e.message); }
}

// ── Email 5: Resultado de candidatura → guia ─────────────────────────────────
async function sendCandidaturaEmail(email, nome, aprovado) {
    if (!process.env.SMTP_USER) return;
    if (aprovado) {
        const corpo = `
<p style="color:#3D5245;font-size:15px;line-height:1.7;margin:0 0 4px">Parabéns, <strong style="color:#1A2620">${nome || 'Guia'}</strong>!</p>
<p style="color:#3D5245;font-size:14px;line-height:1.7;margin:0 0 24px">Sua candidatura para se tornar guia na plataforma foi <strong style="color:#2D6A4F">aprovada</strong>. Agora você pode criar passeios, receber reservas e começar sua jornada conosco.</p>
<div style="background:#F0FAF4;border:1.5px solid #B7E4C7;border-radius:12px;padding:20px 24px;margin:0 0 24px">
  <p style="color:#1B4332;font-size:14px;font-weight:700;margin:0 0 8px">🎉 Próximos passos:</p>
  <ul style="color:#3D5245;font-size:13px;line-height:1.9;margin:0;padding-left:18px">
    <li>Complete seu perfil de guia com fotos e descrição</li>
    <li>Crie seu primeiro passeio com fotos, datas e preços</li>
    <li>Aguarde as primeiras reservas chegarem!</li>
  </ul>
</div>
${ctaBtn('https://passeiosdamantiqueira.com.br/guia-painel/dashboard.html', 'Acessar painel do guia', '#2D6A4F')}`;
        const html = emailShell('#0d2018', '#2D6A4F',
            '<svg width="26" height="26" viewBox="0 0 24 24" fill="none" stroke="#C49A6C" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><polyline points="20 6 9 17 4 12"/></svg>',
            'Candidatura Aprovada!', corpo);
        await emailTransporter.sendMail({ from: process.env.SMTP_FROM, to: email, subject: '🎉 Sua candidatura foi aprovada — Passeios da Mantiqueira', html }).catch(e => console.error('[EMAIL] Erro candidatura aprovada:', e.message));
    } else {
        const corpo = `
<p style="color:#3D5245;font-size:15px;line-height:1.7;margin:0 0 4px">Olá, <strong style="color:#1A2620">${nome || 'candidato'}</strong>.</p>
<p style="color:#3D5245;font-size:14px;line-height:1.7;margin:0 0 20px">Após análise da nossa equipe, sua candidatura para guia na plataforma não foi aprovada neste momento.</p>
<p style="color:#3D5245;font-size:14px;line-height:1.7;margin:0 0 24px">Se tiver dúvidas sobre os motivos ou quiser mais informações, entre em contato conosco. Ficamos à disposição para ajudar.</p>
${ctaBtn('https://passeiosdamantiqueira.com.br/contato.html', 'Entrar em contato', '#52B788')}`;
        const html = emailShell('#3b3b3b', '#6B7280',
            '<svg width="26" height="26" viewBox="0 0 24 24" fill="none" stroke="#FCD34D" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><circle cx="12" cy="12" r="10"/><line x1="12" y1="8" x2="12" y2="12"/><line x1="12" y1="16" x2="12.01" y2="16"/></svg>',
            'Resultado da Candidatura', corpo);
        await emailTransporter.sendMail({ from: process.env.SMTP_FROM, to: email, subject: 'Resultado da sua candidatura — Passeios da Mantiqueira', html }).catch(e => console.error('[EMAIL] Erro candidatura rejeitada:', e.message));
    }
    log(`[EMAIL] Email de candidatura (${aprovado ? 'aprovada' : 'rejeitada'}) enviado para ${email}`);
}

// ── Email 6: Status de avaliação → cliente ────────────────────────────────────
async function sendAvaliacaoStatusEmail(email, nome, aprovada, passeioTitulo) {
    if (!process.env.SMTP_USER) return;
    if (aprovada) {
        const corpo = `
<p style="color:#3D5245;font-size:15px;line-height:1.7;margin:0 0 4px">Olá, <strong style="color:#1A2620">${nome || 'Viajante'}</strong>!</p>
<p style="color:#3D5245;font-size:14px;line-height:1.7;margin:0 0 20px">Sua avaliação do passeio <strong>${passeioTitulo || ''}</strong> foi <strong style="color:#2D6A4F">aprovada</strong> e está publicada na plataforma.</p>
<p style="color:#3D5245;font-size:14px;line-height:1.7;margin:0 0 24px">Obrigado por compartilhar sua experiência! Suas palavras ajudam outros viajantes a escolher o passeio ideal.</p>
${ctaBtn('https://passeiosdamantiqueira.com.br/minhas-avaliacoes.html', 'Ver minhas avaliações', '#2D6A4F')}`;
        const html = emailShell('#0d2018', '#2D6A4F',
            '<svg width="26" height="26" viewBox="0 0 24 24" fill="none" stroke="#C49A6C" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><polygon points="12 2 15.09 8.26 22 9.27 17 14.14 18.18 21.02 12 17.77 5.82 21.02 7 14.14 2 9.27 8.91 8.26 12 2"/></svg>',
            'Avaliação Publicada!', corpo);
        await emailTransporter.sendMail({ from: process.env.SMTP_FROM, to: email, subject: `⭐ Sua avaliação foi publicada — ${passeioTitulo || 'Passeio'}`, html }).catch(e => console.error('[EMAIL] Erro avaliação aprovada:', e.message));
    } else {
        const corpo = `
<p style="color:#3D5245;font-size:15px;line-height:1.7;margin:0 0 4px">Olá, <strong style="color:#1A2620">${nome || 'Viajante'}</strong>.</p>
<p style="color:#3D5245;font-size:14px;line-height:1.7;margin:0 0 20px">Sua avaliação do passeio <strong>${passeioTitulo || ''}</strong> não pôde ser publicada pois não atendeu às diretrizes da plataforma.</p>
<p style="color:#9A9A8A;font-size:12px;line-height:1.6;margin:0">Dúvidas? <a href="https://passeiosdamantiqueira.com.br/contato.html" style="color:#2D6A4F">Entre em contato</a>.</p>`;
        const html = emailShell('#3b3b3b', '#6B7280',
            '<svg width="26" height="26" viewBox="0 0 24 24" fill="none" stroke="#FCD34D" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><circle cx="12" cy="12" r="10"/><line x1="12" y1="8" x2="12" y2="12"/><line x1="12" y1="16" x2="12.01" y2="16"/></svg>',
            'Avaliação Não Publicada', corpo);
        await emailTransporter.sendMail({ from: process.env.SMTP_FROM, to: email, subject: `Avaliação não publicada — ${passeioTitulo || 'Passeio'}`, html }).catch(e => console.error('[EMAIL] Erro avaliação rejeitada:', e.message));
    }
    log(`[EMAIL] Email de avaliação (${aprovada ? 'aprovada' : 'rejeitada'}) enviado para ${email}`);
}

async function sendVerificationEmail(email, nome) {
    if (!process.env.SMTP_USER) return; // Skip if SMTP not configured
    const rawToken = crypto.randomBytes(32).toString('hex');
    const tokenHash = await bcrypt.hash(rawToken, 10);
    const expiresAt = new Date(Date.now() + 24 * 60 * 60 * 1000);
    await prisma.emailVerification.upsert({
        where: { email },
        update: { token_hash: tokenHash, expires_at: expiresAt, criado_em: new Date() },
        create: { email, token_hash: tokenHash, expires_at: expiresAt },
    });
    const encodedToken = Buffer.from(`${email}:${rawToken}`).toString('base64');
    const appUrl = process.env.APP_URL || 'https://164.152.56.75';
    const verifyUrl = `${appUrl}/api/auth/verificar-email?token=${encodeURIComponent(encodedToken)}`;
    const smtpFrom = process.env.SMTP_FROM || `Passeios da Mantiqueira <${process.env.SMTP_USER}>`;
    try {
        await emailTransporter.sendMail({
            from: smtpFrom,
            to: email,
            subject: 'Confirme seu e-mail — Passeios da Mantiqueira',
            html: `<!DOCTYPE html><html lang="pt-BR"><head><meta charset="UTF-8"><meta name="viewport" content="width=device-width,initial-scale=1"></head><body style="margin:0;padding:0;background:#FAF8F5;font-family:Arial,sans-serif"><div style="max-width:520px;margin:40px auto;background:#fff;border-radius:16px;overflow:hidden;box-shadow:0 4px 24px rgba(27,67,50,.1)"><div style="background:linear-gradient(135deg,#1B4332 0%,#2D6A4F 100%);padding:40px;text-align:center"><div style="color:#C49A6C;font-size:12px;font-weight:700;letter-spacing:.1em;text-transform:uppercase;margin-bottom:12px">Passeios da Mantiqueira</div><h1 style="color:#fff;font-size:26px;font-weight:800;margin:0">Confirme seu e-mail</h1></div><div style="padding:40px"><p style="color:#1A2620;font-size:15px;line-height:1.7;margin:0 0 8px">Olá, <strong>${nome || 'Viajante'}</strong>!</p><p style="color:#3D5245;font-size:15px;line-height:1.7;margin:0 0 32px">Para ativar sua conta e explorar as trilhas da Serra da Mantiqueira, clique no botão abaixo:</p><div style="text-align:center;margin:0 0 32px"><a href="${verifyUrl}" style="display:inline-block;background:#2D6A4F;color:#fff;text-decoration:none;padding:16px 40px;border-radius:10px;font-size:15px;font-weight:700">Verificar meu e-mail</a></div><p style="color:#7A8A80;font-size:12px;word-break:break-all;background:#F5F5F0;padding:12px;border-radius:6px;margin:0 0 24px">${verifyUrl}</p><hr style="border:none;border-top:1px solid #E0E8E2;margin:0 0 16px"><p style="color:#7A8A80;font-size:12px;margin:0">Este link expira em <strong>24 horas</strong>. Se você não criou uma conta, ignore este e-mail.</p></div></div></body></html>`,
        });
        log(`Email de verificacao enviado para ${email}`);
    } catch (emailErr) {
        console.error('Erro ao enviar email de verificacao:', emailErr.message);
    }
}


// 4. MIDDLEWARES GLOBAIS

// ── Helmet: segurança de cabeçalhos HTTP ─────────────────────
app.use(helmet({
    crossOriginResourcePolicy: { policy: 'same-site' },
    contentSecurityPolicy: {
        directives: {
            defaultSrc:  ["'self'"],
            scriptSrc:   ["'self'", "'unsafe-inline'", "https://accounts.google.com", "https://apis.google.com", "https://js.stripe.com", "https://cdnjs.cloudflare.com"],
            styleSrc:    ["'self'", "'unsafe-inline'", "https://fonts.googleapis.com", "https://cdnjs.cloudflare.com"],
            fontSrc:     ["'self'", "https://fonts.gstatic.com", "https://cdnjs.cloudflare.com", "data:"],
            imgSrc:      ["'self'", "data:", "https:", "blob:"],
            connectSrc:  ["'self'", "https://accounts.google.com", "https://api.stripe.com"],
            frameSrc:    ["'self'", "https://js.stripe.com", "https://hooks.stripe.com"],
            objectSrc:   ["'none'"],
            baseUri:     ["'self'"],
            formAction:  ["'self'"],
            upgradeInsecureRequests: IS_PROD ? [] : null,
        },
    },
    hsts: IS_PROD ? { maxAge: 31536000, includeSubDomains: true, preload: true } : false,
    xFrameOptions: { action: 'DENY' },
    xContentTypeOptions: true,
    referrerPolicy: { policy: 'strict-origin-when-cross-origin' },
    permissionsPolicy: {
        features: {
            geolocation:      [],
            microphone:       [],
            camera:           [],
            payment:          ["'self'"],
        },
    },
}));

// ── CORS: apenas origens autorizadas ─────────────────────────
const ALLOWED_ORIGINS = IS_PROD
    ? [
        process.env.FRONTEND_URL,
        process.env.FRONTEND_URL?.replace('https://', 'https://www.'),
      ].filter(Boolean)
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

const contactLimiter = rateLimit({
    windowMs: 60 * 60 * 1000, // 1 hora
    max: 5, // 5 mensagens por IP por hora
    message: { message: 'Muitas mensagens enviadas. Tente novamente em 1 hora.' },
});

const uploadLimiter = rateLimit({
    windowMs: 60 * 60 * 1000, // 1 hora
    max: 30, // 30 uploads por hora por IP
    message: { message: 'Limite de uploads atingido. Tente novamente em 1 hora.' },
});
app.use('/uploads', express.static(path.join(__dirname, 'uploads')));
// Fallback: serve placeholder SVG for any missing upload image
app.use('/uploads', (req, res) => {
    res.setHeader('Content-Type', 'image/svg+xml');
    res.sendFile(path.join(__dirname, '..', 'assets', 'images', 'placeholder-passeio.svg'));
});

// 5. UPLOAD (imagens → S3 + resize via sharp; fallback local quando S3 não configurado)
const { upload, uploadDoc, uploadFile, deleteFile } = require('./upload');


// --- ROTAS DA API ---

app.get('/', (req, res) => {
    res.send('Servidor do Passeios da Serra está no ar!');
});
// ── Health check (UptimeRobot / monitoring) ──────────────────────────────────
app.get('/api/health', async (req, res) => {
    try {
        await prisma.$queryRaw`SELECT 1`;
        res.json({ status: 'ok', db: true, uptime: Math.floor(process.uptime()) });
    } catch (err) {
        res.status(503).json({ status: 'error', db: false, uptime: Math.floor(process.uptime()) });
    }
});
// ── SSR meta-tag injection (SEO para crawlers — issue #26) ──────────────────
const SITE_URL     = 'https://passeiosdamantiqueira.com.br';
const DEFAULT_OG   = `${SITE_URL}/assets/images/BannerPasseiosDaMantiqueira.jpg`;
const HTML_CACHE   = {};

function escHtml(str) {
    return String(str || '').replace(/&/g, '&amp;').replace(/"/g, '&quot;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
}

function resolveUrl(url) {
    if (!url) return DEFAULT_OG;
    if (url.startsWith('http')) return url;
    // Normalize backend-relative paths like ../assets/ → /assets/
    const clean = url.replace(/^(\.\.\/)+/, '/');
    return SITE_URL + (clean.startsWith('/') ? clean : '/' + clean);
}

function buildMetaInjection({ title, description, image, url, type, publishedAt }) {
    const t   = escHtml(title);
    const d   = escHtml(description);
    const img = escHtml(image || DEFAULT_OG);
    const u   = escHtml(url);
    return [
        `<title>${t}</title>`,
        `  <meta name="description" content="${d}">`,
        `  <link rel="canonical" href="${u}">`,
        `  <meta property="og:type" content="${escHtml(type || 'website')}">`,
        `  <meta property="og:site_name" content="Passeios da Mantiqueira">`,
        `  <meta property="og:title" content="${t}">`,
        `  <meta property="og:description" content="${d}">`,
        `  <meta property="og:image" content="${img}">`,
        `  <meta property="og:url" content="${u}">`,
        `  <meta property="og:locale" content="pt_BR">`,
        publishedAt ? `  <meta property="article:published_time" content="${escHtml(publishedAt)}">` : '',
        `  <meta name="twitter:card" content="summary_large_image">`,
        `  <meta name="twitter:title" content="${t}">`,
        `  <meta name="twitter:description" content="${d}">`,
        `  <meta name="twitter:image" content="${img}">`,
    ].filter(Boolean).join('\n');
}

function injectIntoHtml(html, meta) {
    // 1. Replace <title> tag (whatever content it has)
    let out = html.replace(/<title[^>]*>[^<]*<\/title>/, '<!-- title injected below -->');
    // 2. Inject full meta block right after <meta charset=...>
    const charsetTag = out.match(/<meta charset="[^"]+">/) || out.match(/<meta charset='[^']+'>/);
    if (charsetTag) {
        out = out.replace(charsetTag[0],
            charsetTag[0] + '\n  ' + buildMetaInjection(meta));
    } else {
        // fallback: inject before </head>
        out = out.replace('</head>', buildMetaInjection(meta) + '\n</head>');
    }
    return out;
}

function readHtml(relPath) {
    const abs = path.join(__dirname, relPath);
    if (!HTML_CACHE[abs]) {
        HTML_CACHE[abs] = fs.readFileSync(abs, 'utf8');
    }
    return HTML_CACHE[abs];
}

// GET /passeio.html — injeta meta tags do passeio
app.get('/passeio.html', async (req, res) => {
    const id = parseInt(req.query.id);
    let meta = {
        title:       'Passeio — Passeios da Mantiqueira',
        description: 'Descubra passeios incríveis na Serra da Mantiqueira com guias locais.',
        image:       DEFAULT_OG,
        url:         `${SITE_URL}/passeio.html`,
        type:        'website',
    };
    if (id && !isNaN(id)) {
        try {
            const p = await prisma.passeio.findUnique({
                where: { id },
                select: {
                    titulo: true, descricao_curta: true,
                    imagem_principal_url: true, localizacao_geral: true,
                    preco: true, status: true,
                },
            });
            if (p && p.status === 'ativo') {
                meta = {
                    title:       `${p.titulo} — Passeios da Mantiqueira`,
                    description: p.descricao_curta || `Passeio em ${p.localizacao_geral} a partir de R$${Number(p.preco).toFixed(2)}`,
                    image:       resolveUrl(p.imagem_principal_url),
                    url:         `${SITE_URL}/passeio.html?id=${id}`,
                    type:        'website',
                };
            }
        } catch (_) {}
    }
    try {
        const html = readHtml('../passeio.html');
        res.setHeader('Content-Type', 'text/html; charset=utf-8');
        res.setHeader('Cache-Control', 'public, max-age=300, stale-while-revalidate=60');
        res.send(injectIntoHtml(html, meta));
    } catch (err) {
        console.error('[SEO] passeio.html read error:', err.message);
        res.status(500).send('Erro interno.');
    }
});

// GET /blog-post.html — injeta meta tags do post
app.get('/blog-post.html', async (req, res) => {
    const slug = req.query.slug;
    let meta = {
        title:       'Blog — Passeios da Mantiqueira',
        description: 'Dicas, trilhas e aventuras na Serra da Mantiqueira.',
        image:       DEFAULT_OG,
        url:         `${SITE_URL}/blog-post.html`,
        type:        'article',
    };
    if (slug) {
        try {
            const post = await prisma.postBlog.findFirst({
                where: { slug, status: 'publicado' },
                select: {
                    titulo: true, resumo: true, seo_title: true, seo_descricao: true,
                    imagem_destaque: true, autor_nome: true, publicado_em: true,
                },
            });
            if (post) {
                meta = {
                    title:       (post.seo_title || post.titulo) + ' | Blog Passeios da Mantiqueira',
                    description: post.seo_descricao || post.resumo,
                    image:       resolveUrl(post.imagem_destaque),
                    url:         `${SITE_URL}/blog-post.html?slug=${encodeURIComponent(slug)}`,
                    type:        'article',
                    publishedAt: post.publicado_em ? post.publicado_em.toISOString() : undefined,
                };
            }
        } catch (_) {}
    }
    try {
        const html = readHtml('../blog-post.html');
        res.setHeader('Content-Type', 'text/html; charset=utf-8');
        res.setHeader('Cache-Control', 'public, max-age=300, stale-while-revalidate=60');
        res.send(injectIntoHtml(html, meta));
    } catch (err) {
        console.error('[SEO] blog-post.html read error:', err.message);
        res.status(500).send('Erro interno.');
    }
});

// GET /api/passeios/:id/meta — JSON para o frontend atualizar document.title etc.
app.get('/api/passeios/:id/meta', async (req, res) => {
    const id = parseInt(req.params.id);
    if (isNaN(id)) return res.status(400).json({ message: 'ID inválido.' });
    try {
        const p = await prisma.passeio.findUnique({
            where: { id },
            select: { titulo: true, descricao_curta: true, imagem_principal_url: true, localizacao_geral: true, preco: true },
        });
        if (!p) return res.status(404).json({ message: 'Não encontrado.' });
        res.json({
            title:       `${p.titulo} — Passeios da Mantiqueira`,
            description: p.descricao_curta,
            image:       resolveUrl(p.imagem_principal_url),
        });
    } catch (err) {
        console.error('[SEO] /api/passeios/:id/meta:', err.message);
        res.status(500).json({ message: 'Erro interno.' });
    }
});



// ── Configurações públicas para o frontend (sem dados sensíveis) ─────────────
app.get('/api/config/public', (req, res) => {
    res.json({
        googleClientId:       process.env.GOOGLE_CLIENT_ID || null,
        stripePublishableKey: process.env.STRIPE_PUBLISHABLE_KEY || null,
    });
});

// Rota de Cadastro de Usuários (PÚBLICA)
app.post('/api/usuarios', authLimiter, async (req, res) => {
    try {
        const { nome_completo, email, senha } = req.body;
        
        if (!nome_completo || !email || !senha)
            return res.status(400).json({ message: 'Todos os campos são obrigatórios.' });
        if (!ve(res,
            v.str(nome_completo, 2, 100, 'Nome completo'),
            v.email(email),
            v.str(senha, 8, 72, 'Senha')
        )) return;

        const saltRounds = 10;
        const senha_hash = await bcrypt.hash(senha, saltRounds);
        const novoUsuario = await prisma.usuario.create({
            data: { nome_completo, email, senha_hash },
        });
        const { senha_hash: _, ...usuarioSemSenha } = novoUsuario;
        sendVerificationEmail(novoUsuario.email, novoUsuario.nome_completo).catch(console.error);
        res.status(201).json({ ...usuarioSemSenha, verificacao_enviada: !!process.env.SMTP_USER });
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
        
        const lembrar = req.body.lembrar === true;
        const token = jwt.sign(
            { userId: usuario.id.toString() },
            process.env.JWT_SECRET,
            { expiresIn: lembrar ? '30d' : '8h' }
        );

        res.status(200).json({ message: "Login bem-sucedido!", token, lembrar });
    } catch (error) {
        console.error('Erro na rota de login:', error); 
        res.status(500).json({ message: "Ocorreu um erro no servidor." });
    }
});


// ── GOOGLE OAUTH ─────────────────────────────────────────────────────────────

// POST /api/auth/google
app.post('/api/auth/google', authLimiter, async (req, res) => {
    try {
        const { credential } = req.body;
        if (!credential || !process.env.GOOGLE_CLIENT_ID) {
            return res.status(400).json({ message: 'Google OAuth nao configurado ou credencial ausente.' });
        }
        const client = new GoogleOAuth2Client(process.env.GOOGLE_CLIENT_ID);
        const ticket = await client.verifyIdToken({
            idToken: credential,
            audience: process.env.GOOGLE_CLIENT_ID,
        });
        const payload = ticket.getPayload();
        if (!payload) return res.status(401).json({ message: 'Token Google invalido.' });

        const { email, name, sub: googleId, picture } = payload;
        let usuario = await prisma.usuario.findFirst({
            where: { OR: [{ email }, { google_id: googleId }] }
        });

        if (!usuario) {
            usuario = await prisma.usuario.create({
                data: {
                    nome_completo: name || email,
                    email,
                    senha_hash: '',
                    google_id: googleId,
                    avatar_url: picture || null,
                    email_verificado_em: new Date(),
                },
            });
        } else {
            await prisma.usuario.update({
                where: { id: usuario.id },
                data: {
                    google_id: usuario.google_id || googleId,
                    email_verificado_em: usuario.email_verificado_em || new Date(),
                    avatar_url: usuario.avatar_url || picture || null,
                },
            });
        }
        const token = jwt.sign(
            { userId: usuario.id.toString() },
            process.env.JWT_SECRET,
            { expiresIn: '30d' }
        );
        res.json({ message: 'Login com Google realizado!', token });
    } catch (err) {
        console.error('Erro no Google OAuth:', err);
        res.status(401).json({ message: 'Falha na autenticacao com Google.' });
    }
});

// ── VERIFICACAO DE EMAIL ──────────────────────────────────────────────────────

// GET /api/auth/verificar-email?token=...
app.get('/api/auth/verificar-email', async (req, res) => {
    try {
        const { token } = req.query;
        if (!token) return res.redirect('/login.html?verified=error');
        let email, rawToken;
        try {
            const decoded = Buffer.from(decodeURIComponent(token), 'base64').toString('utf8');
            const sepIdx = decoded.indexOf(':');
            email = decoded.substring(0, sepIdx);
            rawToken = decoded.substring(sepIdx + 1);
        } catch { return res.redirect('/login.html?verified=error'); }
        const record = await prisma.emailVerification.findUnique({ where: { email } });
        if (!record || record.expires_at < new Date()) {
            return res.redirect('/login.html?verified=expired');
        }
        const valid = await bcrypt.compare(rawToken, record.token_hash);
        if (!valid) return res.redirect('/login.html?verified=error');
        await prisma.usuario.update({ where: { email }, data: { email_verificado_em: new Date() } });
        await prisma.emailVerification.delete({ where: { email } });
        res.redirect('/login.html?verified=1');
    } catch (err) {
        console.error('Erro na verificacao de email:', err);
        res.redirect('/login.html?verified=error');
    }
});

// POST /api/auth/reenviar-verificacao
app.post('/api/auth/reenviar-verificacao', authLimiter, async (req, res) => {
    try {
        const { email } = req.body || {};
        if (!email) return res.status(400).json({ message: 'Email obrigatorio.' });
        const emailNorm = email.trim().toLowerCase();
        const usuario = await prisma.usuario.findUnique({ where: { email: emailNorm } });
        if (usuario && !usuario.email_verificado_em) {
            await sendVerificationEmail(usuario.email, usuario.nome_completo);
        }
        res.json({ message: 'Se o email existir e nao foi verificado, um link foi enviado.' });
    } catch (err) {
        console.error('Erro ao reenviar verificacao:', err);
        res.status(500).json({ message: 'Erro ao reenviar email.' });
    }
});

// ── REDEFINIÇÃO DE SENHA ──────────────────────────────────────────────────────

// POST /api/auth/solicitar-redefinicao
// Gera OTP de 6 dígitos, armazena hash e envia por e-mail.
app.post('/api/auth/solicitar-redefinicao', resetLimiter, async (req, res) => {
    try {
        const { email } = req.body || {};
        if (!email || typeof email !== 'string' || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email.trim())) {
            return res.status(400).json({ message: 'Informe um e-mail válido.' });
        }

        const emailNorm = email.trim().toLowerCase();

        // Gera OTP de 6 dígitos criptograficamente seguro
        const otp       = String(crypto.randomInt(100000, 999999));
        const otpHash   = await bcrypt.hash(otp, 10);
        const expiresAt = new Date(Date.now() + 10 * 60 * 1000); // 10 minutos

        const usuario = await prisma.usuario.findUnique({ where: { email: emailNorm } });

        if (usuario) {
            await prisma.passwordReset.upsert({
                where:  { email: emailNorm },
                create: { email: emailNorm, token_hash: otpHash, expires_at: expiresAt },
                update: { token_hash: otpHash, expires_at: expiresAt, criado_em: new Date() },
            });

            // Envia email com OTP (logs em dev se SMTP não configurado)
            await sendPasswordResetCodeEmail(emailNorm, usuario.nome_completo, otp);
        }

        // Resposta idêntica se e-mail existe ou não (evita enumeração)
        res.status(200).json({ message: 'Se este e-mail estiver cadastrado, o código foi enviado.' });
    } catch (error) {
        console.error('Erro ao solicitar redefinição:', error);
        res.status(500).json({ message: 'Erro interno. Tente novamente mais tarde.' });
    }
});

// POST /api/auth/verificar-codigo-reset
// Valida o OTP de 6 dígitos e retorna um session token para redefinir a senha.
app.post('/api/auth/verificar-codigo-reset', resetLimiter, async (req, res) => {
    try {
        const { email, codigo } = req.body || {};
        if (!email || !codigo) {
            return res.status(400).json({ message: 'E-mail e código são obrigatórios.' });
        }

        const emailNorm = email.trim().toLowerCase();
        const record = await prisma.passwordReset.findUnique({ where: { email: emailNorm } });

        if (!record || record.expires_at < new Date()) {
            return res.status(400).json({ message: 'Código inválido ou expirado. Solicite um novo.' });
        }

        const match = await bcrypt.compare(String(codigo).trim(), record.token_hash);
        if (!match) {
            return res.status(400).json({ message: 'Código incorreto. Verifique e tente novamente.' });
        }

        // OTP válido — gera session token (32 bytes) para a etapa de redefinição
        const sessionToken = crypto.randomBytes(32).toString('hex');
        const sessionHash  = await bcrypt.hash(sessionToken, 10);
        const newExpiry    = new Date(Date.now() + 20 * 60 * 1000); // 20 minutos

        await prisma.passwordReset.update({
            where: { email: emailNorm },
            data:  { token_hash: sessionHash, expires_at: newExpiry },
        });

        res.json({ token: sessionToken });
    } catch (error) {
        console.error('Erro ao verificar código de reset:', error);
        res.status(500).json({ message: 'Erro interno.' });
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
app.post('/api/candidatar-guia', authMiddleware, uploadDoc.fields([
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
        const userUpdate = {};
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
                        url_arquivo:       await uploadFile(req.files[field][0], 'documentos', 'doc'),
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
                        url_arquivo:       await uploadFile(file, 'documentos', 'doc'),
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
            imagemPrincipalUrl = await uploadFile(req.files.mainImageFile[0], 'passeios', 'passeio');
        }

        let galeriaImagensUrls = [];
        if (req.files && req.files.galleryImageFiles) {
            galeriaImagensUrls = await Promise.all(req.files.galleryImageFiles.map(f => uploadFile(f, 'gallery', 'gallery')));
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

        log(`Passeio '${novoPasseio.titulo}' criado com sucesso pelo guia ID: ${guia.id}.`);
        res.status(201).json({ message: 'Passeio criado com sucesso!', passeio: novoPasseio });

    } catch (error) {
        console.error("Erro ao criar passeio:", error);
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
app.post('/api/avatar', authMiddleware, uploadLimiter, upload.single('avatar'), async (req, res) => {
    try {
        if (!req.file) return res.status(400).json({ message: 'Nenhum arquivo enviado.' });
        const avatar_url = await uploadFile(req.file, 'avatars', 'avatar');
        await prisma.usuario.update({ where: { id: req.usuario.id }, data: { avatar_url } });
        res.json({ message: 'Foto de perfil atualizada.', avatar_url });
    } catch (error) {
        console.error('Erro ao fazer upload de avatar:', error);
        res.status(500).json({ message: 'Erro ao atualizar foto de perfil.' });
    }
});

// ── CONFIGURAÇÕES DO USUÁRIO ──────────────────────────────────────────────────

// POST /api/auth/solicitar-codigo-senha — Envia código OTP por email para confirmar alteração de senha
app.post('/api/auth/solicitar-codigo-senha', authMiddleware, async (req, res) => {
    try {
        const usuario = await prisma.usuario.findUnique({
            where: { id: req.usuario.id },
            select: { email: true, nome_completo: true },
        });
        if (!usuario) return res.status(404).json({ message: 'Usuário não encontrado.' });

        const otp = crypto.randomInt(100000, 999999).toString();
        const otpHash   = await bcrypt.hash(otp, 10);
        const expiresAt = new Date(Date.now() + 10 * 60 * 1000); // 10 min

        // Stored under key "change:<userId>" to isolate from password-reset flow
        const chaveInterna = `change:${req.usuario.id}`;
        await prisma.passwordReset.upsert({
            where:  { email: chaveInterna },
            create: { email: chaveInterna, token_hash: otpHash, expires_at: expiresAt },
            update: { token_hash: otpHash, expires_at: expiresAt, criado_em: new Date() },
        });

        // Email: reuse sendPasswordResetCodeEmail but change subject context
        await sendPasswordResetCodeEmail(usuario.email, usuario.nome_completo, otp);

        const masked = usuario.email.replace(/(.{2})(.+)(@.+)/, (_, a, b, c) => a + '*'.repeat(Math.max(1, b.length)) + c);
        res.json({ message: `Código enviado para ${masked}`, email_mascarado: masked });
    } catch (err) {
        console.error('Erro ao solicitar código de senha:', err);
        res.status(500).json({ message: 'Erro ao enviar código. Tente novamente.' });
    }
});

// PUT /api/senha — Alterar senha do usuário logado (requer código OTP enviado por email)
app.put('/api/senha', authMiddleware, async (req, res) => {
    try {
        const { senhaAtual, novaSenha, codigo } = req.body;
        if (!senhaAtual || !novaSenha) {
            return res.status(400).json({ message: 'Informe a senha atual e a nova senha.' });
        }
        if (novaSenha.length < 8) {
            return res.status(400).json({ message: 'A nova senha deve ter no mínimo 8 caracteres.' });
        }
        if (!codigo) {
            return res.status(400).json({ message: 'É necessário um código de verificação. Solicite um novo código por e-mail.' });
        }

        // Verify OTP
        const chaveInterna = `change:${req.usuario.id}`;
        const record = await prisma.passwordReset.findUnique({ where: { email: chaveInterna } });
        if (!record || record.expires_at < new Date()) {
            return res.status(400).json({ message: 'Código expirado ou inválido. Solicite um novo código.' });
        }
        const codigoValido = await bcrypt.compare(String(codigo), record.token_hash);
        if (!codigoValido) {
            return res.status(400).json({ message: 'Código incorreto. Verifique seu e-mail e tente novamente.' });
        }

        // Verify current password
        const usuario = await prisma.usuario.findUnique({ where: { id: req.usuario.id } });
        const senhaValida = await bcrypt.compare(senhaAtual, usuario.senha_hash);
        if (!senhaValida) {
            return res.status(400).json({ message: 'Senha atual incorreta. Tente novamente.' });
        }

        const novoHash = await bcrypt.hash(novaSenha, 10);
        await Promise.all([
            prisma.usuario.update({ where: { id: req.usuario.id }, data: { senha_hash: novoHash } }),
            prisma.passwordReset.delete({ where: { email: chaveInterna } }),
        ]);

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
                    usuario:        { select: { nome_completo: true } },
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

        // Reservas deste mês vs mês passado
        const inicioMes = new Date(hoje.getFullYear(), hoje.getMonth(), 1);
        const inicioMesAnterior = new Date(hoje.getFullYear(), hoje.getMonth() - 1, 1);
        const fimMesAnterior = new Date(hoje.getFullYear(), hoje.getMonth(), 0, 23, 59, 59);

        const [reservasMes, reservasMesAnterior] = await Promise.all([
            prisma.reserva.count({
                where: {
                    passeio: { guia_id: guia.id },
                    data_reserva: { gte: inicioMes },
                    status_reserva: { notIn: ['cancelada_pelo_usuario', 'cancelada_pelo_guia'] },
                }
            }),
            prisma.reserva.count({
                where: {
                    passeio: { guia_id: guia.id },
                    data_reserva: { gte: inicioMesAnterior, lte: fimMesAnterior },
                    status_reserva: { notIn: ['cancelada_pelo_usuario', 'cancelada_pelo_guia'] },
                }
            }),
        ]);

        const crescimento = reservasMesAnterior > 0
            ? Math.round(((reservasMes - reservasMesAnterior) / reservasMesAnterior) * 100)
            : (reservasMes > 0 ? 100 : 0);

        res.json({
            passeiosAtivos,
            proximasReservas,
            mediaAvaliacao,
            ganhosAPagar: parseFloat(ganhosAPagar.toFixed(2)),
            totalAvaliacoes: todasAvaliacoes.length,
            reservasMes,
            crescimento,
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
                        passeio:         { select: { titulo: true } },
                        data_disponivel: { select: { data_hora_inicio: true } },
                        usuario:         { select: { nome_completo: true } },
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

        // Chart: últimos 12 meses de ganhos
        const chartLabels = [];
        const chartData = [];
        for (let i = 11; i >= 0; i--) {
            const d0 = new Date(agora.getFullYear(), agora.getMonth() - i, 1);
            const d1 = new Date(d0.getFullYear(), d0.getMonth() + 1, 0, 23, 59, 59);
            chartLabels.push(d0.toLocaleString('pt-BR', { month: 'short', year: '2-digit' }).replace('.', ''));
            chartData.push(parseFloat(repasses
                .filter(r => r.status_repasse === 'pago' &&
                             new Date(r.data_efetiva_repasse || r.criado_em) >= d0 &&
                             new Date(r.data_efetiva_repasse || r.criado_em) <= d1)
                .reduce((s, r) => s + parseFloat(r.valor_liquido_guia), 0).toFixed(2)));
        }

        res.json({
            saldoPendente:  parseFloat(saldoPendente.toFixed(2)),
            totalMes:       parseFloat(totalMes.toFixed(2)),
            totalAno:       parseFloat(totalAno.toFixed(2)),
            totalReservas:  repasses.length,
            proximoRepasseData:  proximoRepasse?.data_prevista_repasse || null,
            proximoRepasseValor: proximoRepasse ? parseFloat(proximoRepasse.valor_liquido_guia) : null,
            mesReferencia: agora.toLocaleString('pt-BR', { month: 'long', year: 'numeric' }),
            chartLabels,
            chartData,
            transacoes: repasses.map(r => ({
                id:              r.id,
                passeio:         r.reserva.passeio.titulo,
                dataPasseio:     r.reserva.data_disponivel.data_hora_inicio,
                cliente:         r.reserva.usuario?.nome_completo || null,
                valorBruto:      parseFloat(r.valor_bruto_transacao),
                comissao:        parseFloat(r.valor_comissao_sistema),
                percentualComissao: parseFloat(r.percentual_comissao_aplicado),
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
        const { page = 1, passeioId, nota, sortBy = 'recent' } = req.query;
        const take = 8, skip = (parseInt(page) - 1) * take;

        const whereBase = { passeio: { guia_id: guia.id }, status: 'aprovada' };
        const where = { ...whereBase };
        if (passeioId && passeioId !== 'all') where.passeio_id = parseInt(passeioId);
        if (nota === 'sem_resposta')           where.resposta_do_guia = null;
        else if (nota && nota !== 'all')       where.nota = parseInt(nota);

        const orderMap = {
            recent:  { data_avaliacao: 'desc' },
            oldest:  { data_avaliacao: 'asc' },
            highest: { nota: 'desc' },
            lowest:  { nota: 'asc' },
        };
        const orderBy = orderMap[sortBy] || orderMap.recent;

        const [total, avaliacoes, todasNotas, semRespostaTotal] = await Promise.all([
            prisma.avaliacao.count({ where }),
            prisma.avaliacao.findMany({
                where,
                include: {
                    usuario:  { select: { nome_completo: true, avatar_url: true } },
                    passeio:  { select: { id: true, titulo: true } },
                },
                orderBy,
                skip, take,
            }),
            prisma.avaliacao.findMany({
                where: whereBase,
                select: { nota: true }
            }),
            prisma.avaliacao.count({ where: { ...whereBase, resposta_do_guia: null } }),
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
            semResposta: semRespostaTotal,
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
                    usuario:        { select: { nome_completo: true } },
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
                cliente:     r.usuario?.nome_completo || null,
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
        if (!ve(res, v.str(resposta, 1, 2000, 'Resposta'))) return;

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


// GET /api/categorias — public: categories with active tour counts
app.get('/api/categorias', async (req, res) => {
    try {
        const categorias = await prisma.categoria.findMany({
            include: {
                _count: {
                    select: { passeios: { where: { status: 'ativo' } } }
                }
            },
            orderBy: { nome: 'asc' },
        });
        res.json(categorias.map(c => ({
            id:    c.id,
            nome:  c.nome,
            slug:  c.slug,
            icone: c.icone,
            total: c._count.passeios,
        })));
    } catch (e) {
        console.error('Erro /api/categorias:', e);
        res.status(500).json({ message: 'Erro ao buscar categorias.' });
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

    if (!passeioId || !dataDisponivelId || !participantes || !valorTotal)
        return res.status(400).json({ message: 'Dados da reserva incompletos.' });
    if (!ve(res,
        v.int(participantes, 1, 50, 'Número de participantes'),
        v.float(valorTotal, 0.01, 50000, 'Valor total'),
        v.optStr(observacoesCliente, 1000, 'Observações')
    )) return;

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

        // Fire-and-forget: notify the guia via SSE
        prisma.passeio.findUnique({
            where:  { id: parseInt(passeioId) },
            select: { titulo: true, guia: { select: { usuario_id: true } } },
        }).then(p => {
            if (p?.guia?.usuario_id) {
                sse.push(p.guia.usuario_id, 'nova-reserva', {
                    codigo_reserva: resultado.codigo_reserva,
                    passeio_titulo: p.titulo,
                    valor_total:    resultado.valor_total,
                });
            }
        }).catch(() => {});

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


// POST /api/avaliacoes — usuário cria avaliação após participar do passeio
app.post("/api/avaliacoes", authMiddleware, async (req, res) => {
    try {
        const { passeio_id, nota, titulo, comentario } = req.body;
        const usuario_id = req.usuario.id;
        if (!passeio_id || nota === undefined)
            return res.status(400).json({ message: "passeio_id e nota são obrigatórios." });
        if (!ve(res,
            v.int(nota, 1, 5, 'Nota'),
            v.optStr(titulo, 200, 'Título'),
            v.optStr(comentario, 2000, 'Comentário')
        )) return;
        const notaInt = parseInt(nota);
        const agora = new Date();
        const reserva = await prisma.reserva.findFirst({
            where: {
                usuario_id,
                passeio_id: Number(passeio_id),
                status_reserva: { in: ["confirmada", "concluida"] },
                data_disponivel: { data_hora_inicio: { lt: agora } },
                avaliacao: null,
            },
            orderBy: { data_reserva: "desc" },
        });
        if (!reserva)
            return res.status(403).json({ message: "Você precisa ter participado do passeio para avaliá-lo, ou já enviou uma avaliação." });
        const avaliacao = await prisma.avaliacao.create({
            data: {
                usuario_id,
                passeio_id: Number(passeio_id),
                reserva_id: reserva.id,
                nota: notaInt,
                titulo: titulo?.trim() || null,
                comentario: comentario?.trim() || null,
            },
        });
        res.status(201).json({ message: "Avaliação enviada! Aguardando aprovação.", avaliacao });
    } catch (e) {
        console.error("Erro POST /api/avaliacoes:", e);
        res.status(500).json({ message: "Erro interno ao criar avaliação." });
    }
});

// --- LISTAR RESERVAS DO USUÁRIO LOGADO (PROTEGIDA) ---
app.get('/api/reservas', authMiddleware, async (req, res) => {
    try {
        const reservas = await prisma.reserva.findMany({
            where: { usuario_id: req.usuario.id },
            include: {
                passeio: {
                    select: {
                        id: true, titulo: true, imagem_principal_url: true, localizacao_geral: true,
                        guia: { select: { nome_publico: true } },
                    },
                },
                data_disponivel: { select: { data_hora_inicio: true } },
                pagamento: { select: { metodo_pagamento: true, status: true, dados_pagamento: true } },
                avaliacao: { select: { id: true, nota: true, status: true } },
            },
            orderBy: { data_reserva: 'desc' },
        });

        const formatadas = reservas.map(r => {
            let participantes = 1;
            try {
                const dp = r.pagamento?.dados_pagamento;
                if (dp) {
                    const parsed = typeof dp === 'string' ? JSON.parse(dp) : dp;
                    participantes = parsed.participantes || 1;
                }
            } catch (_) {}
            return {
                ...r,
                valor_total: parseFloat(r.valor_total),
                participantes,
                metodo_pagamento: r.pagamento?.metodo_pagamento || null,
            };
        });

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
                data_disponivel: { data_hora_inicio: { gte: agora } },
            },
            include: {
                passeio: {
                    select: {
                        id: true, titulo: true, imagem_principal_url: true, localizacao_geral: true,
                        guia: { select: { nome_publico: true } },
                    },
                },
                data_disponivel: { select: { data_hora_inicio: true } },
                pagamento: { select: { metodo_pagamento: true, status: true, dados_pagamento: true } },
                avaliacao: { select: { id: true, nota: true, status: true } },
            },
            orderBy: { data_disponivel: { data_hora_inicio: 'asc' } },
        });

        const formatadas = reservas.map(r => {
            let participantes = 1;
            try {
                const dp = r.pagamento?.dados_pagamento;
                if (dp) {
                    const parsed = typeof dp === 'string' ? JSON.parse(dp) : dp;
                    participantes = parsed.participantes || 1;
                }
            } catch (_) {}
            return {
                ...r,
                valor_total: parseFloat(r.valor_total),
                participantes,
                metodo_pagamento: r.pagamento?.metodo_pagamento || null,
            };
        });

        res.json(formatadas);
    } catch (error) {
        console.error('Erro ao buscar próximos passeios:', error);
        res.status(500).json({ message: 'Erro ao buscar seus próximos passeios.' });
    }
});


// --- CONTAR AVALIAÇÕES DO USUÁRIO (PROTEGIDA) ---

// GET /api/minhas-avaliacoes — lista avaliações do usuário autenticado
app.get('/api/minhas-avaliacoes', authMiddleware, async (req, res) => {
    try {
        const { page = 1, sortBy = 'recent' } = req.query;
        const take = 10, skip = (parseInt(page) - 1) * take;

        const sortMap = {
            recent:  { data_avaliacao: 'desc' },
            oldest:  { data_avaliacao: 'asc'  },
            highest: { nota: 'desc' },
            lowest:  { nota: 'asc'  },
        };
        const orderBy = sortMap[sortBy] || sortMap.recent;

        const [total, avaliacoes, statsAgg] = await Promise.all([
            prisma.avaliacao.count({ where: { usuario_id: req.usuario.id } }),
            prisma.avaliacao.findMany({
                where: { usuario_id: req.usuario.id },
                include: {
                    passeio: {
                        select: {
                            id: true, titulo: true, imagem_principal_url: true,
                            guia: { select: { nome_publico: true } }
                        }
                    },
                },
                orderBy,
                skip, take,
            }),
            prisma.avaliacao.aggregate({
                where: { usuario_id: req.usuario.id },
                _avg: { nota: true },
                _count: { id: true },
            }),
        ]);

        const mediaGeral = statsAgg._avg?.nota
            ? parseFloat(statsAgg._avg.nota.toFixed(1))
            : null;

        res.json({
            total,
            page:        parseInt(page),
            pages:       Math.ceil(total / take),
            mediaGeral,
            avaliacoes: avaliacoes.map(a => ({
                id:            a.id,
                nota:          a.nota,
                titulo:        a.titulo,
                comentario:    a.comentario,
                resposta_guia: a.resposta_do_guia,
                status:        a.status,
                data:          a.data_avaliacao,
                passeio: {
                    id:     a.passeio.id,
                    titulo: a.passeio.titulo,
                    imagem: a.passeio.imagem_principal_url,
                    guia:   a.passeio.guia?.nome_publico || null,
                },
            })),
        });
    } catch (e) {
        console.error('Erro /api/minhas-avaliacoes:', e);
        res.status(500).json({ message: 'Erro ao buscar avaliações.' });
    }
});

// PUT /api/avaliacoes/:id — usuário edita própria avaliação
app.put('/api/avaliacoes/:id', authMiddleware, async (req, res) => {
    try {
        const id = parseInt(req.params.id);
        const { nota, titulo, comentario } = req.body;

        if (!ve(res,
            v.int(nota, 1, 5, 'Nota'),
            v.optStr(titulo, 200, 'Título'),
            v.optStr(comentario, 2000, 'Comentário')
        )) return;

        const avaliacao = await prisma.avaliacao.findUnique({ where: { id } });
        if (!avaliacao) return res.status(404).json({ message: 'Avaliação não encontrada.' });
        if (avaliacao.usuario_id !== req.usuario.id) return res.status(403).json({ message: 'Acesso negado.' });

        const updated = await prisma.avaliacao.update({
            where: { id },
            data: {
                nota: parseInt(nota),
                titulo: titulo || null,
                comentario: comentario || null,
                status: 'pendente_aprovacao',
            },
        });

        res.json({ message: 'Avaliação atualizada. Aguardando aprovação.', avaliacao: updated });
    } catch (e) {
        console.error('Erro PUT /api/avaliacoes/:id:', e);
        res.status(500).json({ message: 'Erro ao atualizar avaliação.' });
    }
});

// DELETE /api/avaliacoes/:id — usuário exclui própria avaliação
app.delete('/api/avaliacoes/:id', authMiddleware, async (req, res) => {
    try {
        const id = parseInt(req.params.id);
        const avaliacao = await prisma.avaliacao.findUnique({ where: { id } });
        if (!avaliacao) return res.status(404).json({ message: 'Avaliação não encontrada.' });
        if (avaliacao.usuario_id !== req.usuario.id) return res.status(403).json({ message: 'Acesso negado.' });

        await prisma.avaliacao.delete({ where: { id } });
        res.json({ message: 'Avaliação excluída com sucesso.' });
    } catch (e) {
        console.error('Erro DELETE /api/avaliacoes/:id:', e);
        res.status(500).json({ message: 'Erro ao excluir avaliação.' });
    }
});

app.get('/api/minhas-avaliacoes/count', authMiddleware, async (req, res) => {
    try {
        const total = await prisma.avaliacao.count({ where: { usuario_id: req.usuario.id } });
        res.json({ total });
    } catch (error) {
        res.status(500).json({ total: 0 });
    }
});



// GET /api/favoritos — IDs dos passeios favoritados pelo usuário logado
app.get("/api/favoritos", authMiddleware, async (req, res) => {
    try {
        const favs = await prisma.favorito.findMany({
            where: { usuario_id: req.usuario.id },
            select: { passeio_id: true },
        });
        res.json(favs.map(f => f.passeio_id));
    } catch (e) {
        console.error("Erro GET /api/favoritos:", e);
        res.status(500).json({ message: "Erro interno." });
    }
});


// GET /api/favoritos/passeios — paginado, com sortBy e filtro de categoria
app.get("/api/favoritos/passeios", authMiddleware, async (req, res) => {
    try {
        const { page = 1, sortBy = 'recent', categoria } = req.query;
        const PER_PAGE = 12;

        // Busca todos os favoritos do usuário (sort por rating exige memória)
        const allFavs = await prisma.favorito.findMany({
            where: { usuario_id: req.usuario.id },
            include: {
                passeio: {
                    select: {
                        id: true, titulo: true, descricao_curta: true,
                        imagem_principal_url: true, preco: true,
                        localizacao_geral: true, dificuldade: true, duracao_horas: true,
                        categoria: { select: { nome: true } },
                        avaliacoes: { select: { nota: true } },
                    }
                }
            },
            orderBy: { criado_em: 'desc' },
        });

        // Monta lista com rating calculado
        let items = allFavs
            .map(f => f.passeio)
            .filter(Boolean)
            .map(p => {
                const rating = p.avaliacoes.length
                    ? parseFloat((p.avaliacoes.reduce((s, a) => s + a.nota, 0) / p.avaliacoes.length).toFixed(1))
                    : 0;
                return {
                    id: p.id, titulo: p.titulo, descricao_curta: p.descricao_curta,
                    imagem_principal_url: p.imagem_principal_url,
                    preco: p.preco, localizacao_geral: p.localizacao_geral,
                    dificuldade: p.dificuldade, duracao_horas: p.duracao_horas,
                    categoria: p.categoria, rating, reviews: p.avaliacoes.length,
                };
            });

        // Categorias únicas (de todos os favoritos, antes do filtro)
        const categorias = [...new Set(items.map(p => p.categoria?.nome).filter(Boolean))];

        // Filtro por categoria
        if (categoria) items = items.filter(p => p.categoria?.nome === categoria);

        // Ordenação
        if (sortBy === 'oldest')     items.reverse();
        else if (sortBy === 'price_asc')  items.sort((a, b) => a.preco - b.preco);
        else if (sortBy === 'price_desc') items.sort((a, b) => b.preco - a.preco);
        else if (sortBy === 'rating')     items.sort((a, b) => b.rating - a.rating);
        // 'recent' already in desc criado_em order (default)

        const total = items.length;
        const pages = Math.ceil(total / PER_PAGE);
        const skip  = (parseInt(page) - 1) * PER_PAGE;
        const passeios = items.slice(skip, skip + PER_PAGE);

        res.json({ total, page: parseInt(page), pages, categorias, passeios });
    } catch (e) {
        console.error("Erro GET /api/favoritos/passeios:", e);
        res.status(500).json({ message: "Erro interno." });
    }
});

// POST /api/favoritos/:passeioId — toggle favorito (adiciona ou remove)
app.post("/api/favoritos/:passeioId", authMiddleware, async (req, res) => {
    try {
        const usuario_id = req.usuario.id;
        const passeio_id = Number(req.params.passeioId);
        if (!passeio_id) return res.status(400).json({ message: "passeio_id inválido." });
        const existing = await prisma.favorito.findUnique({
            where: { usuario_id_passeio_id: { usuario_id, passeio_id } },
        });
        if (existing) {
            await prisma.favorito.delete({ where: { usuario_id_passeio_id: { usuario_id, passeio_id } } });
            const total = await prisma.favorito.count({ where: { usuario_id } });
            return res.json({ favorited: false, total });
        }
        await prisma.favorito.create({ data: { usuario_id, passeio_id } });
        const total = await prisma.favorito.count({ where: { usuario_id } });
        res.json({ favorited: true, total });
    } catch (e) {
        console.error("Erro POST /api/favoritos/:id:", e);
        res.status(500).json({ message: "Erro interno." });
    }
});

// --- CANCELAR UMA RESERVA DO USUÁRIO (PROTEGIDA) ---
app.patch('/api/reservas/:id/cancelar', authMiddleware, async (req, res) => {
    const reservaId = parseInt(req.params.id);
    const usuarioId = req.usuario.id;

    try {
        const reserva = await prisma.reserva.findFirst({
            where: { id: reservaId, usuario_id: usuarioId },
            include: {
                passeio: {
                    select: {
                        titulo: true,
                        guia: { select: { usuario: { select: { email: true, nome_completo: true } } } },
                    },
                },
                data_disponivel: { select: { data_hora_inicio: true } },
            },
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

        // Emails assíncronos (não bloqueiam a resposta)
        const emailDataCancel = {
            codigoReserva: reserva.codigo_reserva,
            passeioTitulo: reserva.passeio?.titulo || 'Passeio',
            dataHora:      reserva.data_disponivel?.data_hora_inicio,
        };
        sendCancelamentoClienteEmail(req.usuario.email, req.usuario.nome_completo, emailDataCancel).catch(console.error);
        const guiaCancelamento = reserva.passeio?.guia?.usuario;
        if (guiaCancelamento) {
            sendCancelamentoGuiaEmail(guiaCancelamento.email, guiaCancelamento.nome_completo, {
                ...emailDataCancel,
                clienteNome: req.usuario.nome_completo,
            }).catch(console.error);
        }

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

        // Emails assíncronos: não bloqueiam a resposta ao cliente
        Promise.all([
            prisma.usuario.findUnique({ where: { id: parseInt(usuarioId) }, select: { email: true, nome_completo: true } }),
            prisma.passeio.findUnique({ where: { id: parseInt(passeioId) }, select: { guia: { select: { usuario: { select: { email: true, nome_completo: true } } } } } }),
        ]).then(([cliente, passeioComGuia]) => {
            if (!cliente) return;
            const emailData = {
                codigoReserva:    resultado.reserva.codigo_reserva,
                passeioTitulo:    resultado.reserva.passeio.titulo,
                dataHora:         resultado.reserva.data_disponivel.data_hora_inicio,
                localizacao:      resultado.reserva.passeio.localizacao_geral,
                participantes:    parseInt(participantes),
                valorTotal,
                metodoPagamento:  resultado.pagamento.metodo_pagamento,
            };
            sendReservaConfirmadaEmail(cliente.email, cliente.nome_completo, emailData);
            const guia = passeioComGuia?.guia?.usuario;
            if (guia) sendNovaReservaGuiaEmail(guia.email, guia.nome_completo, { ...emailData, clienteNome: cliente.nome_completo });
        }).catch(e => console.error('[EMAIL] Erro ao disparar emails de reserva:', e.message));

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


// ─────────────────────────────────────────────────────────
// STRIPE PAYMENT ELEMENT — PIX, Boleto, Cartão
// ─────────────────────────────────────────────────────────

// Shared helper: creates reservation + sends emails after a PaymentIntent is confirmed
async function criarReservaParaPaymentIntent(pi) {
    const { passeioId, dataDisponivelId, participantes, usuarioId } = pi.metadata || {};
    if (!passeioId || !dataDisponivelId || !participantes || !usuarioId) {
        throw new Error('Metadados incompletos no PaymentIntent.');
    }

    // Idempotência
    const existente = await prisma.pagamento.findFirst({
        where: { gateway_transacao_id: pi.id },
        include: {
            reserva: {
                include: {
                    passeio: { select: { titulo: true, imagem_principal_url: true, localizacao_geral: true } },
                    data_disponivel: { select: { data_hora_inicio: true } }
                }
            }
        }
    });
    if (existente) return { reserva: existente.reserva, pagamento: existente };

    const valorTotal = pi.amount / 100;
    const metodoPagamento = pi.payment_method_types?.[0] || 'card';

    const resultado = await prisma.$transaction(async (tx) => {
        const dataDisponivel = await tx.dataDisponivel.findFirst({
            where: { id: parseInt(dataDisponivelId), passeio_id: parseInt(passeioId) }
        });
        if (!dataDisponivel) throw new Error('Data não encontrada.');

        const vagas = dataDisponivel.vagas_maximas - dataDisponivel.vagas_ocupadas;
        if (vagas < parseInt(participantes)) throw new Error('Vagas esgotadas. Entre em contato com o suporte.');

        await tx.dataDisponivel.update({
            where: { id: parseInt(dataDisponivelId) },
            data: { vagas_ocupadas: { increment: parseInt(participantes) } }
        });

        const novaReserva = await tx.reserva.create({
            data: {
                codigo_reserva: `PSR-${Date.now().toString().slice(-8)}`,
                usuario_id:          parseInt(usuarioId),
                passeio_id:          parseInt(passeioId),
                data_disponivel_id:  parseInt(dataDisponivelId),
                valor_total:         valorTotal,
                status_reserva:      'confirmada',
            },
            include: {
                passeio:        { select: { titulo: true, imagem_principal_url: true, localizacao_geral: true } },
                data_disponivel: { select: { data_hora_inicio: true } }
            }
        });

        const novoPagamento = await tx.pagamento.create({
            data: {
                reserva_id:          novaReserva.id,
                gateway_nome:        'stripe',
                gateway_transacao_id: pi.id,
                status:              'aprovado',
                valor:               valorTotal,
                metodo_pagamento:    metodoPagamento,
                dados_pagamento: {
                    stripe_payment_intent: pi.id,
                    participantes:         parseInt(participantes),
                }
            }
        });

        return { reserva: novaReserva, pagamento: novoPagamento };
    });

    // Emails assíncronos
    Promise.all([
        prisma.usuario.findUnique({ where: { id: parseInt(usuarioId) }, select: { email: true, nome_completo: true } }),
        prisma.passeio.findUnique({ where: { id: parseInt(passeioId) }, select: { guia: { select: { usuario: { select: { email: true, nome_completo: true } } } } } }),
    ]).then(([cliente, passeioComGuia]) => {
        if (!cliente) return;
        const emailData = {
            codigoReserva: resultado.reserva.codigo_reserva,
            passeioTitulo: resultado.reserva.passeio.titulo,
            dataHora:      resultado.reserva.data_disponivel.data_hora_inicio,
            localizacao:   resultado.reserva.passeio.localizacao_geral,
            participantes: parseInt(participantes),
            valorTotal,
            metodoPagamento,
        };
        sendReservaConfirmadaEmail(cliente.email, cliente.nome_completo, emailData);
        const guia = passeioComGuia?.guia?.usuario;
        if (guia) sendNovaReservaGuiaEmail(guia.email, guia.nome_completo, { ...emailData, clienteNome: cliente.nome_completo });
    }).catch(e => console.error('[EMAIL] Erro emails pós-pagamento:', e.message));

    return resultado;
}

// POST /api/create-payment-intent — cria PI para Payment Element (card + pix + boleto)
app.post('/api/create-payment-intent', authMiddleware, async (req, res) => {
    const { passeioId, dataDisponivelId, participantes } = req.body;
    const usuarioId = req.usuario.id;

    if (!passeioId || !dataDisponivelId || !participantes || parseInt(participantes) <= 0) {
        return res.status(400).json({ message: 'Dados inválidos para iniciar o pagamento.' });
    }

    try {
        const [passeio, dataDisponivel, usuario] = await Promise.all([
            prisma.passeio.findUnique({ where: { id: parseInt(passeioId) } }),
            prisma.dataDisponivel.findFirst({ where: { id: parseInt(dataDisponivelId), passeio_id: parseInt(passeioId) } }),
            prisma.usuario.findUnique({ where: { id: usuarioId }, select: { email: true, nome_completo: true, cpf: true } }),
        ]);

        if (!passeio)       return res.status(404).json({ message: 'Passeio não encontrado.' });
        if (!dataDisponivel) return res.status(404).json({ message: 'Data não disponível.' });

        const vagas = dataDisponivel.vagas_maximas - dataDisponivel.vagas_ocupadas;
        if (vagas < parseInt(participantes)) {
            return res.status(400).json({ message: `Vagas insuficientes. Restam apenas ${vagas}.` });
        }

        const valorCentavos = Math.round(parseFloat(passeio.preco) * parseInt(participantes) * 100);

        const pi = await stripe.paymentIntents.create({
            amount:   valorCentavos,
            currency: 'brl',
            payment_method_types: ['card', 'boleto', 'pix'],
            payment_method_options: {
                boleto: { expires_after_days: 3 },
                pix:    { expires_after_seconds: 3600 },
            },
            receipt_email: usuario.email,
            description:   `${passeio.titulo} — ${parseInt(participantes)} participante(s)`,
            metadata: {
                passeioId:        passeioId.toString(),
                dataDisponivelId: dataDisponivelId.toString(),
                participantes:    participantes.toString(),
                usuarioId:        usuarioId.toString(),
            },
        });

        res.json({
            clientSecret: pi.client_secret,
            paymentIntentId: pi.id,
            valorTotal:   valorCentavos / 100,
            passeio: {
                titulo:              passeio.titulo,
                imagem_principal_url: passeio.imagem_principal_url,
                localizacao_geral:   passeio.localizacao_geral,
            },
            dataDisponivel: { data_hora_inicio: dataDisponivel.data_hora_inicio },
            participantes:  parseInt(participantes),
        });
    } catch (error) {
        console.error('Erro ao criar PaymentIntent:', error);
        res.status(500).json({ message: 'Erro ao iniciar pagamento. Verifique a configuração do Stripe no .env.' });
    }
});

// GET /api/verificar-payment-intent — confirma pagamento após redirect do Payment Element
app.get('/api/verificar-payment-intent', async (req, res) => {
    const { payment_intent_id } = req.query;

    if (!payment_intent_id || !payment_intent_id.startsWith('pi_')) {
        return res.status(400).json({ message: 'payment_intent_id inválido.' });
    }

    try {
        // Idempotência: reserva já existe?
        const existente = await prisma.pagamento.findFirst({
            where: { gateway_transacao_id: payment_intent_id },
            include: {
                reserva: {
                    include: {
                        passeio:        { select: { titulo: true, imagem_principal_url: true, localizacao_geral: true } },
                        data_disponivel: { select: { data_hora_inicio: true } }
                    }
                }
            }
        });

        if (existente) {
            return res.json({
                sucesso:  existente.status === 'aprovado',
                status:   existente.status,
                reserva:  existente.reserva,
                pagamento: { metodo: existente.metodo_pagamento, status: existente.status }
            });
        }

        const pi = await stripe.paymentIntents.retrieve(payment_intent_id);
        const metodo = pi.payment_method_types?.[0] || 'card';

        if (pi.status === 'succeeded') {
            const resultado = await criarReservaParaPaymentIntent(pi);
            return res.json({
                sucesso:   true,
                status:    'aprovado',
                reserva:   resultado.reserva,
                pagamento: { metodo, status: 'aprovado' }
            });
        }

        // Boleto pendente de pagamento (requires_action)
        if (pi.status === 'requires_action' && metodo === 'boleto') {
            const boleto = pi.next_action?.boleto_display_details;
            return res.json({
                sucesso:  false,
                status:   'pendente_boleto',
                pagamento: { metodo: 'boleto', status: 'pendente' },
                boleto: {
                    expiracao:    boleto?.expires_at   ? new Date(boleto.expires_at * 1000).toISOString() : null,
                    voucherUrl:   boleto?.hosted_voucher_url || null,
                    pdf:          boleto?.pdf || null,
                    codigoBarras: boleto?.number || null,
                },
            });
        }

        // PIX ainda aguardando scan (raro chegar aqui)
        if (pi.status === 'requires_action' && metodo === 'pix') {
            const pix = pi.next_action?.display_qr_code;
            return res.json({
                sucesso:  false,
                status:   'pendente_pix',
                pagamento: { metodo: 'pix', status: 'pendente' },
                pix: { imageUrl: pix?.image_url_png || null },
            });
        }

        return res.status(402).json({
            message:       'Pagamento não confirmado.',
            payment_status: pi.status,
        });

    } catch (error) {
        console.error('Erro ao verificar PaymentIntent:', error);
        res.status(500).json({ message: error.message || 'Erro ao verificar pagamento.' });
    }
});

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
            try {
                await fetch(`http://localhost:${process.env.PORT || 3001}/api/verificar-pagamento?session_id=${session.id}`);
            } catch (e) {
                console.error('Webhook: erro ao processar sessão checkout:', e.message);
            }
        }
    }

    // Boleto pago (Payment Element) — confirmação assíncrona (1-3 dias úteis)
    if (event.type === 'payment_intent.succeeded') {
        const pi = event.data.object;
        // Só processa PIs criados pelo Payment Element (têm metadata.passeioId)
        if (pi.metadata?.passeioId) {
            try {
                await criarReservaParaPaymentIntent(pi);
                log(`[WEBHOOK] Reserva criada via payment_intent.succeeded: ${pi.id}`);
            } catch (e) {
                console.error('Webhook: erro ao criar reserva via PaymentIntent:', e.message);
            }
        }
    }

    // Boleto expirado sem pagamento — log apenas (não cancela reserva pois não foi criada)
    if (event.type === 'payment_intent.payment_failed') {
        const pi = event.data.object;
        if (pi.metadata?.passeioId) {
            log(`[WEBHOOK] PaymentIntent falhou/expirou sem pagamento: ${pi.id}`);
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

    if (!conteudo || !conteudo.trim()) return res.status(400).json({ message: 'Mensagem não pode ser vazia.' });
    if (!ve(res, v.str(conteudo, 1, 5000, 'Mensagem'))) return;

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

        // Fire-and-forget: notify other participants via SSE
        prisma.conversaParticipante.findMany({
            where: { conversa_id: conversaId, usuario_id: { not: usuarioId } },
            select: { usuario_id: true },
        }).then(outros => {
            for (const p of outros) {
                sse.push(p.usuario_id, 'nova-mensagem', { conversa_id: conversaId, mensagem });
            }
        }).catch(() => {});

    } catch (error) {
        console.error('Erro ao enviar mensagem:', error);
        res.status(500).json({ message: 'Erro ao enviar mensagem.' });
    }
});

// POST /api/conversas/:id/typing — broadcast typing indicator to other participants
// No DB write: fire-and-forget SSE push only.
app.post('/api/conversas/:id/typing', authMiddleware, (req, res) => {
    const remetente_id   = req.usuario.id;
    const remetente_nome = req.usuario.nome_completo || 'Alguém';
    const conversaId     = parseInt(req.params.id);
    if (!conversaId) return res.status(400).json({ message: 'Conversa inválida.' });

    res.json({ ok: true });

    prisma.conversaParticipante.findMany({
        where:  { conversa_id: conversaId, usuario_id: { not: remetente_id } },
        select: { usuario_id: true },
    }).then(outros => {
        for (const p of outros)
            sse.push(p.usuario_id, 'typing', { conversa_id: conversaId, nome: remetente_nome });
    }).catch(() => {});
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
app.post('/api/blog', authMiddleware, adminMiddleware, async (req, res) => {
    try {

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
app.put('/api/blog/:id', authMiddleware, adminMiddleware, async (req, res) => {
    try {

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
app.delete('/api/blog/:id', authMiddleware, adminMiddleware, async (req, res) => {
    try {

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
app.post('/api/blog/categorias', authMiddleware, adminMiddleware, async (req, res) => {
    try {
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

// isAdmin() removido — usar adminMiddleware centralizado


// ── CANDIDATURAS DE GUIA (ADMIN) ─────────────────────────────────────────────

app.get("/api/admin/candidaturas", authMiddleware, adminMiddleware, async (req, res) => {
    try {
        const { status = "pendente" } = req.query;
        const candidaturas = await prisma.perfilDeGuia.findMany({
            where: { status_verificacao: status },
            include: {
                usuario: { select: { id: true, nome_completo: true, email: true, telefone: true, criado_em: true } },
                documentos: { select: { tipo_documento: true, url_arquivo: true, status_verificacao: true } },
            },
            orderBy: { criado_em: "asc" },
        });
        res.json(candidaturas);
    } catch (e) {
        console.error("Erro ao buscar candidaturas:", e);
        res.status(500).json({ message: "Erro ao buscar candidaturas." });
    }
});

app.patch("/api/admin/candidaturas/:id", authMiddleware, adminMiddleware, async (req, res) => {
    try {
        const id = parseInt(req.params.id);
        const { acao } = req.body;
        if (!["aprovar", "rejeitar"].includes(acao)) return res.status(400).json({ message: "Acao invalida." });

        const perfil = await prisma.perfilDeGuia.findUnique({ where: { id }, include: { usuario: true } });
        if (!perfil) return res.status(404).json({ message: "Candidatura nao encontrada." });

        const novoStatus = acao === "aprovar" ? "verificado" : "rejeitado";
        await prisma.perfilDeGuia.update({ where: { id }, data: { status_verificacao: novoStatus } });

        if (acao === "aprovar") {
            await prisma.usuario.update({
                where: { id: perfil.usuario_id },
                data: { tipo_de_usuario: "guia" },
            });
        }

        await prisma.notificacao.create({
            data: {
                destinatario_id: perfil.usuario_id,
                tipo_notificacao: acao === "aprovar" ? "CANDIDATURA_APROVADA" : "CANDIDATURA_REJEITADA",
                mensagem: acao === "aprovar" ? "Sua solicitação foi aprovada!" : "Sua solicitação não foi aprovada.",
                link_url: acao === "aprovar" ? "/guia-painel/meus-passeios.html" : "/contato.html",
            }
        });

        // SSE push to the candidate (real-time modal)
        sse.push(perfil.usuario_id, 'notification', {
            tipo_notificacao: acao === 'aprovar' ? 'CANDIDATURA_APROVADA' : 'CANDIDATURA_REJEITADA',
            mensagem:  acao === 'aprovar' ? 'Sua solicitação foi aprovada!'      : 'Sua solicitação não foi aprovada.',
            link_url:  acao === 'aprovar' ? '/guia-painel/meus-passeios.html'    : '/contato.html',
        });

        // Email ao candidato sobre resultado
        sendCandidaturaEmail(perfil.usuario.email, perfil.usuario.nome_completo, acao === "aprovar").catch(console.error);

        res.json({ message: acao === "aprovar" ? "Candidatura aprovada." : "Candidatura rejeitada." });
    } catch (e) {
        console.error("Erro ao processar candidatura:", e);
        res.status(500).json({ message: "Erro ao processar candidatura." });
    }
});

// GET /api/sse — Server-Sent Events stream for authenticated user
// EventSource cannot set headers, so the JWT is passed as ?token= query param.
app.get('/api/sse', (req, res) => {
    const token = req.query.token;
    if (!token) return res.status(401).end();

    let userId;
    try {
        const decoded = jwt.verify(token, process.env.JWT_SECRET);
        userId = decoded.id;
    } catch {
        return res.status(401).end();
    }

    res.setHeader('Content-Type',  'text/event-stream');
    res.setHeader('Cache-Control', 'no-cache, no-transform');
    res.setHeader('Connection',    'keep-alive');
    res.setHeader('X-Accel-Buffering', 'no'); // disable Nginx buffering
    res.flushHeaders();

    sse.subscribe(userId, res);
    res.write(`event: connected\ndata: ${JSON.stringify({ ok: true })}\n\n`);

    // Keep-alive comment every 25 s (prevents proxy timeout)
    const hb = setInterval(() => {
        try { res.write(': \n\n'); } catch (_) {}
    }, 25000);

    req.on('close', () => {
        clearInterval(hb);
        sse.unsubscribe(userId, res);
    });
});

// GET /api/notificacoes/pendentes — unread notifications for authenticated user
app.get("/api/notificacoes/pendentes", authMiddleware, async (req, res) => {
    try {
        const notifs = await prisma.notificacao.findMany({
            where: {
                destinatario_id: req.usuario.id,
                data_leitura: null,
            },
            orderBy: { criado_em: "asc" },
        });
        res.json(notifs);
    } catch (e) {
        console.error("Erro ao buscar notificacoes:", e);
        res.status(500).json({ message: "Erro ao buscar notificações." });
    }
});

// PATCH /api/notificacoes/:id/lida — mark notification as read
app.patch("/api/notificacoes/:id/lida", authMiddleware, async (req, res) => {
    try {
        const { id } = req.params;
        await prisma.notificacao.updateMany({
            where: { id: id, destinatario_id: req.usuario.id },
            data: { data_leitura: new Date() },
        });
        res.json({ ok: true });
    } catch (e) {
        console.error("Erro ao marcar notificacao como lida:", e);
        res.status(500).json({ message: "Erro ao marcar notificação." });
    }
});

// GET /api/admin/stats — KPIs do dashboard
app.get('/api/admin/stats', authMiddleware, adminMiddleware, async (req, res) => {
    try {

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
app.get('/api/admin/usuarios', authMiddleware, adminMiddleware, async (req, res) => {
    try {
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
app.get('/api/admin/usuarios/:id', authMiddleware, adminMiddleware, async (req, res) => {
    try {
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
app.delete('/api/admin/usuarios/:id', authMiddleware, adminMiddleware, async (req, res) => {
    try {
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
app.patch('/api/admin/usuarios/:id/tipo', authMiddleware, adminMiddleware, async (req, res) => {
    try {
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
app.get('/api/admin/passeios', authMiddleware, adminMiddleware, async (req, res) => {
    try {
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
app.get('/api/admin/passeios/:id', authMiddleware, adminMiddleware, async (req, res) => {
    try {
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
app.patch('/api/admin/passeios/:id/status', authMiddleware, adminMiddleware, async (req, res) => {
    try {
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
app.get('/api/admin/avaliacoes', authMiddleware, adminMiddleware, async (req, res) => {
    try {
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
app.patch('/api/admin/avaliacoes/:id', authMiddleware, adminMiddleware, async (req, res) => {
    try {
        const { status } = req.body;
        if (!['aprovada','rejeitada','pendente_aprovacao'].includes(status))
            return res.status(400).json({ message: 'Status inválido.' });
        const a = await prisma.avaliacao.update({
            where: { id: Number(req.params.id) },
            data: { status },
            select: {
                id: true,
                status: true,
                passeio: { select: { titulo: true } },
                usuario: { select: { email: true, nome_completo: true } },
            },
        });
        // Notifica o cliente quando sai do estado pendente
        if (status !== 'pendente_aprovacao' && a.usuario) {
            sendAvaliacaoStatusEmail(a.usuario.email, a.usuario.nome_completo, status === 'aprovada', a.passeio?.titulo).catch(console.error);
        }
        res.json({ id: a.id, status: a.status });
    } catch (err) {
        res.status(500).json({ message: 'Erro interno.' });
    }
});

// GET /api/admin/repasses — lista repasses financeiros
app.get('/api/admin/repasses', authMiddleware, adminMiddleware, async (req, res) => {
    try {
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
app.patch('/api/admin/repasses/:id/status', authMiddleware, adminMiddleware, async (req, res) => {
    try {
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

// GET /api/admin/blog — lista todos os posts (incluindo rascunhos) com busca
app.get('/api/admin/blog', authMiddleware, adminMiddleware, async (req, res) => {
    try {
        const { pagina = 1, limite = 12, status, busca, categoria_id } = req.query;
        const skip = (Number(pagina) - 1) * Number(limite);
        const where = {};
        if (status) where.status = status;
        if (categoria_id) where.categoria_id = Number(categoria_id);
        if (busca) where.OR = [
            { titulo:    { contains: busca } },
            { resumo:    { contains: busca } },
            { autor_nome:{ contains: busca } },
        ];
        const [posts, total] = await Promise.all([
            prisma.postBlog.findMany({
                where, skip, take: Number(limite),
                orderBy: { criado_em: 'desc' },
                include: { categoria: { select: { id: true, nome: true, slug: true, cor: true, icone: true } } },
            }),
            prisma.postBlog.count({ where }),
        ]);
        res.json({ posts, total, paginas: Math.ceil(total / Number(limite)) });
    } catch (err) {
        console.error('Erro admin/blog GET:', err);
        res.status(500).json({ message: 'Erro interno.' });
    }
});

// GET /api/admin/blog/stats — KPIs do blog
// POST /api/admin/blog/upload-imagem — upload de imagem de destaque / inline (admin)
app.post('/api/admin/blog/upload-imagem', authMiddleware, adminMiddleware, uploadLimiter, upload.single('imagem'), async (req, res) => {
    if (!req.file) {
        return res.status(400).json({ message: 'Nenhuma imagem enviada.' });
    }
    const url = await uploadFile(req.file, 'blog', 'blog');
    res.json({ url, message: 'Imagem enviada com sucesso.' });
});

app.get('/api/admin/blog/stats', authMiddleware, adminMiddleware, async (req, res) => {
    try {
        const [total, publicados, rascunhos, views] = await Promise.all([
            prisma.postBlog.count(),
            prisma.postBlog.count({ where: { status: 'publicado' } }),
            prisma.postBlog.count({ where: { status: 'rascunho' } }),
            prisma.postBlog.aggregate({ _sum: { visualizacoes: true } }),
        ]);
        res.json({
            total,
            publicados,
            rascunhos,
            visualizacoes: Number(views._sum.visualizacoes || 0),
        });
    } catch (err) {
        console.error('Erro admin/blog/stats:', err);
        res.status(500).json({ message: 'Erro interno.' });
    }
});

// GET /api/admin/blog/:id — busca post por ID (sem incrementar visualizações)
app.get('/api/admin/blog/:id', authMiddleware, adminMiddleware, async (req, res) => {
    try {
        const id = parseInt(req.params.id);
        if (isNaN(id)) return res.status(400).json({ message: 'ID inválido.' });
        const post = await prisma.postBlog.findUnique({
            where: { id },
            include: { categoria: { select: { id: true, nome: true, slug: true } } },
        });
        if (!post) return res.status(404).json({ message: 'Post não encontrado.' });
        res.json(post);
    } catch (err) {
        console.error('Erro admin/blog/:id GET:', err);
        res.status(500).json({ message: 'Erro interno.' });
    }
});

// GET /api/admin/reservas — lista todas as reservas com paginação e filtro
app.get('/api/admin/reservas', authMiddleware, adminMiddleware, async (req, res) => {
    try {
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
app.get('/api/admin/reservas/:id', authMiddleware, adminMiddleware, async (req, res) => {
    try {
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
app.patch('/api/admin/reservas/:id/status', authMiddleware, adminMiddleware, async (req, res) => {
    try {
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
app.get('/api/admin/categorias', authMiddleware, adminMiddleware, async (req, res) => {
    try {
        const cats = await prisma.categoria.findMany({
            orderBy: { nome: 'asc' },
            include: { _count: { select: { passeios: true } } },
        });
        res.json(cats);
    } catch (err) { res.status(500).json({ message: 'Erro interno.' }); }
});

// POST /api/admin/categorias
app.post('/api/admin/categorias', authMiddleware, adminMiddleware, async (req, res) => {
    try {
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
app.delete('/api/admin/categorias/:id', authMiddleware, adminMiddleware, async (req, res) => {
    try {
        const id = Number(req.params.id);
        const count = await prisma.passeio.count({ where: { categoria_id: id } });
        if (count > 0) return res.status(400).json({ message: `Categoria possui ${count} passeio(s) vinculado(s).` });
        await prisma.categoria.delete({ where: { id } });
        res.json({ message: 'Categoria removida.' });
    } catch (err) { res.status(500).json({ message: 'Erro interno.' }); }
});

// ── SETTINGS: TAGS ────────────────────────────────────────────────────────────

// GET /api/admin/tags
app.get('/api/admin/tags', authMiddleware, adminMiddleware, async (req, res) => {
    try {
        const tags = await prisma.tag.findMany({
            orderBy: { nome: 'asc' },
            include: { _count: { select: { passeios: true } } },
        });
        res.json(tags);
    } catch (err) { res.status(500).json({ message: 'Erro interno.' }); }
});

// POST /api/admin/tags
app.post('/api/admin/tags', authMiddleware, adminMiddleware, async (req, res) => {
    try {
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
app.delete('/api/admin/tags/:id', authMiddleware, adminMiddleware, async (req, res) => {
    try {
        const id = Number(req.params.id);
        await prisma.passeioTag.deleteMany({ where: { tag_id: id } }).catch(() => {});
        await prisma.tag.delete({ where: { id } });
        res.json({ message: 'Tag removida.' });
    } catch (err) { res.status(500).json({ message: 'Erro interno.' }); }
});

// ── SETTINGS: ALTERAR SENHA ───────────────────────────────────────────────────

// PUT /api/admin/senha
app.put('/api/admin/senha', authMiddleware, adminMiddleware, async (req, res) => {
    try {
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
app.get('/api/admin/conversas', authMiddleware, adminMiddleware, async (req, res) => {
    try {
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
app.get('/api/admin/conversas/:id/mensagens', authMiddleware, adminMiddleware, async (req, res) => {
    try {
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
app.post('/api/admin/conversas/:id/mensagens', authMiddleware, adminMiddleware, async (req, res) => {
    try {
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
        if (!ve(res,
            v.str(nome_publico, 2, 100, 'Nome de exibição'),
            v.optStr(tagline, 200, 'Tagline'),
            v.optStr(bio_publica, 3000, 'Bio pública')
        )) return;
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
        if (!ve(res,
            v.str(nome_completo, 2, 100, 'Nome completo'),
            v.optStr(telefone, 20, 'Telefone')
        )) return;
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
app.post('/api/guia/avatar', authMiddleware, uploadLimiter, upload.single('avatar'), async (req, res) => {
    try {
        if (!req.file) return res.status(400).json({ message: 'Nenhum arquivo enviado.' });
        const avatar_url = await uploadFile(req.file, 'avatars', 'avatar');
        await prisma.usuario.update({ where: { id: req.usuario.id }, data: { avatar_url } });
        res.json({ message: 'Foto de perfil atualizada.', avatar_url });
    } catch (err) {
        console.error('Erro ao fazer upload de avatar:', err);
        res.status(500).json({ message: 'Erro interno.' });
    }
});

// POST /api/guia/banner — upload de imagem de capa (salvo em preferencias)
app.post('/api/guia/banner', authMiddleware, uploadLimiter, upload.single('banner'), async (req, res) => {
    try {
        if (!req.file) return res.status(400).json({ message: 'Nenhum arquivo enviado.' });
        const banner_url = await uploadFile(req.file, 'banners', 'banner');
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
app.post('/api/guia/documentos', authMiddleware, uploadDoc.single('documento'), async (req, res) => {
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
                url_arquivo: await uploadFile(req.file, 'documentos', 'doc'),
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
        await deleteFile(doc.url_arquivo);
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
app.post('/api/contato', contactLimiter, async (req, res) => {
    try {
        const { nome, email, assunto, mensagem } = req.body || {};

        if (!nome || !email || !assunto || !mensagem) {
            return res.status(400).json({ message: 'Todos os campos são obrigatórios.' });
        }
        const ASSUNTOS_VALIDOS = ['duvida_geral', 'problema_reserva', 'sugestao', 'parcerias', 'suporte_tecnico', 'outro'];
        if (!ve(res,
            v.str(nome, 2, 100, 'Nome'),
            v.email(email),
            v.enum(assunto, ASSUNTOS_VALIDOS, 'Assunto'),
            v.str(mensagem, 20, 5000, 'Mensagem')
        )) return;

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

        const assuntosLabel = {
            duvida_geral: 'Dúvida Geral', problema_reserva: 'Problema com Reserva',
            sugestao: 'Sugestão', parcerias: 'Parcerias',
            suporte_tecnico: 'Suporte Técnico', outro: 'Outro'
        };
        if (process.env.SMTP_USER) {
            emailTransporter.sendMail({
                from: process.env.SMTP_FROM || `Passeios da Mantiqueira <${process.env.SMTP_USER}>`,
                to: 'ronaldoribeirosm@gmail.com',
                subject: `[Contato] ${assuntosLabel[assunto] || assunto} — ${String(nome).trim()}`,
                html: `<div style="font-family:sans-serif;max-width:600px">
                    <h2 style="color:#2D6A4F">Nova mensagem de contato</h2>
                    <table style="width:100%;border-collapse:collapse">
                        <tr><td style="padding:8px;font-weight:bold;color:#555">Nome</td><td style="padding:8px">${String(nome).trim()}</td></tr>
                        <tr style="background:#f5f5f5"><td style="padding:8px;font-weight:bold;color:#555">Email</td><td style="padding:8px"><a href="mailto:${String(email).trim()}">${String(email).trim()}</a></td></tr>
                        <tr><td style="padding:8px;font-weight:bold;color:#555">Assunto</td><td style="padding:8px">${assuntosLabel[assunto] || assunto}</td></tr>
                        <tr style="background:#f5f5f5"><td style="padding:8px;font-weight:bold;color:#555">Mensagem</td><td style="padding:8px;white-space:pre-wrap">${String(mensagem).trim()}</td></tr>
                    </table>
                    <p style="color:#999;font-size:12px;margin-top:24px">Passeios da Mantiqueira — formulário de contato</p>
                </div>`
            }).catch(e => console.error('Erro ao notificar contato por email:', e.message));
        }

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


// GET /api/admin/dashboard-chart — serie temporal para o grafico do dashboard
app.get('/api/admin/dashboard-chart', authMiddleware, adminMiddleware, async (req, res) => {
    try {

        const hoje = new Date();
        const meses = [];
        const labels = [];

        for (let i = 5; i >= 0; i--) {
            const inicio = new Date(hoje.getFullYear(), hoje.getMonth() - i, 1);
            const fim    = new Date(hoje.getFullYear(), hoje.getMonth() - i + 1, 0, 23, 59, 59, 999);
            meses.push({ inicio, fim });
            labels.push(inicio.toLocaleDateString('pt-BR', { month: 'short', year: '2-digit' }));
        }

        const [reservasPorMes, receitaPorMes] = await Promise.all([
            Promise.all(meses.map(({ inicio, fim }) =>
                prisma.reserva.count({
                    where: {
                        criado_em: { gte: inicio, lte: fim },
                        status_reserva: { notIn: ['cancelada'] },
                    },
                }).catch(() => 0)
            )),
            Promise.all(meses.map(({ inicio, fim }) =>
                prisma.pagamento.aggregate({
                    _sum: { valor: true },
                    where: {
                        status: 'aprovado',
                        criado_em: { gte: inicio, lte: fim },
                    },
                }).catch(() => ({ _sum: { valor: 0 } }))
            )),
        ]);

        res.json({
            labels,
            reservas: reservasPorMes,
            receita:  receitaPorMes.map(r => Number(r._sum.valor || 0)),
        });
    } catch (err) {
        console.error('Erro admin/dashboard-chart:', err);
        res.status(500).json({ message: 'Erro interno.' });
    }
});


// GET /api/admin/financeiro/resumo — KPIs + serie temporal financeiro
app.get('/api/admin/financeiro/resumo', authMiddleware, adminMiddleware, async (req, res) => {
    try {

        const hoje = new Date();
        const inicioMes  = new Date(hoje.getFullYear(), hoje.getMonth(), 1);
        const inicioMesA = new Date(hoje.getFullYear(), hoje.getMonth() - 1, 1);
        const fimMesA    = new Date(hoje.getFullYear(), hoje.getMonth(), 0, 23, 59, 59, 999);

        // Ultimos 6 meses para graficos
        const meses = [];
        const labels = [];
        for (let i = 5; i >= 0; i--) {
            const ini = new Date(hoje.getFullYear(), hoje.getMonth() - i, 1);
            const fim = new Date(hoje.getFullYear(), hoje.getMonth() - i + 1, 0, 23, 59, 59, 999);
            meses.push({ ini, fim });
            labels.push(ini.toLocaleDateString('pt-BR', { month: 'short', year: '2-digit' }));
        }

        const [
            receitaTotal,
            receitaMes,
            receitaMesAnterior,
            comissaoTotal,
            repassesPendentes,
            repassesPendentesValor,
            pgPorMetodo,
            serieTemporal,
        ] = await Promise.all([
            prisma.pagamento.aggregate({ _sum: { valor: true }, where: { status: 'aprovado' } }).catch(() => ({ _sum: { valor: 0 } })),
            prisma.pagamento.aggregate({ _sum: { valor: true }, where: { status: 'aprovado', criado_em: { gte: inicioMes } } }).catch(() => ({ _sum: { valor: 0 } })),
            prisma.pagamento.aggregate({ _sum: { valor: true }, where: { status: 'aprovado', criado_em: { gte: inicioMesA, lte: fimMesA } } }).catch(() => ({ _sum: { valor: 0 } })),
            prisma.repasse.aggregate({ _sum: { valor_comissao_sistema: true } }).catch(() => ({ _sum: { valor_comissao_sistema: 0 } })),
            prisma.repasse.count({ where: { status_repasse: 'pendente' } }).catch(() => 0),
            prisma.repasse.aggregate({ _sum: { valor_liquido_guia: true }, where: { status_repasse: 'pendente' } }).catch(() => ({ _sum: { valor_liquido_guia: 0 } })),
            prisma.pagamento.groupBy({ by: ['metodo_pagamento'], where: { status: 'aprovado' }, _sum: { valor: true }, _count: true }).catch(() => []),
            Promise.all(meses.map(({ ini, fim }) =>
                Promise.all([
                    prisma.pagamento.aggregate({ _sum: { valor: true }, where: { status: 'aprovado', criado_em: { gte: ini, lte: fim } } }).catch(() => ({ _sum: { valor: 0 } })),
                    prisma.repasse.aggregate({ _sum: { valor_comissao_sistema: true }, where: { criado_em: { gte: ini, lte: fim } } }).catch(() => ({ _sum: { valor_comissao_sistema: 0 } })),
                ])
            )),
        ]);

        const receita   = serieTemporal.map(([pg]) => Number(pg._sum.valor || 0));
        const comissoes = serieTemporal.map(([, rp]) => Number(rp._sum.valor_comissao_sistema || 0));

        const recMesN    = Number(receitaMes._sum.valor || 0);
        const recMesAnt  = Number(receitaMesAnterior._sum.valor || 0);
        const variacaoMes = recMesAnt > 0 ? ((recMesN - recMesAnt) / recMesAnt) * 100 : null;

        res.json({
            kpis: {
                receita_total:           Number(receitaTotal._sum.valor || 0),
                receita_mes:             recMesN,
                receita_mes_anterior:    recMesAnt,
                variacao_mes_pct:        variacaoMes,
                comissao_total:          Number(comissaoTotal._sum.valor_comissao_sistema || 0),
                repasses_pendentes:      repassesPendentes,
                repasses_pendentes_valor: Number(repassesPendentesValor._sum.valor_liquido_guia || 0),
            },
            metodos: pgPorMetodo.map(m => ({
                metodo: m.metodo_pagamento || 'outro',
                total:  Number(m._sum.valor || 0),
                count:  m._count,
            })),
            grafico: { labels, receita, comissoes },
        });
    } catch (err) {
        console.error('Erro admin/financeiro/resumo:', err);
        res.status(500).json({ message: 'Erro interno.' });
    }
});

// GET /api/admin/pagamentos — lista pagamentos com filtros
app.get('/api/admin/pagamentos', authMiddleware, adminMiddleware, async (req, res) => {
    try {
        const { pagina = 1, limite = 20, status, metodo } = req.query;
        const skip = (Number(pagina) - 1) * Number(limite);
        const where = {};
        if (status) where.status = status;
        if (metodo) where.metodo_pagamento = metodo;

        const [pagamentos, total] = await Promise.all([
            prisma.pagamento.findMany({
                where, skip, take: Number(limite),
                orderBy: { criado_em: 'desc' },
                include: {
                    reserva: {
                        select: {
                            codigo_reserva: true,
                            usuario: { select: { nome_completo: true } },
                            passeio: { select: { titulo: true } },
                        },
                    },
                },
            }),
            prisma.pagamento.count({ where }),
        ]);

        res.json({ pagamentos, total, paginas: Math.ceil(total / Number(limite)) });
    } catch (err) {
        console.error('Erro admin/pagamentos:', err);
        res.status(500).json({ message: 'Erro interno.' });
    }
});


// PUT /api/admin/categorias/:id — renomear categoria
app.put('/api/admin/categorias/:id', authMiddleware, adminMiddleware, async (req, res) => {
    try {
        const id = Number(req.params.id);
        const { nome, slug, icone } = req.body;
        if (!nome || !slug) return res.status(400).json({ message: 'nome e slug são obrigatórios.' });
        const cat = await prisma.categoria.update({
            where: { id },
            data: { nome, slug, icone: icone || null },
        });
        res.json(cat);
    } catch (err) {
        if (err.code === 'P2002') return res.status(400).json({ message: 'Nome ou slug já existe.' });
        if (err.code === 'P2025') return res.status(404).json({ message: 'Categoria não encontrada.' });
        res.status(500).json({ message: 'Erro interno.' });
    }
});

// PUT /api/admin/tags/:id — renomear tag
app.put('/api/admin/tags/:id', authMiddleware, adminMiddleware, async (req, res) => {
    try {
        const id = Number(req.params.id);
        const { nome, slug } = req.body;
        if (!nome || !slug) return res.status(400).json({ message: 'nome e slug são obrigatórios.' });
        const tag = await prisma.tag.update({
            where: { id },
            data: { nome, slug },
        });
        res.json(tag);
    } catch (err) {
        if (err.code === 'P2002') return res.status(400).json({ message: 'Nome ou slug já existe.' });
        if (err.code === 'P2025') return res.status(404).json({ message: 'Tag não encontrada.' });
        res.status(500).json({ message: 'Erro interno.' });
    }
});


// ── ADMIN: MENSAGENS DE CONTATO (suporte) ────────────────────────────────────

// GET /api/admin/contato — lista mensagens do formulário de contato
app.get('/api/admin/contato', authMiddleware, adminMiddleware, async (req, res) => {
    try {
        const { pagina = 1, limite = 20, lida, assunto, busca } = req.query;
        const skip = (Number(pagina) - 1) * Number(limite);
        const where = {};
        if (lida === 'true')  where.lida = true;
        if (lida === 'false') where.lida = false;
        if (assunto && assunto !== 'todos') where.assunto = assunto;
        if (busca) where.OR = [
            { nome:     { contains: busca } },
            { email:    { contains: busca } },
            { mensagem: { contains: busca } },
        ];

        const [mensagens, total, naoLidas] = await Promise.all([
            prisma.mensagemContato.findMany({
                where, skip, take: Number(limite),
                orderBy: { criado_em: 'desc' },
            }),
            prisma.mensagemContato.count({ where }),
            prisma.mensagemContato.count({ where: { lida: false } }),
        ]);

        res.json({ mensagens, total, paginas: Math.ceil(total / Number(limite)), naoLidas });
    } catch (err) {
        console.error('Erro admin/contato GET:', err);
        res.status(500).json({ message: 'Erro interno.' });
    }
});

// PUT /api/admin/contato/:id/lida — marcar como lida ou não lida
app.put('/api/admin/contato/:id/lida', authMiddleware, adminMiddleware, async (req, res) => {
    try {
        const id = Number(req.params.id);
        const { lida } = req.body;
        if (typeof lida !== 'boolean') return res.status(400).json({ message: 'Campo lida (boolean) obrigatório.' });
        const msg = await prisma.mensagemContato.update({ where: { id }, data: { lida } });
        res.json(msg);
    } catch (err) {
        if (err.code === 'P2025') return res.status(404).json({ message: 'Mensagem não encontrada.' });
        console.error('Erro admin/contato PUT lida:', err);
        res.status(500).json({ message: 'Erro interno.' });
    }
});

// DELETE /api/admin/contato/:id — remover mensagem de contato
app.delete('/api/admin/contato/:id', authMiddleware, adminMiddleware, async (req, res) => {
    try {
        const id = Number(req.params.id);
        await prisma.mensagemContato.delete({ where: { id } });
        res.json({ message: 'Mensagem removida.' });
    } catch (err) {
        if (err.code === 'P2025') return res.status(404).json({ message: 'Mensagem não encontrada.' });
        console.error('Erro admin/contato DELETE:', err);
        res.status(500).json({ message: 'Erro interno.' });
    }
});

// GET /api/admin/contato/stats — resumo rápido (contagens por assunto + hoje)
app.get('/api/admin/contato/stats', authMiddleware, adminMiddleware, async (req, res) => {
    try {
        const hoje = new Date();
        hoje.setHours(0, 0, 0, 0);
        const [total, naoLidas, hoje_count, porAssunto] = await Promise.all([
            prisma.mensagemContato.count(),
            prisma.mensagemContato.count({ where: { lida: false } }),
            prisma.mensagemContato.count({ where: { criado_em: { gte: hoje } } }),
            prisma.mensagemContato.groupBy({ by: ['assunto'], _count: { id: true } }),
        ]);
        res.json({
            total,
            naoLidas,
            lidas: total - naoLidas,
            hoje: hoje_count,
            porAssunto: porAssunto.map(a => ({ assunto: a.assunto, count: a._count.id })),
        });
    } catch (err) {
        console.error('Erro admin/contato/stats:', err);
        res.status(500).json({ message: 'Erro interno.' });
    }
});



// PUT /api/blog/categorias/:id — editar categoria do blog
app.put('/api/blog/categorias/:id', authMiddleware, async (req, res) => {
    try {
        const id = parseInt(req.params.id);
        const { nome, slug, cor, icone } = req.body;
        if (!nome || !slug) return res.status(400).json({ message: 'nome e slug obrigatórios.' });
        const cat = await prisma.categoriaBlog.update({
            where: { id },
            data: { nome, slug, cor: cor || null, icone: icone || null },
        });
        res.json(cat);
    } catch (err) {
        if (err.code === 'P2002') return res.status(400).json({ message: 'Nome ou slug já existe.' });
        if (err.code === 'P2025') return res.status(404).json({ message: 'Categoria não encontrada.' });
        res.status(500).json({ message: 'Erro interno.' });
    }
});

// DELETE /api/blog/categorias/:id — remove categoria do blog (se não tiver posts)
app.delete('/api/blog/categorias/:id', authMiddleware, async (req, res) => {
    try {
        const id = parseInt(req.params.id);
        const count = await prisma.postBlog.count({ where: { categoria_id: id } });
        if (count > 0) return res.status(409).json({ message: `Não é possível remover: existem ${count} post(s) nesta categoria.` });
        await prisma.categoriaBlog.delete({ where: { id } });
        res.json({ message: 'Categoria removida.' });
    } catch (err) {
        if (err.code === 'P2025') return res.status(404).json({ message: 'Categoria não encontrada.' });
        res.status(500).json({ message: 'Erro interno.' });
    }
});


// ── ROTAS DE GESTÃO DE PASSEIOS DO GUIA ─────────────────────────────────────

// GET /api/guia/passeios/:id — busca passeio para edição (dono apenas)
app.get('/api/guia/passeios/:id', authMiddleware, async (req, res) => {
    try {
        const guia = await prisma.perfilDeGuia.findUnique({ where: { usuario_id: req.usuario.id } });
        if (!guia) return res.status(403).json({ message: 'Acesso negado.' });
        const id = Number(req.params.id);
        if (isNaN(id)) return res.status(400).json({ message: 'ID inválido.' });
        const p = await prisma.passeio.findUnique({
            where: { id },
            include: {
                categoria: { select: { nome: true, slug: true } },
                tags: { include: { tag: { select: { nome: true, slug: true } } } },
                datas_disponiveis: { orderBy: { data_hora_inicio: 'asc' } },
            },
        });
        if (!p) return res.status(404).json({ message: 'Passeio não encontrado.' });
        if (p.guia_id !== guia.id) return res.status(403).json({ message: 'Acesso negado.' });
        res.json(p);
    } catch (err) {
        console.error('Erro GET /api/guia/passeios/:id:', err);
        res.status(500).json({ message: 'Erro interno.' });
    }
});

// PUT /api/passeios/:id — edita passeio (dono apenas)
app.put('/api/passeios/:id', authMiddleware, upload.fields([
    { name: 'mainImageFile', maxCount: 1 },
    { name: 'galleryImageFiles', maxCount: 5 },
]), async (req, res) => {
    try {
        const guia = await prisma.perfilDeGuia.findUnique({ where: { usuario_id: req.usuario.id } });
        if (!guia) return res.status(403).json({ message: 'Acesso negado.' });
        const id = Number(req.params.id);
        const existing = await prisma.passeio.findUnique({ where: { id } });
        if (!existing) return res.status(404).json({ message: 'Passeio não encontrado.' });
        if (existing.guia_id !== guia.id) return res.status(403).json({ message: 'Acesso negado.' });

        const {
            title, category, shortDesc, tags, longDesc, requirements,
            locationDetailed, mapsLink, locationInstructions, duration,
            difficulty, price, maxParticipants, cancelationPolicy,
            datesAvailability, keepExistingMainImage, keepExistingGallery,
        } = req.body;

        const includedItems = req.body.includedItems
            ? (Array.isArray(req.body.includedItems) ? req.body.includedItems : [req.body.includedItems])
            : [];

        const updateData = {};
        if (title)             updateData.titulo = title;
        if (shortDesc)         updateData.descricao_curta = shortDesc;
        if (longDesc)          updateData.descricao_longa = longDesc;
        if (price)             updateData.preco = parseFloat(price);
        if (duration)          updateData.duracao_horas = parseFloat(duration);
        if (difficulty)        updateData.dificuldade = difficulty;
        if (cancelationPolicy) updateData.politica_cancelamento = cancelationPolicy;
        if (requirements !== undefined) updateData.requisitos = requirements || null;
        if (mapsLink !== undefined)     updateData.link_Maps = mapsLink || null;
        if (locationInstructions !== undefined) updateData.instrucoes_localizacao = locationInstructions || null;
        if (includedItems.length >= 0)  updateData.itens_inclusos = includedItems;
        if (locationDetailed) {
            updateData.localizacao_detalhada = locationDetailed;
            updateData.localizacao_geral = locationDetailed.split(',')[0];
        }

        if (category) {
            const cat = await prisma.categoria.findUnique({ where: { slug: category } });
            if (!cat) return res.status(400).json({ message: 'Categoria inválida.' });
            updateData.categoria_id = cat.id;
        }

        // Imagem principal
        if (req.files && req.files.mainImageFile && req.files.mainImageFile.length > 0) {
            updateData.imagem_principal_url = await uploadFile(req.files.mainImageFile[0], 'passeios', 'passeio');
        } else if (keepExistingMainImage === 'true') {
            // mantém existente
        }

        // Galeria
        if (req.files && req.files.galleryImageFiles && req.files.galleryImageFiles.length > 0) {
            const novas = await Promise.all(req.files.galleryImageFiles.map(f => uploadFile(f, 'gallery', 'gallery')));
            const existentes = keepExistingGallery === 'true' ? (existing.galeria_imagens_urls || []) : [];
            updateData.galeria_imagens_urls = [...existentes, ...novas].slice(0, 5);
        }

        // Status: edição volta para revisão se estava ativo
        if (existing.status === 'ativo') {
            updateData.status = 'pendente_aprovacao';
        }

        const updated = await prisma.passeio.update({ where: { id }, data: updateData });

        // Tags
        if (tags !== undefined) {
            await prisma.passeioTag.deleteMany({ where: { passeio_id: id } });
            if (tags) {
                for (const tagName of tags.split(',').filter(t => t.trim())) {
                    const slug = tagName.trim().toLowerCase().replace(/\s+/g, '-');
                    const tag = await prisma.tag.upsert({
                        where: { slug },
                        update: {},
                        create: { nome: tagName.trim(), slug },
                    });
                    await prisma.passeioTag.create({ data: { passeio_id: id, tag_id: tag.id } });
                }
            }
        }

        // Datas: substitui completamente
        if (datesAvailability) {
            await prisma.dataDisponivel.deleteMany({
                where: { passeio_id: id, vagas_ocupadas: 0 },
            });
            const dates = JSON.parse(datesAvailability);
            const vagas = parseInt(maxParticipants || existing.datas_disponiveis?.[0]?.vagas_maximas || 10);
            for (const item of dates) {
                await prisma.dataDisponivel.create({
                    data: {
                        passeio_id: id,
                        data_hora_inicio: new Date(`${item.date}T${item.time}`),
                        vagas_maximas: vagas,
                        vagas_ocupadas: 0,
                    },
                });
            }
        }

        res.json({ message: 'Passeio atualizado com sucesso!', passeio: updated });
    } catch (err) {
        console.error('Erro PUT /api/passeios/:id:', err);
        res.status(500).json({ message: 'Erro interno ao atualizar o passeio.' });
    }
});

// PATCH /api/passeios/:id/status — ativa/desativa passeio (dono apenas)
app.patch('/api/passeios/:id/status', authMiddleware, async (req, res) => {
    try {
        const guia = await prisma.perfilDeGuia.findUnique({ where: { usuario_id: req.usuario.id } });
        if (!guia) return res.status(403).json({ message: 'Acesso negado.' });
        const id = Number(req.params.id);
        const existing = await prisma.passeio.findUnique({ where: { id } });
        if (!existing) return res.status(404).json({ message: 'Passeio não encontrado.' });
        if (existing.guia_id !== guia.id) return res.status(403).json({ message: 'Acesso negado.' });
        const { status } = req.body;
        const allowed = ['ativo', 'inativo', 'rascunho'];
        if (!allowed.includes(status)) return res.status(400).json({ message: 'Status inválido.' });
        const updated = await prisma.passeio.update({
            where: { id },
            data: { status },
            select: { id: true, titulo: true, status: true },
        });
        res.json(updated);
    } catch (err) {
        console.error('Erro PATCH /api/passeios/:id/status:', err);
        res.status(500).json({ message: 'Erro interno.' });
    }
});

// DELETE /api/passeios/:id — arquiva passeio do guia (soft: status=inativo)
app.delete('/api/passeios/:id', authMiddleware, async (req, res) => {
    try {
        const guia = await prisma.perfilDeGuia.findUnique({ where: { usuario_id: req.usuario.id } });
        if (!guia) return res.status(403).json({ message: 'Acesso negado.' });
        const id = Number(req.params.id);
        const existing = await prisma.passeio.findUnique({
            where: { id },
            include: { _count: { select: { reservas: true } } },
        });
        if (!existing) return res.status(404).json({ message: 'Passeio não encontrado.' });
        if (existing.guia_id !== guia.id) return res.status(403).json({ message: 'Acesso negado.' });
        if (existing._count.reservas > 0) {
            await prisma.passeio.update({ where: { id }, data: { status: 'inativo' } });
            return res.json({ message: 'Passeio desativado (possui reservas associadas).' });
        }
        await prisma.passeio.delete({ where: { id } });
        res.json({ message: 'Passeio excluído com sucesso.' });
    } catch (err) {
        console.error('Erro DELETE /api/passeios/:id:', err);
        res.status(500).json({ message: 'Erro interno.' });
    }
});

// --- INICIALIZAÇÃO DO SERVIDOR ---
app.listen(port, () => {
    log(`Servidor rodando em http://localhost:${port}`);
});
// FIM DO ARQUIVO: backend/server.js
