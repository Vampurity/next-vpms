import { and, asc, eq, sql } from "drizzle-orm";
import Link from "next/link";
import { notFound } from "next/navigation";
import { getDb, owners, pets, registrations, staffUsers } from "@/db";
import { canProcessBilling } from "@/lib/auth/permissions";
import { registrationStatusLabelZh, visitTypeLabelZh } from "@/lib/registration-labels";
import { getSession } from "@/lib/auth/session";

export const dynamic = "force-dynamic";

export default async function BillingQueuePage() {
  const session = await getSession();
  if (!session || !canProcessBilling(session)) {
    notFound();
  }

  let dbError: string | null = null;
  let rows: {
    id: string;
    petId: string;
    queueNumber: number;
    visitType: string;
    petNickname: string;
    ownerName: string;
    ownerPhone: string;
    doctorName: string;
  }[] = [];

  try {
    const db = getDb();
    rows = await db
      .select({
        id: registrations.id,
        petId: registrations.petId,
        queueNumber: registrations.queueNumber,
        visitType: registrations.visitType,
        petNickname: pets.nickname,
        ownerName: owners.name,
        ownerPhone: owners.phone,
        doctorName: staffUsers.displayName,
      })
      .from(registrations)
      .innerJoin(pets, eq(pets.id, registrations.petId))
      .innerJoin(owners, eq(owners.id, pets.ownerId))
      .innerJoin(staffUsers, eq(staffUsers.id, registrations.doctorId))
      .where(
        and(
          sql`${registrations.queueDate} = CURRENT_DATE`,
          eq(registrations.status, "Pending_Payment")
        )
      )
      .orderBy(asc(registrations.queueNumber));
  } catch {
    dbError =
      "无法连接数据库。请配置 DATABASE_URL 并执行 npm run db:push（或 db:migrate）。";
  }

  return (
    <main className="vpms-main vpms-main-wide">
      <header className="vpms-header">
        <h1 className="vpms-title">收银结算</h1>
        <p className="vpms-sub">
          阶段三 · 任务一：待缴费队列、账单合并、支付方式与挂账；收据可打印（mvp-doc §3.4）
        </p>
      </header>

      <nav className="vpms-nav">
        <Link href="/registrations">挂号 / 候诊</Link>
        <span className="vpms-muted"> · </span>
        <Link href="/">档案</Link>
      </nav>

      {dbError ? (
        <div className="vpms-alert" role="status">
          {dbError}
        </div>
      ) : null}

      <section className="vpms-card">
        <h2 className="vpms-card-title">今日待缴费</h2>
        {dbError ? null : rows.length === 0 ? (
          <p className="vpms-muted">当前无待缴费挂号。接诊结束后请点击候诊列表「结束接诊」进入待缴费。</p>
        ) : (
          <div className="vpms-table-wrap">
            <table className="vpms-table">
              <thead>
                <tr>
                  <th>排队号</th>
                  <th>类型</th>
                  <th>宠物</th>
                  <th>主人</th>
                  <th>手机</th>
                  <th>医生</th>
                  <th>状态</th>
                  <th>操作</th>
                </tr>
              </thead>
              <tbody>
                {rows.map((r) => (
                  <tr key={r.id}>
                    <td className="vpms-nowrap">{r.queueNumber}</td>
                    <td>{visitTypeLabelZh(r.visitType)}</td>
                    <td>
                      <Link href={`/pets/${r.petId}`}>{r.petNickname}</Link>
                    </td>
                    <td>{r.ownerName}</td>
                    <td className="vpms-nowrap">{r.ownerPhone}</td>
                    <td>{r.doctorName}</td>
                    <td>
                      <span className="vpms-status-pending">
                        {registrationStatusLabelZh("Pending_Payment")}
                      </span>
                    </td>
                    <td>
                      <Link href={`/billing/registrations/${r.id}`} className="vpms-billing-link">
                        去收银
                      </Link>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </section>
    </main>
  );
}
