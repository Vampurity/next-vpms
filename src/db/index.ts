import { drizzle } from "drizzle-orm/node-postgres";
import type { NodePgDatabase } from "drizzle-orm/node-postgres";
import pg from "pg";
import * as schema from "./schema";

const globalForDb = globalThis as unknown as { pool: pg.Pool | undefined };

function getPool() {
  const connectionString = process.env.DATABASE_URL;
  if (!connectionString) {
    throw new Error("缺少环境变量 DATABASE_URL（可复制 .env.example 为 .env 并填写）");
  }
  if (!globalForDb.pool) {
    globalForDb.pool = new pg.Pool({ connectionString, max: 10 });
  }
  return globalForDb.pool;
}

let dbInstance: NodePgDatabase<typeof schema> | undefined;

/** 在 Server Action / RSC 中调用，避免在模块加载时连接数据库（利于 next build） */
export function getDb() {
  if (!dbInstance) {
    dbInstance = drizzle(getPool(), { schema });
  }
  return dbInstance;
}

export type Db = ReturnType<typeof getDb>;
export * from "./schema";
