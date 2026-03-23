import Link from "next/link";
import { listStaffAdmin } from "@/actions/staff-admin";
import { StaffAdminPanel } from "@/components/StaffAdminPanel";
import { getSession } from "@/lib/auth/session";
import { redirect } from "next/navigation";

export const dynamic = "force-dynamic";

export default async function AdminStaffPage() {
  const session = await getSession();
  if (!session || session.role !== "admin") {
    redirect("/");
  }

  const rows = await listStaffAdmin();

  return (
    <main className="vpms-main vpms-main-wide">
      <header className="vpms-header">
        <h1 className="vpms-title">员工账号管理</h1>
        <p className="vpms-sub">创建与编辑员工、分配角色、重置密码、停用账号（mvp-doc §3.6）。</p>
        <nav className="vpms-admin-hub-links" aria-label="系统管理子导航">
          <Link href="/admin">系统管理首页</Link>
          <Link href="/admin/departments">科室</Link>
          <Link href="/admin/services">诊疗项目目录</Link>
          <Link href="/admin/drug-categories">药品分类</Link>
          <Link href="/admin/drugs">药品 / 物资字典</Link>
        </nav>
      </header>
      <StaffAdminPanel initialRows={rows} currentUserId={session.userId} />
    </main>
  );
}
