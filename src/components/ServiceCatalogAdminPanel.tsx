"use client";

import { App, Button, Form, Input, InputNumber, Modal, Popconfirm, Space, Switch, Table, Tag } from "antd";
import { useEffect, useMemo, useState } from "react";
import { useRouter } from "next/navigation";
import {
  createServiceCatalogItem,
  deleteServiceCatalogItem,
  updateServiceCatalogItem,
  type ServiceCatalogAdminRow,
} from "@/actions/service-catalog-admin";

type Props = { initialRows: ServiceCatalogAdminRow[] };

export function ServiceCatalogAdminPanel({ initialRows }: Props) {
  const { message } = App.useApp();
  const router = useRouter();
  const [createOpen, setCreateOpen] = useState(false);
  const [editRow, setEditRow] = useState<ServiceCatalogAdminRow | null>(null);
  const [createForm] = Form.useForm();
  const [editForm] = Form.useForm();

  useEffect(() => {
    if (editRow) {
      editForm.setFieldsValue({
        code: editRow.code ?? "",
        name: editRow.name,
        category: editRow.category ?? "",
        unitPrice: Number(editRow.unitPrice),
        isActive: editRow.isActive,
      });
    }
  }, [editRow, editForm]);

  const columns = useMemo(
    () => [
      { title: "编码", dataIndex: "code" as const, key: "code", width: 100, render: (c: string | null) => c ?? "—" },
      { title: "项目名称", dataIndex: "name" as const, key: "name", ellipsis: true },
      {
        title: "分类",
        dataIndex: "category" as const,
        key: "cat",
        width: 120,
        ellipsis: true,
        render: (c: string | null) => c ?? "—",
      },
      { title: "单价", dataIndex: "unitPrice" as const, key: "price", width: 100 },
      {
        title: "状态",
        dataIndex: "isActive" as const,
        key: "act",
        width: 88,
        render: (a: boolean) => (a ? <Tag color="green">启用</Tag> : <Tag>停用</Tag>),
      },
      {
        title: "操作",
        key: "actions",
        width: 160,
        render: (_: unknown, r: ServiceCatalogAdminRow) => (
          <Space size="small">
            <Button type="link" size="small" onClick={() => setEditRow(r)}>
              编辑
            </Button>
            <Popconfirm
              title="确定删除该项目？"
              description="历史病历中的明细描述仍保留；关联 service_id 将按库规则置空。"
              onConfirm={async () => {
                const fd = new FormData();
                fd.set("id", r.id);
                const res = await deleteServiceCatalogItem(fd);
                if (res.success) {
                  message.success("已删除");
                  router.refresh();
                } else {
                  message.error(res.message);
                }
              }}
            >
              <Button type="link" size="small" danger>
                删除
              </Button>
            </Popconfirm>
          </Space>
        ),
      },
    ],
    [message, router]
  );

  return (
    <>
      <section className="vpms-card">
        <div className="vpms-dict-toolbar">
          <h2 className="vpms-card-title vpms-dict-toolbar-title">诊疗项目目录</h2>
          <Button type="primary" onClick={() => setCreateOpen(true)}>
            新建项目
          </Button>
        </div>
        <p className="vpms-muted vpms-dict-hint">
          供接诊页检查/服务多选计价；停用后不再出现在接诊下拉，已有账单行不受影响。
        </p>
        <div className="vpms-table-scroll">
          <Table size="small" rowKey="id" columns={columns} dataSource={initialRows} pagination={false} />
        </div>
      </section>

      <Modal
        title="新建诊疗项目"
        open={createOpen}
        onCancel={() => {
          setCreateOpen(false);
          createForm.resetFields();
        }}
        footer={null}
        destroyOnHidden
      >
        <Form
          form={createForm}
          layout="vertical"
          initialValues={{ unitPrice: 0, isActive: true }}
          onFinish={async (v: {
            code?: string;
            name: string;
            category?: string;
            unitPrice: number;
            isActive: boolean;
          }) => {
            const fd = new FormData();
            fd.set("code", v.code ?? "");
            fd.set("name", v.name);
            fd.set("category", v.category ?? "");
            fd.set("unitPrice", String(v.unitPrice ?? 0));
            fd.set("isActive", v.isActive ? "true" : "false");
            const res = await createServiceCatalogItem(fd);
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
          <Form.Item name="code" label="项目编码（可选）">
            <Input />
          </Form.Item>
          <Form.Item name="name" label="项目名称" rules={[{ required: true }]}>
            <Input />
          </Form.Item>
          <Form.Item name="category" label="分类（可选）">
            <Input placeholder="如：检验、影像" />
          </Form.Item>
          <Form.Item name="unitPrice" label="单价" rules={[{ required: true }]}>
            <InputNumber min={0} step={0.01} style={{ width: "100%" }} className="vpms-input-number-wide" />
          </Form.Item>
          <Form.Item name="isActive" label="启用" valuePropName="checked">
            <Switch />
          </Form.Item>
          <Form.Item>
            <Button type="primary" htmlType="submit">
              保存
            </Button>
          </Form.Item>
        </Form>
      </Modal>

      <Modal
        title="编辑诊疗项目"
        open={!!editRow}
        onCancel={() => {
          setEditRow(null);
          editForm.resetFields();
        }}
        footer={null}
        destroyOnHidden
      >
        <Form
          form={editForm}
          layout="vertical"
          onFinish={async (v: {
            code?: string;
            name: string;
            category?: string;
            unitPrice: number;
            isActive: boolean;
          }) => {
            if (!editRow) return;
            const fd = new FormData();
            fd.set("id", editRow.id);
            fd.set("code", v.code ?? "");
            fd.set("name", v.name);
            fd.set("category", v.category ?? "");
            fd.set("unitPrice", String(v.unitPrice ?? 0));
            fd.set("isActive", v.isActive ? "true" : "false");
            const res = await updateServiceCatalogItem(fd);
            if (res.success) {
              message.success("已保存");
              setEditRow(null);
              editForm.resetFields();
              router.refresh();
            } else {
              message.error(res.message);
            }
          }}
        >
          <Form.Item name="code" label="项目编码（可选）">
            <Input />
          </Form.Item>
          <Form.Item name="name" label="项目名称" rules={[{ required: true }]}>
            <Input />
          </Form.Item>
          <Form.Item name="category" label="分类（可选）">
            <Input />
          </Form.Item>
          <Form.Item name="unitPrice" label="单价" rules={[{ required: true }]}>
            <InputNumber min={0} step={0.01} style={{ width: "100%" }} className="vpms-input-number-wide" />
          </Form.Item>
          <Form.Item name="isActive" label="启用" valuePropName="checked">
            <Switch />
          </Form.Item>
          <Form.Item>
            <Button type="primary" htmlType="submit">
              保存
            </Button>
          </Form.Item>
        </Form>
      </Modal>
    </>
  );
}
