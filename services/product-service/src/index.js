require("dotenv").config();
const express = require("express");
const mongoose = require("mongoose");
const inventory = require("./inventory");
const productRoutes = require("./routes/product.routes");

const app = express();
app.use(express.json());

app.get("/ready", async (req, res) => {
  try {
    const hello = await mongoose.connection.db
      .admin()
      .command({ hello: 1 }, { maxTimeMS: 1200 });
    if (!hello.setName && hello.msg !== "isdbgrid")
      throw new Error("Transactions unavailable.");
    return res.json({ status: "ready" });
  } catch {
    return res.status(503).json({ status: "unavailable" });
  }
});

app.get("/health", (req, res) =>
  res.json({ status: "ok", service: "product-service" }),
);
app.put("/internal/inventory/:id", inventory.authorize, inventory.reserve);
app.delete("/internal/inventory/:id", inventory.authorize, inventory.release);
app.use("/", productRoutes);

app.use((error, req, res, next) => {
  if (res.headersSent) return next(error);
  if (error.type === "entity.parse.failed")
    return res.status(400).json({ error: "Invalid JSON body." });
  console.error(
    "Product service error",
    req.headers["x-request-id"],
    error.name,
  );
  return res.status(500).json({ error: "Product service request failed." });
});

const PORT = process.env.PORT || 4002;

mongoose
  .connect(process.env.MONGO_URL)
  .then(async () => {
    await inventory.Reservation.init();
    console.log("Connected to MongoDB");
    app.listen(PORT, process.env.BIND_HOST || "0.0.0.0", () =>
      console.log(`product-service listening on port ${PORT}`),
    );
  })
  .catch((err) => {
    console.error("MongoDB connection error:", err);
    process.exit(1);
  });
