const sql = require('mssql');
require('dotenv').config();

// ⚙️ Configurações extraídas do seu arquivo .env
const dbConfig = {
    user: process.env.DB_USER,
    password: process.env.DB_PASSWORD,
    server: process.env.DB_SERVER,
    database: process.env.DB_DATABASE,
    port: parseInt(process.env.DB_PORT),
    connectionTimeout: 10000,  // 10s para estabelecer conexão
    requestTimeout:    30000,  // listagens grandes / rede remota; ajuste no .env se precisar
    options: {
        encrypt: true,
        trustServerCertificate: true
    },
    pool: {
        max: 10,
        min: 2,              // mantém 2 conexões sempre abertas (evita cold-start)
        idleTimeoutMillis: 30000,
        acquireTimeoutMillis: 8000  // 8s para obter uma conexão do pool
    }
};

// 🔌 Função para conectar e retornar o pool
const poolPromise = new sql.ConnectionPool(dbConfig)
    .connect()
    .then(pool => {
        console.log('✅ Conectado ao SQL Server com sucesso!');
        return pool;
    })
    .catch(err => {
        console.error('❌ Erro na conexão com o banco:', err.message);
        throw err; // propaga o erro para que os controllers falhem imediatamente
    });

module.exports = {
    sql,
    poolPromise
};