const pool = require("./config/db");

const fields = {
  label: [40, true],
  recipient: [100, true],
  line1: [160, true],
  line2: [160, false],
  city: [100, true],
  region: [100, false],
  postalCode: [24, false],
  country: [100, true],
};
const uuid = /^[0-9a-f]{8}(?:-[0-9a-f]{4}){3}-[0-9a-f]{12}$/i;

function parseAddress(input) {
  const address = {};
  for (const [name, [limit, required]] of Object.entries(fields)) {
    const value = input?.[name] ?? "";
    if (
      typeof value !== "string" ||
      value.length > limit ||
      /[\x00-\x1f\x7f]/.test(value) ||
      (required && !value.trim())
    )
      return null;
    address[name] = value.trim();
  }
  return address;
}

function requireOwner(req, res, next) {
  if (!req.headers["x-user-id"])
    return res.status(401).json({ error: "Missing user identity." });
  if (req.params.id && !uuid.test(req.params.id))
    return res.status(400).json({ error: "Invalid address ID." });
  return next();
}

async function list(req, res, next) {
  try {
    const result = await pool.query(
      "SELECT id, address FROM shipping_addresses WHERE user_id = $1 ORDER BY created_at, id",
      [req.headers["x-user-id"]],
    );
    return res.json(result.rows.map(({ id, address }) => ({ id, ...address })));
  } catch (error) {
    return next(error);
  }
}

async function save(req, res, next) {
  const address = parseAddress(req.body);
  if (!address)
    return res.status(400).json({
      error:
        "Provide a label, recipient, street, city, and country within the field limits.",
    });
  const userId = req.headers["x-user-id"];
  try {
    const result = req.params.id
      ? await pool.query(
          "UPDATE shipping_addresses SET address = $3 WHERE user_id = $1 AND id = $2 RETURNING id",
          [userId, req.params.id, address],
        )
      : await pool.query(
          "INSERT INTO shipping_addresses (user_id, address) VALUES ($1, $2) RETURNING id",
          [userId, address],
        );
    if (!result.rows[0])
      return res.status(404).json({ error: "Shipping address not found." });
    return res
      .status(req.params.id ? 200 : 201)
      .json({ id: result.rows[0].id, ...address });
  } catch (error) {
    return next(error);
  }
}

async function remove(req, res, next) {
  try {
    const result = await pool.query(
      "DELETE FROM shipping_addresses WHERE user_id = $1 AND id = $2",
      [req.headers["x-user-id"], req.params.id],
    );
    if (!result.rowCount)
      return res.status(404).json({ error: "Shipping address not found." });
    return res.status(204).end();
  } catch (error) {
    return next(error);
  }
}

module.exports = { requireOwner, list, save, remove };
