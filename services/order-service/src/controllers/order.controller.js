const { placeReservedOrder } = require("../reserved-order");
const { createHash, randomUUID } = require("node:crypto");
const { normalizeOrderItems, CheckoutError } = require("../checkout");
const { findOrderByKey, findOrdersByUser } = require("../models/order.model");

// The Gateway already verified the JWT and attaches the real user id in
// this header — we trust it because only the Gateway can reach us directly
// inside the private network (or, once deployed, because it's the only
// caller that adds this header after checking the token).
function getUserId(req) {
  return req.headers["x-user-id"];
}

async function placeOrder(req, res) {
  try {
    const userId = getUserId(req);
    const { items, shippingAddressId } = req.body ?? {};

    if (!userId) {
      return res.status(401).json({ error: "Missing user identity." });
    }
    const key = req.get("Idempotency-Key");
    if (key && !/^[0-9a-f]{8}(?:-[0-9a-f]{4}){3}-[0-9a-f]{12}$/i.test(key)) {
      return res.status(400).json({ error: "Idempotency-Key must be a UUID." });
    }
    if (
      shippingAddressId !== undefined &&
      (typeof shippingAddressId !== "string" ||
        !/^[0-9a-f]{8}(?:-[0-9a-f]{4}){3}-[0-9a-f]{12}$/i.test(
          shippingAddressId,
        ))
    ) {
      return res.status(400).json({ error: "Invalid shipping address ID." });
    }
    const normalized = normalizeOrderItems(items);
    const addressId = shippingAddressId?.toLowerCase();
    const payload = addressId
      ? { items: normalized, shippingAddressId: addressId }
      : normalized;
    const signature = createHash("sha256")
      .update(JSON.stringify(payload))
      .digest("hex");
    if (key) {
      const previous = await findOrderByKey(userId, key);
      if (previous) return respondWithExistingOrder(res, previous, signature);
    }

    const result = await placeReservedOrder(
      userId,
      key || randomUUID(),
      signature,
      normalized,
      addressId,
    );
    return res.status(result.created ? 201 : 200).json(result.order);
  } catch (err) {
    if (err instanceof CheckoutError)
      return res.status(err.status).json({ error: err.message });
    console.error("Place order error:", err);
    res.status(500).json({ error: "Could not place order." });
  }
}

function respondWithExistingOrder(res, previous, signature) {
  const { request_hash, ...order } = previous;
  if (request_hash !== signature) {
    return res.status(409).json({
      error:
        "That checkout key was already used for a different cart or address.",
    });
  }
  return res.status(200).json(order);
}

async function listOrders(req, res) {
  try {
    const userId = getUserId(req);
    if (!userId)
      return res.status(401).json({ error: "Missing user identity." });
    if (req.params.userId !== userId) {
      return res
        .status(403)
        .json({ error: "You can only view your own orders." });
    }
    const orders = await findOrdersByUser(userId);
    res.json(orders);
  } catch (err) {
    console.error("List orders error:", err);
    res.status(500).json({ error: "Could not fetch orders." });
  }
}

module.exports = { placeOrder, listOrders };
