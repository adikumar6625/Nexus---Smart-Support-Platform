const { Pool } = require("pg");
const pool = new Pool({
  connectionString: process.env.DATABASE_URL,
  connectionTimeoutMillis: 1500,
});

pool.on("error", (error) =>
  console.error("Chat database connection error", error.name),
);

const uuid = /^[0-9a-f]{8}(?:-[0-9a-f]{4}){3}-[0-9a-f]{12}$/i;

function identity(req, res, next) {
  const id = req.headers["x-user-id"];
  if (typeof id !== "string" || !uuid.test(id))
    return res.status(401).json({ error: "Missing user identity." });
  if (req.params.id && !uuid.test(req.params.id))
    return res.status(400).json({ error: "Invalid conversation ID." });
  res.set("Cache-Control", "no-store");
  return next();
}

async function lookup(userId, id) {
  const { rows } = await pool.query(
    "SELECT id, title, messages, version, updated_at FROM chat_conversations WHERE user_id = $1 AND id = $2",
    [userId, id],
  );
  return rows[0];
}

async function list(req, res, next) {
  try {
    const { rows } = await pool.query(
      "SELECT id, title, updated_at FROM chat_conversations WHERE user_id = $1 ORDER BY updated_at DESC, id DESC LIMIT 50",
      [req.headers["x-user-id"]],
    );
    return res.json(rows);
  } catch (error) {
    return next(error);
  }
}

async function detail(req, res, next) {
  try {
    const record = await lookup(req.headers["x-user-id"], req.params.id);
    if (!record)
      return res.status(404).json({ error: "Conversation not found." });
    const { version, ...conversation } = record;
    return res.json(conversation);
  } catch (error) {
    return next(error);
  }
}

async function remove(req, res, next) {
  try {
    const result = await pool.query(
      "DELETE FROM chat_conversations WHERE user_id = $1 AND id = $2",
      [req.headers["x-user-id"], req.params.id],
    );
    if (!result.rowCount)
      return res.status(404).json({ error: "Conversation not found." });
    return res.status(204).end();
  } catch (error) {
    return next(error);
  }
}

async function append(userId, previous, title, turn) {
  const messages = [...(previous?.messages ?? []), ...turn].slice(-100);
  const { rows } = previous
    ? await pool.query(
        `UPDATE chat_conversations SET messages = $4, version = version + 1, updated_at = NOW()
       WHERE user_id = $1 AND id = $2 AND version = $3 RETURNING id, title, updated_at`,
        [userId, previous.id, previous.version, JSON.stringify(messages)],
      )
    : await pool.query(
        "INSERT INTO chat_conversations (user_id, title, messages) VALUES ($1, $2, $3) RETURNING id, title, updated_at",
        [userId, title, JSON.stringify(messages)],
      );
  return rows[0];
}

module.exports = { pool, uuid, identity, list, detail, remove, lookup, append };
