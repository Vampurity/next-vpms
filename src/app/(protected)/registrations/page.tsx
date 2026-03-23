import { and, asc, eq, inArray, sql } from "drizzle-orm";
import Link from "next/link";
import { QueueAutoRefresh } from "@/components/QueueAutoRefresh";
import { RegistrationRowActions } from "@/components/RegistrationRowActions";
import { departments, getDb, owners, pets, registrations, staffUsers } from "@/db";
import {
  canCreateRegistration,
  canOperateRegistrationQueue,
  canProcessBilling,
} from "@/lib/auth/permissions";
import { registrationStatusLabelZh, visitTypeLabelZh } from "@/lib/registration-labels";
import { getSession } from "@/lib/auth/session";

export const dynamic = "force-dynamic";

type SearchProps = { searchParams: Promise<{ doctor?: string }> };

export default async function RegistrationsQueuePage({ searchParams }: SearchProps) {
  const session = await getSession();
  const { doctor: doctorParam } = await searchParams;
  const doctorFilter =
    session?.role === "vet" ? null : doctorParam?.trim() || null;

  const allowCreate = canCreateRegistration(session);
  const allowQueueOps = canOperateRegistrationQueue(session);
  const allowBilling = canProcessBilling(session);

  let dbError: string | null = null;
  let doctorOptions: { id: string; displayName: string }[] = [];
  let rows: {
    id: string;
    queueNumber: number;
    status: string;
    visitType: string;
    petId: string;
    petNickname: string;
    ownerName: string;
    ownerPhone: string;
    doctorName: string;
    doctorId: string;
    departmentName: string | null;
  }[] = [];

  try {
    const db = getDb();

    doctorOptions = await db
      .select({ id: staffUsers.id, displayName: staffUsers.displayName })
      .from(staffUsers)
      .where(and(eq(staffUsers.isActive, true), inArray(staffUsers.role, ["vet", "admin"])))
      .orderBy(asc(staffUsers.displayName));

    const conditions = [sql`${registrations.queueDate} = CURRENT_DATE`];

    if (session?.role === "vet") {
      conditions.push(eq(registrations.doctorId, session.userId));
    } else if (doctorFilter) {
      conditions.push(eq(registrations.doctorId, doctorFilter));
    }

    rows = await db
      .select({
        id: registrations.id,
        queueNumber: registrations.queueNumber,
        status: registrations.status,
        visitType: registrations.visitType,
        petId: pets.id,
        petNickname: pets.nickname,
        ownerName: owners.name,
        ownerPhone: owners.phone,
        doctorName: staffUsers.displayName,
        doctorId: registrations.doctorId,
        departmentName: departments.name,
      })
      .from(registrations)
      .innerJoin(pets, eq(pets.id, registrations.petId))
      .innerJoin(owners, eq(owners.id, pets.ownerId))
      .innerJoin(staffUsers, eq(staffUsers.id, registrations.doctorId))
      .leftJoin(departments, eq(departments.id, registrations.departmentId))
      .where(and(...conditions))
      .orderBy(asc(registrations.queueNumber));
  } catch {
    dbError =
      "无法连接数据库。请配置 DATABASE_URL 并执行 npm run db:push（或 db:migrate）。";
  }

  return (
    <main className="vpms-main vpms-main-wide">
      <header className="vpms-header">
        <h1 className="vpms-title">挂号与候诊</h1>
        <p className="vpms-sub">
          挂号候诊与电子病历；接诊结束后进入「待缴费」，前台在「收银」完成结算（mvp-doc §3.2、§3.4）
        </p>
      </header>

      {dbError ? (
        <div className="vpms-alert" role="status">
          {dbError}
        </div>
      ) : null}

      <nav className="vpms-nav" aria-label="挂号子导航">
        {allowCreate ? <Link href="/registrations/new">现场挂号</Link> : null}
        {allowCreate ? <span className="vpms-muted"> · </span> : null}
        <Link href="/">返回档案</Link>
      </nav>

      <QueueAutoRefresh />

      {!dbError && session?.role !== "vet" ? (
        <div className="vpms-filter-bar">
          <span className="vpms-muted">按医生筛选：</span>
          <Link href="/registrations" className={!doctorFilter ? "vpms-filter-active" : undefined}>
            全部
          </Link>
          {doctorOptions.map((d) => (
            <Link
              key={d.id}
              href={`/registrations?doctor=${d.id}`}
              className={doctorFilter === d.id ? "vpms-filter-active" : undefined}
            >
              {d.displayName}
            </Link>
          ))}
        </div>
      ) : null}

      {!dbError && session?.role === "vet" ? (
        <p className="vpms-muted">当前显示您作为接诊医生的当日队列。</p>
      ) : null}

      <section className="vpms-card">
        <h2 className="vpms-card-title">当日候诊列表</h2>
        {dbError ? null : rows.length === 0 ? (
          <p className="vpms-muted">今日尚无挂号记录。</p>
        ) : (
          <div className="vpms-table-wrap">
            <table className="vpms-table">
              <thead>
                <tr>
                  <th>排队号</th>
                  <th>状态</th>
                  <th>类型</th>
                  <th>宠物</th>
                  <th>主人</th>
                  <th>手机</th>
                  <th>医生</th>
                  <th>科室</th>
                  <th>操作</th>
                </tr>
              </thead>
              <tbody>
                {rows.map((r) => {
                  const canOpRow =
                    allowQueueOps &&
                    (session?.role !== "vet" || r.doctorId === session?.userId);
                  return (
                    <tr key={r.id}>
                      <td className="vpms-nowrap">{r.queueNumber}</td>
                      <td>
                        <span className={statusClass(r.status)}>
                          {registrationStatusLabelZh(r.status)}
                        </span>
                      </td>
                      <td>{visitTypeLabelZh(r.visitType)}</td>
                      <td>
                        <Link href={`/pets/${r.petId}`}>{r.petNickname}</Link>
                      </td>
                      <td>{r.ownerName}</td>
                      <td className="vpms-nowrap">{r.ownerPhone}</td>
                      <td>{r.doctorName}</td>
                      <td className="vpms-nowrap">{r.departmentName ?? "—"}</td>
                      <td>
                        <div className="vpms-reg-actions">
                          <Link href={`/registrations/${r.id}/record`} className="vpms-reg-emr-link">
                            电子病历
                          </Link>
                          {allowBilling && r.status === "Pending_Payment" ? (
                            <Link href={`/billing/registrations/${r.id}`} className="vpms-billing-link">
                              收银
                            </Link>
                          ) : null}
                          <RegistrationRowActions
                            registrationId={r.id}
                            showCall={canOpRow && r.status === "Waiting"}
                            showComplete={canOpRow && r.status === "Consulting"}
                            showCancel={
                              canOpRow && (r.status === "Waiting" || r.status === "Consulting")
                            }
                          />
                        </div>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </section>
    </main>
  );
}

function statusClass(s: string): string {
  if (s === "Waiting") return "vpms-status-waiting";
  if (s === "Consulting") return "vpms-status-consulting";
  if (s === "Pending_Payment") return "vpms-status-pending";
  return "vpms-status-done";
}
