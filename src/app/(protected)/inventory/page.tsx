import Link from "next/link";
import { listRecentInboundTransactions } from "@/actions/inventory-stock";
import { StockInboundForm } from "@/components/StockInboundForm";
import { getDb } from "@/db";
import { canManageInventory } from "@/lib/auth/permissions";
import { getSession } from "@/lib/auth/session";
import { listActiveDrugsStockOverview } from "@/lib/inventory/low-stock";

export const dynamic = "force-dynamic";

export default async function InventoryPage() {
  const session = await getSession();
  if (!session) {
    return null;
  }

  const allowInbound = canManageInventory(session);

  let dbError: string | null = null;
  let overview: Awaited<ReturnType<typeof listActiveDrugsStockOverview>> = [];
  let lowStock: typeof overview = [];
  let drugOptions: { id: string; name: string; spec: string | null; unit: string }[] = [];
  let recentIn: Awaited<ReturnType<typeof listRecentInboundTransactions>> = [];

  try {
    const db = getDb();
    overview = await listActiveDrugsStockOverview(db);
    lowStock = overview.filter((r) => r.isLow);
    if (allowInbound) {
      drugOptions = overview.map((d) => ({
        id: d.id,
        name: d.name,
        spec: d.spec,
        unit: d.unit,
      }));
    }
    recentIn = await listRecentInboundTransactions(20);
  } catch {
    dbError =
      "无法连接数据库。请配置 DATABASE_URL 并执行 npm run db:push（或 db:migrate）。";
  }

  return (
    <main className="vpms-main vpms-main-wide">
      <header className="vpms-header">
        <h1 className="vpms-title">库存与入库</h1>
        <p className="vpms-sub">
          阶段五 · 任务二：入库流水、低库存预警（mvp-doc §3.5）
        </p>
      </header>

      <nav className="vpms-nav">
        <Link href="/">档案</Link>
        <span className="vpms-muted"> · </span>
        <Link href="/billing">收银</Link>
      </nav>

      {dbError ? (
        <div className="vpms-alert" role="status">
          {dbError}
        </div>
      ) : null}

      <div className="vpms-stack vpms-stack-loose">
        <section className="vpms-card">
          <h2 className="vpms-card-title">低库存列表</h2>
          {dbError ? null : lowStock.length === 0 ? (
            <p className="vpms-muted">当前无在营药品处于「库存 ≤ 预警阈值」状态。</p>
          ) : (
            <div className="vpms-table-wrap">
              <table className="vpms-table vpms-low-stock-table">
                <thead>
                  <tr>
                    <th>药品</th>
                    <th>规格</th>
                    <th>单位</th>
                    <th>当前库存</th>
                    <th>预警阈值</th>
                  </tr>
                </thead>
                <tbody>
                  {lowStock.map((d) => (
                    <tr key={d.id} className="vpms-low-stock-row">
                      <td>{d.name}</td>
                      <td>{d.spec ?? "—"}</td>
                      <td>{d.unit}</td>
                      <td className="vpms-nowrap">{d.stockQty}</td>
                      <td className="vpms-nowrap">{d.alertThreshold}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </section>

        {dbError ? null : (
          <StockInboundForm options={drugOptions} allowEdit={allowInbound} />
        )}

        <section className="vpms-card">
          <h2 className="vpms-card-title">在营药品库存一览</h2>
          {dbError ? null : overview.length === 0 ? (
            <p className="vpms-muted">暂无在营药品，请先在系统管理维护字典。</p>
          ) : (
            <div className="vpms-table-wrap vpms-table-scroll">
              <table className="vpms-table">
                <thead>
                  <tr>
                    <th>药品</th>
                    <th>规格</th>
                    <th>单位</th>
                    <th>库存</th>
                    <th>阈值</th>
                  </tr>
                </thead>
                <tbody>
                  {overview.map((d) => (
                    <tr
                      key={d.id}
                      className={d.isLow ? "vpms-low-stock-row" : undefined}
                    >
                      <td>{d.name}</td>
                      <td>{d.spec ?? "—"}</td>
                      <td>{d.unit}</td>
                      <td className="vpms-nowrap">{d.stockQty}</td>
                      <td className="vpms-nowrap">{d.alertThreshold}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </section>

        <section className="vpms-card">
          <h2 className="vpms-card-title">最近入库流水</h2>
          {dbError ? null : recentIn.length === 0 ? (
            <p className="vpms-muted">暂无入库记录。</p>
          ) : (
            <div className="vpms-table-wrap vpms-table-scroll">
              <table className="vpms-table">
                <thead>
                  <tr>
                    <th>时间</th>
                    <th>药品</th>
                    <th>数量</th>
                    <th>操作人</th>
                    <th>备注</th>
                  </tr>
                </thead>
                <tbody>
                  {recentIn.map((r) => (
                    <tr key={r.id}>
                      <td className="vpms-nowrap">
                        {r.createdAt.toLocaleString("zh-CN")}
                      </td>
                      <td>{r.drugName}</td>
                      <td className="vpms-nowrap">{r.qtyDelta}</td>
                      <td>{r.operatorName ?? "—"}</td>
                      <td>{r.note ?? "—"}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </section>
      </div>
    </main>
  );
}
