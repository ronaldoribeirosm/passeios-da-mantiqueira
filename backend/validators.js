// Utilitário de validação centralizado — sem dependências externas
// Uso: const { v, ve } = require('./validators');
// v.email(str), v.str(str, min, max), v.int(n, min, max), v.float(n, min, max)
// ve(res, ...checks) — retorna true e responde 400 se alguma falhar

const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/;

const v = {
    email(s) {
        const str = String(s || '').trim();
        if (!str || str.length > 254) return 'E-mail inválido.';
        if (!EMAIL_RE.test(str)) return 'Informe um e-mail válido.';
        return null;
    },

    str(s, min = 1, max = 255, field = 'Campo') {
        const str = String(s ?? '').trim();
        if (str.length < min) return `${field} deve ter pelo menos ${min} caractere${min > 1 ? 's' : ''}.`;
        if (str.length > max) return `${field} deve ter no máximo ${max} caracteres.`;
        return null;
    },

    optStr(s, max = 255, field = 'Campo') {
        if (s === undefined || s === null || s === '') return null;
        return v.str(s, 1, max, field);
    },

    int(n, min = 1, max = Number.MAX_SAFE_INTEGER, field = 'Campo') {
        const num = Number(n);
        if (!Number.isInteger(num)) return `${field} deve ser um número inteiro.`;
        if (num < min) return `${field} deve ser no mínimo ${min}.`;
        if (num > max) return `${field} deve ser no máximo ${max}.`;
        return null;
    },

    float(n, min = 0, max = Number.MAX_SAFE_INTEGER, field = 'Campo') {
        const num = Number(n);
        if (isNaN(num)) return `${field} deve ser um número.`;
        if (num < min) return `${field} deve ser no mínimo ${min}.`;
        if (num > max) return `${field} deve ser no máximo ${max}.`;
        return null;
    },

    enum(s, allowed, field = 'Campo') {
        if (!allowed.includes(s)) return `${field} inválido.`;
        return null;
    },
};

// Verifica lista de erros, responde 400 no primeiro e retorna false.
// Uso: if (!ve(res, v.email(email), v.str(nome, 2, 100, 'Nome'))) return;
function ve(res, ...errors) {
    for (const err of errors) {
        if (err) {
            res.status(400).json({ message: err });
            return false;
        }
    }
    return true;
}

module.exports = { v, ve };
