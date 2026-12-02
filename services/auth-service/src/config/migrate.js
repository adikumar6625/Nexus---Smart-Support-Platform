const { readFileSync } = require("node:fs");
const { join } = require("node:path");
const { Client } = require("pg");

async function migrate() {
  const connectionString = process.env.DATABASE_URL;
  if (!connectionString) throw new Error("DATABASE_URL is required.");
  const sql = readFileSync(join(__dirname, "init.sql"), "utf8");
  const client = new Client({
    connectionString,
    connectionTimeoutMillis: 5000,
  });
  try {
    await client.connect();
    await client.query("BEGIN");
    await client.query("SELECT pg_advisory_xact_lock(427171)");
    await client.query(sql);
    await client.query("COMMIT");
    console.log("Nexus schema is current.");
  } finally {
    await client.end();
  }
}

if (require.main === module) {
  migrate().catch((error) => {
    console.error("Database migration failed:", error.code ?? error.name);
    process.exitCode = 1;
  });
}

module.exports = migrate;
