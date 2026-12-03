const { createHash, randomBytes } = require("node:crypto");
const jwt = require("jsonwebtoken");
const pool = require("../config/db");

const cookieName = "nexus_refresh";
const refreshLifetime = 7 * 24 * 60 * 60 * 1000;
const cookieOptions = {
  httpOnly: true,
  secure: process.env.SESSION_COOKIE_SECURE === "true",
  sameSite: "lax",
  path: process.env.SESSION_COOKIE_PATH || "/auth",
};

const hash = (token) => createHash("sha256").update(token).digest("hex");
const randomToken = () => randomBytes(32).toString("hex");

function readRefreshToken(req) {
  const entry = (req.headers.cookie || "")
    .split(";")
    .map((part) => part.trim())
    .find((part) => part.startsWith(cookieName + "="));
  const token = entry?.slice(cookieName.length + 1);
  return /^[0-9a-f]{64}$/.test(token || "") ? token : null;
}

function respondWithSession(res, user, refreshToken, maxAge) {
  const expiresIn = "10m";
  const token = jwt.sign(
    { sub: user.id, email: user.email, role: user.role },
    process.env.JWT_SECRET,
    { algorithm: "HS256", expiresIn },
  );
  res.cookie(cookieName, refreshToken, { ...cookieOptions, maxAge });
  res.set("Cache-Control", "no-store");
  return res.json({ token, expiresIn });
}

async function startSession(res, user) {
  const refreshToken = randomToken();
  await pool.query(
    "INSERT INTO refresh_sessions (user_id, token_hash, expires_at) VALUES ($1, $2, $3)",
    [user.id, hash(refreshToken), new Date(Date.now() + refreshLifetime)],
  );
  return respondWithSession(res, user, refreshToken, refreshLifetime);
}

async function refresh(req, res, next) {
  const token = readRefreshToken(req);
  if (!token) return res.status(401).json({ error: "Session has expired." });

  try {
    const replacement = randomToken();
    const result = await pool.query(
      `UPDATE refresh_sessions AS session SET token_hash = $2
       FROM users WHERE session.user_id = users.id AND session.token_hash = $1
       AND session.expires_at > NOW()
       RETURNING users.id, users.email, users.role, session.expires_at`,
      [hash(token), hash(replacement)],
    );
    const user = result.rows[0];
    if (!user) return res.status(401).json({ error: "Session has expired." });
    return respondWithSession(
      res,
      user,
      replacement,
      Math.max(0, user.expires_at - Date.now()),
    );
  } catch (error) {
    return next(error);
  }
}

async function logout(req, res, next) {
  try {
    const token = readRefreshToken(req);
    if (token)
      await pool.query("DELETE FROM refresh_sessions WHERE token_hash = $1", [
        hash(token),
      ]);
    res.clearCookie(cookieName, cookieOptions);
    return res.status(204).end();
  } catch (error) {
    return next(error);
  }
}

module.exports = { startSession, refresh, logout };
