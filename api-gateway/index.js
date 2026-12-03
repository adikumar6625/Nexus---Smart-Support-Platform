const { randomUUID } = require("node:crypto");
require("dotenv").config();
const express = require("express");
const cors = require("cors");
const { createProxyMiddleware } = require("http-proxy-middleware");
const authenticate = require("./middleware/authenticate");

const rateLimit = require("./middleware/rate-limit");

const app = express();
const upstreams = Object.fromEntries(
  ["AUTH", "PRODUCT", "ORDER", "AI_CHAT"].map((name) => {
    const hostport = process.env[name + "_SERVICE_HOSTPORT"];
    const url =
      process.env[name + "_SERVICE_URL"] || (hostport && "http://" + hostport);
    if (!url) throw new Error("Missing upstream configuration for " + name);
    return [name, url];
  }),
);
const authLimit = rateLimit({ maximum: 20, windowMs: 60_000 });
const chatLimit = rateLimit({ maximum: 15, windowMs: 60_000 });
// In production, set FRONTEND_URL to your deployed frontend's exact URL
// to allow browser requests from that origin.
app.use(
  cors({
    origin: process.env.FRONTEND_URL || "http://localhost:5173",
    credentials: true,
  }),
);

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

app.use(
  [
    "/products/internal",
    ...["/auth", "/products", "/orders", "/chat"].flatMap((prefix) => [
      prefix + "/health",
      prefix + "/ready",
    ]),
  ],
  (req, res) => {
    res.status(404).json({ error: "Route not found." });
  },
);

app.get("/health", (req, res) =>
  res.json({ status: "ok", service: "api-gateway" }),
);

app.get("/ready", async (req, res) => {
  const checks = await Promise.allSettled(
    Object.values(upstreams).map(async (target) => {
      const response = await fetch(new URL("/ready", target), {
        signal: AbortSignal.timeout(1800),
      });
      await response.body?.cancel();
      if (!response.ok) throw new Error("Upstream is unready.");
    }),
  );
  const ready = checks.every((check) => check.status === "fulfilled");
  res.set("Cache-Control", "no-store");
  return res
    .status(ready ? 200 : 503)
    .json({ status: ready ? "ready" : "unavailable" });
});

function proxy(target, prefix) {
  return createProxyMiddleware({
    target,
    changeOrigin: true,
    proxyTimeout: 15000,
    pathRewrite: {
      ["^" + (process.env.STOREFRONT_DIRECTORY ? "(?:/api)?" : "") + prefix]:
        "",
    },
    onError(error, req, res) {
      console.error("Upstream error", req.headers["x-request-id"], error.code);
      if (res.headersSent) return res.destroy();
      res.writeHead(502, { "Content-Type": "application/json" });
      res.end(
        JSON.stringify({ error: "The service is temporarily unavailable." }),
      );
    },
  });
}

// --- Auth Service: public, no token required to signup/login ---
app.use(["/auth/profile", "/auth/admin"], authenticate);

app.use(
  "/auth",
  (req, res, next) => {
    const origin = req.get("Origin");
    if (
      origin &&
      origin !== (process.env.FRONTEND_URL || "http://localhost:5173")
    ) {
      return res.status(403).json({ error: "Origin is not allowed." });
    }
    next();
  },
  authLimit,
  proxy(upstreams.AUTH, "/auth"),
);

// --- Product Service: public catalog, administrator management ---
app.use("/products/admin", authenticate);
app.use(
  "/products",
  (req, res, next) => {
    if (req.method === "GET" || req.method === "HEAD") return next();
    authenticate(req, res, () => {
      if (req.user.role !== "admin")
        return res
          .status(403)
          .json({ error: "Administrator access required." });
      next();
    });
  },
  proxy(upstreams.PRODUCT, "/products"),
);

// --- Order Service: requires a valid JWT ---
app.use("/orders", authenticate, proxy(upstreams.ORDER, "/orders"));

// --- AI Chat Service: requires a valid JWT ---
app.use("/chat", authenticate, chatLimit, proxy(upstreams.AI_CHAT, "/chat"));

app.use((req, res) => res.status(404).json({ error: "Route not found." }));

const PORT = process.env.PORT || 3000;
const storefront = process.env.STOREFRONT_DIRECTORY;
let server = app;
if (storefront) {
  const { join } = require("node:path");
  server = express();
  server.use("/api", app);
  server.use(express.static(storefront));
  server.get("*", (req, res) => {
    if (!req.accepts("html") || req.path.startsWith("/assets/"))
      return res.sendStatus(404);
    return res.sendFile(join(storefront, "index.html"));
  });
}

server.listen(PORT, () => console.log(`API Gateway listening on port ${PORT}`));
