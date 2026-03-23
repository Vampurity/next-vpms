import Link from "next/link";
import { reportQueryString } from "@/lib/reports/range";
import { ReportsRangeToolbar } from "./ReportsRangeToolbar";

type Props = {
  from: string;
  to: string;
  title: string;
  subtitle?: string;
  children: React.ReactNode;
};

export function ReportsChrome({ from, to, title, subtitle, children }: Props) {
  const q = reportQueryString(from, to);

  return (
    <main className="vpms-main vpms-main-wide vpms-main-wider">
      <header className="vpms-header">
        <h1 className="vpms-title">{title}</h1>
        {subtitle ? <p className="vpms-sub">{subtitle}</p> : null}
      </header>

      <nav className="vpms-nav" aria-label="报表导航">
        <Link href="/">档案</Link>
        <span className="vpms-muted"> · </span>
        <Link href="/billing">收银</Link>
      </nav>

      <ReportsRangeToolbar key={`${from}|${to}`} from={from} to={to} />

      <nav className="vpms-reports-subnav" aria-label="经营分析子页">
        <Link href={`/reports${q}`} className="vpms-reports-subnav-link">
          总览
        </Link>
        <Link href={`/reports/revenue${q}`} className="vpms-reports-subnav-link">
          营收日结
        </Link>
        <Link href={`/reports/payments${q}`} className="vpms-reports-subnav-link">
          支付方式
        </Link>
        <Link href={`/reports/mix${q}`} className="vpms-reports-subnav-link">
          收入构成
        </Link>
        <Link href={`/reports/products${q}`} className="vpms-reports-subnav-link">
          品类 TOP
        </Link>
      </nav>

      {children}
    </main>
  );
}
