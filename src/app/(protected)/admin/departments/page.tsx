import Link from "next/link";
import { listDepartmentsAdmin } from "@/actions/departments-admin";
import { DepartmentAdminPanel } from "@/components/DepartmentAdminPanel";

export const dynamic = "force-dynamic";

export default async function AdminDepartmentsPage() {
  const rows = await listDepartmentsAdmin();

  return (
    <main className="vpms-main vpms-main-wide">
      <header className="vpms-header">
        <h1 className="vpms-title">科室配置</h1>
        <p className="vpms-sub">维护科室名称、排序与启停；现场挂号可选关联科室。</p>
        <nav className="vpms-admin-hub-links" aria-label="系统管理子导航">
          <Link href="/admin">系统管理首页</Link>
          <Link href="/admin/staff">员工账号</Link>
          <Link href="/admin/services">诊疗项目目录</Link>
          <Link href="/admin/drug-categories">药品分类</Link>
          <Link href="/admin/drugs">药品 / 物资字典</Link>
        </nav>
      </header>
      <DepartmentAdminPanel initialRows={rows} />
    </main>
  );
}
