/**
 * 创建或更新一名 staff_users 院长账号（bcrypt 密码哈希）。
 * 用法：DATABASE_URL=... node scripts/seed-staff.mjs [email] [password]
 * 或：npm run db:seed
 */
import "dotenv/config";
import bcrypt from "bcryptjs";
import pg from "pg";

const email = (process.argv[2] || "admin@vpms.local").trim().toLowerCase();
const password = process.argv[3] || "admin123";
const url = process.env.DATABASE_URL;

if (!url) {
  console.error("缺少 DATABASE_URL，请在 .env 中配置或使用环境变量传入。");
  process.exit(1);
}

const hash = bcrypt.hashSync(password, 10);
const pool = new pg.Pool({ connectionString: url });

try {
  await pool.query(
    `INSERT INTO staff_users (email, password_hash, display_name, role, is_active)
     VALUES ($1, $2, $3, 'admin', true)
     ON CONFLICT (email) DO UPDATE SET
       password_hash = EXCLUDED.password_hash,
       display_name = EXCLUDED.display_name,
       role = 'admin',
       is_active = true,
       updated_at = now()`,
    [email, hash, "系统管理员"]
  );
  console.log("已就绪：", email, "（角色：admin）");
} catch (e) {
  console.error(e);
  process.exit(1);
} finally {
  await pool.end();
}
