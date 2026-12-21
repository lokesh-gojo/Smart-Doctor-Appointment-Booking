import pg from "pg";

const { Pool } = pg;

let appPool = null;

export function normalizePgConnectionString(connectionString) {
  if (!connectionString) return connectionString;
  return connectionString.replace(/sslmode=require\b/g, "sslmode=verify-full");
}

export function getPool() {
  if (!appPool) {
    const rawConnectionString = process.env.DATABASE_URL;
    if (!rawConnectionString) {
      throw new Error("DATABASE_URL is not configured in environment");
    }
    const connectionString = normalizePgConnectionString(rawConnectionString);
    appPool = new Pool({
      connectionString,
      max: Number(process.env.PG_POOL_MAX || 10),
      idleTimeoutMillis: 20000,
      connectionTimeoutMillis: 15000,
      keepAlive: true,
      keepAliveInitialDelayMillis: 10000,
    });
    appPool.on("error", (err) => {
      console.error("Unexpected Postgres pool error:", err.message);
    });
  }
  return appPool;
}

const TRANSIENT_CODES = new Set(["ECONNRESET", "ETIMEDOUT", "EPIPE", "57P01"]);

export async function query(text, params = []) {
  try {
    return await getPool().query(text, params);
  } catch (err) {
    if (TRANSIENT_CODES.has(err?.code)) {
      return await getPool().query(text, params);
    }
    throw err;
  }
}

export async function withTransaction(fn) {
  const client = await getPool().connect();
  try {
    await client.query("BEGIN");
    const result = await fn(client);
    await client.query("COMMIT");
    return result;
  } catch (err) {
    try {
      await client.query("ROLLBACK");
    } catch {
      // Ignore rollback failure
    }
    throw err;
  } finally {
    client.release();
  }
}

export async function closePool() {
  if (appPool) {
    await appPool.end();
    appPool = null;
  }
}
