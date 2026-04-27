const userService = require('../services/userService');

class AuthController {
    async login(req, res) {
        const { nome, senha } = req.body;

        try {
            const usuario = await userService.autenticar(nome, senha);

            if (usuario) {
                // Login bem-sucedido
                return res.status(200).json({
                    mensagem: "Login realizado com sucesso!",
                    usuario: usuario.NOME
                });
            } else {
                // Usuário ou senha incorretos
                return res.status(401).json({ mensagem: "Usuário ou senha inválidos." });
            }
        } catch (error) {
            return res.status(500).json({ mensagem: "Erro interno no servidor." });
        }
    }
}

module.exports = new AuthController();