import Link from "next/link";
import { notFound } from "next/navigation";
import { ReportsChrome } from "@/components/reports/ReportsChrome";
import { getDb } from "@/db";
import { canViewBusinessReports } from "@/lib/auth/permissions";
import { getReportRangeSummary } from "@/lib/reports/analytics-queries";
import { reportQueryString, resolveReportRange } from "@/lib/reports/range";
import { getSession } from "@/lib/auth/session";

export const dynamic = "force-dynamic";

type Props = { searchParams: Promise<{ from?: string; to?: string }> };

function money(n: number) {
  return `¥${n.toFixed(2)}`;
}

export default async function ReportsHubPage({ searchParams }: Props) {
  const session = await getSession();
  if (!session || !canViewBusinessReports(session)) {
    notFound();
  }

  const q = await searchParams;
  const { from, to } = resolveReportRange(q);
  const qs = reportQueryString(from, to);

  let dbError: string | null = null;
  let summary = { totalRevenue: 0, paidBillCount: 0, avgTicket: 0 };

  try {
    const db = getDb();
    summary = await getReportRangeSummary(db, from, to);
  } catch {
    dbError =
      "无法连接数据库。请配置 DATABASE_URL 并执行 npm run db:push（或 db:migrate）。";
  }

  return (
    <ReportsChrome
      from={from}
      to={to}
      title="经营分析"
      subtitle="多页报表：按支付日期汇总已收账单，与收银流水一致（前台 / 院长可查看）。"
    >
      {dbError ? (
        <div className="vpms-alert" role="status">
          {dbError}
        </div>
      ) : null}

      <section className="vpms-reports-stat-row" aria-label="区间汇总">
        <p className="vpms-reports-stat vpms-card">
          区间实收合计
          <strong>{money(summary.totalRevenue)}</strong>
        </p>
        <p className="vpms-reports-stat vpms-card">
          已支付账单数
          <strong>{summary.paidBillCount}</strong>
        </p>
        <p className="vpms-reports-stat vpms-card">
          笔均实收
          <strong>{money(summary.avgTicket)}</strong>
        </p>
      </section>

      <section className="vpms-reports-hub-grid" aria-label="报表入口">
        <Link href={`/reports/revenue${qs}`} className="vpms-card vpms-reports-hub-card">
          <h2 className="vpms-reports-hub-card-title">营收日结</h2>
          <p className="vpms-reports-hub-card-desc">按自然日汇总实收金额与单量，便于对账与日结。</p>
        </Link>
        <Link href={`/reports/payments${qs}`} className="vpms-card vpms-reports-hub-card">
          <h2 className="vpms-reports-hub-card-title">支付方式</h2>
          <p className="vpms-reports-hub-card-desc">现金、微信、支付宝、银行卡与挂账的结构占比。</p>
        </Link>
        <Link href={`/reports/mix${qs}`} className="vpms-card vpms-reports-hub-card">
          <h2 className="vpms-reports-hub-card-title">收入构成</h2>
          <p className="vpms-reports-hub-card-desc">挂号、诊查、药品与检查/服务在账单明细中的金额分布。</p>
        </Link>
        <Link href={`/reports/products${qs}`} className="vpms-card vpms-reports-hub-card">
          <h2 className="vpms-reports-hub-card-title">品类 TOP</h2>
          <p className="vpms-reports-hub-card-desc">按实收排序的药品与服务项目排行（来自账单行快照）。</p>
        </Link>
      </section>
    </ReportsChrome>
  );
}
