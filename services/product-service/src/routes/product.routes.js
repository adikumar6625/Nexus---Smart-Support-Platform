const express = require("express");
const { listProducts, getProduct, saveProduct, validateId, deleteProduct } = require("../controllers/product.controller");

const router = express.Router();

router.get("/", listProducts);
router.get("/:id", validateId, getProduct);
router.post("/", saveProduct);
router.put("/:id", validateId, saveProduct);
router.delete("/:id", validateId, deleteProduct);

module.exports = router;
