/**
 * 插入示例药品（幂等：按 name 去重）。
 * 用法：npm run db:seed:drugs
 */
import "dotenv/config";
import pg from "pg";

const url = process.env.DATABASE_URL;
if (!url) {
  console.error("缺少 DATABASE_URL，请在 .env 中配置。");
  process.exit(1);
}

const drugRows = [
  {
    name: "阿莫西林克拉维酸钾片",
    spec: "50mg×12片",
    unit: "盒",
    retail: "32.00",
    stock: "80",
    alert: "10",
  },
  {
    name: "甲硝唑片",
    spec: "0.2g×100片",
    unit: "瓶",
    retail: "18.50",
    stock: "120",
    alert: "20",
  },
  {
    name: "复方酮康唑软膏",
    spec: "15g",
    unit: "支",
    retail: "22.00",
    stock: "40",
    alert: "8",
  },
  {
    name: "塞拉菌素滴剂（犬用）",
    spec: "2.6ml",
    unit: "支",
    retail: "168.00",
    stock: "25",
    alert: "5",
  },
];

const pool = new pg.Pool({ connectionString: url });

try {
  for (const d of drugRows) {
    await pool.query(
      `INSERT INTO drugs (name, spec, unit, cost_price, retail_price, stock_qty, alert_threshold, is_active)
       SELECT $1::varchar(200), $2::varchar(200), $3::varchar(50), 0::numeric, $4::numeric, $5::numeric, $6::numeric, true
       WHERE NOT EXISTS (SELECT 1 FROM drugs WHERE name = $1::varchar(200))`,
      [d.name, d.spec, d.unit, d.retail, d.stock, d.alert]
    );
  }
  console.log("药品字典已就绪（已存在同名则跳过）：", drugRows.map((x) => x.name).join("、"));
} catch (e) {
  console.error(e);
  process.exit(1);
} finally {
  await pool.end();
}
