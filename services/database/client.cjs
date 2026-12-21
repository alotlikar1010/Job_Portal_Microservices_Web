const { Pool } = require("pg");

function connect(connectionString) {
  if (!connectionString) throw new Error("Set DATABASE_URL in services/database/.env");
  const url = new URL(connectionString);
  if (!["postgres:", "postgresql:"].includes(url.protocol) ||
      !["localhost", "127.0.0.1", "[::1]"].includes(url.hostname) || url.search) {
    throw new Error("Expected a local PostgreSQL URL without connection overrides");
  }

  const pool = new Pool({ connectionString, max: 5, connectionTimeoutMillis: 5000 });
  pool.on("error", error => console.error("Idle PostgreSQL connection failed", error.code));

  async function query(text, params = []) {
    const result = await pool.query(text, params);
    return result.rows;
  }

  function sql(parts, ...values) {
    const text = parts.reduce((statement, part, index) => statement + "$" + index + part);
    return query(text, values);
  }

  return Object.assign(sql, { query, end: () => pool.end() });
}

const envPath = require("node:path").join(__dirname, ".env");
module.exports = { connect, envPath };
