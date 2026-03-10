const express = require('express');
const { Pool } = require('pg');
require('dotenv').config();
const OrderMapper = require('./OrderMapper');

const app = express();
app.use(express.json());

const pool = new Pool({
  host: process.env.DB_HOST,
  port: process.env.DB_PORT,
  user: process.env.DB_USER,
  password: process.env.DB_PASSWORD,
  database: process.env.DB_NAME,
});

// -------------------- ENDPOINTS --------------------

// POST /order - Criar novo pedido
app.post('/order', async (req, res) => {
  const client = await pool.connect();
  try {
    // Usa o mapper para converter o request para o formato do banco
    const dbOrder = OrderMapper.toDatabase(req.body);
    const { orderId, value, creationDate, items } = dbOrder;

    await client.query('BEGIN');

    await client.query(
      `INSERT INTO "Order" (orderId, value, "creationDate") VALUES ($1, $2, $3)`,
      [orderId, value, creationDate]
    );

    for (const item of items) {
      await client.query(
        `INSERT INTO "Items" (orderId, productId, quantity, price) VALUES ($1, $2, $3, $4)`,
        [orderId, item.productId, item.quantity, item.price]
      );
    }

    await client.query('COMMIT');
    res.status(201).json({ message: 'Pedido criado com sucesso', orderId });
  } catch (err) {
    await client.query('ROLLBACK');
    console.error(err);
    res.status(500).json({ error: 'Erro interno ao criar pedido' });
  } finally {
    client.release();
  }
});

// GET /order/:orderId - Obter pedido por ID
app.get('/order/:orderId', async (req, res) => {
  try {
    const { orderId } = req.params;

    const orderResult = await pool.query(
      `SELECT orderId, value, "creationDate" FROM "Order" WHERE orderId = $1`,
      [orderId]
    );

    if (orderResult.rows.length === 0) {
      return res.status(404).json({ error: 'Pedido não encontrado' });
    }

    const itemsResult = await pool.query(
      `SELECT productId, quantity, price FROM "Items" WHERE orderId = $1`,
      [orderId]
    );

    // Usa o mapper para construir a resposta
    const response = OrderMapper.toResponse(orderResult.rows[0], itemsResult.rows);
    res.json(response);
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: 'Erro interno ao buscar pedido' });
  }
});

// GET /order/list - Listar todos os pedidos (ordenados pela data de criação)
app.get('/order/list', async (req, res) => {
  try {
    const ordersResult = await pool.query(
      `SELECT orderId, value, "creationDate" FROM "Order" ORDER BY "creationDate" DESC`
    );

    const orders = [];
    for (const orderRow of ordersResult.rows) {
      const itemsResult = await pool.query(
        `SELECT productId, quantity, price FROM "Items" WHERE orderId = $1`,
        [orderRow.orderid]
      );
      orders.push(OrderMapper.toResponse(orderRow, itemsResult.rows));
    }

    res.json(orders);
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: 'Erro interno ao listar pedidos' });
  }
});

// PUT /order/:orderId - Atualizar pedido por ID
app.put('/order/:orderId', async (req, res) => {
  const client = await pool.connect();
  try {
    const { orderId } = req.params;
    const dbOrder = OrderMapper.toUpdate(req.body);
    const { value, creationDate, items } = dbOrder;

    const check = await client.query(`SELECT orderId FROM "Order" WHERE orderId = $1`, [orderId]);
    if (check.rows.length === 0) {
      return res.status(404).json({ error: 'Pedido não encontrado' });
    }

    await client.query('BEGIN');

    await client.query(
      `UPDATE "Order" SET value = $1, "creationDate" = $2 WHERE orderId = $3`,
      [value, creationDate, orderId]
    );

    await client.query(`DELETE FROM "Items" WHERE orderId = $1`, [orderId]);

    for (const item of items) {
      await client.query(
        `INSERT INTO "Items" (orderId, productId, quantity, price) VALUES ($1, $2, $3, $4)`,
        [orderId, item.productId, item.quantity, item.price]
      );
    }

    await client.query('COMMIT');
    res.json({ message: 'Pedido atualizado com sucesso' });
  } catch (err) {
    await client.query('ROLLBACK');
    console.error(err);
    res.status(500).json({ error: 'Erro interno ao atualizar pedido' });
  } finally {
    client.release();
  }
});

// DELETE /order/:orderId - Deletar pedido por ID
app.delete('/order/:orderId', async (req, res) => {
  const client = await pool.connect();
  try {
    const { orderId } = req.params;
    const result = await client.query(`DELETE FROM "Order" WHERE orderId = $1 RETURNING orderId`, [orderId]);
    if (result.rows.length === 0) {
      return res.status(404).json({ error: 'Pedido não encontrado' });
    }
    res.json({ message: 'Pedido deletado com sucesso' });
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: 'Erro interno ao deletar pedido' });
  } finally {
    client.release();
  }
});

const PORT = process.env.PORT || 3000;
app.listen(PORT, () => {
  console.log(`API rodando na porta ${PORT}`);
});