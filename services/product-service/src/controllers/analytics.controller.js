const Product = require("../models/product.model");

async function analytics(req, res, next) {
  if (req.headers["x-user-role"] !== "admin")
    return res.status(403).json({ error: "Administrator access required." });
  try {
    const [summary] = await Product.aggregate([
      {
        $facet: {
          total: [{ $count: "count" }],
          lowStock: [
            { $match: { stock: { $type: "number", $lte: 5 } } },
            { $sort: { stock: 1, _id: 1 } },
            { $limit: 10 },
            { $project: { name: 1, stock: 1 } },
          ],
          lowStockCount: [
            { $match: { stock: { $type: "number", $lte: 5 } } },
            { $count: "count" },
          ],
        },
      },
    ]);
    return res.json({
      total: summary.total[0]?.count ?? 0,
      lowStockCount: summary.lowStockCount[0]?.count ?? 0,
      lowStock: summary.lowStock,
    });
  } catch (error) {
    return next(error);
  }
}

module.exports = analytics;
