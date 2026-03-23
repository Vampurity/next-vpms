import Link from "next/link";
import { listServiceCatalogAdmin } from "@/actions/service-catalog-admin";
import { ServiceCatalogAdminPanel } from "@/components/ServiceCatalogAdminPanel";

export const dynamic = "force-dynamic";

export default async function AdminServicesPage() {
  const rows = await listServiceCatalogAdmin();

  return (
    <main className="vpms-main vpms-main-wide">
      <header className="vpms-header">
        <h1 className="vpms-title">诊疗项目目录</h1>
        <p className="vpms-sub">检查与非药品服务价目，供接诊页多选写入账单明细。</p>
        <nav className="vpms-admin-hub-links" aria-label="系统管理子导航">
          <Link href="/admin">系统管理首页</Link>
          <Link href="/admin/staff">员工账号</Link>
          <Link href="/admin/departments">科室</Link>
          <Link href="/admin/drug-categories">药品分类</Link>
          <Link href="/admin/drugs">药品 / 物资字典</Link>
        </nav>
      </header>
      <ServiceCatalogAdminPanel initialRows={rows} />
    </main>
  );
}
