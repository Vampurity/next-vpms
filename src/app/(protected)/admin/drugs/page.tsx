import Link from "next/link";
import { listDrugCategoriesAdmin, listDrugsAdmin } from "@/actions/drug-dictionary";
import { DrugDictionaryAdminPanel } from "@/components/DrugDictionaryAdminPanel";

export const dynamic = "force-dynamic";

export default async function DrugsAdminPage() {
  const [categories, drugRows] = await Promise.all([listDrugCategoriesAdmin(), listDrugsAdmin()]);

  return (
    <main className="vpms-main vpms-main-wide vpms-main-wider">
      <header className="vpms-header">
        <h1 className="vpms-title">药品 / 物资字典</h1>
        <p className="vpms-sub">维护价目、预警与启停；支持 CSV 批量导入（按药品名称匹配新增或更新）。</p>
        <nav className="vpms-admin-hub-links" aria-label="系统管理子导航">
          <Link href="/admin">系统管理首页</Link>
          <Link href="/admin/staff">员工账号</Link>
          <Link href="/admin/departments">科室</Link>
          <Link href="/admin/services">诊疗项目目录</Link>
          <Link href="/admin/drug-categories">药品分类配置</Link>
        </nav>
      </header>
      <DrugDictionaryAdminPanel initialDrugs={drugRows} categories={categories} />
    </main>
  );
}
