import Link from "next/link";
import type { TodayDashboardStats } from "@/lib/dashboard/today-stats";

type Props = {
  stats: TodayDashboardStats;
  /** 仅前台/院长可进 /billing，兽医不展示收银链接以免 404 */
  showBillingLink: boolean;
};

function formatCurrencyYuan(n: number): string {
  if (!Number.isFinite(n)) return "0.00";
  return n.toLocaleString("zh-CN", {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  });
}

export function TodayOverview({ stats, showBillingLink }: Props) {
  return (
    <section className="vpms-card vpms-dashboard" aria-label="今日营收概览">
      <h2 className="vpms-card-title">今日营收概览</h2>
      <p className="vpms-dashboard-hint">阶段三 · 任务三：就诊数、已收金额、待缴订单（mvp-doc §3.6）</p>
      <div className="vpms-dashboard-grid">
        <div className="vpms-dashboard-tile">
          <div className="vpms-dashboard-label">今日就诊数</div>
          <div className="vpms-dashboard-value">{stats.visitsToday}</div>
          <div className="vpms-dashboard-foot">已进入接诊及之后状态</div>
        </div>
        <div className="vpms-dashboard-tile">
          <div className="vpms-dashboard-label">今日总收入</div>
          <div className="vpms-dashboard-value vpms-dashboard-money">
            ¥{formatCurrencyYuan(stats.revenueToday)}
          </div>
          <div className="vpms-dashboard-foot">今日已支付账单合计</div>
        </div>
        <div className="vpms-dashboard-tile">
          <div className="vpms-dashboard-label">待缴费订单</div>
          <div className="vpms-dashboard-value">{stats.pendingBillsToday}</div>
          <div className="vpms-dashboard-foot">
            {showBillingLink ? (
              <Link href="/billing">去收银队列</Link>
            ) : (
              <span className="vpms-muted">待缴由前台/院长在收银台处理</span>
            )}
          </div>
        </div>
      </div>
    </section>
  );
}
