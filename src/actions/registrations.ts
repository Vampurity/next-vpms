"use server";

import { revalidatePath } from "next/cache";
import { and, eq, inArray, sql } from "drizzle-orm";
import { departments, getDb, pets, registrations, staffUsers } from "@/db";
import {
  canCreateRegistration,
  canOperateRegistrationQueue,
} from "@/lib/auth/permissions";
import { getSession } from "@/lib/auth/session";

export type RegistrationMutationResult =
  | { success: true }
  | { success: false; message: string };

export async function listPetsByOwnerId(
  ownerId: string
): Promise<{ id: string; nickname: string }[]> {
  const session = await getSession();
  if (!session || !ownerId) {
    return [];
  }
  try {
    const db = getDb();
    return db
      .select({ id: pets.id, nickname: pets.nickname })
      .from(pets)
      .where(eq(pets.ownerId, ownerId))
      .orderBy(pets.nickname);
  } catch (e) {
    console.error(e);
    return [];
  }
}

export async function createRegistration(formData: FormData): Promise<RegistrationMutationResult> {
  const session = await getSession();
  if (!session) {
    return { success: false, message: "请先登录" };
  }
  if (!canCreateRegistration(session)) {
    return { success: false, message: "当前角色无权现场挂号（仅前台/院长）" };
  }

  const petId = String(formData.get("petId") ?? "").trim();
  const doctorId = String(formData.get("doctorId") ?? "").trim();
  const visitTypeRaw = String(formData.get("visitType") ?? "").trim();
  const departmentIdRaw = String(formData.get("departmentId") ?? "").trim();
  const departmentId = departmentIdRaw || null;

  if (!petId || !doctorId) {
    return { success: false, message: "请选择宠物与接诊医生" };
  }

  const visitType = visitTypeRaw as "outpatient" | "emergency" | "vaccine";
  if (!["outpatient", "emergency", "vaccine"].includes(visitType)) {
    return { success: false, message: "就诊类型无效" };
  }

  try {
    const db = getDb();

    if (departmentId) {
      const [dep] = await db
        .select({ id: departments.id })
        .from(departments)
        .where(and(eq(departments.id, departmentId), eq(departments.isActive, true)))
        .limit(1);
      if (!dep) {
        return { success: false, message: "所选科室不存在或已停用" };
      }
    }

    const [petRow] = await db.select({ id: pets.id }).from(pets).where(eq(pets.id, petId)).limit(1);
    if (!petRow) {
      return { success: false, message: "未找到该宠物" };
    }

    const [doc] = await db
      .select({ id: staffUsers.id, role: staffUsers.role, isActive: staffUsers.isActive })
      .from(staffUsers)
      .where(eq(staffUsers.id, doctorId))
      .limit(1);

    if (!doc || !doc.isActive) {
      return { success: false, message: "医生不存在或已停用" };
    }
    if (doc.role !== "vet" && doc.role !== "admin") {
      return { success: false, message: "接诊人须为兽医或院长账号" };
    }

    const [agg] = await db
      .select({
        n: sql<number>`coalesce(max(${registrations.queueNumber})::int, 0)`,
      })
      .from(registrations)
      .where(
        sql`${registrations.doctorId} = ${doctorId}::uuid AND ${registrations.queueDate} = CURRENT_DATE`
      );

    const nextNo = Number(agg?.n ?? 0) + 1;

    await db.insert(registrations).values({
      petId,
      doctorId,
      departmentId,
      visitType,
      queueNumber: nextNo,
      status: "Waiting",
      registeredBy: session.userId,
    });

    revalidatePath("/");
    revalidatePath("/registrations");
    revalidatePath("/registrations/new");
    return { success: true };
  } catch (e) {
    console.error(e);
    return { success: false, message: "挂号失败（排队号冲突或数据库异常时可重试）" };
  }
}

function canTouchRow(
  session: NonNullable<Awaited<ReturnType<typeof getSession>>>,
  rowDoctorId: string
): boolean {
  if (!canOperateRegistrationQueue(session)) return false;
  if (session.role === "vet" && rowDoctorId !== session.userId) {
    return false;
  }
  return true;
}

export async function callRegistration(registrationId: string): Promise<RegistrationMutationResult> {
  const session = await getSession();
  if (!session) {
    return { success: false, message: "请先登录" };
  }

  if (!registrationId) {
    return { success: false, message: "缺少挂号 ID" };
  }

  try {
    const db = getDb();
    const [row] = await db
      .select({
        id: registrations.id,
        status: registrations.status,
        doctorId: registrations.doctorId,
      })
      .from(registrations)
      .where(
        and(eq(registrations.id, registrationId), sql`${registrations.queueDate} = CURRENT_DATE`)
      )
      .limit(1);

    if (!row) {
      return { success: false, message: "未找到当日挂号记录" };
    }

    if (!canTouchRow(session, row.doctorId)) {
      return { success: false, message: "无权对该记录叫号（兽医仅能操作本人队列）" };
    }

    if (row.status !== "Waiting") {
      return { success: false, message: "仅「候诊」状态可叫号" };
    }

    await db
      .update(registrations)
      .set({ status: "Consulting", updatedAt: new Date() })
      .where(eq(registrations.id, registrationId));

    revalidatePath("/");
    revalidatePath("/registrations");
    return { success: true };
  } catch (e) {
    console.error(e);
    return { success: false, message: "叫号失败" };
  }
}

export async function completeRegistration(registrationId: string): Promise<RegistrationMutationResult> {
  const session = await getSession();
  if (!session) {
    return { success: false, message: "请先登录" };
  }

  if (!registrationId) {
    return { success: false, message: "缺少挂号 ID" };
  }

  try {
    const db = getDb();
    const [row] = await db
      .select({
        id: registrations.id,
        status: registrations.status,
        doctorId: registrations.doctorId,
      })
      .from(registrations)
      .where(
        and(eq(registrations.id, registrationId), sql`${registrations.queueDate} = CURRENT_DATE`)
      )
      .limit(1);

    if (!row) {
      return { success: false, message: "未找到当日挂号记录" };
    }

    if (!canTouchRow(session, row.doctorId)) {
      return { success: false, message: "无权完结该挂号" };
    }

    if (row.status !== "Consulting") {
      return { success: false, message: "仅「就诊中」可结束接诊并进入待缴费" };
    }

    await db
      .update(registrations)
      .set({ status: "Pending_Payment", updatedAt: new Date() })
      .where(eq(registrations.id, registrationId));

    revalidatePath("/");
    revalidatePath("/registrations");
    return { success: true };
  } catch (e) {
    console.error(e);
    return { success: false, message: "完结失败" };
  }
}

export async function cancelRegistration(registrationId: string): Promise<RegistrationMutationResult> {
  const session = await getSession();
  if (!session) {
    return { success: false, message: "请先登录" };
  }

  if (!registrationId) {
    return { success: false, message: "缺少挂号 ID" };
  }

  try {
    const db = getDb();
    const [row] = await db
      .select({
        id: registrations.id,
        status: registrations.status,
        doctorId: registrations.doctorId,
      })
      .from(registrations)
      .where(
        and(eq(registrations.id, registrationId), sql`${registrations.queueDate} = CURRENT_DATE`)
      )
      .limit(1);

    if (!row) {
      return { success: false, message: "未找到当日挂号记录" };
    }

    if (!canTouchRow(session, row.doctorId)) {
      return { success: false, message: "无权取消该挂号" };
    }

    if (row.status !== "Waiting" && row.status !== "Consulting") {
      return { success: false, message: "当前状态不可取消" };
    }

    await db
      .update(registrations)
      .set({ status: "Cancelled", updatedAt: new Date() })
      .where(eq(registrations.id, registrationId));

    revalidatePath("/");
    revalidatePath("/registrations");
    return { success: true };
  } catch (e) {
    console.error(e);
    return { success: false, message: "取消失败" };
  }
}
