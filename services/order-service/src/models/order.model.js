const pool = require("../config/db");

async function findOrderByKey(userId, key) {
  const result = await pool.query(
    `SELECT id, user_id, items, status, created_at, shipping_address, request_hash
     FROM orders WHERE user_id = $1 AND idempotency_key = $2`,
    [userId, key],
  );
  return result.rows[0];
}

async function findOrdersByUser(userId) {
  const result = await pool.query(
    `SELECT id, user_id, items, status, created_at
     FROM orders
     WHERE user_id = $1
     ORDER BY created_at DESC`,
    [userId],
  );
  return result.rows;
}

module.exports = { findOrderByKey, findOrdersByUser };
