const pool = require("../config/db");

async function requireAdmin(req, res, next) {
  try {
    const { rows } = await pool.query("SELECT role FROM users WHERE id = $1", [
      req.headers["x-user-id"],
    ]);
    if (rows[0]?.role !== "admin")
      return res.status(403).json({ error: "Administrator access required." });
    return next();
  } catch (error) {
    return next(error);
  }
}

async function listUsers(req, res, next) {
  const { q = "", page = "1" } = req.query;
  if (
    typeof q !== "string" ||
    q.length > 100 ||
    typeof page !== "string" ||
    !/^\d{1,4}$/.test(page) ||
    Number(page) < 1
  ) {
    return res.status(400).json({ error: "Invalid account search." });
  }
  try {
    const limit = 25;
    const term = q.trim().toLowerCase();
    const params = [term];
    const predicate =
      "WHERE strpos(lower(email), $1) > 0 OR strpos(lower(display_name), $1) > 0";
    const [list, counts] = await Promise.all([
      pool.query(
        "SELECT id, email, display_name, role, created_at FROM users " +
          predicate +
          " ORDER BY created_at DESC, id DESC LIMIT $2 OFFSET $3",
        [...params, limit, (Number(page) - 1) * limit],
      ),
      pool.query(
        "SELECT count(*)::integer AS total, (SELECT count(*)::integer FROM users) AS registered FROM users " +
          predicate,
        params,
      ),
    ]);
    return res.json({
      users: list.rows,
      total: counts.rows[0].total,
      registered: counts.rows[0].registered,
      page: Number(page),
      limit,
    });
  } catch (error) {
    return next(error);
  }
}

async function changeRole(req, res, next) {
  const actor = req.headers["x-user-id"];
  const id = req.params.id.toLowerCase();
  const { role } = req.body ?? {};
  if (
    !/^[a-f0-9]{8}(?:-[a-f0-9]{4}){3}-[a-f0-9]{12}$/.test(id) ||
    !["admin", "customer"].includes(role)
  ) {
    return res
      .status(400)
      .json({ error: "Provide a valid account ID and role." });
  }
  if (id === actor)
    return res.status(409).json({ error: "You cannot change your own role." });

  let client;
  try {
    client = await pool.connect();
    await client.query("BEGIN");
    await client.query("SELECT pg_advisory_xact_lock(427170)");
    const current = await client.query("SELECT role FROM users WHERE id = $1", [
      actor,
    ]);
    if (current.rows[0]?.role !== "admin") {
      await client.query("ROLLBACK");
      return res.status(403).json({ error: "Administrator access required." });
    }
    const previous = await client.query(
      "SELECT role FROM users WHERE id = $1 FOR UPDATE",
      [id],
    );
    if (!previous.rows[0]) {
      await client.query("ROLLBACK");
      return res.status(404).json({ error: "Account not found." });
    }
    const { rows } = await client.query(
      "UPDATE users SET role = $2 WHERE id = $1 RETURNING id, email, display_name, role, created_at",
      [id, role],
    );
    if (previous.rows[0].role !== role)
      await client.query("DELETE FROM refresh_sessions WHERE user_id = $1", [
        id,
      ]);
    await client.query("COMMIT");
    return res.json(rows[0]);
  } catch (error) {
    await client?.query("ROLLBACK").catch(() => {});
    return next(error);
  } finally {
    client?.release();
  }
}

module.exports = { requireAdmin, listUsers, changeRole };
