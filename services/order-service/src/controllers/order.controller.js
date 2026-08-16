const { createOrder, findOrdersByUser } = require("../models/order.model");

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
    const { items } = req.body;

    if (!userId) {
      return res.status(401).json({ error: "Missing user identity." });
    }
    if (!Array.isArray(items) || items.length === 0) {
      return res.status(400).json({ error: "items must be a non-empty array." });
    }

    const order = await createOrder(userId, items);
    res.status(201).json(order);
  } catch (err) {
    console.error("Place order error:", err);
    res.status(500).json({ error: "Could not place order." });
  }
}

async function listOrders(req, res) {
  try {
    const { userId } = req.params;
    const orders = await findOrdersByUser(userId);
    res.json(orders);
  } catch (err) {
    console.error("List orders error:", err);
    res.status(500).json({ error: "Could not fetch orders." });
  }
}

module.exports = { placeOrder, listOrders };
