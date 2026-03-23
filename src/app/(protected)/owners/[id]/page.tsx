import { desc, eq } from "drizzle-orm";
import Link from "next/link";
import { notFound } from "next/navigation";
import { getDb, owners, pets } from "@/db";
import { OwnerEditForm } from "@/components/OwnerEditForm";
import { PetForm } from "@/components/PetForm";
import { canMutateArchiveCrm } from "@/lib/auth/permissions";
import { getSession } from "@/lib/auth/session";

export const dynamic = "force-dynamic";

type Props = { params: Promise<{ id: string }> };

export default async function OwnerDetailPage({ params }: Props) {
  const { id } = await params;
  const session = await getSession();
  const allowCrmEdit = canMutateArchiveCrm(session);

  let owner: typeof owners.$inferSelect | undefined;
  let petRows: (typeof pets.$inferSelect)[] = [];
  let dbError: string | null = null;

  try {
    const db = getDb();
    const [o] = await db.select().from(owners).where(eq(owners.id, id)).limit(1);
    owner = o;
    if (owner) {
      petRows = await db.select().from(pets).where(eq(pets.ownerId, id)).orderBy(desc(pets.createdAt));
    }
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

  if (!owner) {
    notFound();
  }

  return (
    <main className="vpms-main">
      <nav className="vpms-nav">
        <Link href="/">← 档案首页</Link>
      </nav>
      <header className="vpms-header">
        <h1 className="vpms-title">主人档案</h1>
        <p className="vpms-sub">{owner.name}</p>
      </header>

      <OwnerEditForm
        allowEdit={allowCrmEdit}
        owner={{
          id: owner.id,
          name: owner.name,
          phone: owner.phone,
          wechatId: owner.wechatId,
          address: owner.address,
          notes: owner.notes,
        }}
      />

      <div className="vpms-stack">
        <PetForm ownerId={owner.id} allowEdit={allowCrmEdit} />
        <section className="vpms-card">
          <h2 className="vpms-card-title">关联宠物</h2>
          {petRows.length === 0 ? (
            <p className="vpms-muted">
              {allowCrmEdit ? "暂无宠物，请在上表单中添加。" : "暂无宠物档案。"}
            </p>
          ) : (
            <div className="vpms-table-wrap">
              <table className="vpms-table">
                <thead>
                  <tr>
                    <th>昵称</th>
                    <th>品种</th>
                    <th>性别</th>
                    <th />
                  </tr>
                </thead>
                <tbody>
                  {petRows.map((p) => (
                    <tr key={p.id}>
                      <td>{p.nickname}</td>
                      <td>{p.breed ?? "—"}</td>
                      <td>{genderLabel(p.gender)}</td>
                      <td>
                        <Link href={`/pets/${p.id}`}>查看档案</Link>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </section>
      </div>
    </main>
  );
}

function genderLabel(g: string) {
  if (g === "Male") return "公";
  if (g === "Female") return "母";
  return "未知";
}
