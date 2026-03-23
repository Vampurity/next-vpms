import { notFound } from "next/navigation";
import { ReportsChrome } from "@/components/reports/ReportsChrome";
import { getDb } from "@/db";
import { canViewBusinessReports } from "@/lib/auth/permissions";
import { getRevenueByDay } from "@/lib/reports/analytics-queries";
import { resolveReportRange } from "@/lib/reports/range";
import { getSession } from "@/lib/auth/session";

export const dynamic = "force-dynamic";

type Props = { searchParams: Promise<{ from?: string; to?: string }> };

function money(n: number) {
  return `¥${n.toFixed(2)}`;
}

export default async function ReportsRevenuePage({ searchParams }: Props) {
  const session = await getSession();
  if (!session || !canViewBusinessReports(session)) {
    notFound();
  }

  const q = await searchParams;
  const { from, to } = resolveReportRange(q);

  let dbError: string | null = null;
  let rows: Awaited<ReturnType<typeof getRevenueByDay>> = [];

  try {
    const db = getDb();
    rows = await getRevenueByDay(db, from, to);
  } catch {
    dbError =
      "无法连接数据库。请配置 DATABASE_URL 并执行 npm run db:push（或 db:migrate）。";
  }

  const sumRev = rows.reduce((a, r) => a + r.revenue, 0);
  const sumBills = rows.reduce((a, r) => a + r.billCount, 0);

  return (
    <ReportsChrome
      from={from}
      to={to}
      title="营收日结"
      subtitle={`支付日期 ${from} ～ ${to}，按日汇总已支付账单。`}
    >
      {dbError ? (
        <div className="vpms-alert" role="status">
          {dbError}
        </div>
      ) : null}

      {!dbError && rows.length === 0 ? (
        <p className="vpms-muted">该区间内尚无已支付账单。</p>
      ) : null}

      {!dbError && rows.length > 0 ? (
        <>
          <p className="vpms-muted" style={{ marginBottom: 12 }}>
            区间合计：<strong>{money(sumRev)}</strong>，共 <strong>{sumBills}</strong> 笔已支付账单。
          </p>
          <section className="vpms-card">
            <h2 className="vpms-card-title">按日明细</h2>
            <div className="vpms-table-scroll">
              <table className="vpms-table">
                <thead>
                  <tr>
                    <th>日期</th>
                    <th>已支付单量</th>
                    <th>实收合计</th>
                  </tr>
                </thead>
                <tbody>
                  {rows.map((r) => (
                    <tr key={r.day}>
                      <td className="vpms-nowrap">{r.day}</td>
                      <td>{r.billCount}</td>
                      <td>{money(r.revenue)}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </section>
        </>
      ) : null}
    </ReportsChrome>
  );
}
