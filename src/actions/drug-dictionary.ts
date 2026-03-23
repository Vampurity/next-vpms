"use server";

import { revalidatePath } from "next/cache";
import { asc, eq, sql } from "drizzle-orm";
import { getDb, drugCategories, drugs } from "@/db";
import { canAccessAdminArea } from "@/lib/auth/permissions";
import { getSession } from "@/lib/auth/session";
import { parseSimpleCsv } from "@/lib/csv/simple-parse";

async function requireAdmin(): Promise<
  { ok: true } | { ok: false; message: string }
> {
  const session = await getSession();
  if (!session) {
    return { ok: false, message: "请先登录" };
  }
  if (!canAccessAdminArea(session)) {
    return { ok: false, message: "仅院长/管理员可维护药品字典与分类" };
  }
  return { ok: true };
}

export type DrugCategoryRow = {
  id: string;
  name: string;
  sortOrder: number;
};

export async function listDrugCategoriesAdmin(): Promise<DrugCategoryRow[]> {
  const gate = await requireAdmin();
  if (!gate.ok) return [];

  const db = getDb();
  const rows = await db
    .select({
      id: drugCategories.id,
      name: drugCategories.name,
      sortOrder: drugCategories.sortOrder,
    })
    .from(drugCategories)
    .orderBy(asc(drugCategories.sortOrder), asc(drugCategories.name));

  return rows.map((r) => ({
    id: r.id,
    name: r.name,
    sortOrder: r.sortOrder,
  }));
}

export type DrugAdminRow = {
  id: string;
  categoryId: string | null;
  categoryName: string | null;
  name: string;
  spec: string | null;
  unit: string;
  costPrice: string;
  retailPrice: string;
  stockQty: string;
  alertThreshold: string;
  isActive: boolean;
};

export async function listDrugsAdmin(): Promise<DrugAdminRow[]> {
  const gate = await requireAdmin();
  if (!gate.ok) return [];

  const db = getDb();
  const rows = await db
    .select({
      id: drugs.id,
      categoryId: drugs.categoryId,
      categoryName: drugCategories.name,
      name: drugs.name,
      spec: drugs.spec,
      unit: drugs.unit,
      costPrice: drugs.costPrice,
      retailPrice: drugs.retailPrice,
      stockQty: drugs.stockQty,
      alertThreshold: drugs.alertThreshold,
      isActive: drugs.isActive,
    })
    .from(drugs)
    .leftJoin(drugCategories, eq(drugs.categoryId, drugCategories.id))
    .orderBy(asc(drugs.name), asc(drugs.id));

  return rows.map((r) => ({
    id: r.id,
    categoryId: r.categoryId,
    categoryName: r.categoryName,
    name: r.name,
    spec: r.spec,
    unit: r.unit,
    costPrice: String(r.costPrice ?? "0"),
    retailPrice: String(r.retailPrice ?? "0"),
    stockQty: String(r.stockQty ?? "0"),
    alertThreshold: String(r.alertThreshold ?? "0"),
    isActive: r.isActive,
  }));
}

export type MutateOk = { success: true } | { success: false; message: string };

function parseNonNegativeDecimal(raw: string, label: string): { ok: true; value: string } | { ok: false; message: string } {
  const t = raw.trim();
  if (t === "") {
    return { ok: true, value: "0" };
  }
  if (!/^\d+(\.\d+)?$/.test(t)) {
    return { ok: false, message: `${label}须为非负数字` };
  }
  return { ok: true, value: t };
}

export async function createDrugCategory(formData: FormData): Promise<MutateOk> {
  const gate = await requireAdmin();
  if (!gate.ok) return { success: false, message: gate.message };

  const name = String(formData.get("name") ?? "").trim();
  if (!name) {
    return { success: false, message: "分类名称不能为空" };
  }
  const sortRaw = String(formData.get("sortOrder") ?? "0").trim();
  const sortOrder = Number.parseInt(sortRaw, 10);
  if (!Number.isFinite(sortOrder)) {
    return { success: false, message: "排序须为整数" };
  }

  try {
    const db = getDb();
    await db.insert(drugCategories).values({ name, sortOrder });
    revalidatePath("/admin/drug-categories");
    revalidatePath("/admin/drugs");
    return { success: true };
  } catch (e) {
    console.error(e);
    return { success: false, message: "保存失败：分类名称可能已存在" };
  }
}

export async function updateDrugCategory(formData: FormData): Promise<MutateOk> {
  const gate = await requireAdmin();
  if (!gate.ok) return { success: false, message: gate.message };

  const id = String(formData.get("id") ?? "").trim();
  if (!id) {
    return { success: false, message: "缺少分类 ID" };
  }
  const name = String(formData.get("name") ?? "").trim();
  if (!name) {
    return { success: false, message: "分类名称不能为空" };
  }
  const sortRaw = String(formData.get("sortOrder") ?? "0").trim();
  const sortOrder = Number.parseInt(sortRaw, 10);
  if (!Number.isFinite(sortOrder)) {
    return { success: false, message: "排序须为整数" };
  }

  try {
    const db = getDb();
    const [u] = await db
      .update(drugCategories)
      .set({ name, sortOrder })
      .where(eq(drugCategories.id, id))
      .returning({ id: drugCategories.id });
    if (!u) {
      return { success: false, message: "未找到该分类" };
    }
    revalidatePath("/admin/drug-categories");
    revalidatePath("/admin/drugs");
    return { success: true };
  } catch (e) {
    console.error(e);
    return { success: false, message: "更新失败：名称可能与其他分类重复" };
  }
}

export async function deleteDrugCategory(formData: FormData): Promise<MutateOk> {
  const gate = await requireAdmin();
  if (!gate.ok) return { success: false, message: gate.message };

  const id = String(formData.get("id") ?? "").trim();
  if (!id) {
    return { success: false, message: "缺少分类 ID" };
  }

  try {
    const db = getDb();
    const [d] = await db.delete(drugCategories).where(eq(drugCategories.id, id)).returning({ id: drugCategories.id });
    if (!d) {
      return { success: false, message: "未找到该分类" };
    }
    revalidatePath("/admin/drug-categories");
    revalidatePath("/admin/drugs");
    return { success: true };
  } catch (e) {
    console.error(e);
    return { success: false, message: "删除失败" };
  }
}

export async function createDrug(formData: FormData): Promise<MutateOk & { id?: string }> {
  const gate = await requireAdmin();
  if (!gate.ok) return { success: false, message: gate.message };

  const name = String(formData.get("name") ?? "").trim();
  const unit = String(formData.get("unit") ?? "").trim();
  if (!name || !unit) {
    return { success: false, message: "药品名称与单位为必填" };
  }
  const spec = String(formData.get("spec") ?? "").trim() || null;
  const categoryIdRaw = String(formData.get("categoryId") ?? "").trim();
  const categoryId = categoryIdRaw ? categoryIdRaw : null;

  const c = parseNonNegativeDecimal(String(formData.get("costPrice") ?? ""), "进货价");
  if (!c.ok) return { success: false, message: c.message };
  const r = parseNonNegativeDecimal(String(formData.get("retailPrice") ?? ""), "零售价");
  if (!r.ok) return { success: false, message: r.message };
  const a = parseNonNegativeDecimal(String(formData.get("alertThreshold") ?? ""), "预警阈值");
  if (!a.ok) return { success: false, message: a.message };
  const st = parseNonNegativeDecimal(String(formData.get("stockQty") ?? "0"), "库存");
  if (!st.ok) return { success: false, message: st.message };

  const isActive = String(formData.get("isActive") ?? "true") !== "false";

  try {
    const db = getDb();
    const [row] = await db
      .insert(drugs)
      .values({
        categoryId,
        name,
        spec,
        unit,
        costPrice: c.value,
        retailPrice: r.value,
        stockQty: st.value,
        alertThreshold: a.value,
        isActive,
      })
      .returning({ id: drugs.id });

    if (!row) {
      return { success: false, message: "插入未返回数据" };
    }
    revalidatePath("/admin/drugs");
    revalidatePath("/");
    return { success: true, id: row.id };
  } catch (e) {
    console.error(e);
    return { success: false, message: "保存失败：请确认分类存在且数据库可用" };
  }
}

export async function updateDrug(formData: FormData): Promise<MutateOk> {
  const gate = await requireAdmin();
  if (!gate.ok) return { success: false, message: gate.message };

  const id = String(formData.get("id") ?? "").trim();
  if (!id) {
    return { success: false, message: "缺少药品 ID" };
  }
  const name = String(formData.get("name") ?? "").trim();
  const unit = String(formData.get("unit") ?? "").trim();
  if (!name || !unit) {
    return { success: false, message: "药品名称与单位为必填" };
  }
  const spec = String(formData.get("spec") ?? "").trim() || null;
  const categoryIdRaw = String(formData.get("categoryId") ?? "").trim();
  const categoryId = categoryIdRaw ? categoryIdRaw : null;

  const c = parseNonNegativeDecimal(String(formData.get("costPrice") ?? ""), "进货价");
  if (!c.ok) return { success: false, message: c.message };
  const r = parseNonNegativeDecimal(String(formData.get("retailPrice") ?? ""), "零售价");
  if (!r.ok) return { success: false, message: r.message };
  const a = parseNonNegativeDecimal(String(formData.get("alertThreshold") ?? ""), "预警阈值");
  if (!a.ok) return { success: false, message: a.message };

  const isActive = String(formData.get("isActive") ?? "true") !== "false";

  try {
    const db = getDb();
    const [u] = await db
      .update(drugs)
      .set({
        categoryId,
        name,
        spec,
        unit,
        costPrice: c.value,
        retailPrice: r.value,
        alertThreshold: a.value,
        isActive,
        updatedAt: sql`now()`,
      })
      .where(eq(drugs.id, id))
      .returning({ id: drugs.id });
    if (!u) {
      return { success: false, message: "未找到该药品" };
    }
    revalidatePath("/admin/drugs");
    revalidatePath("/");
    return { success: true };
  } catch (e) {
    console.error(e);
    return { success: false, message: "更新失败" };
  }
}

export type ImportDrugsCsvResult =
  | {
      success: true;
      inserted: number;
      updated: number;
      skipped: number;
      errors: string[];
    }
  | { success: false; message: string };

function normalizeHeader(h: string): string {
  return h.trim().toLowerCase().replace(/\s+/g, "_");
}

function parseBoolCell(v: string): boolean {
  const t = v.trim().toLowerCase();
  if (t === "0" || t === "false" || t === "no" || t === "否") return false;
  return true;
}

export async function importDrugsFromCsv(formData: FormData): Promise<ImportDrugsCsvResult> {
  const gate = await requireAdmin();
  if (!gate.ok) return { success: false, message: gate.message };

  const file = formData.get("csvFile");
  if (!file || typeof file === "string") {
    return { success: false, message: "请上传 CSV 文件" };
  }

  let text: string;
  try {
    text = await file.text();
  } catch {
    return { success: false, message: "无法读取文件内容" };
  }

  const grid = parseSimpleCsv(text);
  if (grid.length < 2) {
    return { success: false, message: "CSV 至少需要表头与一行数据" };
  }

  const headerCells = grid[0].map(normalizeHeader);
  const idx = (key: string) => headerCells.indexOf(key);

  const nameI = idx("name");
  const unitI = idx("unit");
  if (nameI < 0 || unitI < 0) {
    return { success: false, message: "表头必须包含 name 与 unit 列（可参考模板）" };
  }

  const specI = idx("spec");
  const costI = idx("cost_price");
  const retailI = idx("retail_price");
  const alertI = idx("alert_threshold");
  const activeI = idx("is_active");
  const catI = idx("category_name");
  const stockI = idx("stock_qty");

  const db = getDb();
  const categories = await db
    .select({ id: drugCategories.id, name: drugCategories.name })
    .from(drugCategories);
  const categoryByName = new Map(categories.map((c) => [c.name.trim(), c.id]));

  let inserted = 0;
  let updated = 0;
  let skipped = 0;
  const errors: string[] = [];

  await db.transaction(async (tx) => {
    for (let r = 1; r < grid.length; r++) {
      const lineNo = r + 1;
      const cells = grid[r];
      const name = (cells[nameI] ?? "").trim();
      const unit = (cells[unitI] ?? "").trim();
      if (!name && !unit) {
        skipped++;
        continue;
      }
      if (!name || !unit) {
        errors.push(`第 ${lineNo} 行：name 与 unit 均不能为空`);
        continue;
      }

      const spec = specI >= 0 ? (cells[specI] ?? "").trim() || null : null;
      const costRaw = costI >= 0 ? String(cells[costI] ?? "").trim() : "";
      const retailRaw = retailI >= 0 ? String(cells[retailI] ?? "").trim() : "";
      const alertRaw = alertI >= 0 ? String(cells[alertI] ?? "").trim() : "";
      const stockRaw = stockI >= 0 ? String(cells[stockI] ?? "").trim() : "";

      const pc = parseNonNegativeDecimal(costRaw, "进货价");
      if (!pc.ok) {
        errors.push(`第 ${lineNo} 行：${pc.message}`);
        continue;
      }
      const pr = parseNonNegativeDecimal(retailRaw, "零售价");
      if (!pr.ok) {
        errors.push(`第 ${lineNo} 行：${pr.message}`);
        continue;
      }
      const pa = parseNonNegativeDecimal(alertRaw, "预警阈值");
      if (!pa.ok) {
        errors.push(`第 ${lineNo} 行：${pa.message}`);
        continue;
      }
      const ps = parseNonNegativeDecimal(stockRaw, "库存");
      if (!ps.ok) {
        errors.push(`第 ${lineNo} 行：${ps.message}`);
        continue;
      }

      const isActive = activeI >= 0 ? parseBoolCell(String(cells[activeI] ?? "true")) : true;
      let categoryId: string | null = null;
      if (catI >= 0) {
        const cn = String(cells[catI] ?? "").trim();
        if (cn) {
          const found = categoryByName.get(cn);
          if (!found) {
            errors.push(`第 ${lineNo} 行：未找到药品分类「${cn}」，已忽略分类列`);
          } else {
            categoryId = found;
          }
        }
      }

      const [existing] = await tx.select({ id: drugs.id }).from(drugs).where(eq(drugs.name, name)).limit(1);

      if (existing) {
        await tx
          .update(drugs)
          .set({
            categoryId,
            spec,
            unit,
            costPrice: pc.value,
            retailPrice: pr.value,
            alertThreshold: pa.value,
            isActive,
            ...(stockRaw.trim() !== ""
              ? {
                  stockQty: ps.value,
                }
              : {}),
            updatedAt: sql`now()`,
          })
          .where(eq(drugs.id, existing.id));
        updated++;
      } else {
        await tx.insert(drugs).values({
          categoryId,
          name,
          spec,
          unit,
          costPrice: pc.value,
          retailPrice: pr.value,
          stockQty: stockRaw.trim() !== "" ? ps.value : "0",
          alertThreshold: pa.value,
          isActive,
        });
        inserted++;
      }
    }
  });

  revalidatePath("/admin/drugs");
  revalidatePath("/");
  return { success: true, inserted, updated, skipped, errors };
}
