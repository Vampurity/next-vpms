"use client";

import { App, AutoComplete, Empty } from "antd";
import { useRouter } from "next/navigation";
import { useCallback, useEffect, useMemo, useState } from "react";
import { searchArchive, type ArchiveSearchHit } from "@/actions/archive";

function hitLabel(h: ArchiveSearchHit) {
  return `${h.name} · ${h.phone}`;
}

export function ArchiveSearch() {
  const router = useRouter();
  const { message } = App.useApp();
  const [value, setValue] = useState("");
  const [loading, setLoading] = useState(false);
  const [hits, setHits] = useState<ArchiveSearchHit[]>([]);

  const runSearch = useCallback(async (q: string) => {
    const t = q.trim();
    if (t.length < 1) {
      setHits([]);
      return;
    }
    setLoading(true);
    try {
      const r = await searchArchive(t);
      setHits(r);
    } catch {
      message.error("检索失败");
      setHits([]);
    } finally {
      setLoading(false);
    }
  }, [message]);

  useEffect(() => {
    const t = value.trim();
    if (t.length < 1) {
      setHits([]);
      return;
    }
    const id = window.setTimeout(() => {
      void runSearch(t);
    }, 280);
    return () => window.clearTimeout(id);
  }, [value, runSearch]);

  const options = useMemo(
    () =>
      hits.map((h) => ({
        value: hitLabel(h),
        label: (
          <div className="vpms-search-hit">
            <span className="vpms-search-hit-name">{h.name}</span>
            <span className="vpms-search-hit-phone">{h.phone}</span>
          </div>
        ),
      })),
    [hits]
  );

  const onSelect = (selected: string) => {
    const hit = hits.find((h) => hitLabel(h) === selected);
    if (hit) {
      router.push(`/owners/${hit.id}`);
    }
  };

  return (
    <section className="vpms-card vpms-search-card">
      <h2 className="vpms-card-title">档案快速检索</h2>
      <p className="vpms-muted vpms-search-hint">输入手机号片段、主人姓名或宠物昵称，选中结果进入主人档案</p>
      <AutoComplete
        className="vpms-search-input"
        options={options}
        value={value}
        onChange={setValue}
        onSelect={onSelect}
        placeholder="例如：138 或 豆豆"
        allowClear
        notFoundContent={
          loading ? (
            "检索中…"
          ) : value.trim().length > 0 ? (
            <Empty image={Empty.PRESENTED_IMAGE_SIMPLE} description="无匹配档案" />
          ) : null
        }
        style={{ width: "100%" }}
      />
    </section>
  );
}
