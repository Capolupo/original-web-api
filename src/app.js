const express = require('express');
const cors = require('cors');
const sql = require('mssql'); // 🟢 Adicione esta linha
const authController = require('./controllers/authController');
const empresaRoutes = require('./routes/empresaRoutes');
const app = express();
app.use(cors());
app.use(express.json()); // 📦 Permite que a API entenda JSON no corpo da requisição

// 🛣️ Rota de Login
app.post('/login', authController.login);

app.use('/api/empresas', empresaRoutes);

const PORT = 3000;
app.listen(PORT, () => {
    console.log(`📡 Servidor rodando em http://localhost:${PORT}`);
});


