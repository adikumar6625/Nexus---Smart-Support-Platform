const express = require("express");
const { sendMessage } = require("../controllers/chat.controller");

const conversations = require("../conversations");

const router = express.Router();

router.post("/message", sendMessage);

router.get("/conversations", conversations.identity, conversations.list);
router.get("/conversations/:id", conversations.identity, conversations.detail);
router.delete(
  "/conversations/:id",
  conversations.identity,
  conversations.remove,
);

module.exports = router;
