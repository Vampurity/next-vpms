"use server";

import { ilike, inArray, or } from "drizzle-orm";
import { getDb, owners, pets } from "@/db";
import { getSession } from "@/lib/auth/session";

export type ArchiveSearchHit = {
  id: string;
  name: string;
  phone: string;
};

/** 按手机号模糊、主人姓名或宠物昵称匹配（ILIKE），去重主人。 */
export async function searchArchive(raw: string): Promise<ArchiveSearchHit[]> {
  const session = await getSession();
  if (!session) {
    return [];
  }

  const q = raw.trim();
  if (q.length < 1 || q.length > 64) {
    return [];
  }

  const pattern = `%${q.replace(/%/g, "\\%").replace(/_/g, "\\_")}%`;

  try {
    const db = getDb();
    const fromPets = await db
      .select({ ownerId: pets.ownerId })
      .from(pets)
      .where(ilike(pets.nickname, pattern));

    const fromOwners = await db
      .select({ id: owners.id })
      .from(owners)
      .where(
        or(ilike(owners.phone, pattern), ilike(owners.name, pattern), ilike(owners.wechatId, pattern))
      );

    const idSet = new Set<string>();
    for (const r of fromPets) {
      idSet.add(r.ownerId);
    }
    for (const r of fromOwners) {
      idSet.add(r.id);
    }

    if (idSet.size === 0) {
      return [];
    }

    const ids = [...idSet];
    const rows = await db
      .select({
        id: owners.id,
        name: owners.name,
        phone: owners.phone,
      })
      .from(owners)
      .where(inArray(owners.id, ids))
      .orderBy(owners.name);

    return rows;
  } catch (e) {
    console.error(e);
    return [];
  }
}
