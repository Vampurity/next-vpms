import { notFound } from "next/navigation";
import { ReportsChrome } from "@/components/reports/ReportsChrome";
import { getDb } from "@/db";
import { canViewBusinessReports } from "@/lib/auth/permissions";
import { getRevenueByBillLineType } from "@/lib/reports/analytics-queries";
import { billItemTypeLabelZh } from "@/lib/reports/labels";
import { resolveReportRange } from "@/lib/reports/range";
import { getSession } from "@/lib/auth/session";

export const dynamic = "force-dynamic";

type Props = { searchParams: Promise<{ from?: string; to?: string }> };

function money(n: number) {
  return `¥${n.toFixed(2)}`;
}

export default async function ReportsMixPage({ searchParams }: Props) {
  const session = await getSession();
  if (!session || !canViewBusinessReports(session)) {
    notFound();
  }

  const q = await searchParams;
  const { from, to } = resolveReportRange(q);

  let dbError: string | null = null;
  let rows: Awaited<ReturnType<typeof getRevenueByBillLineType>> = [];

  try {
    const db = getDb();
    rows = await getRevenueByBillLineType(db, from, to);
  } catch {
    dbError =
      "无法连接数据库。请配置 DATABASE_URL 并执行 npm run db:push（或 db:migrate）。";
  }

  const total = rows.reduce((a, r) => a + r.revenue, 0);

  return (
    <ReportsChrome
      from={from}
      to={to}
      title="收入构成"
      subtitle={`支付日期 ${from} ～ ${to}，按账单明细类型汇总（与收银小票行一致）。`}
    >
      {dbError ? (
        <div className="vpms-alert" role="status">
          {dbError}
        </div>
      ) : null}

      {!dbError && rows.length === 0 ? (
        <p className="vpms-muted">该区间内尚无已支付账单或账单无明细行。</p>
      ) : null}

      {!dbError && rows.length > 0 ? (
        <section className="vpms-card">
          <h2 className="vpms-card-title">类型分布</h2>
          <div className="vpms-table-scroll">
            <table className="vpms-table">
              <thead>
                <tr>
                  <th>类型</th>
                  <th>明细行数</th>
                  <th>金额合计</th>
                  <th>占明细金额比</th>
                </tr>
              </thead>
              <tbody>
                {rows.map((r) => {
                  const pct = total > 0 ? (r.revenue / total) * 100 : 0;
                  return (
                    <tr key={r.itemType}>
                      <td>{billItemTypeLabelZh(r.itemType)}</td>
                      <td>{r.lineCount}</td>
                      <td>{money(r.revenue)}</td>
                      <td className="vpms-reports-pct">{pct.toFixed(1)}%</td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
          <p className="vpms-muted" style={{ marginTop: 12, marginBottom: 0, fontSize: "0.8125rem" }}>
            说明：占比为各类型账单行金额占「全部账单行金额」的比例；与账单总金额可能因四舍五入存在微小差异。
          </p>
        </section>
      ) : null}
    </ReportsChrome>
  );
}
