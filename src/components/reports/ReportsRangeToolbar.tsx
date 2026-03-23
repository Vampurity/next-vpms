"use client";

import { Button } from "antd";
import { usePathname, useRouter } from "next/navigation";
import { useState } from "react";

export function ReportsRangeToolbar({ from, to }: { from: string; to: string }) {
  const router = useRouter();
  const pathname = usePathname();
  const [df, setDf] = useState(from);
  const [dt, setDt] = useState(to);

  return (
    <div className="vpms-reports-toolbar">
      <form
        className="vpms-reports-range-form"
        onSubmit={(e) => {
          e.preventDefault();
          if (!df || !dt) return;
          router.push(`${pathname}?from=${encodeURIComponent(df)}&to=${encodeURIComponent(dt)}`);
        }}
      >
        <label className="vpms-reports-range-label">
          开始日期
          <input
            type="date"
            className="vpms-input-plain"
            value={df}
            onChange={(e) => setDf(e.target.value)}
            required
          />
        </label>
        <label className="vpms-reports-range-label">
          结束日期
          <input
            type="date"
            className="vpms-input-plain"
            value={dt}
            onChange={(e) => setDt(e.target.value)}
            required
          />
        </label>
        <Button type="primary" htmlType="submit">
          应用区间
        </Button>
      </form>
      <p className="vpms-reports-range-hint vpms-muted">
        统计已支付账单的实收金额（按支付日期落在区间内）。默认展示最近 30 天。
      </p>
    </div>
  );
}
