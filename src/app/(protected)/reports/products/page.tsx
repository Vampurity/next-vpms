import { notFound } from "next/navigation";
import { ReportsChrome } from "@/components/reports/ReportsChrome";
import { getDb } from "@/db";
import { canViewBusinessReports } from "@/lib/auth/permissions";
import { getTopDrugsByRevenue, getTopServicesByRevenue } from "@/lib/reports/analytics-queries";
import { resolveReportRange } from "@/lib/reports/range";
import { getSession } from "@/lib/auth/session";

export const dynamic = "force-dynamic";

type Props = { searchParams: Promise<{ from?: string; to?: string }> };

function money(n: number) {
  return `¥${n.toFixed(2)}`;
}

export default async function ReportsProductsPage({ searchParams }: Props) {
  const session = await getSession();
  if (!session || !canViewBusinessReports(session)) {
    notFound();
  }

  const q = await searchParams;
  const { from, to } = resolveReportRange(q);

  let dbError: string | null = null;
  let drugs: Awaited<ReturnType<typeof getTopDrugsByRevenue>> = [];
  let services: Awaited<ReturnType<typeof getTopServicesByRevenue>> = [];

  try {
    const db = getDb();
    [drugs, services] = await Promise.all([
      getTopDrugsByRevenue(db, from, to, 25),
      getTopServicesByRevenue(db, from, to, 25),
    ]);
  } catch {
    dbError =
      "无法连接数据库。请配置 DATABASE_URL 并执行 npm run db:push（或 db:migrate）。";
  }

  return (
    <ReportsChrome
      from={from}
      to={to}
      title="品类 TOP"
      subtitle={`支付日期 ${from} ～ ${to}，按账单行实收排序（药品 / 检查服务各至多 25 条）。`}
    >
      {dbError ? (
        <div className="vpms-alert" role="status">
          {dbError}
        </div>
      ) : null}

      {!dbError ? (
        <div className="vpms-reports-products-grid">
          <section className="vpms-card">
            <h2 className="vpms-card-title">药品排行</h2>
            {drugs.length === 0 ? (
              <p className="vpms-muted">该区间内无药品账单行。</p>
            ) : (
              <div className="vpms-table-scroll">
                <table className="vpms-table">
                  <thead>
                    <tr>
                      <th>药品</th>
                      <th>规格</th>
                      <th>数量</th>
                      <th>实收</th>
                    </tr>
                  </thead>
                  <tbody>
                    {drugs.map((r) => (
                      <tr key={r.drugId}>
                        <td>{r.drugName}</td>
                        <td>{r.spec ?? "—"}</td>
                        <td className="vpms-nowrap">{r.quantity}</td>
                        <td>{money(r.revenue)}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </section>

          <section className="vpms-card">
            <h2 className="vpms-card-title">检查 / 服务排行</h2>
            {services.length === 0 ? (
              <p className="vpms-muted">该区间内无服务类账单行。</p>
            ) : (
              <div className="vpms-table-scroll">
                <table className="vpms-table">
                  <thead>
                    <tr>
                      <th>项目描述</th>
                      <th>数量</th>
                      <th>实收</th>
                    </tr>
                  </thead>
                  <tbody>
                    {services.map((r) => (
                      <tr key={r.rowKey}>
                        <td>{r.description}</td>
                        <td className="vpms-nowrap">{r.quantity}</td>
                        <td>{money(r.revenue)}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </section>
        </div>
      ) : null}
    </ReportsChrome>
  );
}
