import { notFound } from "next/navigation";
import { ReportsChrome } from "@/components/reports/ReportsChrome";
import { getDb } from "@/db";
import { canViewBusinessReports } from "@/lib/auth/permissions";
import { getPaymentMethodSplit } from "@/lib/reports/analytics-queries";
import { paymentMethodLabelZh } from "@/lib/billing/payment-labels";
import { resolveReportRange } from "@/lib/reports/range";
import { getSession } from "@/lib/auth/session";

export const dynamic = "force-dynamic";

type Props = { searchParams: Promise<{ from?: string; to?: string }> };

function money(n: number) {
  return `¥${n.toFixed(2)}`;
}

export default async function ReportsPaymentsPage({ searchParams }: Props) {
  const session = await getSession();
  if (!session || !canViewBusinessReports(session)) {
    notFound();
  }

  const q = await searchParams;
  const { from, to } = resolveReportRange(q);

  let dbError: string | null = null;
  let rows: Awaited<ReturnType<typeof getPaymentMethodSplit>> = [];

  try {
    const db = getDb();
    rows = await getPaymentMethodSplit(db, from, to);
  } catch {
    dbError =
      "无法连接数据库。请配置 DATABASE_URL 并执行 npm run db:push（或 db:migrate）。";
  }

  const total = rows.reduce((a, r) => a + r.revenue, 0);

  return (
    <ReportsChrome
      from={from}
      to={to}
      title="支付方式分布"
      subtitle={`支付日期 ${from} ～ ${to}，按支付方式汇总实收。`}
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
        <section className="vpms-card">
          <h2 className="vpms-card-title">结构表</h2>
          <div className="vpms-table-scroll">
            <table className="vpms-table">
              <thead>
                <tr>
                  <th>支付方式</th>
                  <th>单量</th>
                  <th>实收</th>
                  <th>占比</th>
                </tr>
              </thead>
              <tbody>
                {rows.map((r) => {
                  const pct = total > 0 ? (r.revenue / total) * 100 : 0;
                  return (
                    <tr key={r.method}>
                      <td>{paymentMethodLabelZh(r.method)}</td>
                      <td>{r.billCount}</td>
                      <td>{money(r.revenue)}</td>
                      <td className="vpms-reports-pct">{pct.toFixed(1)}%</td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </section>
      ) : null}
    </ReportsChrome>
  );
}
