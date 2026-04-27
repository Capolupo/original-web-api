const { sql, poolPromise } = require('../config/db');

const COLUNAS_ORDENACAO = ['COD_EMPRESA', 'RAZAO', 'FANTASIA'];

exports.listar = async (req, res) => {
  try {
    const page      = Math.max(1, parseInt(req.query.page)     || 1);
    const pageSize  = Math.min(100, parseInt(req.query.pageSize) || 10);
    const search    = req.query.search   || '';
    const sortField = COLUNAS_ORDENACAO.includes(req.query.sortField) ? req.query.sortField : 'RAZAO';
    const sortDir   = req.query.sortDir === 'desc' ? 'DESC' : 'ASC';
    const offset    = (page - 1) * pageSize;

    const pool = await poolPromise;
    // COUNT e página em paralelo: duas idas ao banco, mas o tempo total ≈ max(t1, t2), não t1 + t2
    const [countResult, dataResult] = await Promise.all([
      (() => {
        const r = pool.request();
        r.input('search', sql.VarChar, search);
        r.input('busca',  sql.VarChar, `%${search}%`);
        return r.query(`
          SELECT COUNT(*) AS total FROM EMPRESAS
          WHERE @search = ''
             OR RAZAO    LIKE @busca
             OR FANTASIA LIKE @busca
             OR CAST(COD_EMPRESA AS VARCHAR) = @search
        `);
      })(),
      (() => {
        const r = pool.request();
        r.input('search',   sql.VarChar, search);
        r.input('busca',    sql.VarChar, `%${search}%`);
        r.input('offset',   sql.Int, offset);
        r.input('pageSize', sql.Int, pageSize);
        return r.query(`
          SELECT COD_EMPRESA, RAZAO, FANTASIA FROM EMPRESAS
          WHERE @search = ''
             OR RAZAO    LIKE @busca
             OR FANTASIA LIKE @busca
             OR CAST(COD_EMPRESA AS VARCHAR) = @search
          ORDER BY ${sortField} ${sortDir}
          OFFSET @offset ROWS FETCH NEXT @pageSize ROWS ONLY
        `);
      })(),
    ]);
    const total = countResult.recordset[0].total;

    res.json({ data: dataResult.recordset, total });
  } catch (err) {
    console.error('Erro ao listar empresas:', err);
    res.status(500).json({ error: 'Erro interno no servidor' });
  }
};

exports.buscarPorId = async (req, res) => {
  try {
    const pool = await poolPromise;
    const request = pool.request();
    request.input('id', sql.Int, req.params.id);
    const result = await request.query(`
      SELECT
        COD_EMPRESA, RAZAO, FANTASIA, CNPJ, IE, INSC_MUNICIPAL,
        EMAIL, FONE1, FAX, FONE2, CONTATO,
        NUM_CONTRATO, DT_EMPRESA, DT_VCTO_CONTRATO,
        FLG_ATIVO, FLG_ESPECIAL,
        CEP, ESTADO, CIDADE, BAIRRO, ENDERECO, LATITUDE, LONGITUDE,
        LEMBRETE, OBS, OBS_GERAL, OBS_MOTORISTA,
        RESTRICOES, LISTA_COMPARTILHAMENTO
      FROM EMPRESAS
      WHERE COD_EMPRESA = @id
    `);

    if (result.recordset.length === 0)
      return res.status(404).json({ error: 'Empresa não encontrada' });

    res.json(result.recordset[0]);
  } catch (err) {
    console.error('Erro ao buscar empresa:', err);
    res.status(500).json({ error: 'Erro interno no servidor' });
  }
};

/** Sugestão para nova empresa (não é identity: MAX + 1) */
exports.proximoCodigo = async (req, res) => {
  try {
    const pool = await poolPromise;
    const r = await pool.request().query(`
      SELECT ISNULL(MAX(COD_EMPRESA), 0) + 1 AS proximo FROM EMPRESAS
    `);
    res.json({ proximo: r.recordset[0].proximo });
  } catch (err) {
    console.error('Erro ao obter próximo código:', err);
    res.status(500).json({ error: 'Erro interno no servidor' });
  }
};

function bindCampos(request, b) {
  request.input('razao',               sql.VarChar,  b.RAZAO        || null);
  request.input('fantasia',            sql.VarChar,  b.FANTASIA     || null);
  request.input('cnpj',                sql.VarChar,  b.CNPJ         || null);
  request.input('ie',                  sql.VarChar,  b.IE           || null);
  request.input('inscMunicipal',       sql.VarChar,  b.INSC_MUNICIPAL || null);
  request.input('email',               sql.VarChar,  b.EMAIL        || null);
  request.input('fone1',               sql.VarChar,  b.FONE1        || null);
  request.input('fax',                 sql.VarChar,  b.FAX          || null);
  request.input('fone2',               sql.VarChar,  b.FONE2        || null);
  request.input('contato',             sql.VarChar,  b.CONTATO      || null);
  request.input('numContrato',         sql.VarChar,  b.NUM_CONTRATO || null);
  request.input('dtEmpresa',           sql.DateTime, b.DT_EMPRESA   || null);
  request.input('dtVctoContrato',      sql.DateTime, b.DT_VCTO_CONTRATO || null);
  request.input('flgAtivo',            sql.Char,     b.FLG_ATIVO    ?? '1');
  request.input('flgEspecial',         sql.Char,     b.FLG_ESPECIAL ?? '0');
  request.input('cep',                 sql.VarChar,  b.CEP          || null);
  request.input('estado',              sql.VarChar,  b.ESTADO       || null);
  request.input('cidade',              sql.VarChar,  b.CIDADE       || null);
  request.input('bairro',              sql.VarChar,  b.BAIRRO       || null);
  request.input('endereco',            sql.VarChar,  b.ENDERECO     || null);
  request.input('latitude',            sql.VarChar,  b.LATITUDE     || null);
  request.input('longitude',           sql.VarChar,  b.LONGITUDE    || null);
  request.input('lembrete',            sql.VarChar,  b.LEMBRETE     || null);
  request.input('obs',                 sql.VarChar,  b.OBS          || null);
  request.input('obsGeral',            sql.VarChar,  b.OBS_GERAL    || null);
  request.input('obsMotorista',        sql.VarChar,  b.OBS_MOTORISTA || null);
  request.input('restricoes',          sql.VarChar,  b.RESTRICOES   || null);
  request.input('listaCompartilhamento', sql.VarChar, b.LISTA_COMPARTILHAMENTO || null);
}

exports.criar = async (req, res) => {
  try {
    const cod = parseInt(req.body.COD_EMPRESA, 10);
    if (!Number.isFinite(cod) || cod < 1) {
      return res.status(400).json({ error: 'Informe um código válido (inteiro ≥ 1).' });
    }
    const pool = await poolPromise;
    const dup = await pool.request()
      .input('c', sql.Int, cod)
      .query('SELECT 1 AS x FROM EMPRESAS WHERE COD_EMPRESA = @c');
    if (dup.recordset.length > 0) {
      return res.status(409).json({ error: 'Já existe empresa com este código.' });
    }
    const request = pool.request();
    request.input('codEmpresa', sql.Int, cod);
    bindCampos(request, req.body);
    const result = await request.query(`
      INSERT INTO EMPRESAS (
        COD_EMPRESA,
        RAZAO, FANTASIA, CNPJ, IE, INSC_MUNICIPAL, EMAIL, FONE1, FAX, FONE2,
        CONTATO, NUM_CONTRATO, DT_EMPRESA, DT_VCTO_CONTRATO,
        FLG_ATIVO, FLG_ESPECIAL,
        CEP, ESTADO, CIDADE, BAIRRO, ENDERECO, LATITUDE, LONGITUDE,
        LEMBRETE, OBS, OBS_GERAL, OBS_MOTORISTA, RESTRICOES, LISTA_COMPARTILHAMENTO
      )
      OUTPUT INSERTED.COD_EMPRESA
      VALUES (
        @codEmpresa,
        @razao, @fantasia, @cnpj, @ie, @inscMunicipal, @email, @fone1, @fax, @fone2,
        @contato, @numContrato, @dtEmpresa, @dtVctoContrato,
        @flgAtivo, @flgEspecial,
        @cep, @estado, @cidade, @bairro, @endereco, @latitude, @longitude,
        @lembrete, @obs, @obsGeral, @obsMotorista, @restricoes, @listaCompartilhamento
      )
    `);
    res.status(201).json({ COD_EMPRESA: result.recordset[0].COD_EMPRESA });
  } catch (err) {
    if (err.number === 2627) {
      return res.status(409).json({ error: 'Código duplicado (chave primária).' });
    }
    console.error('Erro ao criar empresa:', err);
    res.status(500).json({ error: 'Erro interno no servidor' });
  }
};

exports.atualizar = async (req, res) => {
  try {
    const pool = await poolPromise;
    const request = pool.request();
    request.input('id', sql.Int, req.params.id);
    bindCampos(request, req.body);
    await request.query(`
      UPDATE EMPRESAS SET
        RAZAO = @razao, FANTASIA = @fantasia, CNPJ = @cnpj,
        IE = @ie, INSC_MUNICIPAL = @inscMunicipal, EMAIL = @email,
        FONE1 = @fone1, FAX = @fax, FONE2 = @fone2,
        CONTATO = @contato, NUM_CONTRATO = @numContrato,
        DT_EMPRESA = @dtEmpresa, DT_VCTO_CONTRATO = @dtVctoContrato,
        FLG_ATIVO = @flgAtivo, FLG_ESPECIAL = @flgEspecial,
        CEP = @cep, ESTADO = @estado, CIDADE = @cidade,
        BAIRRO = @bairro, ENDERECO = @endereco,
        LATITUDE = @latitude, LONGITUDE = @longitude,
        LEMBRETE = @lembrete, OBS = @obs, OBS_GERAL = @obsGeral,
        OBS_MOTORISTA = @obsMotorista, RESTRICOES = @restricoes,
        LISTA_COMPARTILHAMENTO = @listaCompartilhamento
      WHERE COD_EMPRESA = @id
    `);
    res.json({ message: 'Empresa atualizada com sucesso' });
  } catch (err) {
    console.error('Erro ao atualizar empresa:', err);
    res.status(500).json({ error: 'Erro interno no servidor' });
  }
};

exports.excluir = async (req, res) => {
  try {
    const pool = await poolPromise;
    const request = pool.request();
    request.input('id', sql.Int, req.params.id);
    await request.query('DELETE FROM EMPRESAS WHERE COD_EMPRESA = @id');
    res.json({ message: 'Empresa excluída com sucesso' });
  } catch (err) {
    console.error('Erro ao excluir empresa:', err);
    res.status(500).json({ error: 'Erro interno no servidor' });
  }
};

// Mantido para uso no EmpresaSeletor (autocomplete em outros formulários)
exports.buscarPorTermo = async (req, res) => {
  try {
    const termo = req.query.termo || '';
    const pool = await poolPromise;
    const request = pool.request();
    request.input('busca',     sql.VarChar, `%${termo}%`);
    request.input('termoPuro', sql.VarChar, termo);
    const result = await request.query(`
      SELECT TOP 20 COD_EMPRESA, RAZAO, FANTASIA FROM EMPRESAS
      WHERE RAZAO LIKE @busca OR FANTASIA LIKE @busca OR CAST(COD_EMPRESA AS VARCHAR) = @termoPuro
      ORDER BY RAZAO
    `);
    res.json(result.recordset);
  } catch (err) {
    console.error('Erro ao buscar empresas:', err);
    res.status(500).json({ error: 'Erro interno no servidor' });
  }
};
