import Link from "next/link";
import { and, asc, eq, inArray } from "drizzle-orm";
import { listActiveDepartmentsForRegistration } from "@/actions/departments-admin";
import { RegistrationNewClient } from "@/components/RegistrationNewClient";
import { getDb, pets, staffUsers } from "@/db";
import { canCreateRegistration } from "@/lib/auth/permissions";
import { getSession } from "@/lib/auth/session";

export const dynamic = "force-dynamic";

type Props = { searchParams: Promise<{ petId?: string }> };

export default async function NewRegistrationPage({ searchParams }: Props) {
  const session = await getSession();
  const allowCreate = canCreateRegistration(session);
  const { petId: petIdParam } = await searchParams;
  const petIdRaw = petIdParam?.trim() || null;

  let dbError: string | null = null;
  let doctors: { id: string; displayName: string }[] = [];
  let initialPetId: string | null = null;
  let initialPetNickname: string | null = null;
  let departmentOptions: { id: string; name: string }[] = [];

  try {
    const db = getDb();
    departmentOptions = await listActiveDepartmentsForRegistration();
    doctors = await db
      .select({ id: staffUsers.id, displayName: staffUsers.displayName })
      .from(staffUsers)
      .where(and(eq(staffUsers.isActive, true), inArray(staffUsers.role, ["vet", "admin"])))
      .orderBy(asc(staffUsers.displayName));

    if (petIdRaw) {
      const [p] = await db
        .select({ id: pets.id, nickname: pets.nickname })
        .from(pets)
        .where(eq(pets.id, petIdRaw))
        .limit(1);
      if (p) {
        initialPetId = p.id;
        initialPetNickname = p.nickname;
      }
    }
  } catch {
    dbError =
      "无法连接数据库。请配置 DATABASE_URL 并执行 npm run db:push（或 db:migrate）。";
  }

  return (
    <main className="vpms-main vpms-main-wide">
      <nav className="vpms-nav">
        <Link href="/registrations">← 返回候诊列表</Link>
      </nav>
      <header className="vpms-header">
        <h1 className="vpms-title">现场挂号</h1>
        <p className="vpms-sub">选择宠物、医生与就诊类型后生成当日排队号，状态为「候诊」</p>
      </header>

      {dbError ? (
        <div className="vpms-alert" role="status">
          {dbError}
        </div>
      ) : doctors.length === 0 ? (
        <div className="vpms-alert" role="status">
          系统中尚无在职兽医或院长账号可作为接诊医生。请院长在「系统管理 → 员工账号」添加兽医角色账号，或使用{" "}
          <code>npm run db:seed</code> 创建演示管理员。
        </div>
      ) : (
        <RegistrationNewClient
          allowCreate={allowCreate}
          doctors={doctors}
          departments={departmentOptions}
          initialPetId={initialPetId}
          initialPetNickname={initialPetNickname}
        />
      )}
    </main>
  );
}
