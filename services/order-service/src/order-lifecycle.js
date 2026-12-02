const pool = require("./config/db");

const progressions = {
  processing: "pending",
  shipped: "processing",
  delivered: "shipped",
};
const uuid = /^[0-9a-f]{8}(?:-[0-9a-f]{4}){3}-[0-9a-f]{12}$/i;

function actor(req) {
  return {
    userId: req.headers["x-user-id"],
    admin: req.headers["x-user-role"] === "admin",
  };
}

async function getOrder(id, { userId, admin }) {
  const { rows } = await pool.query(
    `SELECT o.id, o.user_id, o.items, o.status, o.created_at, o.shipping_address,
       jsonb_build_array(jsonb_build_object('status', 'pending', 'created_at', o.created_at))
       || COALESCE((SELECT jsonb_agg(jsonb_build_object('status', e.status, 'created_at', e.created_at)
                   ORDER BY e.id) FROM order_status_events e WHERE e.order_id = o.id), '[]'::jsonb) AS history
     FROM orders o WHERE o.id = $1 AND ($2::boolean OR o.user_id = $3)`,
    [id, admin, userId],
  );
  return rows[0];
}

async function details(req, res, next) {
  const caller = actor(req);
  const id = req.params.id;
  if (!caller.userId)
    return res.status(401).json({ error: "Missing user identity." });
  if (!uuid.test(id))
    return res.status(400).json({ error: "Invalid order ID." });
  try {
    const order = await getOrder(id, caller);
    return order
      ? res.json(order)
      : res.status(404).json({ error: "Order not found." });
  } catch (error) {
    return next(error);
  }
}

async function listAdminOrders(req, res, next) {
  if (!actor(req).admin)
    return res.status(403).json({ error: "Administrator access required." });
  try {
    const result = await pool.query(
      "SELECT id, user_id, status, created_at FROM orders ORDER BY created_at DESC, id DESC LIMIT 100",
    );
    return res.json(result.rows);
  } catch (error) {
    return next(error);
  }
}

async function transition(id, status, previous, userId = null) {
  const result = await pool.query(
    `WITH changed AS (
       UPDATE orders SET status = $2 WHERE id = $1 AND status = $3 AND ($4::uuid IS NULL OR user_id = $4)
       RETURNING id
     )
     INSERT INTO order_status_events (order_id, status)
     SELECT id, $2 FROM changed RETURNING order_id`,
    [id, status, previous, userId],
  );
  return result.rowCount > 0;
}

async function advance(req, res, next) {
  const caller = actor(req);
  const id = req.params.id;
  const { status } = req.body ?? {};
  if (!caller.admin)
    return res.status(403).json({ error: "Administrator access required." });
  if (
    !uuid.test(id) ||
    typeof status !== "string" ||
    !Object.hasOwn(progressions, status)
  ) {
    return res
      .status(400)
      .json({ error: "Provide a valid order ID and status." });
  }
  try {
    const changed = await transition(id, status, progressions[status]);
    const order = await getOrder(id, caller);
    if (!order) return res.status(404).json({ error: "Order not found." });
    if (!changed && order.status !== status)
      return res
        .status(409)
        .json({ error: "That status transition is unavailable." });
    return res.json(order);
  } catch (error) {
    return next(error);
  }
}

async function finishCancellation(id) {
  const response = await fetch(
    new URL("/internal/inventory/" + id, process.env.PRODUCT_SERVICE_URL),
    {
      method: "DELETE",
      headers: { "X-Inventory-Key": process.env.INVENTORY_SERVICE_KEY },
      signal: AbortSignal.timeout(5000),
    },
  );
  if (!response.ok)
    throw new Error("Inventory release returned " + response.status);
  await transition(id, "cancelled", "cancelling");
}

async function cancel(req, res, next) {
  const caller = actor(req);
  const id = req.params.id;
  if (!caller.userId)
    return res.status(401).json({ error: "Missing user identity." });
  if (!uuid.test(id))
    return res.status(400).json({ error: "Invalid order ID." });
  try {
    const order = await getOrder(id, caller);
    if (!order) return res.status(404).json({ error: "Order not found." });
    if (order.status === "cancelled") return res.json(order);
    const changed = await transition(
      id,
      "cancelling",
      "pending",
      caller.admin ? null : caller.userId,
    );
    const updated = await getOrder(id, caller);
    if (!changed && updated.status !== "cancelling") {
      if (updated.status === "cancelled") return res.json(updated);
      return res
        .status(409)
        .json({ error: "Only pending orders can be cancelled." });
    }
    try {
      await finishCancellation(id);
    } catch (error) {
      console.warn("Order cancellation will be retried", id, error.name);
      return res.status(202).json(updated);
    }
    return res.json(await getOrder(id, caller));
  } catch (error) {
    return next(error);
  }
}

function startCancellationRecovery() {
  const timer = setTimeout(async () => {
    try {
      const { rows } = await pool.query(
        `UPDATE orders SET cancellation_retry_after = NOW() + INTERVAL '30 seconds'
         WHERE id IN (
           SELECT id FROM orders WHERE status = 'cancelling'
           AND (cancellation_retry_after IS NULL OR cancellation_retry_after <= NOW())
           ORDER BY cancellation_retry_after NULLS FIRST, id LIMIT 5 FOR UPDATE SKIP LOCKED
         ) RETURNING id`,
      );
      await Promise.allSettled(rows.map(({ id }) => finishCancellation(id)));
    } catch (error) {
      console.warn("Cancellation recovery unavailable", error.name);
    } finally {
      startCancellationRecovery();
    }
  }, 5000);
  timer.unref();
}

module.exports = {
  details,
  listAdminOrders,
  advance,
  cancel,
  startCancellationRecovery,
};
