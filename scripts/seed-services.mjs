/**
 * 插入示例诊疗项目（幂等：按 name 去重）。
 * 用法：npm run db:seed:services
 */
import "dotenv/config";
import pg from "pg";

const url = process.env.DATABASE_URL;
if (!url) {
  console.error("缺少 DATABASE_URL，请在 .env 中配置。");
  process.exit(1);
}

const rows = [
  { name: "血常规", category: "检验", price: "80.00" },
  { name: "生化全套", category: "检验", price: "220.00" },
  { name: "DR 数字 X 光（单部位）", category: "影像", price: "150.00" },
  { name: "B 超（腹部）", category: "影像", price: "120.00" },
  { name: "洗澡美容（小型犬）", category: "美容", price: "88.00" },
];

const pool = new pg.Pool({ connectionString: url });

try {
  for (const s of rows) {
    await pool.query(
      `INSERT INTO service_catalog (name, category, unit_price, is_active)
       SELECT $1::varchar(200), $2::varchar(100), $3::numeric, true
       WHERE NOT EXISTS (SELECT 1 FROM service_catalog WHERE name = $1::varchar(200))`,
      [s.name, s.category, s.price]
    );
  }
  console.log("诊疗项目目录已就绪（已存在同名则跳过）：", rows.map((x) => x.name).join("、"));
} catch (e) {
  console.error(e);
  process.exit(1);
} finally {
  await pool.end();
}
