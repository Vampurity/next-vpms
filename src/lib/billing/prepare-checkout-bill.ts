import { and, asc, desc, eq, sql } from "drizzle-orm";
import {
  billLineItems,
  bills,
  drugs,
  getDb,
  medicalRecords,
  prescriptionLines,
  recordServiceLines,
  registrations,
} from "@/db";
import { feesForVisitType } from "./visit-fees";

function roundMoney2(n: number): string {
  if (!Number.isFinite(n)) return "0.00";
  return (Math.round(n * 100) / 100).toFixed(2);
}

export type PrepareCheckoutResult =
  | { ok: true; billId: string; totalAmount: string }
  | { ok: false; message: string };

type LineInput = {
  itemType: string;
  description: string;
  quantity: string;
  unitPrice: string;
  amount: string;
  refType: string | null;
  refId: string | null;
};

/**
 * 为当日「待缴费」挂号生成或刷新 pending 账单：挂号费、诊查费、处方明细、检查/服务明细（若有）。
 */
export async function prepareCheckoutBill(
  registrationId: string,
  createdByStaffId: string | null
): Promise<PrepareCheckoutResult> {
  const rid = String(registrationId ?? "").trim();
  if (!rid) {
    return { ok: false, message: "缺少挂号 ID" };
  }

  const db = getDb();

  const [reg] = await db
    .select({
      id: registrations.id,
      petId: registrations.petId,
      visitType: registrations.visitType,
      status: registrations.status,
    })
    .from(registrations)
    .where(
      and(
        eq(registrations.id, rid),
        sql`${registrations.queueDate} = CURRENT_DATE`,
        eq(registrations.status, "Pending_Payment")
      )
    )
    .limit(1);

  if (!reg) {
    return { ok: false, message: "仅当日「待缴费」挂号可生成账单" };
  }

  const fees = feesForVisitType(reg.visitType);

  const [mr] = await db
    .select({ id: medicalRecords.id })
    .from(medicalRecords)
    .where(
      and(eq(medicalRecords.registrationId, rid), eq(medicalRecords.isVoided, false))
    )
    .limit(1);

  const lines: LineInput[] = [
    {
      itemType: "registration_fee",
      description: "挂号费",
      quantity: "1",
      unitPrice: fees.registration,
      amount: fees.registration,
      refType: null,
      refId: null,
    },
    {
      itemType: "consultation_fee",
      description: "诊查费",
      quantity: "1",
      unitPrice: fees.consultation,
      amount: fees.consultation,
      refType: null,
      refId: null,
    },
  ];

  if (mr) {
    const rxRows = await db
      .select({
        id: prescriptionLines.id,
        drugName: drugs.name,
        spec: drugs.spec,
        quantity: prescriptionLines.quantity,
        unitPrice: prescriptionLines.unitPrice,
        lineTotal: prescriptionLines.lineTotal,
      })
      .from(prescriptionLines)
      .innerJoin(drugs, eq(drugs.id, prescriptionLines.drugId))
      .where(eq(prescriptionLines.medicalRecordId, mr.id))
      .orderBy(asc(prescriptionLines.createdAt));

    for (const row of rxRows) {
      const spec = row.spec ? ` / ${row.spec}` : "";
      lines.push({
        itemType: "drug",
        description: `药品：${row.drugName}${spec}`,
        quantity: String(row.quantity),
        unitPrice: String(row.unitPrice),
        amount: String(row.lineTotal),
        refType: "prescription_line",
        refId: row.id,
      });
    }

    const svcRows = await db
      .select({
        id: recordServiceLines.id,
        description: recordServiceLines.description,
        quantity: recordServiceLines.quantity,
        unitPrice: recordServiceLines.unitPrice,
        lineTotal: recordServiceLines.lineTotal,
      })
      .from(recordServiceLines)
      .where(eq(recordServiceLines.medicalRecordId, mr.id))
      .orderBy(asc(recordServiceLines.createdAt));

    for (const row of svcRows) {
      lines.push({
        itemType: "service",
        description: `服务：${row.description}`,
        quantity: String(row.quantity),
        unitPrice: String(row.unitPrice),
        amount: String(row.lineTotal),
        refType: "record_service_line",
        refId: row.id,
      });
    }
  }

  let sum = 0;
  for (const l of lines) {
    sum += Number(l.amount);
  }
  const total = roundMoney2(sum);

  let resolvedBillId = "";

  try {
    await db.transaction(async (tx) => {
      const pending = await tx
        .select({ id: bills.id })
        .from(bills)
        .where(and(eq(bills.registrationId, rid), eq(bills.status, "pending")))
        .orderBy(desc(bills.createdAt));

      let billId: string;
      if (pending.length === 0) {
        const [ins] = await tx
          .insert(bills)
          .values({
            registrationId: rid,
            petId: reg.petId,
            medicalRecordId: mr?.id ?? null,
            totalAmount: total,
            status: "pending",
            createdBy: createdByStaffId,
          })
          .returning({ id: bills.id });
        billId = ins.id;
      } else {
        billId = pending[0].id;
        for (const b of pending.slice(1)) {
          await tx.delete(bills).where(eq(bills.id, b.id));
        }
        await tx
          .update(bills)
          .set({
            medicalRecordId: mr?.id ?? null,
            totalAmount: total,
            updatedAt: new Date(),
          })
          .where(eq(bills.id, billId));
      }

      await tx.delete(billLineItems).where(eq(billLineItems.billId, billId));

      for (const l of lines) {
        await tx.insert(billLineItems).values({
          billId,
          itemType: l.itemType,
          description: l.description,
          quantity: l.quantity,
          unitPrice: l.unitPrice,
          amount: l.amount,
          refType: l.refType,
          refId: l.refId,
        });
      }

      resolvedBillId = billId;
    });

    return { ok: true, billId: resolvedBillId, totalAmount: total };
  } catch (e) {
    console.error(e);
    return { ok: false, message: "生成账单失败" };
  }
}
