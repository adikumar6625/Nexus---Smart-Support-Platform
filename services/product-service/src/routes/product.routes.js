const express = require("express");
const {
  listProducts,
  getProduct,
  saveProduct,
  validateId,
  deleteProduct,
} = require("../controllers/product.controller");

const analytics = require("../controllers/analytics.controller");

const router = express.Router();

router.get("/", listProducts);
router.get("/admin/analytics", analytics);
router.get("/:id", validateId, getProduct);
router.post("/", saveProduct);
router.put("/:id", validateId, saveProduct);
router.delete("/:id", validateId, deleteProduct);

module.exports = router;
