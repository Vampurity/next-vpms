"use client";

import { App, Button, Form, Input, InputNumber, Modal, Popconfirm, Space, Switch, Table } from "antd";
import { useEffect, useMemo, useState } from "react";
import { useRouter } from "next/navigation";
import {
  createDepartment,
  deleteDepartment,
  updateDepartment,
  type DepartmentAdminRow,
} from "@/actions/departments-admin";

type Props = { initialRows: DepartmentAdminRow[] };

export function DepartmentAdminPanel({ initialRows }: Props) {
  const { message } = App.useApp();
  const router = useRouter();
  const [createOpen, setCreateOpen] = useState(false);
  const [editRow, setEditRow] = useState<DepartmentAdminRow | null>(null);
  const [createForm] = Form.useForm();
  const [editForm] = Form.useForm();

  useEffect(() => {
    if (editRow) {
      editForm.setFieldsValue({
        name: editRow.name,
        sortOrder: editRow.sortOrder,
        isActive: editRow.isActive,
      });
    }
  }, [editRow, editForm]);

  const columns = useMemo(
    () => [
      { title: "科室名称", dataIndex: "name" as const, key: "name" },
      { title: "排序", dataIndex: "sortOrder" as const, key: "sort", width: 88 },
      {
        title: "状态",
        dataIndex: "isActive" as const,
        key: "act",
        width: 88,
        render: (a: boolean) => (a ? "启用" : "停用"),
      },
      {
        title: "操作",
        key: "actions",
        width: 200,
        render: (_: unknown, r: DepartmentAdminRow) => (
          <Space size="small">
            <Button type="link" size="small" onClick={() => setEditRow(r)}>
              编辑
            </Button>
            <Popconfirm
              title="确定删除该科室？"
              description="已挂号的记录将自动清空科室字段（不影响排队与病历）。"
              onConfirm={async () => {
                const fd = new FormData();
                fd.set("id", r.id);
                const res = await deleteDepartment(fd);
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
          <h2 className="vpms-card-title vpms-dict-toolbar-title">科室</h2>
          <Button type="primary" onClick={() => setCreateOpen(true)}>
            新建科室
          </Button>
        </div>
        <p className="vpms-muted vpms-dict-hint">名称全库唯一；停用的科室不会出现在现场挂号下拉中。</p>
        <Table size="small" rowKey="id" columns={columns} dataSource={initialRows} pagination={false} />
      </section>

      <Modal
        title="新建科室"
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
          initialValues={{ sortOrder: 0, isActive: true }}
          onFinish={async (v: { name: string; sortOrder: number; isActive: boolean }) => {
            const fd = new FormData();
            fd.set("name", v.name);
            fd.set("sortOrder", String(v.sortOrder ?? 0));
            fd.set("isActive", v.isActive ? "true" : "false");
            const res = await createDepartment(fd);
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
          <Form.Item name="name" label="科室名称" rules={[{ required: true }]}>
            <Input />
          </Form.Item>
          <Form.Item name="sortOrder" label="排序">
            <InputNumber style={{ width: "100%" }} />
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
        title="编辑科室"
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
          onFinish={async (v: { name: string; sortOrder: number; isActive: boolean }) => {
            if (!editRow) return;
            const fd = new FormData();
            fd.set("id", editRow.id);
            fd.set("name", v.name);
            fd.set("sortOrder", String(v.sortOrder ?? 0));
            fd.set("isActive", v.isActive ? "true" : "false");
            const res = await updateDepartment(fd);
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
          <Form.Item name="name" label="科室名称" rules={[{ required: true }]}>
            <Input />
          </Form.Item>
          <Form.Item name="sortOrder" label="排序">
            <InputNumber style={{ width: "100%" }} />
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
