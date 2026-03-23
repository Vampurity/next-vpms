import { asc, eq } from "drizzle-orm";
import Link from "next/link";
import { notFound } from "next/navigation";
import { PrintReceiptButton } from "@/components/PrintReceiptButton";
import { billLineItems, bills, getDb, owners, pets } from "@/db";
import { paymentMethodLabelZh } from "@/lib/billing/payment-labels";
import { getSession } from "@/lib/auth/session";

export const dynamic = "force-dynamic";

type Props = { params: Promise<{ billId: string }> };

export default async function BillingReceiptPage({ params }: Props) {
  const { billId } = await params;
  const session = await getSession();
  if (!session) {
    notFound();
  }

  const db = getDb();

  const [row] = await db
    .select({
      id: bills.id,
      totalAmount: bills.totalAmount,
      status: bills.status,
      paymentMethod: bills.paymentMethod,
      paidAt: bills.paidAt,
      petNickname: pets.nickname,
      ownerName: owners.name,
      ownerPhone: owners.phone,
    })
    .from(bills)
    .innerJoin(pets, eq(pets.id, bills.petId))
    .innerJoin(owners, eq(owners.id, pets.ownerId))
    .where(eq(bills.id, billId))
    .limit(1);

  if (!row || row.status !== "paid" || !row.paidAt || !row.paymentMethod) {
    notFound();
  }

  const lines = await db
    .select({
      description: billLineItems.description,
      quantity: billLineItems.quantity,
      amount: billLineItems.amount,
    })
    .from(billLineItems)
    .where(eq(billLineItems.billId, billId))
    .orderBy(asc(billLineItems.createdAt));

  const paidAt = row.paidAt instanceof Date ? row.paidAt : new Date(String(row.paidAt));

  return (
    <main className="vpms-main vpms-receipt-wrap">
      <div className="vpms-no-print" style={{ marginBottom: 16 }}>
        <Link href="/billing">← 返回收银台</Link>
        <span className="vpms-muted"> · </span>
        <PrintReceiptButton />
      </div>

      <article className="vpms-receipt">
        <header className="vpms-receipt-header">
          <div className="vpms-receipt-logo" aria-hidden>
            VPMS
          </div>
          <h1 className="vpms-receipt-title">消费凭证</h1>
          <p className="vpms-receipt-meta">宠物医院管理系统 · 演示小票</p>
        </header>

        <section className="vpms-receipt-block">
          <p>
            <span className="vpms-receipt-k">时间</span>
            {paidAt.toLocaleString("zh-CN")}
          </p>
          <p>
            <span className="vpms-receipt-k">宠物</span>
            {row.petNickname}
          </p>
          <p>
            <span className="vpms-receipt-k">主人</span>
            {row.ownerName} {row.ownerPhone}
          </p>
          <p>
            <span className="vpms-receipt-k">支付</span>
            {paymentMethodLabelZh(row.paymentMethod)}
          </p>
        </section>

        <table className="vpms-receipt-lines">
          <thead>
            <tr>
              <th>项目</th>
              <th>数量</th>
              <th>小计</th>
            </tr>
          </thead>
          <tbody>
            {lines.map((l, idx) => (
              <tr key={idx}>
                <td>{l.description}</td>
                <td>{l.quantity}</td>
                <td>¥{l.amount}</td>
              </tr>
            ))}
          </tbody>
        </table>

        <footer className="vpms-receipt-footer">
          <p className="vpms-receipt-total">合计：¥{row.totalAmount}</p>
          <p className="vpms-receipt-sign">医师签字：_____________</p>
          <p className="vpms-receipt-thanks">谢谢惠顾，祝毛孩早日康复</p>
        </footer>
      </article>
    </main>
  );
}
