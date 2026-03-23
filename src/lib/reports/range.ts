const YMD = /^\d{4}-\d{2}-\d{2}$/;

export function isYmd(s: string): boolean {
  if (!YMD.test(s)) return false;
  const [y, m, d] = s.split("-").map(Number);
  const dt = new Date(y, m - 1, d);
  return dt.getFullYear() === y && dt.getMonth() === m - 1 && dt.getDate() === d;
}

function formatYmd(d: Date): string {
  const y = d.getFullYear();
  const mo = String(d.getMonth() + 1).padStart(2, "0");
  const day = String(d.getDate()).padStart(2, "0");
  return `${y}-${mo}-${day}`;
}

/** 默认最近 30 个自然日（含今天），与工具栏初始展示一致。 */
export function defaultReportRange(): { from: string; to: string } {
  const to = new Date();
  const from = new Date(to);
  from.setDate(from.getDate() - 29);
  return { from: formatYmd(from), to: formatYmd(to) };
}

export function resolveReportRange(q: { from?: string; to?: string } | undefined): { from: string; to: string } {
  const def = defaultReportRange();
  const to = q?.to && isYmd(q.to) ? q.to : def.to;
  let from = q?.from && isYmd(q.from) ? q.from : def.from;
  if (from > to) {
    const t = from;
    from = to;
    return { from, to: t };
  }
  return { from, to };
}

export function reportQueryString(from: string, to: string): string {
  const p = new URLSearchParams({ from, to });
  return `?${p.toString()}`;
}
