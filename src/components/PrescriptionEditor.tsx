"use client";

import { App, Button, Input, InputNumber, Select, Table } from "antd";
import { useRouter } from "next/navigation";
import { useCallback, useEffect, useMemo, useState } from "react";
import {
  replacePrescriptionLines,
  type DrugOptionForRx,
  type PrescriptionLineInput,
} from "@/actions/prescriptions";

export type PrescriptionLineView = {
  id: string;
  drugId: string;
  drugName: string;
  spec: string | null;
  unit: string;
  dosage: string;
  frequency: string;
  days: number | null;
  usageText: string | null;
  quantity: string;
  unitPrice: string;
  lineTotal: string;
};

type RowState = {
  key: string;
  drugId: string;
  dosage: string;
  frequency: string;
  days: number | null;
  usageText: string;
  quantity: string;
};

function newRow(): RowState {
  return {
    key: `r-${crypto.randomUUID()}`,
    drugId: "",
    dosage: "",
    frequency: "",
    days: null,
    usageText: "",
    quantity: "1",
  };
}

function roundMoney2(a: number): string {
  if (!Number.isFinite(a)) return "0.00";
  return (Math.round(a * 100) / 100).toFixed(2);
}

type Props = {
  registrationId: string;
  medicalRecordId: string | null;
  allowEdit: boolean;
  drugs: DrugOptionForRx[];
  initialLines: PrescriptionLineView[];
};

export function PrescriptionEditor({
  registrationId,
  medicalRecordId,
  allowEdit,
  drugs: drugOptions,
  initialLines,
}: Props) {
  const { message } = App.useApp();
  const router = useRouter();
  const linesSignature = useMemo(
    () =>
      initialLines
        .map((l) => [l.id, l.drugId, l.quantity, l.lineTotal, l.dosage, l.frequency].join(":"))
        .join("|"),
    [initialLines]
  );

  const [rows, setRows] = useState<RowState[]>(() =>
    initialLines.length
      ? initialLines.map((l) => ({
          key: l.id,
          drugId: l.drugId,
          dosage: l.dosage,
          frequency: l.frequency,
          days: l.days,
          usageText: l.usageText ?? "",
          quantity: l.quantity,
        }))
      : [newRow()]
  );
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    if (!allowEdit) return;
    setRows(
      initialLines.length
        ? initialLines.map((l) => ({
            key: l.id,
            drugId: l.drugId,
            dosage: l.dosage,
            frequency: l.frequency,
            days: l.days,
            usageText: l.usageText ?? "",
            quantity: l.quantity,
          }))
        : [newRow()]
    );
  }, [medicalRecordId, allowEdit, linesSignature]); // eslint-disable-line react-hooks/exhaustive-deps -- linesSignature 由 initialLines 派生，避免引用抖动

  const drugById = useMemo(() => {
    const m = new Map<string, DrugOptionForRx>();
    for (const d of drugOptions) {
      m.set(d.id, d);
    }
    return m;
  }, [drugOptions]);

  const previewLine = useCallback(
    (r: RowState) => {
      const d = r.drugId ? drugById.get(r.drugId) : undefined;
      const up = d ? Number(d.retailPrice) : NaN;
      const qty = Number(r.quantity);
      if (!d || !Number.isFinite(up) || !Number.isFinite(qty)) {
        return { unitPrice: "—", lineTotal: "—" };
      }
      return { unitPrice: d.retailPrice, lineTotal: roundMoney2(up * qty) };
    },
    [drugById]
  );

  const readonlyColumns = [
    { title: "药品", dataIndex: "drugName" as const, key: "drug" },
    { title: "规格", dataIndex: "spec" as const, key: "spec", render: (s: string | null) => s || "—" },
    { title: "单位", dataIndex: "unit" as const, key: "unit" },
    { title: "剂量", dataIndex: "dosage" as const, key: "dosage" },
    { title: "频次", dataIndex: "frequency" as const, key: "frequency" },
    {
      title: "天数",
      dataIndex: "days" as const,
      key: "days",
      render: (d: number | null) => (d === null || d === undefined ? "—" : String(d)),
    },
    {
      title: "用法",
      dataIndex: "usageText" as const,
      key: "usage",
      render: (t: string | null) => t?.trim() || "—",
    },
    { title: "数量", dataIndex: "quantity" as const, key: "qty" },
    { title: "单价", dataIndex: "unitPrice" as const, key: "up" },
    { title: "小计", dataIndex: "lineTotal" as const, key: "lt" },
  ];

  if (!medicalRecordId) {
    return (
      <div className="vpms-muted">
        请先保存病历正文后，再开具处方（需有病历记录方可关联药品明细）。
      </div>
    );
  }

  if (!allowEdit) {
    return (
      <>
        {initialLines.length === 0 ? (
          <p className="vpms-muted">暂无处方明细</p>
        ) : (
          <Table
            size="small"
            pagination={false}
            rowKey={(r) => r.id}
            columns={readonlyColumns}
            dataSource={initialLines}
          />
        )}
        <p className="vpms-rx-total">
          处方合计：¥
          {roundMoney2(
            initialLines.reduce((s, l) => s + Number(l.lineTotal), 0)
          )}
        </p>
      </>
    );
  }

  const selectOptions = drugOptions.map((d) => ({
    value: d.id,
    label: `${d.name}${d.spec ? `（${d.spec}）` : ""} · ${d.unit} · ¥${d.retailPrice}`,
  }));

  return (
    <>
      <Table<RowState>
        size="small"
        pagination={false}
        rowKey={(r) => r.key}
        dataSource={rows}
        columns={[
          {
            title: "药品",
            key: "drug",
            width: 280,
            render: (_, r) => (
              <Select
                showSearch
                optionFilterProp="label"
                placeholder="选择药品（带出零售价）"
                style={{ minWidth: 260 }}
                value={r.drugId || undefined}
                options={selectOptions}
                onChange={(v) => {
                  setRows((prev) =>
                    prev.map((x) => (x.key === r.key ? { ...x, drugId: String(v) } : x))
                  );
                }}
              />
            ),
          },
          {
            title: "剂量",
            key: "dosage",
            width: 120,
            render: (_, r) => (
              <Input
                placeholder="如 1 片"
                value={r.dosage}
                onChange={(e) => {
                  const v = e.target.value;
                  setRows((prev) => prev.map((x) => (x.key === r.key ? { ...x, dosage: v } : x)));
                }}
              />
            ),
          },
          {
            title: "频次",
            key: "frequency",
            width: 120,
            render: (_, r) => (
              <Input
                placeholder="如 BID"
                value={r.frequency}
                onChange={(e) => {
                  const v = e.target.value;
                  setRows((prev) =>
                    prev.map((x) => (x.key === r.key ? { ...x, frequency: v } : x))
                  );
                }}
              />
            ),
          },
          {
            title: "天数",
            key: "days",
            width: 88,
            render: (_, r) => (
              <InputNumber
                min={0}
                precision={0}
                placeholder="—"
                style={{ width: "100%" }}
                value={r.days ?? undefined}
                onChange={(v) => {
                  const n = v === null || v === undefined ? null : Number(v);
                  setRows((prev) => prev.map((x) => (x.key === r.key ? { ...x, days: n } : x)));
                }}
              />
            ),
          },
          {
            title: "用法",
            key: "usage",
            width: 160,
            render: (_, r) => (
              <Input
                placeholder="口服等"
                value={r.usageText}
                onChange={(e) => {
                  const v = e.target.value;
                  setRows((prev) =>
                    prev.map((x) => (x.key === r.key ? { ...x, usageText: v } : x))
                  );
                }}
              />
            ),
          },
          {
            title: "数量",
            key: "qty",
            width: 100,
            render: (_, r) => (
              <Input
                placeholder="数量"
                value={r.quantity}
                onChange={(e) => {
                  const v = e.target.value;
                  setRows((prev) => prev.map((x) => (x.key === r.key ? { ...x, quantity: v } : x)));
                }}
              />
            ),
          },
          {
            title: "单价",
            key: "up",
            width: 88,
            render: (_, r) => <span>{previewLine(r).unitPrice}</span>,
          },
          {
            title: "小计",
            key: "lt",
            width: 88,
            render: (_, r) => <span>{previewLine(r).lineTotal}</span>,
          },
          {
            title: "",
            key: "act",
            width: 72,
            render: (_, r) => (
              <Button
                type="link"
                danger
                disabled={rows.length <= 1}
                onClick={() => setRows((prev) => prev.filter((x) => x.key !== r.key))}
              >
                删除
              </Button>
            ),
          },
        ]}
      />

      <div className="vpms-rx-toolbar">
        <Button
          onClick={() => {
            setRows((prev) => [...prev, newRow()]);
          }}
        >
          添加一行
        </Button>
        <span className="vpms-muted">保存时按当前零售价快照写入单价与小计</span>
      </div>

      <p className="vpms-rx-total">
        预览合计：¥
        {roundMoney2(
          rows.reduce((s, r) => {
            const p = previewLine(r).lineTotal;
            const n = Number(p);
            return s + (Number.isFinite(n) ? n : 0);
          }, 0)
        )}
      </p>

      <Button
        type="primary"
        loading={saving}
        disabled={drugOptions.length === 0}
        onClick={async () => {
          const payload: PrescriptionLineInput[] = rows
            .filter((x) => x.drugId || x.dosage || x.frequency || x.usageText.trim())
            .map((x) => ({
              drugId: x.drugId,
              dosage: x.dosage,
              frequency: x.frequency,
              days: x.days,
              usageText: x.usageText,
              quantity: x.quantity,
            }));

          const incomplete = payload.some((l) => !l.drugId || !l.dosage || !l.frequency);
          if (incomplete && payload.length > 0) {
            message.error("请补全每条处方的药品、剂量与频次，或删除空行");
            return;
          }

          setSaving(true);
          try {
            const r = await replacePrescriptionLines(registrationId, medicalRecordId, payload);
            if (r.success) {
              message.success("处方已保存");
              router.refresh();
            } else {
              message.error(r.message);
            }
          } finally {
            setSaving(false);
          }
        }}
      >
        保存处方
      </Button>

      {drugOptions.length === 0 ? (
        <p className="vpms-muted" style={{ marginTop: 8 }}>
          药品字典为空。请执行 <code>npm run db:seed:drugs</code> 或在库中维护药品后再开具处方。
        </p>
      ) : null}
    </>
  );
}
