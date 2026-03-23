"use server";

import { revalidatePath } from "next/cache";
import { asc, eq } from "drizzle-orm";
import { getDb, departments } from "@/db";
import { canAccessAdminArea, canCreateRegistration } from "@/lib/auth/permissions";
import { getSession } from "@/lib/auth/session";

async function requireAdmin(): Promise<{ ok: true } | { ok: false; message: string }> {
  const session = await getSession();
  if (!session) return { ok: false, message: "请先登录" };
  if (!canAccessAdminArea(session)) {
    return { ok: false, message: "仅院长/管理员可维护科室" };
  }
  return { ok: true };
}

export type MutateOk = { success: true } | { success: false; message: string };

export type DepartmentAdminRow = {
  id: string;
  name: string;
  sortOrder: number;
  isActive: boolean;
  createdAt: string;
};

export async function listDepartmentsAdmin(): Promise<DepartmentAdminRow[]> {
  const gate = await requireAdmin();
  if (!gate.ok) return [];

  const db = getDb();
  const rows = await db
    .select({
      id: departments.id,
      name: departments.name,
      sortOrder: departments.sortOrder,
      isActive: departments.isActive,
      createdAt: departments.createdAt,
    })
    .from(departments)
    .orderBy(asc(departments.sortOrder), asc(departments.name));

  return rows.map((r) => ({
    id: r.id,
    name: r.name,
    sortOrder: r.sortOrder,
    isActive: r.isActive,
    createdAt: r.createdAt.toISOString(),
  }));
}

/** 现场挂号下拉：在职前台/院长可读启用科室列表。 */
export async function listActiveDepartmentsForRegistration(): Promise<{ id: string; name: string }[]> {
  const session = await getSession();
  if (!session || !canCreateRegistration(session)) {
    return [];
  }
  try {
    const db = getDb();
    const rows = await db
      .select({ id: departments.id, name: departments.name })
      .from(departments)
      .where(eq(departments.isActive, true))
      .orderBy(asc(departments.sortOrder), asc(departments.name));
    return rows;
  } catch (e) {
    console.error(e);
    return [];
  }
}

export async function createDepartment(formData: FormData): Promise<MutateOk> {
  const gate = await requireAdmin();
  if (!gate.ok) return { success: false, message: gate.message };

  const name = String(formData.get("name") ?? "").trim();
  if (!name) {
    return { success: false, message: "科室名称不能为空" };
  }
  const sortRaw = String(formData.get("sortOrder") ?? "0").trim();
  const sortOrder = Number.parseInt(sortRaw, 10);
  if (!Number.isFinite(sortOrder)) {
    return { success: false, message: "排序须为整数" };
  }
  const isActive = String(formData.get("isActive") ?? "true") !== "false";

  try {
    const db = getDb();
    await db.insert(departments).values({ name, sortOrder, isActive });
    revalidatePath("/admin/departments");
    revalidatePath("/registrations/new");
    return { success: true };
  } catch (e) {
    console.error(e);
    return { success: false, message: "保存失败：科室名称可能已存在" };
  }
}

export async function updateDepartment(formData: FormData): Promise<MutateOk> {
  const gate = await requireAdmin();
  if (!gate.ok) return { success: false, message: gate.message };

  const id = String(formData.get("id") ?? "").trim();
  const name = String(formData.get("name") ?? "").trim();
  if (!id || !name) {
    return { success: false, message: "缺少科室或名称" };
  }
  const sortRaw = String(formData.get("sortOrder") ?? "0").trim();
  const sortOrder = Number.parseInt(sortRaw, 10);
  if (!Number.isFinite(sortOrder)) {
    return { success: false, message: "排序须为整数" };
  }
  const isActive = String(formData.get("isActive") ?? "true") !== "false";

  try {
    const db = getDb();
    const [u] = await db
      .update(departments)
      .set({ name, sortOrder, isActive })
      .where(eq(departments.id, id))
      .returning({ id: departments.id });
    if (!u) {
      return { success: false, message: "未找到该科室" };
    }
    revalidatePath("/admin/departments");
    revalidatePath("/registrations/new");
    return { success: true };
  } catch (e) {
    console.error(e);
    return { success: false, message: "更新失败：名称可能与其他科室重复" };
  }
}

export async function deleteDepartment(formData: FormData): Promise<MutateOk> {
  const gate = await requireAdmin();
  if (!gate.ok) return { success: false, message: gate.message };

  const id = String(formData.get("id") ?? "").trim();
  if (!id) {
    return { success: false, message: "缺少科室 ID" };
  }

  try {
    const db = getDb();
    const [d] = await db.delete(departments).where(eq(departments.id, id)).returning({ id: departments.id });
    if (!d) {
      return { success: false, message: "未找到该科室" };
    }
    revalidatePath("/admin/departments");
    revalidatePath("/registrations/new");
    revalidatePath("/registrations");
    return { success: true };
  } catch (e) {
    console.error(e);
    return { success: false, message: "删除失败" };
  }
}
