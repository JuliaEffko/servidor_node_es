const express = require('express');
const mysql = require('mysql2');
const cors = require('cors');


const app = express();
const port = 3000;

// Use o cors
app.use(cors());

// Middleware para o Express enternder JSON no corpo da requisição (req.body)
app.use(express.json());


// 1. Configura a conexão com o MySQL
const connection = mysql.createConnection({
  host: 'localhost',
  user: 'root',
    password: '',
    database: 'servidor_node_es'
});

// Conecta ao banco de dados
connection.connect((err) => {
    if (err) {
      console.error('Erro ao conectar ao MySQL: ', err.stack );
      return;
    }
    console.log('Conectado ao MySQL com sucesso!');

    // Cria a tabela 'alunos' caso ela não exista
    const createTableQuery = `
      CREATE TABLE IF NOT EXISTS alunos(
        id INT AUTO_INCREMENT PRIMARY KEY,
        nome VARCHAR(255) NOT NULL
      )`;
      connection.query( createTableQuery, (err) => {
        if (err) {
          console.error('Erro ao criar tabela: ', err.stack );
          return;
        }
      } );

    // Cria a tabela 'usuario' conforme o diagrama (RF01)
    const createTableUsuario = `
      CREATE TABLE IF NOT EXISTS usuario(
        id_usuario INT AUTO_INCREMENT PRIMARY KEY,
        nome VARCHAR(100) NOT NULL,
        email VARCHAR(100) NOT NULL,
        senha_hash VARCHAR(255) NOT NULL,
        cpf_criptografado VARCHAR(255),
        tipo_perfil ENUM('cliente', 'lojista', 'entregador', 'admin') NOT NULL,
        data_nascimento DATE NOT NULL,
        idioma_preferido VARCHAR(5),
        eh_assinante_premium BOOLEAN,
        termo_lgpd_aceito BOOLEAN NOT NULL,
        data_criacao TIMESTAMP DEFAULT CURRENT_TIMESTAMP
      )`;
      connection.query( createTableUsuario, (err) => {
        if (err) {
          console.error('Erro ao criar tabela: ', err.stack );
          return;
        }
      } );

    // Cria a tabela 'ingrediente' conforme o diagrama (RF01)
    const createTableIngrediente = `
      CREATE TABLE IF NOT EXISTS ingrediente(
        id_ingrediente INT AUTO_INCREMENT PRIMARY KEY,
        nome VARCHAR(100) NOT NULL,
        categoria VARCHAR(50) NOT NULL,
        unidade_medida_padrao VARCHAR(20) NOT NULL
      )`;
      connection.query( createTableIngrediente, (err) => {
        if (err) {
          console.error('Erro ao criar tabela: ', err.stack );
          return;
        }
      } );

    // Cria a tabela 'despensa_virtual' conforme o diagrama (RF01)
    const createTableDespensa = `
      CREATE TABLE IF NOT EXISTS despensa_virtual(
        id_despensa INT AUTO_INCREMENT PRIMARY KEY,
        id_usuario INT NOT NULL,
        id_ingrediente INT NOT NULL,
        quantidade DECIMAL(10,2) NOT NULL,
        unidade_medida VARCHAR(20) NOT NULL,
        data_atualizacao TIMESTAMP DEFAULT CURRENT_TIMESTAMP
      )`;
      connection.query( createTableDespensa, (err) => {
        if (err) {
          console.error('Erro ao criar tabela: ', err.stack );
          return;
        }
      } );
});

app.get('/alunos', (req, res) => {
  connection.query('SELECT * FROM alunos', (err, results) => {
    if (err) {
      return res.status(500).json({ erro: 'Erro ao buscar alunos'});
    }
    res.json(results);
  });
});

// ================= ENDPOINTS DO RF01 =================

// Listar usuários
app.get('/usuarios', (req, res) => {
  connection.query('SELECT * FROM usuario', (err, results) => {
    if (err) {
      return res.status(500).json({ erro: 'Erro ao buscar usuarios'});
    }
    res.json(results);
  });
});

// Cadastrar usuário (RF01)
app.post('/usuarios', (req, res) => {
  const { nome, email, senha_hash, cpf_criptografado, tipo_perfil, data_nascimento, idioma_preferido, eh_assinante_premium, termo_lgpd_aceito } = req.body;
  const sql = 'INSERT INTO usuario (nome, email, senha_hash, cpf_criptografado, tipo_perfil, data_nascimento, idioma_preferido, eh_assinante_premium, termo_lgpd_aceito) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)';
  connection.query(sql, [nome, email, senha_hash, cpf_criptografado, tipo_perfil, data_nascimento, idioma_preferido, eh_assinante_premium, termo_lgpd_aceito], (err, results) => {
    if (err) {
      return res.status(500).json({ erro: 'Erro ao cadastrar usuario'});
    }
    res.status(201).json({ id_usuario: results.insertId, nome, email });
  });
});

// Listar ingredientes disponíveis
app.get('/ingredientes', (req, res) => {
  connection.query('SELECT * FROM ingrediente', (err, results) => {
    if (err) {
      return res.status(500).json({ erro: 'Erro ao buscar ingredientes'});
    }
    res.json(results);
  });
});

// Cadastrar ingrediente base
app.post('/ingredientes', (req, res) => {
  const { nome, categoria, unidade_medida_padrao } = req.body;
  const sql = 'INSERT INTO ingrediente (nome, categoria, unidade_medida_padrao) VALUES (?, ?, ?)';
  connection.query(sql, [nome, categoria, unidade_medida_padrao], (err, results) => {
    if (err) {
      return res.status(500).json({ erro: 'Erro ao cadastrar ingrediente'});
    }
    res.status(201).json({ id_ingrediente: results.insertId, nome, categoria, unidade_medida_padrao });
  });
});

// Listar itens da despensa virtual (RF01)
app.get('/despensa', (req, res) => {
  connection.query('SELECT * FROM despensa_virtual', (err, results) => {
    if (err) {
      return res.status(500).json({ erro: 'Erro ao buscar itens da despensa'});
    }
    res.json(results);
  });
});

// Adicionar ingrediente na despensa virtual (RF01)
app.post('/despensa', (req, res) => {
  const { id_usuario, id_ingrediente, quantidade, unidade_medida } = req.body;
  const sql = 'INSERT INTO despensa_virtual (id_usuario, id_ingrediente, quantidade, unidade_medida) VALUES (?, ?, ?, ?)';
  connection.query(sql, [id_usuario, id_ingrediente, quantidade, unidade_medida], (err, results) => {
    if (err) {
      return res.status(500).json({ erro: 'Erro ao adicionar ingrediente na despensa'});
    }
    res.status(201).json({ id_despensa: results.insertId, id_usuario, id_ingrediente, quantidade, unidade_medida });
  });
});

// Remover ingrediente da despensa virtual (RF01)
app.delete('/despensa/:id', (req, res) => {
  const { id } = req.params;
  connection.query('DELETE FROM despensa_virtual WHERE id_despensa = ?', [id], (err, results) => {
    if (err) {
      return res.status(500).json({ erro: 'Erro ao remover ingrediente da despensa'});
    }
    res.json({ mensagem: 'Ingrediente removido da despensa com sucesso' });
  });
});

// =====================================================


app.listen(port, () => {
  console.log(`Servidor rodando em http://localhost:${port}/`);
});
