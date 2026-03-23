"use server";

import { revalidatePath } from "next/cache";
import { and, asc, eq, sql } from "drizzle-orm";
import { getDb, emrTemplates, medicalRecords, pets, registrations, staffUsers } from "@/db";
import { canEditMedicalRecord } from "@/lib/auth/permissions";
import { getSession } from "@/lib/auth/session";

export type MedicalRecordMutationResult =
  | { success: true }
  | { success: false; message: string };

export type EmrTemplateRow = {
  id: string;
  name: string;
  chiefComplaint: string | null;
  presentIllness: string | null;
  physicalExam: string | null;
  diagnosis: string | null;
  treatmentPlan: string | null;
};

export async function listActiveEmrTemplates(): Promise<EmrTemplateRow[]> {
  const session = await getSession();
  if (!session) {
    return [];
  }
  try {
    const db = getDb();
    return db
      .select({
        id: emrTemplates.id,
        name: emrTemplates.name,
        chiefComplaint: emrTemplates.chiefComplaint,
        presentIllness: emrTemplates.presentIllness,
        physicalExam: emrTemplates.physicalExam,
        diagnosis: emrTemplates.diagnosis,
        treatmentPlan: emrTemplates.treatmentPlan,
      })
      .from(emrTemplates)
      .where(eq(emrTemplates.isActive, true))
      .orderBy(asc(emrTemplates.sortOrder), asc(emrTemplates.name));
  } catch (e) {
    console.error(e);
    return [];
  }
}

export async function saveMedicalRecordFromRegistration(
  registrationId: string,
  formData: FormData
): Promise<MedicalRecordMutationResult> {
  const session = await getSession();
  if (!session) {
    return { success: false, message: "请先登录" };
  }

  const rid = String(registrationId ?? "").trim();
  if (!rid) {
    return { success: false, message: "缺少挂号 ID" };
  }

  const templateIdRaw = String(formData.get("templateId") ?? "").trim();
  const templateId = templateIdRaw || null;

  const chiefComplaint = String(formData.get("chiefComplaint") ?? "");
  const presentIllness = String(formData.get("presentIllness") ?? "");
  const physicalExam = String(formData.get("physicalExam") ?? "");
  const diagnosis = String(formData.get("diagnosis") ?? "");
  const treatmentPlan = String(formData.get("treatmentPlan") ?? "");

  try {
    const db = getDb();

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
      return { success: false, message: "未找到当日挂号记录" };
    }

    if (!canEditMedicalRecord(session, reg.doctorId)) {
      return { success: false, message: "当前角色无权编辑该病历（前台不可修改；兽医仅能编辑本人接诊）" };
    }

    const [existing] = await db
      .select({
        id: medicalRecords.id,
        isVoided: medicalRecords.isVoided,
      })
      .from(medicalRecords)
      .where(eq(medicalRecords.registrationId, rid))
      .limit(1);

    if (existing?.isVoided) {
      return { success: false, message: "该病历已作废，不可再修改" };
    }

    if (!existing && reg.status !== "Consulting") {
      return { success: false, message: "仅「就诊中」可新建病历；请先叫号" };
    }

    if (
      existing &&
      reg.status !== "Consulting" &&
      reg.status !== "Completed" &&
      reg.status !== "Pending_Payment"
    ) {
      return { success: false, message: "当前挂号状态不可保存病历" };
    }

    if (templateId) {
      const [tpl] = await db
        .select({ id: emrTemplates.id })
        .from(emrTemplates)
        .where(and(eq(emrTemplates.id, templateId), eq(emrTemplates.isActive, true)))
        .limit(1);
      if (!tpl) {
        return { success: false, message: "所选模板无效或已停用" };
      }
    }

    const now = new Date();

    if (existing) {
      await db
        .update(medicalRecords)
        .set({
          templateId: templateId ?? null,
          chiefComplaint,
          presentIllness,
          physicalExam,
          diagnosis,
          treatmentPlan,
          updatedAt: now,
        })
        .where(eq(medicalRecords.id, existing.id));
    } else {
      await db.insert(medicalRecords).values({
        registrationId: rid,
        petId: reg.petId,
        doctorId: reg.doctorId,
        templateId: templateId ?? null,
        chiefComplaint,
        presentIllness,
        physicalExam,
        diagnosis,
        treatmentPlan,
      });
    }

    revalidatePath(`/registrations/${rid}/record`);
    revalidatePath("/registrations");
    revalidatePath(`/pets/${reg.petId}`);
    return { success: true };
  } catch (e) {
    console.error(e);
    return { success: false, message: "保存失败" };
  }
}

export async function voidMedicalRecord(
  medicalRecordId: string,
  reason: string
): Promise<MedicalRecordMutationResult> {
  const session = await getSession();
  if (!session) {
    return { success: false, message: "请先登录" };
  }

  const id = String(medicalRecordId ?? "").trim();
  const r = String(reason ?? "").trim();
  if (!id) {
    return { success: false, message: "缺少病历 ID" };
  }
  if (r.length < 2) {
    return { success: false, message: "请填写作废原因（至少 2 字）" };
  }

  try {
    const db = getDb();

    const [row] = await db
      .select({
        id: medicalRecords.id,
        doctorId: medicalRecords.doctorId,
        isVoided: medicalRecords.isVoided,
        registrationId: medicalRecords.registrationId,
        petId: medicalRecords.petId,
      })
      .from(medicalRecords)
      .where(eq(medicalRecords.id, id))
      .limit(1);

    if (!row) {
      return { success: false, message: "未找到病历" };
    }
    if (row.isVoided) {
      return { success: false, message: "病历已是作废状态" };
    }
    if (!canEditMedicalRecord(session, row.doctorId)) {
      return { success: false, message: "无权作废该病历" };
    }

    const now = new Date();
    await db
      .update(medicalRecords)
      .set({
        isVoided: true,
        voidReason: r,
        voidedAt: now,
        voidedBy: session.userId,
        updatedAt: now,
      })
      .where(eq(medicalRecords.id, id));

    if (row.registrationId) {
      revalidatePath(`/registrations/${row.registrationId}/record`);
    }
    revalidatePath("/registrations");
    revalidatePath(`/pets/${row.petId}`);
    revalidatePath(`/records/${id}`);
    return { success: true };
  } catch (e) {
    console.error(e);
    return { success: false, message: "作废失败" };
  }
}
