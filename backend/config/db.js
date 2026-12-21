import "./env.js";
import { getPool, closePool } from "../db/postgres.js";
import { runMigrations } from "../db/migrate.js";

export async function connectDB() {
  if (!process.env.DATABASE_URL) {
    throw new Error(
      "DATABASE_URL is not defined. Run `neon deploy` or `neon env pull` first."
    );
  }
  await runMigrations();
  const pool = getPool();
  await pool.query("SELECT 1");
  console.log("Connected to Neon Lakebase Postgres");
  return pool;
}

export async function disconnectDB() {
  await closePool();
}
