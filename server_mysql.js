const express = require('express');
const mysql = require('mysql2');
const cors = require('cors');

const app = express();
const port = 3000;

app.use(cors());
app.use(express.json());

const connection = mysql.createConnection({
    host: 'localhost',
    user: 'root',
    password: '',
    database: 'servidor_node_es'
});

connection.connect((err) => {
    if (err) {
        console.error('Erro ao conectar no MySQL:', err.message);
        return;
    }
    console.log('Conectado ao banco servidor_node_es.');
    criarTabelas();
});

function criarTabelas() {
    const tabelas = [
        `CREATE TABLE IF NOT EXISTS usuario (
            id_usuario INT AUTO_INCREMENT PRIMARY KEY,
            nome VARCHAR(100) NOT NULL,
            email VARCHAR(100) NOT NULL UNIQUE,
            senha_hash VARCHAR(255) NOT NULL,
            cpf_criptografado VARCHAR(255) UNIQUE,
            tipo_perfil ENUM('cliente', 'chef', 'lojista', 'entregador', 'admin') NOT NULL DEFAULT 'cliente',
            data_nascimento DATE NOT NULL,
            idioma_preferido VARCHAR(5) DEFAULT 'pt-BR',
            eh_assinante_premium BOOLEAN DEFAULT FALSE,
            termo_lgpd_aceito BOOLEAN NOT NULL DEFAULT TRUE,
            data_criacao TIMESTAMP DEFAULT CURRENT_TIMESTAMP
        )`,
        `CREATE TABLE IF NOT EXISTS ingrediente (
            id_ingrediente INT AUTO_INCREMENT PRIMARY KEY,
            nome VARCHAR(100) NOT NULL UNIQUE,
            categoria VARCHAR(50) NOT NULL,
            unidade_medida_padrao VARCHAR(20) NOT NULL
        )`,
        `CREATE TABLE IF NOT EXISTS despensa_virtual (
            id_despensa INT AUTO_INCREMENT PRIMARY KEY,
            id_usuario INT NOT NULL,
            id_ingrediente INT NOT NULL,
            quantidade DECIMAL(10,2) NOT NULL,
            unidade_medida VARCHAR(20) NOT NULL,
            data_atualizacao TIMESTAMP DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
            FOREIGN KEY (id_usuario) REFERENCES usuario(id_usuario) ON DELETE CASCADE,
            FOREIGN KEY (id_ingrediente) REFERENCES ingrediente(id_ingrediente) ON DELETE CASCADE
        )`,
        `CREATE TABLE IF NOT EXISTS receita (
            id_receita INT AUTO_INCREMENT PRIMARY KEY,
            id_autor_chef INT,
            titulo VARCHAR(150) NOT NULL,
            modo_preparo TEXT NOT NULL,
            tempo_preparo_minutos INT NOT NULL,
            nivel_dificuldade ENUM('facil', 'medio', 'dificil') DEFAULT 'facil',
            eh_exclusiva_premium BOOLEAN DEFAULT FALSE,
            data_cadastro TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
            FOREIGN KEY (id_autor_chef) REFERENCES usuario(id_usuario) ON DELETE SET NULL
        )`,
        `CREATE TABLE IF NOT EXISTS ingrediente_receita (
            id_ingrediente_receita INT AUTO_INCREMENT PRIMARY KEY,
            id_receita INT NOT NULL,
            id_ingrediente INT NOT NULL,
            quantidade DECIMAL(10,2) NOT NULL,
            unidade_medida VARCHAR(20) NOT NULL,
            id_ingrediente_substituto INT,
            eh_obrigatorio BOOLEAN DEFAULT TRUE,
            FOREIGN KEY (id_receita) REFERENCES receita(id_receita) ON DELETE CASCADE,
            FOREIGN KEY (id_ingrediente) REFERENCES ingrediente(id_ingrediente) ON DELETE CASCADE,
            FOREIGN KEY (id_ingrediente_substituto) REFERENCES ingrediente(id_ingrediente) ON DELETE SET NULL
        )`,
        `CREATE TABLE IF NOT EXISTS mercado_parceiro (
            id_mercado INT AUTO_INCREMENT PRIMARY KEY,
            id_usuario_lojista INT NOT NULL,
            nome_fantasia VARCHAR(120) NOT NULL,
            cnpj VARCHAR(18) NOT NULL UNIQUE,
            valor_pedido_minimo DECIMAL(10,2) NOT NULL,
            latitude DECIMAL(10,8) NOT NULL,
            longitude DECIMAL(11,8) NOT NULL,
            ativo BOOLEAN DEFAULT TRUE,
            FOREIGN KEY (id_usuario_lojista) REFERENCES usuario(id_usuario)
        )`,
        `CREATE TABLE IF NOT EXISTS estoque_mercado (
            id_estoque INT AUTO_INCREMENT PRIMARY KEY,
            id_mercado INT NOT NULL,
            id_ingrediente INT NOT NULL,
            preco_unitario DECIMAL(10,2) NOT NULL,
            quantidade_disponivel DECIMAL(10,2) NOT NULL,
            FOREIGN KEY (id_mercado) REFERENCES mercado_parceiro(id_mercado) ON DELETE CASCADE,
            FOREIGN KEY (id_ingrediente) REFERENCES ingrediente(id_ingrediente) ON DELETE CASCADE
        )`,
        `CREATE TABLE IF NOT EXISTS cupom_desconto (
            id_cupom INT AUTO_INCREMENT PRIMARY KEY,
            id_mercado INT,
            codigo_cupom VARCHAR(30) NOT NULL UNIQUE,
            percentual_desconto DECIMAL(5,2),
            valor_desconto_fixo DECIMAL(10,2),
            data_validade TIMESTAMP NOT NULL,
            ativo BOOLEAN DEFAULT TRUE,
            FOREIGN KEY (id_mercado) REFERENCES mercado_parceiro(id_mercado) ON DELETE CASCADE
        )`,
        `CREATE TABLE IF NOT EXISTS pedido (
            id_pedido INT AUTO_INCREMENT PRIMARY KEY,
            id_cliente INT NOT NULL,
            id_mercado INT NOT NULL,
            id_entregador INT,
            id_cupom INT,
            tipo_entrega ENUM('entrega', 'retirada') NOT NULL DEFAULT 'entrega',
            status_pedido ENUM('pendente', 'em_preparo', 'saiu_entrega', 'entregue', 'cancelado') NOT NULL DEFAULT 'pendente',
            permite_substituicao_marca BOOLEAN NOT NULL DEFAULT TRUE,
            valor_subtotal DECIMAL(10,2) NOT NULL,
            valor_desconto DECIMAL(10,2) DEFAULT 0.00,
            valor_total DECIMAL(10,2) NOT NULL,
            data_pedido TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
            FOREIGN KEY (id_cliente) REFERENCES usuario(id_usuario),
            FOREIGN KEY (id_mercado) REFERENCES mercado_parceiro(id_mercado),
            FOREIGN KEY (id_entregador) REFERENCES usuario(id_usuario),
            FOREIGN KEY (id_cupom) REFERENCES cupom_desconto(id_cupom)
        )`,
        `CREATE TABLE IF NOT EXISTS item_pedido (
            id_item_pedido INT AUTO_INCREMENT PRIMARY KEY,
            id_pedido INT NOT NULL,
            id_ingrediente INT NOT NULL,
            quantidade DECIMAL(10,2) NOT NULL,
            preco_unitario DECIMAL(10,2) NOT NULL,
            foi_substituido BOOLEAN DEFAULT FALSE,
            FOREIGN KEY (id_pedido) REFERENCES pedido(id_pedido) ON DELETE CASCADE,
            FOREIGN KEY (id_ingrediente) REFERENCES ingrediente(id_ingrediente)
        )`
    ];

    tabelas.forEach((sql) => {
        connection.query(sql, (err) => {
            if (err) console.error('Erro ao criar tabela:', err.message);
        });
    });
}

// RF01: Login, usuários, ingredientes e despensa virtual
app.post('/login', (req, res) => {
    const { email, senha } = req.body;

    if (!email || !senha) {
        return res.status(400).json({ erro: 'Informe e-mail e senha.' });
    }

    const sql = 'SELECT id_usuario, nome, email, tipo_perfil, eh_assinante_premium FROM usuario WHERE email = ? AND senha_hash = ?';
    connection.query(sql, [email, senha], (err, results) => {
        if (err) return res.status(500).json({ erro: 'Erro ao realizar login.' });
        if (results.length === 0) {
            return res.status(401).json({ erro: 'E-mail ou senha inválidos.' });
        }
        res.json({ mensagem: 'Login realizado com sucesso!', usuario: results[0] });
    });
});

app.get('/usuarios', (req, res) => {
    connection.query('SELECT id_usuario, nome, email, tipo_perfil FROM usuario', (err, results) => {
        if (err) return res.status(500).json({ erro: 'Erro ao buscar usuários.' });
        res.json(results);
    });
});

app.get('/ingredientes', (req, res) => {
    connection.query('SELECT * FROM ingrediente ORDER BY nome ASC', (err, results) => {
        if (err) return res.status(500).json({ erro: 'Erro ao buscar ingredientes.' });
        res.json(results);
    });
});

app.get('/despensa', (req, res) => {
    const idUsuario = req.query.id_usuario;
    let sql = `
        SELECT d.id_despensa, d.id_usuario, d.id_ingrediente, i.nome, i.categoria,
               d.quantidade, d.unidade_medida, d.data_atualizacao
        FROM despensa_virtual d
        INNER JOIN ingrediente i ON d.id_ingrediente = i.id_ingrediente
    `;
    const params = [];

    if (idUsuario) {
        sql += ' WHERE d.id_usuario = ?';
        params.push(idUsuario);
    }

    sql += ' ORDER BY i.nome ASC';

    connection.query(sql, params, (err, results) => {
        if (err) return res.status(500).json({ erro: 'Erro ao carregar despensa.' });
        res.json(results);
    });
});

app.post('/despensa', (req, res) => {
    const { id_usuario, nome, categoria, quantidade, unidade_medida } = req.body;

    if (!id_usuario || !nome || !categoria || !quantidade || !unidade_medida) {
        return res.status(400).json({ erro: 'Preencha todos os campos obrigatórios.' });
    }

    connection.query('SELECT id_ingrediente FROM ingrediente WHERE LOWER(nome) = LOWER(?)', [nome], (err, rows) => {
        if (err) return res.status(500).json({ erro: 'Erro ao verificar ingrediente.' });

        const salvarNaDespensa = (idIngrediente) => {
            const sqlInsert = `
                INSERT INTO despensa_virtual (id_usuario, id_ingrediente, quantidade, unidade_medida)
                VALUES (?, ?, ?, ?)
            `;
            connection.query(sqlInsert, [id_usuario, idIngrediente, quantidade, unidade_medida], (err2, result) => {
                if (err2) return res.status(500).json({ erro: 'Erro ao salvar item na despensa.' });
                res.status(201).json({ mensagem: 'Produto adicionado à despensa!', id_despensa: result.insertId });
            });
        };

        if (rows.length > 0) {
            salvarNaDespensa(rows[0].id_ingrediente);
        } else {
            connection.query(
                'INSERT INTO ingrediente (nome, categoria, unidade_medida_padrao) VALUES (?, ?, ?)',
                [nome, categoria, unidade_medida],
                (err3, resultIng) => {
                    if (err3) return res.status(500).json({ erro: 'Erro ao cadastrar ingrediente.' });
                    salvarNaDespensa(resultIng.insertId);
                }
            );
        }
    });
});

app.delete('/despensa/:id', (req, res) => {
    connection.query('DELETE FROM despensa_virtual WHERE id_despensa = ?', [req.params.id], (err) => {
        if (err) return res.status(500).json({ erro: 'Erro ao excluir item da despensa.' });
        res.json({ mensagem: 'Item removido da despensa.' });
    });
});

// RF02: Busca e Match de Receitas + Sugestão de Substitutos (via FK id_ingrediente_substituto)
app.get('/receitas', (req, res) => {
    connection.query('SELECT * FROM receita', (err, results) => {
        if (err) return res.status(500).json({ erro: 'Erro ao buscar receitas.' });
        res.json(results);
    });
});

app.get('/receitas/match/:id_usuario', (req, res) => {
    const idUsuario = req.params.id_usuario;

    const sqlDespensa = 'SELECT id_ingrediente FROM despensa_virtual WHERE id_usuario = ? AND quantidade > 0';
    const sqlReceitas = `
        SELECT r.id_receita, r.titulo, r.modo_preparo, r.tempo_preparo_minutos, r.nivel_dificuldade, r.eh_exclusiva_premium,
               ir.id_ingrediente, i.nome AS nome_ingrediente, ir.quantidade, ir.unidade_medida, ir.eh_obrigatorio,
               ir.id_ingrediente_substituto, sub.nome AS nome_substituto
        FROM receita r
        INNER JOIN ingrediente_receita ir ON r.id_receita = ir.id_receita
        INNER JOIN ingrediente i ON ir.id_ingrediente = i.id_ingrediente
        LEFT JOIN ingrediente sub ON ir.id_ingrediente_substituto = sub.id_ingrediente
        ORDER BY r.id_receita
    `;

    connection.query(sqlDespensa, [idUsuario], (err, itensDespensa) => {
        if (err) return res.status(500).json({ erro: 'Erro ao consultar despensa.' });

        const idsNaDespensa = new Set(itensDespensa.map(item => item.id_ingrediente));

        connection.query(sqlReceitas, (err2, linhas) => {
            if (err2) return res.status(500).json({ erro: 'Erro ao cruzar receitas.' });

            const mapaReceitas = {};

            linhas.forEach((linha) => {
                if (!mapaReceitas[linha.id_receita]) {
                    mapaReceitas[linha.id_receita] = {
                        id_receita: linha.id_receita,
                        titulo: linha.titulo,
                        modo_preparo: linha.modo_preparo,
                        tempo_preparo_minutos: linha.tempo_preparo_minutos,
                        nivel_dificuldade: linha.nivel_dificuldade,
                        eh_exclusiva_premium: linha.eh_exclusiva_premium,
                        ingredientes_disponiveis: [],
                        ingredientes_faltando: []
                    };
                }

                const temNaDespensa = idsNaDespensa.has(linha.id_ingrediente);
                const temSubstitutoNaDespensa = linha.id_ingrediente_substituto && idsNaDespensa.has(linha.id_ingrediente_substituto);

                const detalhe = {
                    nome: linha.nome_ingrediente,
                    quantidade: `${linha.quantidade} ${linha.unidade_medida}`,
                    obrigatorio: Boolean(linha.eh_obrigatorio),
                    substituto: linha.nome_substituto
                        ? (temSubstitutoNaDespensa ? `${linha.nome_substituto} (você tem na despensa!)` : linha.nome_substituto)
                        : 'Sem substituto cadastrado'
                };

                if (temNaDespensa) {
                    mapaReceitas[linha.id_receita].ingredientes_disponiveis.push(detalhe);
                } else {
                    mapaReceitas[linha.id_receita].ingredientes_faltando.push(detalhe);
                }
            });

            const resultadoMatch = Object.values(mapaReceitas).map((rec) => {
                const total = rec.ingredientes_disponiveis.length + rec.ingredientes_faltando.length;
                const percentual = total > 0 ? Math.round((rec.ingredientes_disponiveis.length / total) * 100) : 0;
                return {
                    ...rec,
                    percentual_match: percentual
                };
            }).sort((a, b) => b.percentual_match - a.percentual_match);

            res.json(resultadoMatch);
        });
    });
});

app.listen(port, () => {
    console.log(`Servidor rodando em http://localhost:${port}`);
});