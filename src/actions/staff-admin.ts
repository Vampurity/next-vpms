"use server";

import { hash } from "bcryptjs";
import { revalidatePath } from "next/cache";
import { and, asc, eq, ne, sql } from "drizzle-orm";
import { getDb, staffUsers } from "@/db";
import { canAccessAdminArea } from "@/lib/auth/permissions";
import { getSession } from "@/lib/auth/session";

const BCRYPT_ROUNDS = 10;

async function requireAdmin(): Promise<{ ok: true } | { ok: false; message: string }> {
  const session = await getSession();
  if (!session) return { ok: false, message: "请先登录" };
  if (!canAccessAdminArea(session)) {
    return { ok: false, message: "仅院长/管理员可管理员工账号" };
  }
  return { ok: true };
}

export type MutateOk = { success: true } | { success: false; message: string };

export type StaffAdminRow = {
  id: string;
  email: string;
  displayName: string;
  role: "receptionist" | "vet" | "admin";
  isActive: boolean;
  createdAt: string;
  updatedAt: string;
};

export async function listStaffAdmin(): Promise<StaffAdminRow[]> {
  const gate = await requireAdmin();
  if (!gate.ok) return [];

  const db = getDb();
  const rows = await db
    .select({
      id: staffUsers.id,
      email: staffUsers.email,
      displayName: staffUsers.displayName,
      role: staffUsers.role,
      isActive: staffUsers.isActive,
      createdAt: staffUsers.createdAt,
      updatedAt: staffUsers.updatedAt,
    })
    .from(staffUsers)
    .orderBy(asc(staffUsers.isActive), asc(staffUsers.displayName));

  return rows.map((r) => ({
    id: r.id,
    email: r.email,
    displayName: r.displayName,
    role: r.role,
    isActive: r.isActive,
    createdAt: r.createdAt.toISOString(),
    updatedAt: r.updatedAt.toISOString(),
  }));
}

async function countOtherActiveAdmins(db: ReturnType<typeof getDb>, excludeUserId: string): Promise<number> {
  const [row] = await db
    .select({ n: sql<number>`count(*)::int` })
    .from(staffUsers)
    .where(
      and(
        eq(staffUsers.role, "admin"),
        eq(staffUsers.isActive, true),
        ne(staffUsers.id, excludeUserId)
      )
    );
  return Number(row?.n ?? 0);
}

function normalizeEmail(raw: string): string {
  return raw.trim().toLowerCase();
}

function validPassword(p: string): boolean {
  return p.length >= 6;
}

export async function createStaff(formData: FormData): Promise<MutateOk> {
  const gate = await requireAdmin();
  if (!gate.ok) return { success: false, message: gate.message };

  const email = normalizeEmail(String(formData.get("email") ?? ""));
  const password = String(formData.get("password") ?? "");
  const displayName = String(formData.get("displayName") ?? "").trim();
  const roleRaw = String(formData.get("role") ?? "").trim();

  if (!email || !displayName) {
    return { success: false, message: "邮箱与显示名称为必填" };
  }
  if (!validPassword(password)) {
    return { success: false, message: "密码至少 6 位" };
  }
  if (!["receptionist", "vet", "admin"].includes(roleRaw)) {
    return { success: false, message: "角色无效" };
  }
  const role = roleRaw as StaffAdminRow["role"];

  try {
    const db = getDb();
    const passwordHash = await hash(password, BCRYPT_ROUNDS);
    await db.insert(staffUsers).values({
      email,
      passwordHash,
      displayName,
      role,
      isActive: true,
    });
    revalidatePath("/admin/staff");
    revalidatePath("/registrations");
    revalidatePath("/registrations/new");
    return { success: true };
  } catch (e) {
    console.error(e);
    return { success: false, message: "创建失败：邮箱可能已存在" };
  }
}

export async function updateStaff(formData: FormData): Promise<MutateOk> {
  const gate = await requireAdmin();
  if (!gate.ok) return { success: false, message: gate.message };

  const session = await getSession();
  const id = String(formData.get("id") ?? "").trim();
  const email = normalizeEmail(String(formData.get("email") ?? ""));
  const displayName = String(formData.get("displayName") ?? "").trim();
  const roleRaw = String(formData.get("role") ?? "").trim();
  const isActive = String(formData.get("isActive") ?? "true") !== "false";

  if (!id || !email || !displayName) {
    return { success: false, message: "缺少员工或邮箱/显示名称" };
  }
  if (!["receptionist", "vet", "admin"].includes(roleRaw)) {
    return { success: false, message: "角色无效" };
  }
  const role = roleRaw as StaffAdminRow["role"];

  const db = getDb();
  const [current] = await db
    .select({
      id: staffUsers.id,
      role: staffUsers.role,
      isActive: staffUsers.isActive,
    })
    .from(staffUsers)
    .where(eq(staffUsers.id, id))
    .limit(1);
  if (!current) {
    return { success: false, message: "未找到该员工" };
  }

  if (current.role === "admin" && role !== "admin") {
    const others = await countOtherActiveAdmins(db, id);
    if (current.isActive && others < 1) {
      return { success: false, message: "不能取消唯一在职院长/管理员的管理员角色" };
    }
  }

  if (current.role === "admin" && current.isActive && !isActive) {
    const others = await countOtherActiveAdmins(db, id);
    if (others < 1) {
      return { success: false, message: "不能停用唯一在职的院长/管理员账号" };
    }
  }

  if (!isActive && session?.userId === id) {
    return { success: false, message: "不能停用自己的账号" };
  }

  try {
    const [u] = await db
      .update(staffUsers)
      .set({
        email,
        displayName,
        role,
        isActive,
        updatedAt: sql`now()`,
      })
      .where(eq(staffUsers.id, id))
      .returning({ id: staffUsers.id });
    if (!u) {
      return { success: false, message: "更新失败" };
    }
    revalidatePath("/admin/staff");
    revalidatePath("/registrations");
    revalidatePath("/registrations/new");
    return { success: true };
  } catch (e) {
    console.error(e);
    return { success: false, message: "更新失败：邮箱可能与其他账号重复" };
  }
}

/** 将员工标记为停用（保留数据与历史关联，不可再登录）。 */
export async function deactivateStaff(formData: FormData): Promise<MutateOk> {
  const gate = await requireAdmin();
  if (!gate.ok) return { success: false, message: gate.message };

  const session = await getSession();
  const id = String(formData.get("id") ?? "").trim();
  if (!id) {
    return { success: false, message: "缺少员工 ID" };
  }
  if (session?.userId === id) {
    return { success: false, message: "不能停用自己的账号" };
  }

  const db = getDb();
  const [current] = await db
    .select({ id: staffUsers.id, role: staffUsers.role, isActive: staffUsers.isActive })
    .from(staffUsers)
    .where(eq(staffUsers.id, id))
    .limit(1);
  if (!current) {
    return { success: false, message: "未找到该员工" };
  }
  if (!current.isActive) {
    return { success: false, message: "该账号已停用" };
  }

  if (current.role === "admin") {
    const others = await countOtherActiveAdmins(db, id);
    if (others < 1) {
      return { success: false, message: "不能停用唯一在职的院长/管理员账号" };
    }
  }

  await db
    .update(staffUsers)
    .set({ isActive: false, updatedAt: sql`now()` })
    .where(eq(staffUsers.id, id));

  revalidatePath("/admin/staff");
  revalidatePath("/registrations");
  revalidatePath("/registrations/new");
  return { success: true };
}

export async function resetStaffPassword(formData: FormData): Promise<MutateOk> {
  const gate = await requireAdmin();
  if (!gate.ok) return { success: false, message: gate.message };

  const id = String(formData.get("id") ?? "").trim();
  const newPassword = String(formData.get("newPassword") ?? "");
  if (!id) {
    return { success: false, message: "缺少员工 ID" };
  }
  if (!validPassword(newPassword)) {
    return { success: false, message: "新密码至少 6 位" };
  }

  const db = getDb();
  const passwordHash = await hash(newPassword, BCRYPT_ROUNDS);
  const [u] = await db
    .update(staffUsers)
    .set({ passwordHash, updatedAt: sql`now()` })
    .where(eq(staffUsers.id, id))
    .returning({ id: staffUsers.id });
  if (!u) {
    return { success: false, message: "未找到该员工" };
  }
  revalidatePath("/admin/staff");
  return { success: true };
}
