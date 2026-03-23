import { and, desc, eq, inArray } from "drizzle-orm";
import Link from "next/link";
import { notFound } from "next/navigation";
import {
  drugs,
  getDb,
  medicalRecords,
  ownerArBalances,
  owners,
  petAllergies,
  pets,
  prescriptionLines,
  staffUsers,
} from "@/db";
import { PetAllergiesForm } from "@/components/PetAllergiesForm";
import { PetEditForm } from "@/components/PetEditForm";
import { canCreateRegistration, canMutateArchiveCrm } from "@/lib/auth/permissions";
import { getSession } from "@/lib/auth/session";

export const dynamic = "force-dynamic";

type Props = { params: Promise<{ id: string }> };

export default async function PetDetailPage({ params }: Props) {
  const { id } = await params;
  const session = await getSession();
  const allowCrmEdit = canMutateArchiveCrm(session);
  const allowRegister = canCreateRegistration(session);

  let dbError: string | null = null;
  let pet: typeof pets.$inferSelect | undefined;
  let owner: typeof owners.$inferSelect | undefined;
  let allergies: { id: string; label: string }[] = [];
  let ownerDebtAmount: string | null = null;
  let visits: {
    id: string;
    createdAt: Date;
    diagnosis: string | null;
    chiefComplaint: string | null;
    doctorName: string;
    drugNames: string[];
  }[] = [];

  try {
    const db = getDb();
    const [p] = await db.select().from(pets).where(eq(pets.id, id)).limit(1);
    pet = p;
    if (!pet) {
      notFound();
    }
    const [o] = await db.select().from(owners).where(eq(owners.id, pet.ownerId)).limit(1);
    owner = o;

    const [ar] = await db
      .select({ balanceAmount: ownerArBalances.balanceAmount })
      .from(ownerArBalances)
      .where(eq(ownerArBalances.ownerId, pet.ownerId))
      .limit(1);
    if (ar && Number(ar.balanceAmount) > 0) {
      ownerDebtAmount = String(ar.balanceAmount);
    }

    allergies = await db
      .select({ id: petAllergies.id, label: petAllergies.label })
      .from(petAllergies)
      .where(eq(petAllergies.petId, id))
      .orderBy(petAllergies.label);

    const recent = await db
      .select({
        id: medicalRecords.id,
        createdAt: medicalRecords.createdAt,
        diagnosis: medicalRecords.diagnosis,
        chiefComplaint: medicalRecords.chiefComplaint,
        doctorName: staffUsers.displayName,
      })
      .from(medicalRecords)
      .leftJoin(staffUsers, eq(staffUsers.id, medicalRecords.doctorId))
      .where(and(eq(medicalRecords.petId, id), eq(medicalRecords.isVoided, false)))
      .orderBy(desc(medicalRecords.createdAt))
      .limit(3);

    const mrIds = recent.map((r) => r.id);
    const drugNamesByMr = new Map<string, string[]>();
    if (mrIds.length > 0) {
      const lines = await db
        .select({
          mrId: prescriptionLines.medicalRecordId,
          drugName: drugs.name,
        })
        .from(prescriptionLines)
        .innerJoin(drugs, eq(drugs.id, prescriptionLines.drugId))
        .where(inArray(prescriptionLines.medicalRecordId, mrIds));

      for (const line of lines) {
        const list = drugNamesByMr.get(line.mrId) ?? [];
        list.push(line.drugName);
        drugNamesByMr.set(line.mrId, list);
      }
    }

    visits = recent.map((r) => ({
      id: r.id,
      createdAt: r.createdAt instanceof Date ? r.createdAt : new Date(String(r.createdAt)),
      diagnosis: r.diagnosis,
      chiefComplaint: r.chiefComplaint,
      doctorName: r.doctorName ?? "未知医生",
      drugNames: drugNamesByMr.get(r.id) ?? [],
    }));
  } catch {
    dbError =
      "无法连接数据库。请配置 DATABASE_URL 并执行 npm run db:push（或 db:migrate）。";
  }

  if (dbError) {
    return (
      <main className="vpms-main">
        <div className="vpms-alert" role="status">
          {dbError}
        </div>
        <p>
          <Link href="/">返回首页</Link>
        </p>
      </main>
    );
  }

  if (!pet || !owner) {
    notFound();
  }

  return (
    <main className="vpms-main">
      <nav className="vpms-nav">
        <Link href={`/owners/${owner.id}`}>← 返回主人 {owner.name}</Link>
      </nav>
      <header className="vpms-header">
        <h1 className="vpms-title">宠物档案 · {pet.nickname}</h1>
        <p className="vpms-sub">
          主人：{owner.name}（{owner.phone}）
          {allowRegister ? (
            <>
              {" "}
              ·{" "}
              <Link href={`/registrations/new?petId=${pet.id}`}>现场挂号</Link>
            </>
          ) : null}
        </p>
      </header>

      {ownerDebtAmount ? (
        <div className="vpms-alert vpms-alert-debt" role="status">
          该主人存在挂账欠费：<strong>¥{ownerDebtAmount}</strong>
          ，下次就诊请催收或核销。
        </div>
      ) : null}

      <PetEditForm
        allowEdit={allowCrmEdit}
        pet={{
          id: pet.id,
          nickname: pet.nickname,
          breed: pet.breed,
          gender: pet.gender,
          birthDate: pet.birthDate ? String(pet.birthDate) : null,
          ageNote: pet.ageNote,
          weightKg: pet.weightKg != null ? String(pet.weightKg) : null,
          coatColor: pet.coatColor,
          isNeutered: pet.isNeutered,
          photoUrl: pet.photoUrl,
        }}
      />

      <section className="vpms-card">
        <h2 className="vpms-card-title">过敏史</h2>
        <PetAllergiesForm petId={pet.id} allergies={allergies} allowEdit={allowCrmEdit} />
      </section>

      <section className="vpms-card">
        <h2 className="vpms-card-title">最近就诊（最多 3 次）</h2>
        {visits.length === 0 ? (
          <p className="vpms-muted">尚无结构化病历记录（挂号与病历模块上线后将在此展示）。</p>
        ) : (
          <ul className="vpms-visit-list">
            {visits.map((v) => (
              <li key={v.id} className="vpms-visit-item">
                <div className="vpms-visit-meta">
                  <time dateTime={v.createdAt.toISOString()}>
                    {v.createdAt instanceof Date
                      ? v.createdAt.toLocaleString("zh-CN")
                      : String(v.createdAt)}
                  </time>
                  <span className="vpms-muted"> · {v.doctorName}</span>
                  <span className="vpms-muted"> · </span>
                  <Link href={`/records/${v.id}`}>病历详情</Link>
                </div>
                <p className="vpms-visit-line">
                  <strong>主诉：</strong>
                  {v.chiefComplaint?.trim() || "—"}
                </p>
                <p className="vpms-visit-line">
                  <strong>诊断：</strong>
                  {v.diagnosis?.trim() || "—"}
                </p>
                <p className="vpms-visit-line">
                  <strong>用药：</strong>
                  {v.drugNames.length > 0 ? v.drugNames.join("、") : "—"}
                </p>
              </li>
            ))}
          </ul>
        )}
      </section>
    </main>
  );
}
