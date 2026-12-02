require("dotenv").config();
const express = require("express");
const { startCheckoutRecovery } = require("./reserved-order");
const { startCancellationRecovery } = require("./order-lifecycle");
const orderRoutes = require("./routes/order.routes");

const app = express();
app.use(express.json());

app.get("/health", (req, res) => res.json({ status: "ok", service: "order-service" }));

app.use("/", orderRoutes); // Gateway strips the /orders prefix before forwarding

app.use((err, req, res, next) => {
  console.error(err);
  res.status(500).json({ error: "Internal server error." });
});

startCheckoutRecovery();
startCancellationRecovery();

const PORT = process.env.PORT || 4003;
app.listen(PORT, () => console.log(`order-service listening on port ${PORT}`));
