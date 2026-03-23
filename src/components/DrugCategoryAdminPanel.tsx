"use client";

import { App, Button, Form, Input, Modal, Popconfirm, Space, Table } from "antd";
import { useMemo, useState } from "react";
import {
  createDrugCategory,
  deleteDrugCategory,
  updateDrugCategory,
  type DrugCategoryRow,
} from "@/actions/drug-dictionary";
import { useRouter } from "next/navigation";

type Props = { initialRows: DrugCategoryRow[] };

export function DrugCategoryAdminPanel({ initialRows }: Props) {
  const { message } = App.useApp();
  const router = useRouter();
  const [createOpen, setCreateOpen] = useState(false);
  const [editRow, setEditRow] = useState<DrugCategoryRow | null>(null);
  const [createForm] = Form.useForm();
  const [editForm] = Form.useForm();

  const columns = useMemo(
    () => [
      { title: "分类名称", dataIndex: "name" as const, key: "name" },
      { title: "排序", dataIndex: "sortOrder" as const, key: "sort", width: 88 },
      {
        title: "操作",
        key: "actions",
        width: 200,
        render: (_: unknown, r: DrugCategoryRow) => (
          <Space size="small">
            <Button type="link" size="small" onClick={() => setEditRow(r)}>
              编辑
            </Button>
            <Popconfirm
              title="确定删除该分类？"
              description="已关联药品的分类将被置空（不会删除药品）。"
              onConfirm={async () => {
                const fd = new FormData();
                fd.set("id", r.id);
                const res = await deleteDrugCategory(fd);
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
          <h2 className="vpms-card-title vpms-dict-toolbar-title">药品分类</h2>
          <Button type="primary" onClick={() => setCreateOpen(true)}>
            新建分类
          </Button>
        </div>
        <p className="vpms-muted vpms-dict-hint">
          分类名称全库唯一；处方与字典下拉将按排序与名称展示。删除分类不会删除药品，仅解除关联。
        </p>
        <Table
          size="small"
          rowKey="id"
          columns={columns}
          dataSource={initialRows}
          pagination={false}
        />
      </section>

      <Modal
        title="新建药品分类"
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
          onFinish={async (v: { name: string; sortOrder: string }) => {
            const fd = new FormData();
            fd.set("name", v.name);
            fd.set("sortOrder", v.sortOrder ?? "0");
            const res = await createDrugCategory(fd);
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
          <Form.Item name="name" label="分类名称" rules={[{ required: true, message: "请输入名称" }]}>
            <Input placeholder="如：抗生素" maxLength={100} />
          </Form.Item>
          <Form.Item name="sortOrder" label="排序" initialValue="0">
            <Input placeholder="数字越小越靠前" />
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
        title="编辑药品分类"
        open={!!editRow}
        onCancel={() => {
          setEditRow(null);
          editForm.resetFields();
        }}
        footer={null}
        destroyOnHidden
        afterOpenChange={(open) => {
          if (open && editRow) {
            editForm.setFieldsValue({
              name: editRow.name,
              sortOrder: String(editRow.sortOrder),
            });
          }
        }}
      >
        <Form
          form={editForm}
          layout="vertical"
          onFinish={async (v: { name: string; sortOrder: string }) => {
            if (!editRow) return;
            const fd = new FormData();
            fd.set("id", editRow.id);
            fd.set("name", v.name);
            fd.set("sortOrder", v.sortOrder ?? "0");
            const res = await updateDrugCategory(fd);
            if (res.success) {
              message.success("已更新");
              setEditRow(null);
              router.refresh();
            } else {
              message.error(res.message);
            }
          }}
        >
          <Form.Item name="name" label="分类名称" rules={[{ required: true, message: "请输入名称" }]}>
            <Input maxLength={100} />
          </Form.Item>
          <Form.Item name="sortOrder" label="排序">
            <Input />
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
