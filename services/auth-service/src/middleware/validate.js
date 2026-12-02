function validateCredentials(req, res, next) {
  const { email, password } = req.body ?? {};
  if (
    typeof email !== "string" ||
    email.length > 255 ||
    !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)
  ) {
    return res.status(400).json({ error: "A valid email is required." });
  }
  if (
    typeof password !== "string" ||
    password.length < 8 ||
    Buffer.byteLength(password, "utf8") > 72
  ) {
    return res.status(400).json({
      error:
        "Use at least 8 characters and at most 72 UTF-8 bytes for the password.",
    });
  }
  next();
}

module.exports = {
  validateSignup: validateCredentials,
  validateLogin: validateCredentials,
};
