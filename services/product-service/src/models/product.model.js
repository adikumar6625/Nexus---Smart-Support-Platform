const mongoose = require("mongoose");

const productSchema = new mongoose.Schema(
  {
    name: { type: String, required: true, trim: true, maxlength: 120 },
    description: { type: String, default: "" },
    price: { type: Number, required: true, min: 0 },
    category: { type: String, default: "general" },
    stock: {
      type: Number,
      default: null,
      min: 0,
      validate: (value) => value === null || Number.isSafeInteger(value),
    },
    imageUrl: { type: String, default: "", maxlength: 2048 },
  },
  { timestamps: true },
);

productSchema.index({ category: 1, createdAt: -1, _id: -1 });

module.exports = mongoose.model("Product", productSchema);
