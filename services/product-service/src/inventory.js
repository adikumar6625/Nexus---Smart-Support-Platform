const mongoose = require("mongoose");
const { timingSafeEqual } = require("node:crypto");
const Product = require("./models/product.model");

const Reservation = mongoose.model(
  "InventoryReservation",
  new mongoose.Schema(
    {
      _id: String,
      items: { type: [mongoose.Schema.Types.Mixed], required: true },
      tracked: { type: [String], default: [] },
      releasedAt: { type: Date, default: null },
    },
    { versionKey: false, timestamps: true },
  ),
);

class OutOfStock extends Error {}
const transactionOptions = {
  readPreference: "primary",
  writeConcern: { w: "majority" },
};

function authorize(req, res, next) {
  const supplied = Buffer.from(req.get("X-Inventory-Key") || "");
  const expected = Buffer.from(process.env.INVENTORY_SERVICE_KEY || "");
  if (
    !expected.length ||
    supplied.length !== expected.length ||
    !timingSafeEqual(supplied, expected)
  ) {
    return res.status(404).json({ error: "Route not found." });
  }
  return next();
}

async function reserve(req, res, next) {
  const id = req.params.id;
  const { items } = req.body ?? {};
  if (
    !/^[a-f0-9-]{36}$/i.test(id) ||
    !Array.isArray(items) ||
    items.length < 1 ||
    items.length > 30 ||
    items.some(
      (item) =>
        !item ||
        typeof item.productId !== "string" ||
        !/^[a-f0-9]{24}$/.test(item.productId) ||
        !Number.isInteger(item.quantity) ||
        item.quantity < 1 ||
        item.quantity > 99,
    ) ||
    new Set(items.map((item) => item.productId)).size !== items.length
  ) {
    return res.status(400).json({ error: "Invalid inventory reservation." });
  }

  try {
    const priced = await mongoose.connection.transaction(async (session) => {
      const existing = await Reservation.findById(id).session(session).lean();
      if (existing) return existing.items;

      const snapshots = [];
      const tracked = [];
      for (const { productId, quantity } of items) {
        const product = await Product.findById(productId)
          .session(session)
          .lean();
        if (!product || (product.stock != null && product.stock < quantity)) {
          throw new OutOfStock(
            "One or more items are unavailable in the requested quantity.",
          );
        }
        if (product.stock != null) {
          const update = await Product.updateOne(
            { _id: productId, stock: { $gte: quantity } },
            { $inc: { stock: -quantity } },
            { session },
          );
          if (!update.modifiedCount)
            throw new OutOfStock(
              "One or more items are unavailable in the requested quantity.",
            );
          tracked.push(productId);
        }
        snapshots.push({
          productId,
          quantity,
          name: product.name,
          price: product.price,
        });
      }
      await Reservation.create([{ _id: id, items: snapshots, tracked }], {
        session,
      });
      return snapshots;
    }, transactionOptions);
    return res.json({ items: priced });
  } catch (error) {
    if (error instanceof OutOfStock)
      return res.status(409).json({ error: error.message });
    return next(error);
  }
}

async function release(req, res, next) {
  const id = req.params.id;
  if (!/^[a-f0-9-]{36}$/i.test(id))
    return res.status(400).json({ error: "Invalid inventory reservation." });
  try {
    await mongoose.connection.transaction(async (session) => {
      const reservation = await Reservation.findById(id)
        .session(session)
        .lean();
      if (!reservation || reservation.releasedAt) return;

      const tracked = new Set(reservation.tracked ?? []);
      for (const { productId, quantity } of reservation.items) {
        if (tracked.has(productId)) {
          await Product.updateOne(
            { _id: productId, stock: { $type: "number" } },
            { $inc: { stock: quantity } },
            { session },
          );
        }
      }
      await Reservation.updateOne(
        { _id: id },
        { $set: { releasedAt: new Date() } },
        { session },
      );
    }, transactionOptions);
    return res.status(204).end();
  } catch (error) {
    return next(error);
  }
}

module.exports = { authorize, reserve, release, Reservation };
