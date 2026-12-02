const pool = require("../config/db");

async function createOrder(userId, items, key, signature) {
  const result = await pool.query(
    `INSERT INTO orders (user_id, items, status, idempotency_key, request_hash)
     VALUES ($1, $2, 'pending', $3, $4)
     ON CONFLICT (user_id, idempotency_key) DO NOTHING
     RETURNING id, user_id, items, status, created_at`,
    [userId, JSON.stringify(items), key, signature]
  );
  return result.rows[0];
}

async function findOrderByKey(userId, key) {
  const result = await pool.query(
    `SELECT id, user_id, items, status, created_at, request_hash
     FROM orders WHERE user_id = $1 AND idempotency_key = $2`,
    [userId, key]
  );
  return result.rows[0];
}

async function findOrdersByUser(userId) {
  const result = await pool.query(
    `SELECT id, user_id, items, status, created_at
     FROM orders
     WHERE user_id = $1
     ORDER BY created_at DESC`,
    [userId]
  );
  return result.rows;
}

module.exports = { createOrder, findOrderByKey, findOrdersByUser };
