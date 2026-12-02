// Run this ONCE to set up your tables on Render's Postgres database.
// Usage:
//   node migrate.js "postgresql://your-external-database-url-from-render"

const { Client } = require("pg");
const { readFileSync } = require("node:fs");
const { join } = require("node:path");

const connectionString = process.env.DATABASE_URL;

if (!connectionString) {
  console.error("\nMissing connection string.\n");
  console.error("Set DATABASE_URL then run node migrate.js\n");
  console.error(
    "Paste the EXTERNAL Database URL from your Render Postgres page.",
  );
  process.exit(1);
}

const sql = readFileSync(
  join(__dirname, "../services/auth-service/src/config/init.sql"),
  "utf8",
);

async function main() {
  const client = new Client({
    connectionString,
  });

  try {
    console.log("Connecting to your Render database...");
    await client.connect();

    console.log("Connected. Creating tables...");
    await client.query(sql);

    console.log("\n✅ Success — 'users' and 'orders' tables are ready.\n");
  } catch (err) {
    console.error("\n❌ Something went wrong:\n");
    console.error(err.message);
    process.exit(1);
  } finally {
    await client.end();
  }
}

main();
