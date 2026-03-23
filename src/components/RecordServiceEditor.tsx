"use client";

import { App, Button, Input, Select, Table } from "antd";
import { useRouter } from "next/navigation";
import { useEffect, useMemo, useState } from "react";
import {
  replaceRecordServiceLines,
  type RecordServiceLineInput,
  type ServiceOptionForRecord,
} from "@/actions/record-services";

export type RecordServiceLineView = {
  id: string;
  serviceId: string | null;
  serviceName: string;
  category: string | null;
  quantity: string;
  unitPrice: string;
  lineTotal: string;
};

type RowState = {
  key: string;
  serviceId: string;
  quantity: string;
};

function newRow(): RowState {
  return {
    key: `svc-${crypto.randomUUID()}`,
    serviceId: "",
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
  services: ServiceOptionForRecord[];
  initialLines: RecordServiceLineView[];
};

export function RecordServiceEditor({
  registrationId,
  medicalRecordId,
  allowEdit,
  services: serviceOptions,
  initialLines,
}: Props) {
  const { message } = App.useApp();
  const router = useRouter();
  const linesSignature = useMemo(
    () =>
      initialLines
        .map((l) => [l.id, l.serviceId, l.quantity, l.lineTotal].join(":"))
        .join("|"),
    [initialLines]
  );

  const [rows, setRows] = useState<RowState[]>(() =>
    initialLines.length
      ? initialLines.map((l) => ({
          key: l.id,
          serviceId: l.serviceId ?? "",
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
            serviceId: l.serviceId ?? "",
            quantity: l.quantity,
          }))
        : [newRow()]
    );
  }, [medicalRecordId, allowEdit, linesSignature]); // eslint-disable-line react-hooks/exhaustive-deps

  const serviceById = useMemo(() => {
    const m = new Map<string, ServiceOptionForRecord>();
    for (const s of serviceOptions) {
      m.set(s.id, s);
    }
    return m;
  }, [serviceOptions]);

  const previewLine = (r: RowState) => {
    const s = r.serviceId ? serviceById.get(r.serviceId) : undefined;
    const up = s ? Number(s.unitPrice) : NaN;
    const qty = Number(r.quantity);
    if (!s || !Number.isFinite(up) || !Number.isFinite(qty)) {
      return { unitPrice: "—", lineTotal: "—" };
    }
    return { unitPrice: s.unitPrice, lineTotal: roundMoney2(up * qty) };
  };

  const readonlyColumns = [
    { title: "项目", dataIndex: "serviceName" as const, key: "name" },
    {
      title: "分类",
      dataIndex: "category" as const,
      key: "cat",
      render: (c: string | null) => c?.trim() || "—",
    },
    { title: "数量", dataIndex: "quantity" as const, key: "qty" },
    { title: "单价", dataIndex: "unitPrice" as const, key: "up" },
    { title: "小计", dataIndex: "lineTotal" as const, key: "lt" },
  ];

  if (!medicalRecordId) {
    return (
      <div className="vpms-muted">
        请先保存病历正文后，再勾选诊疗项目（需有病历记录方可关联服务明细与账单）。
      </div>
    );
  }

  if (!allowEdit) {
    return (
      <>
        {initialLines.length === 0 ? (
          <p className="vpms-muted">暂无检查/服务项目</p>
        ) : (
          <Table
            size="small"
            pagination={false}
            rowKey={(r) => r.id}
            columns={readonlyColumns}
            dataSource={initialLines}
          />
        )}
        {initialLines.length > 0 ? (
          <p className="vpms-rx-total">
            服务合计：¥
            {roundMoney2(initialLines.reduce((s, l) => s + Number(l.lineTotal), 0))}
          </p>
        ) : null}
      </>
    );
  }

  const selectOptions = serviceOptions.map((s) => ({
    value: s.id,
    label: `${s.name}${s.category ? ` · ${s.category}` : ""} · ¥${s.unitPrice}`,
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
            title: "诊疗项目（价目）",
            key: "svc",
            width: 320,
            render: (_, r) => (
              <Select
                showSearch
                optionFilterProp="label"
                placeholder="从目录多选（可添加多行）"
                style={{ minWidth: 300 }}
                value={r.serviceId || undefined}
                options={selectOptions}
                onChange={(v) => {
                  setRows((prev) =>
                    prev.map((x) => (x.key === r.key ? { ...x, serviceId: String(v) } : x))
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
        <Button onClick={() => setRows((prev) => [...prev, newRow()])}>添加一行</Button>
        <span className="vpms-muted">保存时按目录单价快照写入，待缴费账单与 §3.4 合并计费一致</span>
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
        disabled={serviceOptions.length === 0}
        onClick={async () => {
          const payload: RecordServiceLineInput[] = rows
            .filter((x) => x.serviceId)
            .map((x) => ({ serviceId: x.serviceId, quantity: x.quantity }));

          setSaving(true);
          try {
            const res = await replaceRecordServiceLines(registrationId, medicalRecordId, payload);
            if (res.success) {
              message.success("检查/服务项目已保存");
              router.refresh();
            } else {
              message.error(res.message);
            }
          } finally {
            setSaving(false);
          }
        }}
      >
        保存服务明细
      </Button>

      {serviceOptions.length === 0 ? (
        <p className="vpms-muted" style={{ marginTop: 8 }}>
          诊疗项目目录为空。请执行 <code>npm run db:seed:services</code> 或在库中维护{" "}
          <code>service_catalog</code> 后再录入。
        </p>
      ) : null}
    </>
  );
}
