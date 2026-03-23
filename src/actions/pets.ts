"use server";

import { revalidatePath } from "next/cache";
import { and, eq } from "drizzle-orm";
import { getDb, petAllergies, pets } from "@/db";
import { canMutateArchiveCrm } from "@/lib/auth/permissions";
import { getSession } from "@/lib/auth/session";

export type CreatePetResult =
  | { success: true; id: string }
  | { success: false; message: string };

export type UpdatePetResult = { success: true } | { success: false; message: string };

function parseAllergyLabels(raw: string): string[] {
  return raw
    .split(/[,，;；\n]/)
    .map((s) => s.trim())
    .filter(Boolean)
    .slice(0, 20);
}

export async function createPet(formData: FormData): Promise<CreatePetResult> {
  const session = await getSession();
  if (!session) {
    return { success: false, message: "请先登录" };
  }
  if (!canMutateArchiveCrm(session)) {
    return { success: false, message: "当前角色无权新建或修改宠物档案（兽医为只读）" };
  }

  const ownerId = String(formData.get("ownerId") ?? "").trim();
  const nickname = String(formData.get("nickname") ?? "").trim();
  const breed = String(formData.get("breed") ?? "").trim() || null;
  const gender = String(formData.get("gender") ?? "Unknown").trim() as "Male" | "Female" | "Unknown";
  const birthDateRaw = String(formData.get("birthDate") ?? "").trim();
  const birthDate = birthDateRaw ? birthDateRaw : null;
  const ageNote = String(formData.get("ageNote") ?? "").trim() || null;
  const weightRaw = String(formData.get("weightKg") ?? "").trim();
  const weightKg = weightRaw ? weightRaw : null;
  const coatColor = String(formData.get("coatColor") ?? "").trim() || null;
  const neuteredRaw = formData.get("isNeutered");
  const isNeutered =
    neuteredRaw === "true" ? true : neuteredRaw === "false" ? false : null;
  const photoUrl = String(formData.get("photoUrl") ?? "").trim() || null;
  const allergyRaw = String(formData.get("allergyLabels") ?? "").trim();

  if (!ownerId || !nickname) {
    return { success: false, message: "请选择主人并填写宠物昵称" };
  }

  if (!["Male", "Female", "Unknown"].includes(gender)) {
    return { success: false, message: "性别取值无效" };
  }

  const allergyLabels = parseAllergyLabels(allergyRaw);

  try {
    const db = getDb();
    const row = await db.transaction(async (tx) => {
      const [inserted] = await tx
        .insert(pets)
        .values({
          ownerId,
          nickname,
          breed,
          gender,
          birthDate,
          ageNote,
          weightKg,
          coatColor,
          isNeutered,
          photoUrl,
        })
        .returning({ id: pets.id });

      if (!inserted) {
        throw new Error("insert_pet_no_row");
      }

      if (allergyLabels.length > 0) {
        await tx.insert(petAllergies).values(
          allergyLabels.map((label) => ({
            petId: inserted.id,
            label,
          }))
        );
      }

      return inserted;
    });

    revalidatePath(`/owners/${ownerId}`);
    revalidatePath(`/pets/${row.id}`);
    revalidatePath("/");
    return { success: true, id: row.id };
  } catch (e) {
    console.error(e);
    return { success: false, message: "保存失败：请确认主人存在且数据库可用" };
  }
}

export async function updatePet(formData: FormData): Promise<UpdatePetResult> {
  const session = await getSession();
  if (!session) {
    return { success: false, message: "请先登录" };
  }
  if (!canMutateArchiveCrm(session)) {
    return { success: false, message: "当前角色无权修改宠物档案（兽医为只读）" };
  }

  const petId = String(formData.get("petId") ?? "").trim();
  const nickname = String(formData.get("nickname") ?? "").trim();
  const breed = String(formData.get("breed") ?? "").trim() || null;
  const gender = String(formData.get("gender") ?? "Unknown").trim() as "Male" | "Female" | "Unknown";
  const birthDateRaw = String(formData.get("birthDate") ?? "").trim();
  const birthDate = birthDateRaw ? birthDateRaw : null;
  const ageNote = String(formData.get("ageNote") ?? "").trim() || null;
  const weightRaw = String(formData.get("weightKg") ?? "").trim();
  const weightKg = weightRaw ? weightRaw : null;
  const coatColor = String(formData.get("coatColor") ?? "").trim() || null;
  const neuteredRaw = formData.get("isNeutered");
  const isNeutered =
    neuteredRaw === "true" ? true : neuteredRaw === "false" ? false : null;
  const photoUrl = String(formData.get("photoUrl") ?? "").trim() || null;

  if (!petId || !nickname) {
    return { success: false, message: "请填写宠物昵称" };
  }
  if (!["Male", "Female", "Unknown"].includes(gender)) {
    return { success: false, message: "性别取值无效" };
  }

  try {
    const db = getDb();
    const [existing] = await db.select({ ownerId: pets.ownerId }).from(pets).where(eq(pets.id, petId)).limit(1);
    if (!existing) {
      return { success: false, message: "未找到宠物" };
    }

    await db
      .update(pets)
      .set({
        nickname,
        breed,
        gender,
        birthDate,
        ageNote,
        weightKg,
        coatColor,
        isNeutered,
        photoUrl,
        updatedAt: new Date(),
      })
      .where(eq(pets.id, petId));

    revalidatePath(`/pets/${petId}`);
    revalidatePath(`/owners/${existing.ownerId}`);
    revalidatePath("/");
    return { success: true };
  } catch (e) {
    console.error(e);
    return { success: false, message: "更新失败：请确认数据库可用" };
  }
}

export async function addPetAllergies(petId: string, raw: string): Promise<CreatePetResult> {
  const session = await getSession();
  if (!session) {
    return { success: false, message: "请先登录" };
  }
  if (!canMutateArchiveCrm(session)) {
    return { success: false, message: "当前角色无权修改过敏标签（兽医为只读）" };
  }

  const labels = parseAllergyLabels(raw);
  if (!petId || labels.length === 0) {
    return { success: false, message: "请填写过敏标签" };
  }

  try {
    const db = getDb();
    const [petRow] = await db.select({ ownerId: pets.ownerId }).from(pets).where(eq(pets.id, petId)).limit(1);
    if (!petRow) {
      return { success: false, message: "未找到宠物" };
    }

    await db
      .insert(petAllergies)
      .values(
        labels.map((label) => ({
          petId,
          label,
        }))
      )
      .onConflictDoNothing({ target: [petAllergies.petId, petAllergies.label] });

    revalidatePath(`/pets/${petId}`);
    revalidatePath(`/owners/${petRow.ownerId}`);
    return { success: true, id: petId };
  } catch (e) {
    console.error(e);
    return { success: false, message: "添加失败（可能标签已存在）" };
  }
}

export async function removePetAllergy(petId: string, allergyId: string): Promise<UpdatePetResult> {
  const session = await getSession();
  if (!session) {
    return { success: false, message: "请先登录" };
  }
  if (!canMutateArchiveCrm(session)) {
    return { success: false, message: "当前角色无权删除过敏标签" };
  }
  if (!petId || !allergyId) {
    return { success: false, message: "参数无效" };
  }

  try {
    const db = getDb();
    const [row] = await db
      .select({ id: petAllergies.id, petId: petAllergies.petId })
      .from(petAllergies)
      .where(eq(petAllergies.id, allergyId))
      .limit(1);
    if (!row || row.petId !== petId) {
      return { success: false, message: "未找到该过敏记录" };
    }

    const [petRow] = await db.select({ ownerId: pets.ownerId }).from(pets).where(eq(pets.id, petId)).limit(1);
    if (!petRow) {
      return { success: false, message: "未找到宠物" };
    }

    await db.delete(petAllergies).where(eq(petAllergies.id, allergyId));
    revalidatePath(`/pets/${petId}`);
    revalidatePath(`/owners/${petRow.ownerId}`);
    return { success: true };
  } catch (e) {
    console.error(e);
    return { success: false, message: "删除失败" };
  }
}

export async function updatePetAllergyLabel(
  petId: string,
  allergyId: string,
  newLabelRaw: string
): Promise<UpdatePetResult> {
  const session = await getSession();
  if (!session) {
    return { success: false, message: "请先登录" };
  }
  if (!canMutateArchiveCrm(session)) {
    return { success: false, message: "当前角色无权修改过敏标签" };
  }

  const label = newLabelRaw.trim();
  if (!petId || !allergyId) {
    return { success: false, message: "参数无效" };
  }
  if (!label) {
    return { success: false, message: "标签不能为空" };
  }
  if (label.length > 200) {
    return { success: false, message: "标签过长（最多 200 字）" };
  }

  try {
    const db = getDb();
    const [row] = await db
      .select({ id: petAllergies.id, petId: petAllergies.petId, label: petAllergies.label })
      .from(petAllergies)
      .where(and(eq(petAllergies.id, allergyId), eq(petAllergies.petId, petId)))
      .limit(1);
    if (!row) {
      return { success: false, message: "未找到该过敏记录" };
    }
    if (row.label === label) {
      return { success: true };
    }

    const [dup] = await db
      .select({ id: petAllergies.id })
      .from(petAllergies)
      .where(and(eq(petAllergies.petId, petId), eq(petAllergies.label, label)))
      .limit(1);
    if (dup && dup.id !== allergyId) {
      return { success: false, message: "该宠物已存在相同标签（全表按宠物+标签唯一）" };
    }

    const [petRow] = await db.select({ ownerId: pets.ownerId }).from(pets).where(eq(pets.id, petId)).limit(1);
    if (!petRow) {
      return { success: false, message: "未找到宠物" };
    }

    await db.update(petAllergies).set({ label }).where(eq(petAllergies.id, allergyId));
    revalidatePath(`/pets/${petId}`);
    revalidatePath(`/owners/${petRow.ownerId}`);
    return { success: true };
  } catch (e) {
    console.error(e);
    return { success: false, message: "修改失败（可能与其他标签冲突）" };
  }
}
