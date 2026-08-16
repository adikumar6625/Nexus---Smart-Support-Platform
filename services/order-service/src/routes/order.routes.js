const express = require("express");
const { placeOrder, listOrders } = require("../controllers/order.controller");

const router = express.Router();

router.post("/", placeOrder);
router.get("/:userId", listOrders);

module.exports = router;
