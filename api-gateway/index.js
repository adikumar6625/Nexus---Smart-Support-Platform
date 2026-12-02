const { randomUUID } = require("node:crypto");
require("dotenv").config();
const express = require("express");
const cors = require("cors");
const { createProxyMiddleware } = require("http-proxy-middleware");
const authenticate = require("./middleware/authenticate");

const rateLimit = require("./middleware/rate-limit");

const app = express();
const authLimit = rateLimit({ maximum: 20, windowMs: 60_000 });
const chatLimit = rateLimit({ maximum: 15, windowMs: 60_000 });
// In production, set FRONTEND_URL to your deployed frontend's exact URL
// to allow browser requests from that origin.
app.use(cors({ origin: process.env.FRONTEND_URL || "http://localhost:5173", credentials: true }));

// NOTE: don't use express.json() here globally — body parsing before
// proxying can break http-proxy-middleware's request streaming. Each
// downstream service parses its own JSON body.

app.use((req, res, next) => {
  const requestId = randomUUID();
  req.headers["x-request-id"] = requestId;
  res.setHeader("x-request-id", requestId);
  res.setHeader("x-content-type-options", "nosniff");
  next();
});

app.use(["/auth/health", "/products/health", "/products/internal", "/orders/health", "/chat/health"], (req, res) => {
  res.status(404).json({ error: "Route not found." });
});

app.get("/health", (req, res) => res.json({ status: "ok", service: "api-gateway" }));

function proxy(target, prefix) {
  return createProxyMiddleware({
    target,
    changeOrigin: true,
    proxyTimeout: 15000,
    pathRewrite: { ["^" + prefix]: "" },
    onError(error, req, res) {
      console.error("Upstream error", req.headers["x-request-id"], error.code);
      if (res.headersSent) return res.destroy();
      res.writeHead(502, { "Content-Type": "application/json" });
      res.end(JSON.stringify({ error: "The service is temporarily unavailable." }));
    },
  });
}

// --- Auth Service: public, no token required to signup/login ---
app.use("/auth/profile", authenticate);

app.use(
  "/auth",
  (req, res, next) => {
    const origin = req.get("Origin");
    if (origin && origin !== (process.env.FRONTEND_URL || "http://localhost:5173")) {
      return res.status(403).json({ error: "Origin is not allowed." });
    }
    next();
  },
  authLimit,
  proxy(process.env.AUTH_SERVICE_URL, "/auth")
);

// --- Product Service: public reads, administrator writes ---
app.use(
  "/products",
  (req, res, next) => {
    if (req.method === "GET" || req.method === "HEAD") return next();
    authenticate(req, res, () => {
      if (req.user.role !== "admin") return res.status(403).json({ error: "Administrator access required." });
      next();
    });
  },
  proxy(process.env.PRODUCT_SERVICE_URL, "/products")
);

// --- Order Service: requires a valid JWT ---
app.use(
  "/orders",
  authenticate,
  proxy(process.env.ORDER_SERVICE_URL, "/orders")
);

// --- AI Chat Service: requires a valid JWT ---
app.use(
  "/chat",
  authenticate,
  chatLimit,
  proxy(process.env.AI_CHAT_SERVICE_URL, "/chat")
);

app.use((req, res) => res.status(404).json({ error: "Route not found." }));

const PORT = process.env.PORT || 3000;
app.listen(PORT, () => console.log(`API Gateway listening on port ${PORT}`));
