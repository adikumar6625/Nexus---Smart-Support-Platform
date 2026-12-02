const express = require("express");
const { placeOrder, listOrders } = require("../controllers/order.controller");

const lifecycle = require("../order-lifecycle");

const addresses = require("../shipping-addresses");

const analytics = require("../controllers/analytics.controller");

const router = express.Router();

router.post("/", placeOrder);
router.get("/admin", lifecycle.listAdminOrders);
router.get("/admin/analytics", analytics);
router.get("/addresses", addresses.requireOwner, addresses.list);
router.post("/addresses", addresses.requireOwner, addresses.save);
router.put("/addresses/:id", addresses.requireOwner, addresses.save);
router.delete("/addresses/:id", addresses.requireOwner, addresses.remove);
router.get("/detail/:id", lifecycle.details);
router.post("/detail/:id/cancel", lifecycle.cancel);
router.patch("/detail/:id/status", lifecycle.advance);
router.get("/:userId", listOrders);

module.exports = router;
