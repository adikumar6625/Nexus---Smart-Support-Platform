require("dotenv").config();
const express = require("express");
const authRoutes = require("./routes/auth.routes");

const pool = require("./config/db");

const app = express();
app.get("/ready", async (req, res) => {
  try {
    await pool.query({
      text: "SELECT u.role, s.token_hash FROM users u CROSS JOIN refresh_sessions s LIMIT 0",
      query_timeout: 1200,
    });
    return res.json({ status: "ready" });
  } catch {
    return res.status(503).json({ status: "unavailable" });
  }
});
app.use(express.json());

app.get("/health", (req, res) =>
  res.json({ status: "ok", service: "auth-service" }),
);

app.use("/", authRoutes); // Gateway strips the /auth prefix before forwarding

app.use((err, req, res, next) => {
  console.error(err);
  res.status(500).json({ error: "Internal server error." });
});

const PORT = process.env.PORT || 4001;
app.listen(PORT, process.env.BIND_HOST || "0.0.0.0", () =>
  console.log(`Auth Service listening on port ${PORT}`),
);
