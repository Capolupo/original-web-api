const { poolPromise, sql } = require('../config/db.js');

class UserService {
    // No ficheiro src/services/userService.js
    async autenticar(nome, senha) {
        try {
            const pool = await poolPromise;
            const result = await pool.request()
                .input('input_nome', sql.VarChar, nome)
                // Convertemos a string da senha num Buffer (binário) para o SQL
                .input('input_senha', sql.VarBinary, Buffer.from(senha)) 
                .query('SELECT NOME FROM USUARIOS WHERE NOME = @input_nome AND SENHA = @input_senha');

            return result.recordset[0]; 
        } catch (err) {
            throw new Error('Erro ao consultar utilizador: ' + err.message);
        }   
    }
}

module.exports = new UserService();