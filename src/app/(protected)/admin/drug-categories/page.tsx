import Link from "next/link";
import { listDrugCategoriesAdmin } from "@/actions/drug-dictionary";
import { DrugCategoryAdminPanel } from "@/components/DrugCategoryAdminPanel";

export const dynamic = "force-dynamic";

export default async function DrugCategoriesAdminPage() {
  const rows = await listDrugCategoriesAdmin();

  return (
    <main className="vpms-main vpms-main-wide">
      <header className="vpms-header">
        <h1 className="vpms-title">药品分类配置</h1>
        <p className="vpms-sub">院长/管理员维护分类名称与排序，供药品字典与 CSV 分类列引用。</p>
        <nav className="vpms-admin-hub-links" aria-label="系统管理子导航">
          <Link href="/admin">系统管理首页</Link>
          <Link href="/admin/staff">员工账号</Link>
          <Link href="/admin/departments">科室</Link>
          <Link href="/admin/services">诊疗项目目录</Link>
          <Link href="/admin/drugs">药品 / 物资字典</Link>
        </nav>
      </header>
      <DrugCategoryAdminPanel initialRows={rows} />
    </main>
  );
}
