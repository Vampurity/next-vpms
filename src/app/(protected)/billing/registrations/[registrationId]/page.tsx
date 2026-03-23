import { and, asc, desc, eq, sql } from "drizzle-orm";
import Link from "next/link";
import { notFound, redirect } from "next/navigation";
import { BillingPayForm } from "@/components/BillingPayForm";
import { billLineItems, bills, getDb, owners, pets, registrations, staffUsers } from "@/db";
import { prepareCheckoutBill } from "@/lib/billing/prepare-checkout-bill";
import { canProcessBilling } from "@/lib/auth/permissions";
import { registrationStatusLabelZh, visitTypeLabelZh } from "@/lib/registration-labels";
import { getSession } from "@/lib/auth/session";

export const dynamic = "force-dynamic";

type Props = { params: Promise<{ registrationId: string }> };

export default async function BillingCheckoutPage({ params }: Props) {
  const { registrationId } = await params;
  const session = await getSession();
  if (!session || !canProcessBilling(session)) {
    notFound();
  }

  let dbError: string | null = null;
  let reg: {
    id: string;
    status: string;
    visitType: string;
    queueNumber: number;
    petId: string;
    petNickname: string;
    ownerName: string;
    ownerPhone: string;
    doctorName: string;
  } | null = null;
  let prepError: string | null = null;
  let billId: string | null = null;
  let totalAmount: string | null = null;
  let lines: {
    id: string;
    description: string;
    quantity: string;
    unitPrice: string;
    amount: string;
    itemType: string;
  }[] = [];

  try {
    const db = getDb();

    const [row] = await db
      .select({
        id: registrations.id,
        status: registrations.status,
        visitType: registrations.visitType,
        queueNumber: registrations.queueNumber,
        petId: registrations.petId,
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
        and(eq(registrations.id, registrationId), sql`${registrations.queueDate} = CURRENT_DATE`)
      )
      .limit(1);

    if (!row) {
      notFound();
    }

    reg = row;

    if (row.status === "Completed") {
      const [paid] = await db
        .select({ id: bills.id })
        .from(bills)
        .where(and(eq(bills.registrationId, registrationId), eq(bills.status, "paid")))
        .orderBy(desc(bills.paidAt))
        .limit(1);
      if (paid) {
        redirect(`/billing/receipt/${paid.id}`);
      }
    }

    if (row.status !== "Pending_Payment") {
      return (
        <main className="vpms-main">
          <nav className="vpms-nav">
            <Link href="/billing">← 返回收银台</Link>
          </nav>
          <div className="vpms-alert" role="status">
            该挂号当前状态为「{registrationStatusLabelZh(row.status)}」，不在待缴费队列。请从候诊列表确认流程。
          </div>
        </main>
      );
    }

    const prep = await prepareCheckoutBill(registrationId, session.userId);
    if (!prep.ok) {
      prepError = prep.message;
    } else {
      billId = prep.billId;
      totalAmount = prep.totalAmount;
      lines = await db
        .select({
          id: billLineItems.id,
          description: billLineItems.description,
          quantity: billLineItems.quantity,
          unitPrice: billLineItems.unitPrice,
          amount: billLineItems.amount,
          itemType: billLineItems.itemType,
        })
        .from(billLineItems)
        .where(eq(billLineItems.billId, prep.billId))
        .orderBy(asc(billLineItems.createdAt));
    }
  } catch (e) {
    console.error(e);
    dbError =
      "无法连接数据库。请配置 DATABASE_URL 并执行 npm run db:push（或 db:migrate）。";
  }

  if (dbError) {
    return (
      <main className="vpms-main">
        <div className="vpms-alert" role="status">
          {dbError}
        </div>
        <p>
          <Link href="/billing">返回收银台</Link>
        </p>
      </main>
    );
  }

  if (!reg) {
    notFound();
  }

  if (prepError) {
    return (
      <main className="vpms-main">
        <nav className="vpms-nav">
          <Link href="/billing">← 返回收银台</Link>
        </nav>
        <div className="vpms-alert" role="status">
          {prepError}
        </div>
      </main>
    );
  }

  return (
    <main className="vpms-main vpms-main-wide">
      <nav className="vpms-nav">
        <Link href="/billing">← 返回待缴费列表</Link>
        {" · "}
        <Link href={`/registrations/${reg.id}/record`}>关联病历页</Link>
        {" · "}
        <Link href={`/pets/${reg.petId}`}>宠物档案</Link>
      </nav>

      <header className="vpms-header">
        <h1 className="vpms-title">收银 · 合并账单</h1>
        <p className="vpms-sub">
          排队号 {reg.queueNumber} · {visitTypeLabelZh(reg.visitType)} · 宠物 {reg.petNickname} · 主人{" "}
          {reg.ownerName}（{reg.ownerPhone}）· 接诊 {reg.doctorName}
        </p>
      </header>

      <section className="vpms-card">
        <h2 className="vpms-card-title">明细</h2>
        <p className="vpms-muted" style={{ marginBottom: 12 }}>
          含挂号费、诊查费；若已保存处方与检查项目，自动汇总药费与服务项。
        </p>
        <div className="vpms-table-wrap">
          <table className="vpms-table">
            <thead>
              <tr>
                <th>项目</th>
                <th>数量</th>
                <th>单价</th>
                <th>金额</th>
              </tr>
            </thead>
            <tbody>
              {lines.map((l) => (
                <tr key={l.id}>
                  <td>{l.description}</td>
                  <td className="vpms-nowrap">{l.quantity}</td>
                  <td className="vpms-nowrap">¥{l.unitPrice}</td>
                  <td className="vpms-nowrap">¥{l.amount}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
        <p className="vpms-billing-total">
          应收合计：<strong>¥{totalAmount}</strong>
        </p>
      </section>

      <section className="vpms-card">
        <h2 className="vpms-card-title">收款</h2>
        {billId ? <BillingPayForm billId={billId} /> : null}
      </section>
    </main>
  );
}
