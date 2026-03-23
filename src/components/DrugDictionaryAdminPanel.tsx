"use client";

import { App, Button, Form, Input, InputNumber, Modal, Select, Space, Switch, Table, Tag, Upload } from "antd";
import { useMemo, useState } from "react";
import {
  createDrug,
  importDrugsFromCsv,
  updateDrug,
  type DrugAdminRow,
  type DrugCategoryRow,
} from "@/actions/drug-dictionary";
import { useRouter } from "next/navigation";

type Props = {
  initialDrugs: DrugAdminRow[];
  categories: DrugCategoryRow[];
};

export function DrugDictionaryAdminPanel({ initialDrugs, categories }: Props) {
  const { message } = App.useApp();
  const router = useRouter();
  const [createOpen, setCreateOpen] = useState(false);
  const [editRow, setEditRow] = useState<DrugAdminRow | null>(null);
  const [importing, setImporting] = useState(false);
  const [createForm] = Form.useForm();
  const [editForm] = Form.useForm();

  const catOptions = useMemo(
    () =>
      categories.map((c) => ({
        value: c.id,
        label: `${c.name}（排序 ${c.sortOrder}）`,
      })),
    [categories]
  );

  const columns = useMemo(
    () => [
      { title: "名称", dataIndex: "name" as const, key: "name", width: 200, ellipsis: true },
      { title: "规格", dataIndex: "spec" as const, key: "spec", width: 120, ellipsis: true, render: (s: string | null) => s ?? "—" },
      { title: "单位", dataIndex: "unit" as const, key: "unit", width: 72 },
      {
        title: "分类",
        dataIndex: "categoryName" as const,
        key: "cat",
        width: 100,
        ellipsis: true,
        render: (n: string | null) => n ?? "—",
      },
      { title: "进价", dataIndex: "costPrice" as const, key: "cost", width: 88 },
      { title: "零售价", dataIndex: "retailPrice" as const, key: "retail", width: 88 },
      { title: "库存", dataIndex: "stockQty" as const, key: "stock", width: 88 },
      { title: "预警", dataIndex: "alertThreshold" as const, key: "alert", width: 72 },
      {
        title: "状态",
        dataIndex: "isActive" as const,
        key: "active",
        width: 80,
        render: (a: boolean) => (a ? <Tag color="green">启用</Tag> : <Tag>停用</Tag>),
      },
      {
        title: "操作",
        key: "actions",
        width: 88,
        fixed: "right" as const,
        render: (_: unknown, r: DrugAdminRow) => (
          <Button type="link" size="small" onClick={() => setEditRow(r)}>
            编辑
          </Button>
        ),
      },
    ],
    []
  );

  return (
    <>
      <section className="vpms-card">
        <div className="vpms-dict-toolbar">
          <h2 className="vpms-card-title vpms-dict-toolbar-title">药品 / 物资字典</h2>
          <Space wrap>
            <Button type="primary" onClick={() => setCreateOpen(true)}>
              新建药品
            </Button>
            <Upload
              accept=".csv,text/csv"
              showUploadList={false}
              disabled={importing}
              beforeUpload={async (file) => {
                setImporting(true);
                try {
                  const fd = new FormData();
                  fd.set("csvFile", file);
                  const res = await importDrugsFromCsv(fd);
                  if (!res.success) {
                    message.error(res.message);
                    return false;
                  }
                  const parts = [
                    `新增 ${res.inserted} 条`,
                    `更新 ${res.updated} 条`,
                    res.skipped ? `跳过空行 ${res.skipped}` : null,
                  ].filter(Boolean);
                  message.success(parts.join("，"));
                  if (res.errors.length > 0) {
                    message.warning(res.errors.slice(0, 5).join("；") + (res.errors.length > 5 ? "…" : ""));
                  }
                  router.refresh();
                } finally {
                  setImporting(false);
                }
                return false;
              }}
            >
              <Button loading={importing}>CSV 导入</Button>
            </Upload>
            <a
              href="/templates/drugs-import-template.csv"
              download="drugs-import-template.csv"
              className="ant-btn ant-btn-default"
            >
              下载模板
            </a>
          </Space>
        </div>
        <p className="vpms-muted vpms-dict-hint">
          维护名称、规格、单位、进价、零售价、预警阈值与启停；库存请在「入库」流程中调整（阶段五任务二）。CSV
          表头须含 <code>name</code>、<code>unit</code>；可选 <code>spec</code>、<code>cost_price</code>、
          <code>retail_price</code>、<code>alert_threshold</code>、<code>is_active</code>、
          <code>category_name</code>（须与左侧分类名称一致）、<code>stock_qty</code>（仅导入时写入；已存在药品仅当本列非空时更新库存）。
        </p>
        <div className="vpms-table-scroll">
          <Table
            size="small"
            rowKey="id"
            columns={columns}
            dataSource={initialDrugs}
            scroll={{ x: 1100 }}
            pagination={{ pageSize: 20, showSizeChanger: true }}
          />
        </div>
      </section>

      <Modal
        title="新建药品"
        open={createOpen}
        onCancel={() => {
          setCreateOpen(false);
          createForm.resetFields();
        }}
        footer={null}
        width={520}
        destroyOnHidden
      >
        <Form
          form={createForm}
          layout="vertical"
          initialValues={{ isActive: true, stockQty: 0, costPrice: 0, retailPrice: 0, alertThreshold: 0 }}
          onFinish={async (v: {
            name: string;
            spec?: string;
            unit: string;
            categoryId?: string;
            costPrice: number;
            retailPrice: number;
            alertThreshold: number;
            stockQty: number;
            isActive: boolean;
          }) => {
            const fd = new FormData();
            fd.set("name", v.name);
            fd.set("spec", v.spec ?? "");
            fd.set("unit", v.unit);
            if (v.categoryId) fd.set("categoryId", v.categoryId);
            fd.set("costPrice", String(v.costPrice ?? 0));
            fd.set("retailPrice", String(v.retailPrice ?? 0));
            fd.set("alertThreshold", String(v.alertThreshold ?? 0));
            fd.set("stockQty", String(v.stockQty ?? 0));
            fd.set("isActive", v.isActive ? "true" : "false");
            const res = await createDrug(fd);
            if (res.success) {
              message.success("已创建");
              setCreateOpen(false);
              createForm.resetFields();
              router.refresh();
            } else {
              message.error(res.message);
            }
          }}
        >
          <Form.Item name="name" label="名称" rules={[{ required: true }]}>
            <Input maxLength={200} />
          </Form.Item>
          <Form.Item name="spec" label="规格">
            <Input maxLength={200} />
          </Form.Item>
          <Form.Item name="unit" label="单位" rules={[{ required: true }]}>
            <Input maxLength={50} placeholder="盒、瓶、支…" />
          </Form.Item>
          <Form.Item name="categoryId" label="药品分类">
            <Select allowClear options={catOptions} placeholder="可选" />
          </Form.Item>
          <Form.Item name="costPrice" label="进货价">
            <InputNumber min={0} step={0.01} className="vpms-input-number-wide" />
          </Form.Item>
          <Form.Item name="retailPrice" label="零售价">
            <InputNumber min={0} step={0.01} className="vpms-input-number-wide" />
          </Form.Item>
          <Form.Item name="alertThreshold" label="预警阈值">
            <InputNumber min={0} step={1} className="vpms-input-number-wide" />
          </Form.Item>
          <Form.Item name="stockQty" label="初始库存">
            <InputNumber min={0} step={1} className="vpms-input-number-wide" />
          </Form.Item>
          <Form.Item name="isActive" label="启用" valuePropName="checked">
            <Switch />
          </Form.Item>
          <Form.Item>
            <Space>
              <Button type="primary" htmlType="submit">
                保存
              </Button>
              <Button onClick={() => setCreateOpen(false)}>取消</Button>
            </Space>
          </Form.Item>
        </Form>
      </Modal>

      <Modal
        title="编辑药品"
        open={!!editRow}
        onCancel={() => {
          setEditRow(null);
          editForm.resetFields();
        }}
        footer={null}
        width={520}
        destroyOnHidden
        afterOpenChange={(open) => {
          if (open && editRow) {
            editForm.setFieldsValue({
              name: editRow.name,
              spec: editRow.spec ?? "",
              unit: editRow.unit,
              categoryId: editRow.categoryId ?? undefined,
              costPrice: Number(editRow.costPrice),
              retailPrice: Number(editRow.retailPrice),
              alertThreshold: Number(editRow.alertThreshold),
              isActive: editRow.isActive,
            });
          }
        }}
      >
        <p className="vpms-muted vpms-dict-hint">
          库存请通过入库流水调整（下一阶段）；此处不修改当前库存数。
        </p>
        <Form
          form={editForm}
          layout="vertical"
          onFinish={async (v: {
            name: string;
            spec?: string;
            unit: string;
            categoryId?: string;
            costPrice: number;
            retailPrice: number;
            alertThreshold: number;
            isActive: boolean;
          }) => {
            if (!editRow) return;
            const fd = new FormData();
            fd.set("id", editRow.id);
            fd.set("name", v.name);
            fd.set("spec", v.spec ?? "");
            fd.set("unit", v.unit);
            if (v.categoryId) fd.set("categoryId", v.categoryId);
            else fd.set("categoryId", "");
            fd.set("costPrice", String(v.costPrice ?? 0));
            fd.set("retailPrice", String(v.retailPrice ?? 0));
            fd.set("alertThreshold", String(v.alertThreshold ?? 0));
            fd.set("isActive", v.isActive ? "true" : "false");
            const res = await updateDrug(fd);
            if (res.success) {
              message.success("已更新");
              setEditRow(null);
              router.refresh();
            } else {
              message.error(res.message);
            }
          }}
        >
          <Form.Item name="name" label="名称" rules={[{ required: true }]}>
            <Input maxLength={200} />
          </Form.Item>
          <Form.Item name="spec" label="规格">
            <Input maxLength={200} />
          </Form.Item>
          <Form.Item name="unit" label="单位" rules={[{ required: true }]}>
            <Input maxLength={50} />
          </Form.Item>
          <Form.Item name="categoryId" label="药品分类">
            <Select allowClear options={catOptions} placeholder="可选" />
          </Form.Item>
          <Form.Item name="costPrice" label="进货价">
            <InputNumber min={0} step={0.01} className="vpms-input-number-wide" />
          </Form.Item>
          <Form.Item name="retailPrice" label="零售价">
            <InputNumber min={0} step={0.01} className="vpms-input-number-wide" />
          </Form.Item>
          <Form.Item name="alertThreshold" label="预警阈值">
            <InputNumber min={0} step={1} className="vpms-input-number-wide" />
          </Form.Item>
          <Form.Item name="isActive" label="启用" valuePropName="checked">
            <Switch />
          </Form.Item>
          <Form.Item>
            <Space>
              <Button type="primary" htmlType="submit">
                保存
              </Button>
              <Button onClick={() => setEditRow(null)}>取消</Button>
            </Space>
          </Form.Item>
        </Form>
      </Modal>
    </>
  );
}
