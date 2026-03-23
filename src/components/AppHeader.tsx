import Link from "next/link";
import { logout } from "@/actions/auth";
import {
  canAccessAdminArea,
  canProcessBilling,
  canViewBusinessReports,
  roleLabelZh,
} from "@/lib/auth/permissions";
import { getSession } from "@/lib/auth/session";

export async function AppHeader() {
  const session = await getSession();
  if (!session) {
    return null;
  }

  return (
    <header className="vpms-appbar">
      <div className="vpms-appbar-inner">
        <Link href="/" className="vpms-appbar-brand">
          VPMS
        </Link>
        <nav className="vpms-appbar-nav" aria-label="主导航">
          <Link href="/">档案</Link>
          <Link href="/registrations">挂号 / 候诊</Link>
          <Link href="/inventory">库存</Link>
          {canProcessBilling(session) ? <Link href="/billing">收银</Link> : null}
          {canViewBusinessReports(session) ? <Link href="/reports">经营分析</Link> : null}
          {canAccessAdminArea(session) ? (
            <Link href="/admin">系统管理</Link>
          ) : null}
        </nav>
        <div className="vpms-appbar-user">
          <span className="vpms-appbar-name">{session.displayName}</span>
          <span className="vpms-muted">· {roleLabelZh(session.role)}</span>
          <form action={logout} className="vpms-inline-form">
            <button type="submit" className="vpms-btn-link">
              退出
            </button>
          </form>
        </div>
      </div>
    </header>
  );
}
