const { spawn, execFileSync } = require("node:child_process");
const { resolve } = require("node:path");

const {
  DATABASE_URL,
  MONGO_URL,
  GEMINI_API_KEY,
  GEMINI_MODEL,
  JWT_SECRET,
  INVENTORY_SERVICE_KEY,
  ...base
} = process.env;
if (!DATABASE_URL || !MONGO_URL || !JWT_SECRET || !INVENTORY_SERVICE_KEY) {
  console.error(
    "DATABASE_URL, MONGO_URL, JWT_SECRET and INVENTORY_SERVICE_KEY are required.",
  );
  process.exit(1);
}

const origin = base.FRONTEND_URL || base.RENDER_EXTERNAL_URL;
if (!origin) {
  console.error("Set FRONTEND_URL when running this image outside Render.");
  process.exit(1);
}

const products = "http://127.0.0.1:4002";
const orders = "http://127.0.0.1:4003";
const privateEnv = {
  BIND_HOST: "127.0.0.1",
  NODE_OPTIONS: "--max-old-space-size=64",
};
const auth = "services/auth-service";
execFileSync(process.execPath, ["src/config/migrate.js"], {
  cwd: auth,
  env: { ...base, DATABASE_URL },
  stdio: "inherit",
});

const children = [
  [
    auth,
    {
      ...privateEnv,
      PORT: "4001",
      DATABASE_URL,
      JWT_SECRET,
      SESSION_COOKIE_PATH: "/api/auth",
      SESSION_COOKIE_SECURE: String(new URL(origin).protocol === "https:"),
    },
  ],
  [
    "services/product-service",
    { ...privateEnv, PORT: "4002", MONGO_URL, INVENTORY_SERVICE_KEY },
  ],
  [
    "services/order-service",
    {
      ...privateEnv,
      PORT: "4003",
      DATABASE_URL,
      INVENTORY_SERVICE_KEY,
      PRODUCT_SERVICE_URL: products,
    },
  ],
  [
    "services/ai-chat-service",
    {
      ...privateEnv,
      PORT: "4004",
      DATABASE_URL,
      PRODUCT_SERVICE_URL: products,
      ORDER_SERVICE_URL: orders,
      ...(GEMINI_API_KEY ? { GEMINI_API_KEY } : {}),
      ...(GEMINI_MODEL ? { GEMINI_MODEL } : {}),
    },
  ],
  [
    "api-gateway",
    {
      JWT_SECRET,
      FRONTEND_URL: origin,
      PORT: base.PORT || "3000",
      NODE_OPTIONS: "--max-old-space-size=64",
      STOREFRONT_DIRECTORY: resolve("public"),
      AUTH_SERVICE_URL: "http://127.0.0.1:4001",
      PRODUCT_SERVICE_URL: products,
      ORDER_SERVICE_URL: orders,
      AI_CHAT_SERVICE_URL: "http://127.0.0.1:4004",
    },
  ],
].map(([cwd, overrides]) =>
  spawn(
    process.execPath,
    [cwd === "api-gateway" ? "index.js" : "src/index.js"],
    {
      cwd,
      env: { ...base, ...overrides },
      stdio: "inherit",
    },
  ),
);

let stopping = false;
function stop(code) {
  if (stopping) return;
  stopping = true;
  process.exitCode = code;
  for (const child of children)
    if (child.exitCode === null) child.kill("SIGTERM");
  setTimeout(() => {
    for (const child of children)
      if (child.exitCode === null) child.kill("SIGKILL");
  }, 3000).unref();
}
for (const child of children) {
  child.on("error", () => stop(1));
  child.on("exit", () => stop(1));
}
process.on("SIGTERM", () => stop(0));
process.on("SIGINT", () => stop(0));
