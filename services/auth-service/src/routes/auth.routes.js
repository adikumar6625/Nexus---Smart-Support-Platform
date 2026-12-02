const { getProfile, updateProfile } = require("../controllers/profile.controller");
const { refresh, logout } = require("../controllers/session.controller");
const express = require("express");
const { signup, login } = require("../controllers/auth.controller");
const { validateSignup, validateLogin } = require("../middleware/validate");

const router = express.Router();

router.post("/signup", validateSignup, signup);
router.post("/login", validateLogin, login);
router.post("/refresh", refresh);
router.post("/logout", logout);
router.get("/profile", getProfile);
router.patch("/profile", updateProfile);

module.exports = router;
