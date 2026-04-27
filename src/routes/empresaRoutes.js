const express = require('express');
const router = express.Router();
const c = require('../controllers/empresaController');

router.get('/',            c.listar);
router.get('/busca',       c.buscarPorTermo);
router.get('/proximo-codigo', c.proximoCodigo);
router.get('/:id',         c.buscarPorId);
router.post('/',          c.criar);
router.put('/:id',        c.atualizar);
router.delete('/:id',     c.excluir);

module.exports = router;
