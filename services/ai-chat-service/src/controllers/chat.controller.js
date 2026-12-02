const { GoogleGenerativeAI } = require("@google/generative-ai");

const latestOrderPrompt = /^\s*(?:where is|track|what is the status of|show me) (?:my|the) (?:latest |last |most recent )?order[?.!]?\s*$/i;

async function latestOrder(userId) {
  const response = await fetch(new URL(encodeURIComponent(userId), process.env.ORDER_SERVICE_URL + "/"), {
    headers: { "x-user-id": userId },
    signal: AbortSignal.timeout(3000),
  });
  if (!response.ok) throw new Error("Order lookup failed.");
  const orders = await response.json();
  return orders[0];
}

async function sendMessage(req, res) {
  const { message } = req.body ?? {};
  const userId = req.headers["x-user-id"];
  if (typeof userId !== "string" || !/^[a-f0-9-]{36}$/i.test(userId)) {
    return res.status(401).json({ error: "Missing user identity." });
  }
  if (typeof message !== "string" || !message.trim() || message.length > 2000) {
    return res.status(400).json({ error: "Write a message between 1 and 2,000 characters." });
  }

  try {
    if (latestOrderPrompt.test(message)) {
      const order = await latestOrder(userId);
      const reply = order
        ? `Your latest order (${order.id}) is ${order.status}.`
        : "You haven't placed any orders yet.";
      return res.json({ reply });
    }
    const { GEMINI_API_KEY, GEMINI_MODEL } = process.env;
    if (!GEMINI_API_KEY || !GEMINI_MODEL) {
      return res.status(503).json({ error: "AI chat is unavailable. You can still ask: Where is my order?" });
    }
    const model = new GoogleGenerativeAI(GEMINI_API_KEY).getGenerativeModel({
      model: GEMINI_MODEL,
      systemInstruction: "You are a concise shopping assistant. You have no access to store records. Never invent order status, inventory, prices, or store policies. Direct order-status questions to the prompt 'Where is my order?'",
    });
    const result = await model.generateContent(message, { timeout: 10000 });
    return res.json({ reply: result.response.text() });
  } catch (error) {
    console.error("Support request failed", req.headers["x-request-id"], error.name);
    return res.status(503).json({ error: "Support is temporarily unavailable. Try again shortly." });
  }
}

module.exports = { sendMessage };
