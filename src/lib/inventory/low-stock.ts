import { and, asc, eq, sql } from "drizzle-orm";
import type { Db } from "@/db";
import { drugs } from "@/db";

export type LowStockDrugRow = {
  id: string;
  name: string;
  spec: string | null;
  unit: string;
  stockQty: string;
  alertThreshold: string;
};

/** 在营药品且当前库存 ≤ 预警阈值（含阈值与库存均为 0 的临界情况）。 */
export async function getLowStockDrugs(db: Db): Promise<LowStockDrugRow[]> {
  return db
    .select({
      id: drugs.id,
      name: drugs.name,
      spec: drugs.spec,
      unit: drugs.unit,
      stockQty: drugs.stockQty,
      alertThreshold: drugs.alertThreshold,
    })
    .from(drugs)
    .where(
      and(
        eq(drugs.isActive, true),
        sql`${drugs.stockQty}::numeric <= ${drugs.alertThreshold}::numeric`
      )
    )
    .orderBy(asc(drugs.name));
}

export type DrugStockListRow = LowStockDrugRow & { isLow: boolean };

/** 在营药品全表，附带是否低于阈值（库存页一览）。 */
export async function listActiveDrugsStockOverview(db: Db): Promise<DrugStockListRow[]> {
  const rows = await db
    .select({
      id: drugs.id,
      name: drugs.name,
      spec: drugs.spec,
      unit: drugs.unit,
      stockQty: drugs.stockQty,
      alertThreshold: drugs.alertThreshold,
    })
    .from(drugs)
    .where(eq(drugs.isActive, true))
    .orderBy(asc(drugs.name));

  return rows.map((r) => ({
    ...r,
    isLow: Number(r.stockQty) <= Number(r.alertThreshold),
  }));
}
