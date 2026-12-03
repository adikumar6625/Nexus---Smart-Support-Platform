require("dotenv").config();
if (!process.env.PRODUCT_SERVICE_URL && process.env.PRODUCT_SERVICE_HOSTPORT) {
  process.env.PRODUCT_SERVICE_URL =
    "http://" + process.env.PRODUCT_SERVICE_HOSTPORT;
}
const express = require("express");
const { startCheckoutRecovery } = require("./reserved-order");
const { startCancellationRecovery } = require("./order-lifecycle");
const orderRoutes = require("./routes/order.routes");

const pool = require("./config/db");

const app = express();
app.get("/ready", async (req, res) => {
  try {
    await pool.query({
      text: "SELECT o.shipping_address, a.retry_after, e.status, sa.address FROM orders o CROSS JOIN checkout_attempts a CROSS JOIN order_status_events e CROSS JOIN shipping_addresses sa LIMIT 0",
      query_timeout: 1200,
    });
    return res.json({ status: "ready" });
  } catch {
    return res.status(503).json({ status: "unavailable" });
  }
});
app.use(express.json());

app.get("/health", (req, res) =>
  res.json({ status: "ok", service: "order-service" }),
);

app.use("/", orderRoutes); // Gateway strips the /orders prefix before forwarding

app.use((err, req, res, next) => {
  console.error(err);
  res.status(500).json({ error: "Internal server error." });
});

startCheckoutRecovery();
startCancellationRecovery();

const PORT = process.env.PORT || 4003;
app.listen(PORT, process.env.BIND_HOST || "0.0.0.0", () =>
  console.log(`order-service listening on port ${PORT}`),
);
