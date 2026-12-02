const Product = require("../models/product.model");

const sorts = {
  newest: { createdAt: -1, _id: -1 },
  price_asc: { price: 1, _id: 1 },
  price_desc: { price: -1, _id: -1 },
};

async function listProducts(req, res, next) {
  const { q, category, sort = "newest", page, limit } = req.query;
  const paginated = page !== undefined || limit !== undefined;
  const pageNumber = Number(page ?? 1);
  const pageSize = Number(limit ?? 24);
  if (
    (q !== undefined && (typeof q !== "string" || q.length > 80)) ||
    (category !== undefined &&
      (typeof category !== "string" || category.length > 80)) ||
    typeof sort !== "string" ||
    !Object.hasOwn(sorts, sort) ||
    !Number.isInteger(pageNumber) ||
    pageNumber < 1 ||
    pageNumber > 1000 ||
    !Number.isInteger(pageSize) ||
    pageSize < 1 ||
    pageSize > 100
  ) {
    return res.status(400).json({ error: "Invalid catalog search options." });
  }
  const filter = {};
  if (category?.trim()) filter.category = category.trim();
  if (q?.trim()) {
    const literal = q.trim().replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
    filter.name = { $regex: literal, $options: "i" };
  }
  try {
    const query = Product.find(filter).sort(sorts[sort]);
    if (!paginated) return res.json(await query);
    const [products, total] = await Promise.all([
      query.skip((pageNumber - 1) * pageSize).limit(pageSize),
      Product.countDocuments(filter),
    ]);
    return res.json({ products, total, page: pageNumber, limit: pageSize });
  } catch (error) {
    return next(error);
  }
}

function productFields(value) {
  const { name, description, price, category, imageUrl, stock } = value ?? {};
  if (
    typeof name !== "string" ||
    !name.trim() ||
    name.length > 120 ||
    !Number.isFinite(price) ||
    price < 0 ||
    (description !== undefined &&
      (typeof description !== "string" || description.length > 2000)) ||
    (category !== undefined &&
      (typeof category !== "string" || category.length > 80)) ||
    (stock !== undefined &&
      stock !== null &&
      (!Number.isSafeInteger(stock) || stock < 0)) ||
    (imageUrl !== undefined &&
      (typeof imageUrl !== "string" ||
        imageUrl.length > 2048 ||
        (imageUrl !== "" && URL.parse(imageUrl)?.protocol !== "https:")))
  )
    return null;
  return {
    name: name.trim(),
    description: description ?? "",
    price,
    category: category?.trim() || "general",
    imageUrl: imageUrl ?? "",
    stock: stock ?? null,
  };
}

function validateId(req, res, next) {
  if (!/^[a-f0-9]{24}$/i.test(req.params.id))
    return res.status(400).json({ error: "Invalid product ID." });
  return next();
}

async function getProduct(req, res, next) {
  try {
    const product = await Product.findById(req.params.id);
    if (!product) return res.status(404).json({ error: "Product not found." });
    return res.json(product);
  } catch (error) {
    return next(error);
  }
}

async function saveProduct(req, res, next) {
  const fields = productFields(req.body);
  if (!fields)
    return res.status(400).json({ error: "Provide valid product fields." });
  try {
    if (!req.params.id)
      return res.status(201).json(await Product.create(fields));
    const filter = { _id: req.params.id };
    if (!Object.hasOwn(req.body, "stock")) delete fields.stock;
    const expectedStock = req.body.expectedStock;
    if (expectedStock !== undefined) {
      if (
        expectedStock !== null &&
        (!Number.isSafeInteger(expectedStock) || expectedStock < 0)
      ) {
        return res
          .status(400)
          .json({ error: "Invalid expected stock quantity." });
      }
      filter.stock = expectedStock;
    }
    const product = await Product.findOneAndUpdate(filter, fields, {
      new: true,
      runValidators: true,
    });
    if (
      !product &&
      expectedStock !== undefined &&
      (await Product.exists({ _id: req.params.id }))
    ) {
      return res.status(409).json({
        error:
          "Stock changed during editing. Reopen the product and try again.",
      });
    }
    if (!product) return res.status(404).json({ error: "Product not found." });
    return res.json(product);
  } catch (error) {
    return next(error);
  }
}

async function deleteProduct(req, res, next) {
  try {
    const product = await Product.findByIdAndDelete(req.params.id);
    if (!product) return res.status(404).json({ error: "Product not found." });
    return res.status(204).end();
  } catch (error) {
    return next(error);
  }
}

module.exports = {
  listProducts,
  getProduct,
  saveProduct,
  validateId,
  deleteProduct,
};
