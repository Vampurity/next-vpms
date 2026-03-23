import { and, eq, inArray, isNotNull, sql, sum } from "drizzle-orm";
import type { Db } from "@/db";
import { bills, registrations } from "@/db";

export type TodayDashboardStats = {
  /** 今日已进入接诊或之后状态的挂号数（候诊、已取消不计入） */
  visitsToday: number;
  /** 今日已支付账单金额合计（元） */
  revenueToday: number;
  /** 今日队列关联的待支付账单数 */
  pendingBillsToday: number;
};

export async function getTodayDashboardStats(db: Db): Promise<TodayDashboardStats> {
  const [visitRow] = await db
    .select({ n: sql<number>`count(*)::int` })
    .from(registrations)
    .where(
      and(
        sql`${registrations.queueDate} = CURRENT_DATE`,
        inArray(registrations.status, ["Consulting", "Pending_Payment", "Completed"])
      )
    );

  const [revRow] = await db
    .select({ total: sum(bills.totalAmount) })
    .from(bills)
    .where(
      and(
        eq(bills.status, "paid"),
        isNotNull(bills.paidAt),
        sql`(${bills.paidAt})::date = CURRENT_DATE`
      )
    );

  const [pendingRow] = await db
    .select({ n: sql<number>`count(*)::int` })
    .from(bills)
    .innerJoin(registrations, eq(registrations.id, bills.registrationId))
    .where(
      and(eq(bills.status, "pending"), sql`${registrations.queueDate} = CURRENT_DATE`)
    );

  const revenueRaw = revRow?.total;
  const revenueNum =
    revenueRaw === null || revenueRaw === undefined ? 0 : Number(revenueRaw);

  return {
    visitsToday: visitRow?.n ?? 0,
    revenueToday: Number.isFinite(revenueNum) ? revenueNum : 0,
    pendingBillsToday: pendingRow?.n ?? 0,
  };
}
