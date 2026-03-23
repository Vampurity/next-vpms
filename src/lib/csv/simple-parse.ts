/**
 * 轻量 CSV 解析（支持双引号包裹字段与转义 "" → "），供药品批量导入等场景使用。
 */
export function parseSimpleCsv(text: string): string[][] {
  const s = text.replace(/^\uFEFF/, "");
  const rows: string[][] = [];
  let row: string[] = [];
  let cur = "";
  let inQuotes = false;

  const pushCell = () => {
    row.push(cur);
    cur = "";
  };
  const pushRow = () => {
    if (row.length > 1 || (row.length === 1 && row[0] !== "") || rows.length === 0) {
      rows.push(row);
    }
    row = [];
  };

  for (let i = 0; i < s.length; i++) {
    const c = s[i];
    if (inQuotes) {
      if (c === '"') {
        if (s[i + 1] === '"') {
          cur += '"';
          i++;
        } else {
          inQuotes = false;
        }
      } else {
        cur += c;
      }
      continue;
    }
    if (c === '"') {
      inQuotes = true;
      continue;
    }
    if (c === ",") {
      pushCell();
      continue;
    }
    if (c === "\r") continue;
    if (c === "\n") {
      pushCell();
      pushRow();
      continue;
    }
    cur += c;
  }
  pushCell();
  if (row.length > 0 && !(row.length === 1 && row[0] === "")) {
    rows.push(row);
  }
  return rows;
}
