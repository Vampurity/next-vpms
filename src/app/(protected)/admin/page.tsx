import Link from "next/link";
import { getSession } from "@/lib/auth/session";
import { roleLabelZh } from "@/lib/auth/permissions";
import { redirect } from "next/navigation";

export const dynamic = "force-dynamic";

export default async function AdminPlaceholderPage() {
  const session = await getSession();
  if (!session || session.role !== "admin") {
    redirect("/");
  }

  return (
    <main className="vpms-main">
      <header className="vpms-header">
        <h1 className="vpms-title">系统管理</h1>
        <p className="vpms-sub">
          {session.displayName}（{roleLabelZh(session.role)}）— 字典与账号等配置入口。
        </p>
      </header>
      <section className="vpms-card">
        <h2 className="vpms-card-title">系统与基础数据</h2>
        <nav className="vpms-admin-hub-links" aria-label="系统管理功能">
          <Link href="/admin/staff">员工账号</Link>
          <Link href="/admin/departments">科室配置</Link>
          <Link href="/admin/services">诊疗项目目录</Link>
          <Link href="/admin/drug-categories">药品分类配置</Link>
          <Link href="/admin/drugs">药品 / 物资字典</Link>
        </nav>
      </section>
    </main>
  );
}
