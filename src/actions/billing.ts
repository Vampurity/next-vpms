"use server";

import { revalidatePath } from "next/cache";
import { and, asc, eq, sql } from "drizzle-orm";
import {
  getDb,
  bills,
  drugs,
  inventoryTransactions,
  medicalRecords,
  ownerArBalances,
  pets,
  prescriptionLines,
  registrations,
} from "@/db";
import { canProcessBilling } from "@/lib/auth/permissions";
import { getSession } from "@/lib/auth/session";

export type BillingMutationResult =
  | { success: true }
  | { success: false; message: string };

const PAYMENT_METHODS = ["Cash", "WeChat", "Alipay", "Card", "Debt"] as const;
export type PaymentMethodChoice = (typeof PAYMENT_METHODS)[number];

function roundMoney2(n: number): string {
  if (!Number.isFinite(n)) return "0.00";
  return (Math.round(n * 100) / 100).toFixed(2);
}

export async function payBill(
  billId: string,
  paymentMethodRaw: string
): Promise<BillingMutationResult> {
  const session = await getSession();
  if (!session) {
    return { success: false, message: "请先登录" };
  }
  if (!canProcessBilling(session)) {
    return { success: false, message: "当前角色无权收银（仅前台/院长）" };
  }

  const bid = String(billId ?? "").trim();
  const pm = String(paymentMethodRaw ?? "").trim() as PaymentMethodChoice;
  if (!bid) {
    return { success: false, message: "缺少账单 ID" };
  }
  if (!PAYMENT_METHODS.includes(pm)) {
    return { success: false, message: "请选择有效支付方式" };
  }

  try {
    const db = getDb();
    const now = new Date();
    let registrationIdForRevalidate: string | null = null;

    await db.transaction(async (tx) => {
      async function deductInventoryForPaidBill(
        billId: string,
        medicalRecordId: string | null,
        staffUserId: string,
        at: Date
      ): Promise<void> {
        if (!medicalRecordId) return;

        const [mr] = await tx
          .select({ id: medicalRecords.id })
          .from(medicalRecords)
          .where(
            and(eq(medicalRecords.id, medicalRecordId), eq(medicalRecords.isVoided, false))
          )
          .limit(1);

        if (!mr) return;

        const rxRows = await tx
          .select({
            lineId: prescriptionLines.id,
            drugId: prescriptionLines.drugId,
            quantity: prescriptionLines.quantity,
          })
          .from(prescriptionLines)
          .innerJoin(drugs, eq(drugs.id, prescriptionLines.drugId))
          .where(eq(prescriptionLines.medicalRecordId, mr.id))
          .orderBy(asc(prescriptionLines.drugId), asc(prescriptionLines.id));

        for (const row of rxRows) {
          const need = Number(row.quantity);
          if (!Number.isFinite(need) || need <= 0) continue;

          const [locked] = await tx
            .select({
              id: drugs.id,
              name: drugs.name,
              stockQty: drugs.stockQty,
              isActive: drugs.isActive,
            })
            .from(drugs)
            .where(eq(drugs.id, row.drugId))
            .for("update")
            .limit(1);

          if (!locked) {
            throw new Error("DRUG_NOT_FOUND");
          }
          if (!locked.isActive) {
            throw new Error(`INACTIVE_DRUG\t${locked.name}`);
          }

          const stock = Number(locked.stockQty);
          if (!Number.isFinite(stock) || stock < need) {
            const st = Number.isFinite(stock) ? stock : 0;
            throw new Error(`INSUFFICIENT_STOCK\t${locked.name}\t${st}\t${need}`);
          }

          await tx
            .update(drugs)
            .set({
              stockQty: sql`${drugs.stockQty} - ${String(need)}::numeric`,
              updatedAt: at,
            })
            .where(eq(drugs.id, row.drugId));

          await tx.insert(inventoryTransactions).values({
            drugId: row.drugId,
            txType: "out",
            qtyDelta: sql`-${String(need)}::numeric`,
            refType: "bill",
            refId: billId,
            note: `处方明细 ${row.lineId}`,
            createdBy: staffUserId,
          });
        }
      }

      const [bill] = await tx
        .select({
          id: bills.id,
          registrationId: bills.registrationId,
          petId: bills.petId,
          medicalRecordId: bills.medicalRecordId,
          totalAmount: bills.totalAmount,
          status: bills.status,
        })
        .from(bills)
        .where(eq(bills.id, bid))
        .limit(1);

      if (!bill) {
        throw new Error("NOT_FOUND");
      }
      if (bill.status !== "pending") {
        throw new Error("NOT_PENDING");
      }
      if (!bill.registrationId) {
        throw new Error("NO_REG");
      }

      const [reg] = await tx
        .select({
          id: registrations.id,
          status: registrations.status,
        })
        .from(registrations)
        .where(
          and(
            eq(registrations.id, bill.registrationId),
            sql`${registrations.queueDate} = CURRENT_DATE`
          )
        )
        .limit(1);

      if (!reg || reg.status !== "Pending_Payment") {
        throw new Error("BAD_REG");
      }

      registrationIdForRevalidate = bill.registrationId;

      await deductInventoryForPaidBill(bid, bill.medicalRecordId, session.userId, now);

      await tx
        .update(bills)
        .set({
          status: "paid",
          paymentMethod: pm,
          paidAt: now,
          updatedAt: now,
        })
        .where(eq(bills.id, bid));

      await tx
        .update(registrations)
        .set({ status: "Completed", updatedAt: now })
        .where(eq(registrations.id, bill.registrationId));

      if (pm === "Debt") {
        const [petRow] = await tx
          .select({ ownerId: pets.ownerId })
          .from(pets)
          .where(eq(pets.id, bill.petId))
          .limit(1);

        if (!petRow) {
          throw new Error("NO_PET");
        }

        const add = Number(bill.totalAmount);
        if (!Number.isFinite(add) || add < 0) {
          throw new Error("BAD_AMOUNT");
        }

        const [ar] = await tx
          .select({ balanceAmount: ownerArBalances.balanceAmount })
          .from(ownerArBalances)
          .where(eq(ownerArBalances.ownerId, petRow.ownerId))
          .limit(1);

        const newBal = roundMoney2(Number(ar?.balanceAmount ?? 0) + add);

        if (ar) {
          await tx
            .update(ownerArBalances)
            .set({ balanceAmount: newBal, updatedAt: now })
            .where(eq(ownerArBalances.ownerId, petRow.ownerId));
        } else {
          await tx.insert(ownerArBalances).values({
            ownerId: petRow.ownerId,
            balanceAmount: newBal,
            updatedAt: now,
          });
        }
      }
    });

    revalidatePath("/");
    revalidatePath("/billing");
    revalidatePath("/registrations");
    if (registrationIdForRevalidate) {
      revalidatePath(`/registrations/${registrationIdForRevalidate}/record`);
    }
    revalidatePath(`/billing/receipt/${bid}`);

    return { success: true };
  } catch (e) {
    const msg = e instanceof Error ? e.message : "";
    if (msg === "NOT_FOUND") return { success: false, message: "未找到账单" };
    if (msg === "NOT_PENDING") return { success: false, message: "该账单已结算或不可支付" };
    if (msg === "NO_REG") return { success: false, message: "账单未关联挂号" };
    if (msg === "BAD_REG") {
      return { success: false, message: "挂号非「待缴费」或已跨日，无法收款" };
    }
    if (msg === "NO_PET") return { success: false, message: "未找到宠物档案" };
    if (msg === "BAD_AMOUNT") return { success: false, message: "账单金额无效" };
    if (msg === "DRUG_NOT_FOUND") return { success: false, message: "处方关联的药品不存在，无法收款" };
    if (msg.startsWith("INACTIVE_DRUG\t")) {
      const name = msg.slice("INACTIVE_DRUG\t".length);
      return { success: false, message: `药品「${name}」已停用，无法扣减库存，请先调整处方或启用药品` };
    }
    if (msg.startsWith("INSUFFICIENT_STOCK\t")) {
      const [, name, stockStr, needStr] = msg.split("\t");
      return {
        success: false,
        message: `药品「${name}」库存不足（当前 ${stockStr}，需出库 ${needStr}），无法收款`,
      };
    }
    console.error(e);
    return { success: false, message: "收款失败" };
  }
}
