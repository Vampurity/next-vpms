"use server";

import { revalidatePath } from "next/cache";
import { and, eq, ne } from "drizzle-orm";
import { getDb, owners } from "@/db";
import { canMutateArchiveCrm } from "@/lib/auth/permissions";
import { getSession } from "@/lib/auth/session";
import { normalizeOwnerPhone } from "@/lib/owners/phone-policy";

export type CreateOwnerResult =
  | { success: true; id: string }
  | { success: false; message: string };

export type UpdateOwnerResult =
  | { success: true }
  | { success: false; message: string };

export async function createOwner(formData: FormData): Promise<CreateOwnerResult> {
  const session = await getSession();
  if (!session) {
    return { success: false, message: "请先登录" };
  }
  if (!canMutateArchiveCrm(session)) {
    return { success: false, message: "当前角色无权新建或修改主人档案（兽医为只读）" };
  }

  const name = String(formData.get("name") ?? "").trim();
  const phone = normalizeOwnerPhone(String(formData.get("phone") ?? ""));
  if (!name || !phone) {
    return { success: false, message: "姓名与手机号为必填" };
  }

  const wechatId = String(formData.get("wechatId") ?? "").trim() || null;
  const address = String(formData.get("address") ?? "").trim() || null;
  const notes = String(formData.get("notes") ?? "").trim() || null;

  try {
    const db = getDb();
    const [dup] = await db.select({ id: owners.id }).from(owners).where(eq(owners.phone, phone)).limit(1);
    if (dup) {
      return {
        success: false,
        message:
          "该手机号已有档案，请使用顶部检索打开或更换号码（系统策略：手机号全库唯一，保存前已去除首尾空格）",
      };
    }

    const [row] = await db
      .insert(owners)
      .values({
        name,
        phone,
        wechatId,
        address,
        notes,
      })
      .returning({ id: owners.id });

    if (!row) {
      return { success: false, message: "插入未返回数据" };
    }

    revalidatePath("/");
    return { success: true, id: row.id };
  } catch (e) {
    console.error(e);
    return { success: false, message: "保存失败：请确认数据库已迁移且连接正常" };
  }
}

export async function updateOwner(formData: FormData): Promise<UpdateOwnerResult> {
  const session = await getSession();
  if (!session) {
    return { success: false, message: "请先登录" };
  }
  if (!canMutateArchiveCrm(session)) {
    return { success: false, message: "当前角色无权新建或修改主人档案（兽医为只读）" };
  }

  const ownerId = String(formData.get("ownerId") ?? "").trim();
  const name = String(formData.get("name") ?? "").trim();
  const phone = normalizeOwnerPhone(String(formData.get("phone") ?? ""));
  if (!ownerId || !name || !phone) {
    return { success: false, message: "缺少主人标识或姓名与手机号为必填" };
  }

  const wechatId = String(formData.get("wechatId") ?? "").trim() || null;
  const address = String(formData.get("address") ?? "").trim() || null;
  const notes = String(formData.get("notes") ?? "").trim() || null;

  try {
    const db = getDb();
    const [existing] = await db.select({ id: owners.id }).from(owners).where(eq(owners.id, ownerId)).limit(1);
    if (!existing) {
      return { success: false, message: "主人档案不存在" };
    }

    const [dup] = await db
      .select({ id: owners.id })
      .from(owners)
      .where(and(eq(owners.phone, phone), ne(owners.id, ownerId)))
      .limit(1);
    if (dup) {
      return {
        success: false,
        message:
          "该手机号已被其他主人使用，请更换号码（系统策略：手机号全库唯一，保存前已去除首尾空格）",
      };
    }

    const now = new Date();
    await db
      .update(owners)
      .set({
        name,
        phone,
        wechatId,
        address,
        notes,
        updatedAt: now,
      })
      .where(eq(owners.id, ownerId));

    revalidatePath(`/owners/${ownerId}`);
    revalidatePath("/");
    return { success: true };
  } catch (e) {
    console.error(e);
    return { success: false, message: "保存失败：请确认数据库已迁移且连接正常" };
  }
}
