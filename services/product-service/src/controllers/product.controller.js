const Product = require("../models/product.model");

async function listProducts(req, res) {
  try {
    const products = await Product.find().sort({ createdAt: -1 });
    res.json(products);
  } catch (err) {
    console.error("List products error:", err);
    res.status(500).json({ error: "Could not fetch products." });
  }
}

async function getProduct(req, res) {
  try {
    if (!/^[a-f0-9]{24}$/i.test(req.params.id)) {
      return res.status(400).json({ error: "Invalid product ID." });
    }
    const product = await Product.findById(req.params.id);
    if (!product) return res.status(404).json({ error: "Product not found." });
    res.json(product);
  } catch (err) {
    console.error("Get product error:", err);
    res.status(500).json({ error: "Could not fetch product." });
  }
}

async function createProduct(req, res) {
  try {
    const { name, description, price, category } = req.body;
    if (typeof name !== "string" || !name.trim() || name.length > 120
      || !Number.isFinite(price) || price < 0
      || (description !== undefined && (typeof description !== "string" || description.length > 2000))
      || (category !== undefined && (typeof category !== "string" || category.length > 80))) {
      return res.status(400).json({ error: "Provide a valid name, price, description and category." });
    }
    const product = await Product.create({ name, description, price, category });
    res.status(201).json(product);
  } catch (err) {
    console.error("Create product error:", err);
    res.status(500).json({ error: "Could not create product." });
  }
}

module.exports = { listProducts, getProduct, createProduct };