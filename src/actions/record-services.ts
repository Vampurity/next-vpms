"use server";

import { revalidatePath } from "next/cache";
import type { MedicalRecordMutationResult } from "@/actions/medical-records";
import { and, asc, eq, inArray, sql } from "drizzle-orm";
import {
  getDb,
  medicalRecords,
  recordServiceLines,
  registrations,
  serviceCatalog,
} from "@/db";
import { canEditMedicalRecord } from "@/lib/auth/permissions";
import { getSession } from "@/lib/auth/session";

export type ServiceOptionForRecord = {
  id: string;
  name: string;
  category: string | null;
  unitPrice: string;
};

export type RecordServiceLineInput = {
  serviceId: string;
  quantity: string;
};

function roundMoney2(a: number): string {
  if (!Number.isFinite(a)) return "0.00";
  return (Math.round(a * 100) / 100).toFixed(2);
}

export async function listActiveServicesForRecord(): Promise<ServiceOptionForRecord[]> {
  const session = await getSession();
  if (!session) return [];
  try {
    const db = getDb();
    return db
      .select({
        id: serviceCatalog.id,
        name: serviceCatalog.name,
        category: serviceCatalog.category,
        unitPrice: serviceCatalog.unitPrice,
      })
      .from(serviceCatalog)
      .where(eq(serviceCatalog.isActive, true))
      .orderBy(asc(serviceCatalog.category), asc(serviceCatalog.name));
  } catch (e) {
    console.error(e);
    return [];
  }
}

async function assertCanMutateRecordServices(
  db: ReturnType<typeof getDb>,
  session: NonNullable<Awaited<ReturnType<typeof getSession>>>,
  registrationId: string,
  medicalRecordId: string
): Promise<{ ok: true; petId: string } | { ok: false; message: string }> {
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
    return { ok: false, message: "当前角色无权编辑检查/服务项目" };
  }

  if (
    reg.status !== "Consulting" &&
    reg.status !== "Completed" &&
    reg.status !== "Pending_Payment"
  ) {
    return { ok: false, message: "当前挂号状态不可保存检查/服务项目" };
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
    return { ok: false, message: "病历已作废，不可修改检查/服务项目" };
  }

  return { ok: true, petId: mr.petId };
}

export async function replaceRecordServiceLines(
  registrationId: string,
  medicalRecordId: string,
  lines: RecordServiceLineInput[]
): Promise<MedicalRecordMutationResult> {
  const session = await getSession();
  if (!session) {
    return { success: false, message: "请先登录" };
  }

  try {
    const db = getDb();
    const gate = await assertCanMutateRecordServices(db, session, registrationId, medicalRecordId);
    if (!gate.ok) {
      return { success: false, message: gate.message };
    }

    const normalized: RecordServiceLineInput[] = (lines ?? []).map((l) => ({
      serviceId: String(l.serviceId ?? "").trim(),
      quantity: String(l.quantity ?? "").trim(),
    }));

    for (const l of normalized) {
      if (!l.serviceId) {
        return { success: false, message: "请选择诊疗项目" };
      }
      const qty = Number(l.quantity);
      if (!Number.isFinite(qty) || qty <= 0) {
        return { success: false, message: "数量须为大于 0 的数字" };
      }
    }

    const serviceIds = [...new Set(normalized.map((l) => l.serviceId))];
    if (serviceIds.length === 0) {
      await db.transaction(async (tx) => {
        await tx
          .delete(recordServiceLines)
          .where(eq(recordServiceLines.medicalRecordId, medicalRecordId));
      });
      revalidatePath(`/registrations/${registrationId}/record`);
      revalidatePath("/registrations");
      revalidatePath(`/pets/${gate.petId}`);
      revalidatePath(`/records/${medicalRecordId}`);
      return { success: true };
    }

    const svcRows = await db
      .select({
        id: serviceCatalog.id,
        name: serviceCatalog.name,
        unitPrice: serviceCatalog.unitPrice,
        isActive: serviceCatalog.isActive,
      })
      .from(serviceCatalog)
      .where(and(inArray(serviceCatalog.id, serviceIds), eq(serviceCatalog.isActive, true)));

    if (svcRows.length !== serviceIds.length) {
      return { success: false, message: "存在无效或已停用的诊疗项目" };
    }

    const metaById = new Map(svcRows.map((s) => [s.id, s]));

    await db.transaction(async (tx) => {
      await tx
        .delete(recordServiceLines)
        .where(eq(recordServiceLines.medicalRecordId, medicalRecordId));

      for (const l of normalized) {
        const meta = metaById.get(l.serviceId);
        if (!meta) continue;
        const unitPriceStr = String(meta.unitPrice);
        const up = Number(unitPriceStr);
        const qty = Number(l.quantity);
        const lineTotal = roundMoney2(up * qty);

        await tx.insert(recordServiceLines).values({
          medicalRecordId,
          serviceId: l.serviceId,
          description: meta.name,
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
    return { success: false, message: "保存检查/服务项目失败" };
  }
}
