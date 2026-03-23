"use server";

import { revalidatePath } from "next/cache";
import { desc, eq, sql } from "drizzle-orm";
import { drugs, getDb, inventoryTransactions, staffUsers } from "@/db";
import { canManageInventory } from "@/lib/auth/permissions";
import { getSession } from "@/lib/auth/session";

export type StockInboundResult =
  | { success: true }
  | { success: false; message: string };

export type DrugOptionForInbound = {
  id: string;
  name: string;
  spec: string | null;
  unit: string;
};

/**
 * 手工入库：增加库存并写入 inventory_transactions（tx_type=in，ref_type=manual_in）。
 * 可选 occurredAtIso 覆盖流水时间（如补录）；缺省为服务端当前时间。
 */
export async function recordStockInbound(input: {
  drugId: string;
  quantity: string;
  note?: string;
  occurredAtIso?: string | null;
}): Promise<StockInboundResult> {
  const session = await getSession();
  if (!session) {
    return { success: false, message: "请先登录" };
  }
  if (!canManageInventory(session)) {
    return { success: false, message: "当前角色无权入库（仅前台/院长）" };
  }

  const drugId = String(input.drugId ?? "").trim();
  const qtyRaw = String(input.quantity ?? "").trim();
  const note = String(input.note ?? "").trim() || null;
  const q = Number(qtyRaw);

  if (!drugId) {
    return { success: false, message: "请选择药品" };
  }
  if (!Number.isFinite(q) || q <= 0) {
    return { success: false, message: "入库数量须为大于 0 的数字" };
  }

  let at = new Date();
  if (input.occurredAtIso) {
    const parsed = new Date(input.occurredAtIso);
    if (!Number.isNaN(parsed.getTime())) {
      at = parsed;
    }
  }
  if (at.getTime() > Date.now() + 60_000) {
    return { success: false, message: "入库时间不能明显晚于当前时间" };
  }

  const qtyStr = String(q);

  try {
    const db = getDb();
    await db.transaction(async (tx) => {
      const [row] = await tx
        .select({
          id: drugs.id,
          name: drugs.name,
          isActive: drugs.isActive,
        })
        .from(drugs)
        .where(eq(drugs.id, drugId))
        .for("update")
        .limit(1);

      if (!row) {
        throw new Error("DRUG_NOT_FOUND");
      }
      if (!row.isActive) {
        throw new Error("INACTIVE");
      }

      await tx
        .update(drugs)
        .set({
          stockQty: sql`${drugs.stockQty} + ${qtyStr}::numeric`,
          updatedAt: at,
        })
        .where(eq(drugs.id, drugId));

      await tx.insert(inventoryTransactions).values({
        drugId,
        txType: "in",
        qtyDelta: qtyStr,
        refType: "manual_in",
        refId: null,
        note,
        createdBy: session.userId,
        createdAt: at,
      });
    });

    revalidatePath("/");
    revalidatePath("/inventory");
    return { success: true };
  } catch (e) {
    const msg = e instanceof Error ? e.message : "";
    if (msg === "DRUG_NOT_FOUND") return { success: false, message: "未找到该药品" };
    if (msg === "INACTIVE") return { success: false, message: "该药品已停用，无法入库" };
    console.error(e);
    return { success: false, message: "入库失败" };
  }
}

export type RecentInboundRow = {
  id: string;
  drugName: string;
  qtyDelta: string;
  note: string | null;
  createdAt: Date;
  operatorName: string | null;
};

export async function listRecentInboundTransactions(limit = 25): Promise<RecentInboundRow[]> {
  const session = await getSession();
  if (!session) return [];
  try {
    const db = getDb();
    const take = Math.min(Math.max(Number(limit) || 25, 1), 100);
    const rows = await db
      .select({
        id: inventoryTransactions.id,
        drugName: drugs.name,
        qtyDelta: inventoryTransactions.qtyDelta,
        note: inventoryTransactions.note,
        createdAt: inventoryTransactions.createdAt,
        operatorName: staffUsers.displayName,
      })
      .from(inventoryTransactions)
      .innerJoin(drugs, eq(drugs.id, inventoryTransactions.drugId))
      .leftJoin(staffUsers, eq(staffUsers.id, inventoryTransactions.createdBy))
      .where(eq(inventoryTransactions.txType, "in"))
      .orderBy(desc(inventoryTransactions.createdAt))
      .limit(take);

    return rows.map((r) => ({
      id: r.id,
      drugName: r.drugName,
      qtyDelta: r.qtyDelta,
      note: r.note,
      createdAt: r.createdAt instanceof Date ? r.createdAt : new Date(r.createdAt),
      operatorName: r.operatorName,
    }));
  } catch (e) {
    console.error(e);
    return [];
  }
}
