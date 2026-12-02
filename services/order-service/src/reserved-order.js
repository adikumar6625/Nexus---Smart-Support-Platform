const pool = require("./config/db");
const { CheckoutError } = require("./checkout");

async function saveAttempt(userId, key, signature, items, addressId) {
  const {
    rows: [created],
  } = await pool.query(
    `INSERT INTO checkout_attempts (user_id, idempotency_key, request_hash, items, shipping_address)
     SELECT $1, $2, $3, $4, a.address
     FROM (SELECT 1) AS input
     LEFT JOIN shipping_addresses a ON a.id = $5 AND a.user_id = $1
     WHERE $5::uuid IS NULL OR a.id IS NOT NULL
     ON CONFLICT (user_id, idempotency_key) DO NOTHING
     RETURNING id, request_hash`,
    [userId, key, signature, JSON.stringify(items), addressId],
  );
  if (created) return created;

  const {
    rows: [existing],
  } = await pool.query(
    "SELECT id, request_hash FROM checkout_attempts WHERE user_id = $1 AND idempotency_key = $2",
    [userId, key],
  );
  if (!existing) throw new CheckoutError(404, "Shipping address not found.");
  return existing;
}

async function reserve(id, items) {
  const base = process.env.PRODUCT_SERVICE_URL;
  const secret = process.env.INVENTORY_SERVICE_KEY;
  if (!base || !secret)
    throw new Error("Inventory integration is not configured.");
  const response = await fetch(new URL("/internal/inventory/" + id, base), {
    method: "PUT",
    headers: { "Content-Type": "application/json", "X-Inventory-Key": secret },
    body: JSON.stringify({ items }),
    signal: AbortSignal.timeout(5000),
  });
  if (response.status === 409) return null;
  if (!response.ok)
    throw new Error("Inventory service returned " + response.status);
  return (await response.json()).items;
}

async function completeAttempt(id) {
  const client = await pool.connect();
  try {
    await client.query("BEGIN");
    await client.query("SET LOCAL lock_timeout = '7s'");
    const {
      rows: [attempt],
    } = await client.query(
      "SELECT * FROM checkout_attempts WHERE id = $1 FOR UPDATE",
      [id],
    );
    if (attempt.status !== "pending") {
      await client.query("COMMIT");
      if (attempt.status === "rejected") return { conflict: true };
      const {
        rows: [order],
      } = await client.query(
        "SELECT id, user_id, items, status, created_at, shipping_address FROM orders WHERE id = $1",
        [id],
      );
      return { order, created: false };
    }

    const items = await reserve(id, attempt.items);
    if (!items) {
      await client.query(
        "UPDATE checkout_attempts SET status = 'rejected' WHERE id = $1",
        [id],
      );
      await client.query("COMMIT");
      return { conflict: true };
    }
    const {
      rows: [order],
    } = await client.query(
      `INSERT INTO orders (id, user_id, items, status, idempotency_key, request_hash, shipping_address)
       VALUES ($1, $2, $3, 'pending', $4, $5, $6)
       RETURNING id, user_id, items, status, created_at, shipping_address`,
      [
        id,
        attempt.user_id,
        JSON.stringify(items),
        attempt.idempotency_key,
        attempt.request_hash,
        attempt.shipping_address,
      ],
    );
    await client.query(
      "UPDATE checkout_attempts SET status = 'completed' WHERE id = $1",
      [id],
    );
    await client.query("COMMIT");
    return { order, created: true };
  } catch (error) {
    await client.query("ROLLBACK").catch(() => {});
    throw error;
  } finally {
    client.release();
  }
}

async function placeReservedOrder(userId, key, signature, items, addressId) {
  const attempt = await saveAttempt(userId, key, signature, items, addressId);
  if (attempt.request_hash !== signature) {
    throw new CheckoutError(
      409,
      "That checkout key was already used for a different cart or address.",
    );
  }
  let result;
  try {
    result = await completeAttempt(attempt.id);
  } catch (error) {
    console.warn("Checkout will be retried", attempt.id, error.name);
    throw new CheckoutError(
      503,
      "Checkout is still being processed. Retry using the same checkout key.",
    );
  }
  if (result.conflict)
    throw new CheckoutError(
      409,
      "One or more items are unavailable in the requested quantity.",
    );
  return result;
}

function startCheckoutRecovery() {
  const timer = setTimeout(async () => {
    try {
      const { rows } = await pool.query(
        `UPDATE checkout_attempts SET retry_after = NOW() + INTERVAL '30 seconds'
         WHERE id IN (
           SELECT id FROM checkout_attempts WHERE status = 'pending' AND retry_after <= NOW()
           ORDER BY retry_after LIMIT 5 FOR UPDATE SKIP LOCKED
         ) RETURNING id`,
      );
      await Promise.allSettled(rows.map(({ id }) => completeAttempt(id)));
    } catch (error) {
      console.warn("Checkout recovery unavailable", error.name);
    } finally {
      startCheckoutRecovery();
    }
  }, 5000);
  timer.unref();
}

module.exports = { placeReservedOrder, startCheckoutRecovery };
