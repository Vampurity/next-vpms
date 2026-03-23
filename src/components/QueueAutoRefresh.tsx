"use client";

import { useRouter } from "next/navigation";
import { useEffect } from "react";

const DEFAULT_INTERVAL_MS = 20_000;

/** 定时触发 RSC 刷新，便于候诊列表接近实时（与 mvp-doc §3.2 候诊列表一致）。 */
export function QueueAutoRefresh({ intervalMs = DEFAULT_INTERVAL_MS }: { intervalMs?: number }) {
  const router = useRouter();

  useEffect(() => {
    const t = setInterval(() => {
      router.refresh();
    }, intervalMs);
    return () => clearInterval(t);
  }, [router, intervalMs]);

  return (
    <p className="vpms-muted vpms-queue-refresh-hint" role="status">
      每 {Math.round(intervalMs / 1000)} 秒自动刷新列表；亦可随时手动刷新页面。
    </p>
  );
}
