import Link from "next/link";
import type { LowStockDrugRow } from "@/lib/inventory/low-stock";

type Props = {
  items: LowStockDrugRow[];
  totalCount: number;
};

export function LowStockHomeAlert({ items, totalCount }: Props) {
  if (totalCount === 0) {
    return null;
  }

  const rest = totalCount - items.length;

  return (
    <section
      className="vpms-card vpms-low-stock-home"
      aria-label="低库存预警"
    >
      <h2 className="vpms-card-title vpms-low-stock-home-title">低库存预警</h2>
      <p className="vpms-muted vpms-low-stock-home-hint">
        阶段五 · 任务二：在营药品库存 ≤ 预警阈值（mvp-doc §3.5）
      </p>
      <div className="vpms-table-wrap">
        <table className="vpms-table vpms-low-stock-table">
          <thead>
            <tr>
              <th>药品</th>
              <th>规格</th>
              <th>当前库存</th>
              <th>预警阈值</th>
            </tr>
          </thead>
          <tbody>
            {items.map((d) => (
              <tr key={d.id} className="vpms-low-stock-row">
                <td>{d.name}</td>
                <td>{d.spec ?? "—"}</td>
                <td className="vpms-nowrap">
                  {d.stockQty} {d.unit}
                </td>
                <td className="vpms-nowrap">
                  {d.alertThreshold} {d.unit}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      {rest > 0 ? (
        <p className="vpms-muted vpms-low-stock-more">另有 {rest} 种药品低于阈值…</p>
      ) : null}
      <p className="vpms-low-stock-foot">
        <Link href="/inventory">打开库存页（入库与完整列表）</Link>
      </p>
    </section>
  );
}
