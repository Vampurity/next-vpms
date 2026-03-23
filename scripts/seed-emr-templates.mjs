/**
 * 插入常用病历模板（幂等：按 name 去重）。
 * 用法：npm run db:seed:templates
 */
import "dotenv/config";
import pg from "pg";

const url = process.env.DATABASE_URL;
if (!url) {
  console.error("缺少 DATABASE_URL，请在 .env 中配置。");
  process.exit(1);
}

const templates = [
  {
    name: "常规体检",
    chief_complaint: "年度体检 / 免疫前体检",
    present_illness: "食欲、精神尚可，二便未见明显异常。",
    physical_exam:
      "体温、呼吸、心率未见明显异常；被毛光泽；粘膜颜色粉红；心肺听诊未见明显异常；腹部触诊软，未见明显疼痛反应。",
    diagnosis: "体检未见明显异常（以临床判断为准）。",
    treatment_plan: "建议按时免疫与驱虫；注意饮食与体重管理；如有异常及时复诊。",
    sort_order: 10,
  },
  {
    name: "肠胃炎",
    chief_complaint: "呕吐 / 稀便 / 食欲下降（请据实修改天数与次数）",
    present_illness:
      "起病急缓、呕吐物性状、排便次数与性状、是否乱捡食、是否驱虫等（请补充）。",
    physical_exam:
      "脱水程度评估；腹部触诊；体温；口腔粘膜（请补充）。",
    diagnosis: "疑似急性胃肠炎（需鉴别异物、胰腺炎、传染病等）。",
    treatment_plan: "对症支持治疗；禁食不禁水或遵医嘱；用药与复查计划（请补充）。",
    sort_order: 20,
  },
  {
    name: "皮肤病",
    chief_complaint: "瘙痒、脱毛、皮屑或局部红疹（请补充部位）",
    present_illness: "起病时间、扩散情况、是否外驱、家中是否多宠（请补充）。",
    physical_exam:
      "病灶分布、皮屑、渗出、耳部检查、跳蚤粪便（请补充）。",
    diagnosis: "疑似过敏性 / 寄生虫性 / 细菌性皮肤病（需鉴别诊断）。",
    treatment_plan: "驱虫、外用药 / 药浴、伊丽莎白圈防舔；必要时实验室检查（请补充）。",
    sort_order: 30,
  },
];

const pool = new pg.Pool({ connectionString: url });

try {
  for (const t of templates) {
    await pool.query(
      `INSERT INTO emr_templates (name, chief_complaint, present_illness, physical_exam, diagnosis, treatment_plan, sort_order, is_active)
       SELECT $1::varchar(200), $2::text, $3::text, $4::text, $5::text, $6::text, $7::int, true
       WHERE NOT EXISTS (SELECT 1 FROM emr_templates WHERE name = $1::varchar(200))`,
      [
        t.name,
        t.chief_complaint,
        t.present_illness,
        t.physical_exam,
        t.diagnosis,
        t.treatment_plan,
        t.sort_order,
      ]
    );
  }
  console.log("病历模板已就绪（已存在同名则跳过）：", templates.map((x) => x.name).join("、"));
} catch (e) {
  console.error(e);
  process.exit(1);
} finally {
  await pool.end();
}
