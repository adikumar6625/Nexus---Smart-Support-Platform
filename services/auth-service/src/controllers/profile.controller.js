const pool = require("../config/db");

async function getProfile(req, res, next) {
  try {
    const result = await pool.query(
      "SELECT id, email, role, display_name FROM users WHERE id = $1",
      [req.headers["x-user-id"]],
    );
    if (!result.rows[0])
      return res.status(404).json({ error: "Account not found." });
    return res.json(result.rows[0]);
  } catch (error) {
    return next(error);
  }
}

async function updateProfile(req, res, next) {
  const { displayName } = req.body ?? {};
  if (
    typeof displayName !== "string" ||
    displayName.trim().length > 80 ||
    /[\x00-\x1f\x7f]/.test(displayName)
  ) {
    return res
      .status(400)
      .json({ error: "Use a display name of up to 80 characters." });
  }
  try {
    const result = await pool.query(
      "UPDATE users SET display_name = $2 WHERE id = $1 RETURNING id, email, role, display_name",
      [req.headers["x-user-id"], displayName.trim()],
    );
    if (!result.rows[0])
      return res.status(404).json({ error: "Account not found." });
    return res.json(result.rows[0]);
  } catch (error) {
    return next(error);
  }
}

module.exports = { getProfile, updateProfile };
