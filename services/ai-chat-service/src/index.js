require("dotenv").config();
if (!process.env.PRODUCT_SERVICE_URL && process.env.PRODUCT_SERVICE_HOSTPORT) {
  process.env.PRODUCT_SERVICE_URL =
    "http://" + process.env.PRODUCT_SERVICE_HOSTPORT;
}
if (!process.env.ORDER_SERVICE_URL && process.env.ORDER_SERVICE_HOSTPORT) {
  process.env.ORDER_SERVICE_URL =
    "http://" + process.env.ORDER_SERVICE_HOSTPORT;
}
const express = require("express");
const chatRoutes = require("./routes/chat.routes");

const pool = require("./conversations").pool;

const app = express();
app.get("/ready", async (req, res) => {
  try {
    await pool.query({
      text: "SELECT version, messages FROM chat_conversations LIMIT 0",
      query_timeout: 1200,
    });
    return res.json({ status: "ready" });
  } catch {
    return res.status(503).json({ status: "unavailable" });
  }
});
app.use(express.json());

app.get("/health", (req, res) =>
  res.json({ status: "ok", service: "ai-chat-service" }),
);
app.use("/", chatRoutes);

app.use((error, req, res, next) => {
  if (res.headersSent) return next(error);
  if (error.type === "entity.parse.failed")
    return res.status(400).json({ error: "Invalid JSON body." });
  console.error(
    "Support database request failed",
    req.headers["x-request-id"],
    error.name,
  );
  return res
    .status(503)
    .json({ error: "Support history is temporarily unavailable." });
});

const PORT = process.env.PORT || 4004;
app.listen(PORT, process.env.BIND_HOST || "0.0.0.0", () =>
  console.log(`ai-chat-service listening on port ${PORT}`),
);
