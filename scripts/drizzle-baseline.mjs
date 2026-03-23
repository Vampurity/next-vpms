/**
 * 若数据库最初由 db/schema.sql 或 drizzle-kit push 创建，而非 migrate，
 * 则 __drizzle_migrations 为空，执行 npm run db:migrate 会重复跑 0000_init（枚举/表已存在则报错）。
 *
 * 本脚本仅将「首条迁移 0000_init」登记为已执行（不跑 SQL），之后可正常 npm run db:migrate 应用后续迁移。
 *
 * 用法：DATABASE_URL=... node scripts/drizzle-baseline.mjs
 * 或：npm run db:baseline
 */
import "dotenv/config";
import crypto from "node:crypto";
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import pg from "pg";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const root = path.join(__dirname, "..");
const journalPath = path.join(root, "drizzle", "meta", "_journal.json");

const url = process.env.DATABASE_URL;
if (!url) {
  console.error("缺少 DATABASE_URL。");
  process.exit(1);
}

const journal = JSON.parse(fs.readFileSync(journalPath, "utf8"));
const first = journal.entries?.[0];
if (!first?.tag || typeof first.when !== "number") {
  console.error("无法解析 drizzle/meta/_journal.json 首条迁移。");
  process.exit(1);
}

const migrationPath = path.join(root, "drizzle", `${first.tag}.sql`);
if (!fs.existsSync(migrationPath)) {
  console.error("找不到迁移文件:", migrationPath);
  process.exit(1);
}

const fileContent = fs.readFileSync(migrationPath, "utf8");
const hash = crypto.createHash("sha256").update(fileContent).digest("hex");

const pool = new pg.Pool({ connectionString: url });

try {
  await pool.query(`CREATE SCHEMA IF NOT EXISTS drizzle`);
  await pool.query(`
    CREATE TABLE IF NOT EXISTS drizzle.__drizzle_migrations (
      id SERIAL PRIMARY KEY,
      hash text NOT NULL,
      created_at bigint
    )
  `);

  const { rows: existing } = await pool.query(
    `SELECT 1 FROM drizzle.__drizzle_migrations WHERE hash = $1 LIMIT 1`,
    [hash]
  );
  if (existing.length > 0) {
    console.log("首条迁移已登记（hash 已存在），无需 baseline。");
    process.exit(0);
  }

  await pool.query(
    `INSERT INTO drizzle.__drizzle_migrations (hash, created_at) VALUES ($1, $2)`,
    [hash, first.when]
  );
  console.log("已登记 baseline 迁移:", first.tag, "（hash 前 12 位:", hash.slice(0, 12), "…）");
  console.log("接下来可执行: npm run db:migrate");
} catch (e) {
  console.error(e);
  process.exit(1);
} finally {
  await pool.end();
}
