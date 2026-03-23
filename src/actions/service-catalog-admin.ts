"use server";

import { revalidatePath } from "next/cache";
import { asc, eq, sql } from "drizzle-orm";
import { getDb, serviceCatalog } from "@/db";
import { canAccessAdminArea } from "@/lib/auth/permissions";
import { getSession } from "@/lib/auth/session";

async function requireAdmin(): Promise<{ ok: true } | { ok: false; message: string }> {
  const session = await getSession();
  if (!session) return { ok: false, message: "请先登录" };
  if (!canAccessAdminArea(session)) {
    return { ok: false, message: "仅院长/管理员可维护诊疗项目目录" };
  }
  return { ok: true };
}

export type MutateOk = { success: true } | { success: false; message: string };

export type ServiceCatalogAdminRow = {
  id: string;
  code: string | null;
  name: string;
  category: string | null;
  unitPrice: string;
  isActive: boolean;
  updatedAt: string;
};

function parseNonNegativeDecimal(
  raw: string,
  label: string
): { ok: true; value: string } | { ok: false; message: string } {
  const t = raw.trim();
  if (t === "") {
    return { ok: true, value: "0" };
  }
  if (!/^\d+(\.\d+)?$/.test(t)) {
    return { ok: false, message: `${label}须为非负数字` };
  }
  return { ok: true, value: t };
}

export async function listServiceCatalogAdmin(): Promise<ServiceCatalogAdminRow[]> {
  const gate = await requireAdmin();
  if (!gate.ok) return [];

  const db = getDb();
  const rows = await db
    .select({
      id: serviceCatalog.id,
      code: serviceCatalog.code,
      name: serviceCatalog.name,
      category: serviceCatalog.category,
      unitPrice: serviceCatalog.unitPrice,
      isActive: serviceCatalog.isActive,
      updatedAt: serviceCatalog.updatedAt,
    })
    .from(serviceCatalog)
    .orderBy(asc(serviceCatalog.name), asc(serviceCatalog.id));

  return rows.map((r) => ({
    id: r.id,
    code: r.code,
    name: r.name,
    category: r.category,
    unitPrice: String(r.unitPrice ?? "0"),
    isActive: r.isActive,
    updatedAt: r.updatedAt.toISOString(),
  }));
}

export async function createServiceCatalogItem(formData: FormData): Promise<MutateOk> {
  const gate = await requireAdmin();
  if (!gate.ok) return { success: false, message: gate.message };

  const name = String(formData.get("name") ?? "").trim();
  if (!name) {
    return { success: false, message: "项目名称为必填" };
  }
  const code = String(formData.get("code") ?? "").trim() || null;
  const category = String(formData.get("category") ?? "").trim() || null;
  const p = parseNonNegativeDecimal(String(formData.get("unitPrice") ?? ""), "单价");
  if (!p.ok) return { success: false, message: p.message };
  const isActive = String(formData.get("isActive") ?? "true") !== "false";

  try {
    const db = getDb();
    await db.insert(serviceCatalog).values({
      code,
      name,
      category,
      unitPrice: p.value,
      isActive,
    });
    revalidatePath("/admin/services");
    return { success: true };
  } catch (e) {
    console.error(e);
    return { success: false, message: "保存失败" };
  }
}

export async function updateServiceCatalogItem(formData: FormData): Promise<MutateOk> {
  const gate = await requireAdmin();
  if (!gate.ok) return { success: false, message: gate.message };

  const id = String(formData.get("id") ?? "").trim();
  const name = String(formData.get("name") ?? "").trim();
  if (!id || !name) {
    return { success: false, message: "缺少项目或名称" };
  }
  const code = String(formData.get("code") ?? "").trim() || null;
  const category = String(formData.get("category") ?? "").trim() || null;
  const p = parseNonNegativeDecimal(String(formData.get("unitPrice") ?? ""), "单价");
  if (!p.ok) return { success: false, message: p.message };
  const isActive = String(formData.get("isActive") ?? "true") !== "false";

  try {
    const db = getDb();
    const [u] = await db
      .update(serviceCatalog)
      .set({
        code,
        name,
        category,
        unitPrice: p.value,
        isActive,
        updatedAt: sql`now()`,
      })
      .where(eq(serviceCatalog.id, id))
      .returning({ id: serviceCatalog.id });
    if (!u) {
      return { success: false, message: "未找到该项目" };
    }
    revalidatePath("/admin/services");
    return { success: true };
  } catch (e) {
    console.error(e);
    return { success: false, message: "更新失败" };
  }
}

export async function deleteServiceCatalogItem(formData: FormData): Promise<MutateOk> {
  const gate = await requireAdmin();
  if (!gate.ok) return { success: false, message: gate.message };

  const id = String(formData.get("id") ?? "").trim();
  if (!id) {
    return { success: false, message: "缺少项目 ID" };
  }

  try {
    const db = getDb();
    const [d] = await db
      .delete(serviceCatalog)
      .where(eq(serviceCatalog.id, id))
      .returning({ id: serviceCatalog.id });
    if (!d) {
      return { success: false, message: "未找到该项目" };
    }
    revalidatePath("/admin/services");
    return { success: true };
  } catch (e) {
    console.error(e);
    return { success: false, message: "删除失败（可能仍被病历引用）" };
  }
}
