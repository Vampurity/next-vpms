import { desc } from "drizzle-orm";
import Link from "next/link";
import { getDb, owners } from "@/db";
import { ArchiveSearch } from "@/components/ArchiveSearch";
import { OwnerForm } from "@/components/OwnerForm";
import { LowStockHomeAlert } from "@/components/LowStockHomeAlert";
import { TodayOverview } from "@/components/TodayOverview";
import { getTodayDashboardStats } from "@/lib/dashboard/today-stats";
import { canMutateArchiveCrm, canProcessBilling } from "@/lib/auth/permissions";
import { getLowStockDrugs } from "@/lib/inventory/low-stock";
import { getSession } from "@/lib/auth/session";

export const dynamic = "force-dynamic";

type OwnerRow = typeof owners.$inferSelect;

export default async function HomePage() {
  const session = await getSession();
  const allowCrmEdit = canMutateArchiveCrm(session);

  let list: OwnerRow[] = [];
  let dbError: string | null = null;
  let todayStats: Awaited<ReturnType<typeof getTodayDashboardStats>> | null = null;
  let lowStockList: Awaited<ReturnType<typeof getLowStockDrugs>> = [];

  try {
    const db = getDb();
    list = await db.select().from(owners).orderBy(desc(owners.createdAt)).limit(30);
    todayStats = await getTodayDashboardStats(db);
    lowStockList = await getLowStockDrugs(db);
  } catch {
    dbError =
      "无法连接或查询数据库。请配置 .env 中的 DATABASE_URL，并执行 npm run db:push（或 db:migrate）。";
  }

  const showBillingLink = canProcessBilling(session);

  return (
    <main className="vpms-main">
      <header className="vpms-header">
        <h1 className="vpms-title">基础档案（CRM）</h1>
        <p className="vpms-sub">
          档案 CRM（阶段一）；首页含今日营收概览（阶段三 · 任务三，mvp-doc §3.6）
        </p>
      </header>

      {dbError ? (
        <div className="vpms-alert" role="status">
          {dbError}
        </div>
      ) : null}

      <div className="vpms-stack vpms-stack-loose">
        {dbError || !todayStats ? null : (
          <TodayOverview stats={todayStats} showBillingLink={showBillingLink} />
        )}

        {dbError ? null : (
          <LowStockHomeAlert
            items={lowStockList.slice(0, 8)}
            totalCount={lowStockList.length}
          />
        )}

        <ArchiveSearch />

        <div className="vpms-grid">
          <div className="vpms-col">
            <OwnerForm allowEdit={allowCrmEdit} />
          </div>
          <div className="vpms-col">
            <section className="vpms-card">
              <h2 className="vpms-card-title">最近主人（最多 30 条）</h2>
              {list.length === 0 ? (
                <p className="vpms-muted">
                  {dbError
                    ? "数据库不可用。"
                    : allowCrmEdit
                      ? "暂无数据，请先新建主人。"
                      : "暂无主人记录。"}
                </p>
              ) : (
                <div className="vpms-table-wrap">
                  <table className="vpms-table">
                    <thead>
                      <tr>
                        <th>姓名</th>
                        <th>手机</th>
                        <th>创建时间</th>
                        <th />
                      </tr>
                    </thead>
                    <tbody>
                      {list.map((o) => (
                        <tr key={o.id}>
                          <td>
                            <Link href={`/owners/${o.id}`}>{o.name}</Link>
                          </td>
                          <td>{o.phone}</td>
                          <td className="vpms-nowrap">
                            {o.createdAt instanceof Date
                              ? o.createdAt.toLocaleString("zh-CN")
                              : String(o.createdAt)}
                          </td>
                          <td>
                            <Link href={`/owners/${o.id}`}>打开</Link>
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              )}
            </section>
          </div>
        </div>
      </div>
    </main>
  );
}
