import { and, asc, desc, eq, isNotNull, sql, sum } from "drizzle-orm";
import type { Db } from "@/db";
import {
  billLineItems,
  bills,
  drugs,
  prescriptionLines,
  recordServiceLines,
} from "@/db";

function num(raw: string | null | undefined): number {
  if (raw === null || raw === undefined) return 0;
  const n = Number(raw);
  return Number.isFinite(n) ? n : 0;
}

function paidInRangeClause(from: string, to: string) {
  return and(
    eq(bills.status, "paid"),
    isNotNull(bills.paidAt),
    sql`(${bills.paidAt})::date >= ${from}`,
    sql`(${bills.paidAt})::date <= ${to}`
  );
}

export type RevenueByDayRow = {
  day: string;
  billCount: number;
  revenue: number;
};

export async function getRevenueByDay(db: Db, from: string, to: string): Promise<RevenueByDayRow[]> {
  const rows = await db
    .select({
      day: sql<string>`to_char((${bills.paidAt})::date, 'YYYY-MM-DD')`,
      billCount: sql<number>`count(distinct ${bills.id})::int`,
      revenue: sum(bills.totalAmount),
    })
    .from(bills)
    .where(paidInRangeClause(from, to))
    .groupBy(sql`(${bills.paidAt})::date`)
    .orderBy(asc(sql`(${bills.paidAt})::date`));

  return rows.map((r) => ({
    day: r.day,
    billCount: r.billCount ?? 0,
    revenue: num(r.revenue),
  }));
}

export type PaymentSplitRow = {
  method: string;
  billCount: number;
  revenue: number;
};

export async function getPaymentMethodSplit(db: Db, from: string, to: string): Promise<PaymentSplitRow[]> {
  const rows = await db
    .select({
      method: bills.paymentMethod,
      billCount: sql<number>`count(*)::int`,
      revenue: sum(bills.totalAmount),
    })
    .from(bills)
    .where(and(paidInRangeClause(from, to), isNotNull(bills.paymentMethod)))
    .groupBy(bills.paymentMethod)
    .orderBy(desc(sum(bills.totalAmount)));

  return rows
    .filter((r) => r.method)
    .map((r) => ({
      method: r.method as string,
      billCount: r.billCount ?? 0,
      revenue: num(r.revenue),
    }));
}

export type ItemTypeMixRow = {
  itemType: string;
  lineCount: number;
  revenue: number;
};

export async function getRevenueByBillLineType(
  db: Db,
  from: string,
  to: string
): Promise<ItemTypeMixRow[]> {
  const rows = await db
    .select({
      itemType: billLineItems.itemType,
      lineCount: sql<number>`count(*)::int`,
      revenue: sum(billLineItems.amount),
    })
    .from(billLineItems)
    .innerJoin(bills, eq(bills.id, billLineItems.billId))
    .where(paidInRangeClause(from, to))
    .groupBy(billLineItems.itemType)
    .orderBy(desc(sum(billLineItems.amount)));

  return rows.map((r) => ({
    itemType: r.itemType,
    lineCount: r.lineCount ?? 0,
    revenue: num(r.revenue),
  }));
}

export type TopDrugRow = {
  drugId: string;
  drugName: string;
  spec: string | null;
  revenue: number;
  quantity: number;
};

export async function getTopDrugsByRevenue(
  db: Db,
  from: string,
  to: string,
  limit = 25
): Promise<TopDrugRow[]> {
  const rows = await db
    .select({
      drugId: drugs.id,
      drugName: drugs.name,
      spec: drugs.spec,
      revenue: sum(billLineItems.amount),
      quantity: sql<string>`coalesce(sum(${billLineItems.quantity}::numeric), 0)::text`,
    })
    .from(billLineItems)
    .innerJoin(bills, eq(bills.id, billLineItems.billId))
    .innerJoin(prescriptionLines, eq(prescriptionLines.id, billLineItems.refId))
    .innerJoin(drugs, eq(drugs.id, prescriptionLines.drugId))
    .where(
      and(
        paidInRangeClause(from, to),
        eq(billLineItems.itemType, "drug"),
        eq(billLineItems.refType, "prescription_line")
      )
    )
    .groupBy(drugs.id, drugs.name, drugs.spec)
    .orderBy(desc(sum(billLineItems.amount)))
    .limit(limit);

  return rows.map((r) => ({
    drugId: r.drugId,
    drugName: r.drugName,
    spec: r.spec,
    revenue: num(r.revenue),
    quantity: num(r.quantity),
  }));
}

export type TopServiceRow = {
  rowKey: string;
  description: string;
  revenue: number;
  quantity: number;
};

export async function getTopServicesByRevenue(
  db: Db,
  from: string,
  to: string,
  limit = 25
): Promise<TopServiceRow[]> {
  const rows = await db
    .select({
      rowKey: sql<string>`min(${recordServiceLines.id}::text)`,
      description: recordServiceLines.description,
      revenue: sum(billLineItems.amount),
      quantity: sql<string>`coalesce(sum(${billLineItems.quantity}::numeric), 0)::text`,
    })
    .from(billLineItems)
    .innerJoin(bills, eq(bills.id, billLineItems.billId))
    .innerJoin(recordServiceLines, eq(recordServiceLines.id, billLineItems.refId))
    .where(
      and(
        paidInRangeClause(from, to),
        eq(billLineItems.itemType, "service"),
        eq(billLineItems.refType, "record_service_line")
      )
    )
    .groupBy(recordServiceLines.description)
    .orderBy(desc(sum(billLineItems.amount)))
    .limit(limit);

  return rows.map((r) => ({
    rowKey: r.rowKey,
    description: r.description,
    revenue: num(r.revenue),
    quantity: num(r.quantity),
  }));
}

export type ReportRangeSummary = {
  totalRevenue: number;
  paidBillCount: number;
  avgTicket: number;
};

export async function getReportRangeSummary(db: Db, from: string, to: string): Promise<ReportRangeSummary> {
  const [row] = await db
    .select({
      paidBillCount: sql<number>`count(*)::int`,
      totalRevenue: sum(bills.totalAmount),
    })
    .from(bills)
    .where(paidInRangeClause(from, to));

  const totalRevenue = num(row?.totalRevenue);
  const paidBillCount = row?.paidBillCount ?? 0;
  const avgTicket = paidBillCount > 0 ? totalRevenue / paidBillCount : 0;

  return { totalRevenue, paidBillCount, avgTicket };
}
