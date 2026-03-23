"use server";

import { revalidatePath } from "next/cache";
import type { MedicalRecordMutationResult } from "@/actions/medical-records";
import { and, asc, eq, inArray, sql } from "drizzle-orm";
import { getDb, drugs, medicalRecords, prescriptionLines, registrations } from "@/db";
import { canEditMedicalRecord } from "@/lib/auth/permissions";
import { getSession } from "@/lib/auth/session";

export type DrugOptionForRx = {
  id: string;
  name: string;
  spec: string | null;
  unit: string;
  retailPrice: string;
};

export type PrescriptionLineInput = {
  drugId: string;
  dosage: string;
  frequency: string;
  days: number | null;
  usageText: string;
  quantity: string;
};

function roundMoney2(a: number): string {
  if (!Number.isFinite(a)) return "0.00";
  return (Math.round(a * 100) / 100).toFixed(2);
}

export async function listActiveDrugsForRx(): Promise<DrugOptionForRx[]> {
  const session = await getSession();
  if (!session) return [];
  try {
    const db = getDb();
    return db
      .select({
        id: drugs.id,
        name: drugs.name,
        spec: drugs.spec,
        unit: drugs.unit,
        retailPrice: drugs.retailPrice,
      })
      .from(drugs)
      .where(eq(drugs.isActive, true))
      .orderBy(asc(drugs.name));
  } catch (e) {
    console.error(e);
    return [];
  }
}

async function assertCanReplacePrescription(
  db: ReturnType<typeof getDb>,
  session: NonNullable<Awaited<ReturnType<typeof getSession>>>,
  registrationId: string,
  medicalRecordId: string
): Promise<
  | { ok: true; petId: string }
  | { ok: false; message: string }
> {
  const rid = String(registrationId ?? "").trim();
  const mrid = String(medicalRecordId ?? "").trim();
  if (!rid || !mrid) {
    return { ok: false, message: "缺少挂号或病历 ID" };
  }

  const [reg] = await db
    .select({
      id: registrations.id,
      petId: registrations.petId,
      doctorId: registrations.doctorId,
      status: registrations.status,
    })
    .from(registrations)
    .where(and(eq(registrations.id, rid), sql`${registrations.queueDate} = CURRENT_DATE`))
    .limit(1);

  if (!reg) {
    return { ok: false, message: "未找到当日挂号记录" };
  }

  if (!canEditMedicalRecord(session, reg.doctorId)) {
    return { ok: false, message: "当前角色无权编辑该处方" };
  }

  if (
    reg.status !== "Consulting" &&
    reg.status !== "Completed" &&
    reg.status !== "Pending_Payment"
  ) {
    return { ok: false, message: "当前挂号状态不可保存处方" };
  }

  const [mr] = await db
    .select({
      id: medicalRecords.id,
      registrationId: medicalRecords.registrationId,
      isVoided: medicalRecords.isVoided,
      petId: medicalRecords.petId,
    })
    .from(medicalRecords)
    .where(eq(medicalRecords.id, mrid))
    .limit(1);

  if (!mr) {
    return { ok: false, message: "未找到病历" };
  }
  if (mr.registrationId !== rid) {
    return { ok: false, message: "病历与挂号不匹配" };
  }
  if (mr.isVoided) {
    return { ok: false, message: "病历已作废，不可修改处方" };
  }

  return { ok: true, petId: mr.petId };
}

export async function replacePrescriptionLines(
  registrationId: string,
  medicalRecordId: string,
  lines: PrescriptionLineInput[]
): Promise<MedicalRecordMutationResult> {
  const session = await getSession();
  if (!session) {
    return { success: false, message: "请先登录" };
  }

  try {
    const db = getDb();
    const gate = await assertCanReplacePrescription(db, session, registrationId, medicalRecordId);
    if (!gate.ok) {
      return { success: false, message: gate.message };
    }

    const normalized: PrescriptionLineInput[] = (lines ?? []).map((l) => ({
      drugId: String(l.drugId ?? "").trim(),
      dosage: String(l.dosage ?? "").trim(),
      frequency: String(l.frequency ?? "").trim(),
      days: l.days === null || l.days === undefined || Number.isNaN(Number(l.days)) ? null : Number(l.days),
      usageText: String(l.usageText ?? "").trim(),
      quantity: String(l.quantity ?? "").trim(),
    }));

    for (const l of normalized) {
      if (!l.drugId) {
        return { success: false, message: "请选择药品" };
      }
      if (!l.dosage || !l.frequency) {
        return { success: false, message: "每条处方需填写剂量与频次" };
      }
      const qty = Number(l.quantity);
      if (!Number.isFinite(qty) || qty <= 0) {
        return { success: false, message: "数量须为大于 0 的数字" };
      }
      if (l.days !== null && (!Number.isInteger(l.days) || l.days < 0)) {
        return { success: false, message: "天数须为非负整数或留空" };
      }
    }

    const drugIds = [...new Set(normalized.map((l) => l.drugId))];
    if (drugIds.length === 0) {
      await db.transaction(async (tx) => {
        await tx
          .delete(prescriptionLines)
          .where(eq(prescriptionLines.medicalRecordId, medicalRecordId));
      });
      revalidatePath(`/registrations/${registrationId}/record`);
      revalidatePath("/registrations");
      revalidatePath(`/pets/${gate.petId}`);
      revalidatePath(`/records/${medicalRecordId}`);
      return { success: true };
    }

    const drugRows = await db
      .select({
        id: drugs.id,
        retailPrice: drugs.retailPrice,
        isActive: drugs.isActive,
      })
      .from(drugs)
      .where(and(inArray(drugs.id, drugIds), eq(drugs.isActive, true)));

    if (drugRows.length !== drugIds.length) {
      return { success: false, message: "存在无效或已停用的药品" };
    }

    const priceById = new Map(drugRows.map((d) => [d.id, d.retailPrice]));

    await db.transaction(async (tx) => {
      await tx
        .delete(prescriptionLines)
        .where(eq(prescriptionLines.medicalRecordId, medicalRecordId));

      for (const l of normalized) {
        const unitPriceStr = String(priceById.get(l.drugId) ?? "0");
        const up = Number(unitPriceStr);
        const qty = Number(l.quantity);
        const lineTotal = roundMoney2(up * qty);

        await tx.insert(prescriptionLines).values({
          medicalRecordId,
          drugId: l.drugId,
          dosage: l.dosage,
          frequency: l.frequency,
          days: l.days,
          usageText: l.usageText || null,
          quantity: l.quantity,
          unitPrice: unitPriceStr,
          lineTotal,
        });
      }
    });

    revalidatePath(`/registrations/${registrationId}/record`);
    revalidatePath("/registrations");
    revalidatePath(`/pets/${gate.petId}`);
    revalidatePath(`/records/${medicalRecordId}`);
    return { success: true };
  } catch (e) {
    console.error(e);
    return { success: false, message: "保存处方失败" };
  }
}
