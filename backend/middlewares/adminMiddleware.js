// ARQUIVO: backend/middlewares/adminMiddleware.js
// Middleware centralizado para rotas que exigem tipo_de_usuario === 'admin'.
// Deve ser usado APÓS authMiddleware (req.usuario já populado).

const adminMiddleware = (req, res, next) => {
    if (!req.usuario) {
        return res.status(401).json({ message: 'Acesso negado. Autenticação necessária.' });
    }
    if (req.usuario.tipo_de_usuario !== 'admin') {
        return res.status(403).json({ message: 'Acesso negado. Privilégios de administrador necessários.' });
    }
    next();
};

module.exports = adminMiddleware;
