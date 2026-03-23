"use client";

import { App, Button, Form, Input, Modal, Popconfirm, Select, Space, Switch, Table, Tag } from "antd";
import { useEffect, useMemo, useState } from "react";
import { useRouter } from "next/navigation";
import {
  createStaff,
  deactivateStaff,
  resetStaffPassword,
  updateStaff,
  type StaffAdminRow,
} from "@/actions/staff-admin";
import { roleLabelZh } from "@/lib/auth/permissions";

type Props = { initialRows: StaffAdminRow[]; currentUserId: string };

const roleOptions: { value: StaffAdminRow["role"]; label: string }[] = [
  { value: "receptionist", label: roleLabelZh("receptionist") },
  { value: "vet", label: roleLabelZh("vet") },
  { value: "admin", label: roleLabelZh("admin") },
];

export function StaffAdminPanel({ initialRows, currentUserId }: Props) {
  const { message } = App.useApp();
  const router = useRouter();
  const [createOpen, setCreateOpen] = useState(false);
  const [editRow, setEditRow] = useState<StaffAdminRow | null>(null);
  const [pwdRow, setPwdRow] = useState<StaffAdminRow | null>(null);
  const [createForm] = Form.useForm();
  const [editForm] = Form.useForm();
  const [pwdForm] = Form.useForm();

  useEffect(() => {
    if (editRow) {
      editForm.setFieldsValue({
        email: editRow.email,
        displayName: editRow.displayName,
        role: editRow.role,
        isActive: editRow.isActive,
      });
    }
  }, [editRow, editForm]);

  const columns = useMemo(
    () => [
      { title: "邮箱（登录）", dataIndex: "email" as const, key: "email", ellipsis: true },
      { title: "显示名称", dataIndex: "displayName" as const, key: "dn", width: 140 },
      {
        title: "角色",
        dataIndex: "role" as const,
        key: "role",
        width: 120,
        render: (r: StaffAdminRow["role"]) => roleLabelZh(r),
      },
      {
        title: "状态",
        dataIndex: "isActive" as const,
        key: "act",
        width: 88,
        render: (a: boolean) => (a ? <Tag color="green">在职</Tag> : <Tag>停用</Tag>),
      },
      {
        title: "操作",
        key: "actions",
        width: 280,
        render: (_: unknown, r: StaffAdminRow) => (
          <Space size="small" wrap>
            <Button type="link" size="small" onClick={() => setEditRow(r)}>
              编辑
            </Button>
            <Button type="link" size="small" onClick={() => setPwdRow(r)}>
              重置密码
            </Button>
            {r.isActive ? (
              <Popconfirm
                title="确定停用该账号？"
                description="停用后不可登录，历史数据保留。"
                disabled={r.id === currentUserId}
                onConfirm={async () => {
                  const fd = new FormData();
                  fd.set("id", r.id);
                  const res = await deactivateStaff(fd);
                  if (res.success) {
                    message.success("已停用");
                    router.refresh();
                  } else {
                    message.error(res.message);
                  }
                }}
              >
                <Button type="link" size="small" danger disabled={r.id === currentUserId}>
                  停用
                </Button>
              </Popconfirm>
            ) : null}
          </Space>
        ),
      },
    ],
    [currentUserId, message, router]
  );

  return (
    <>
      <section className="vpms-card">
        <div className="vpms-dict-toolbar">
          <h2 className="vpms-card-title vpms-dict-toolbar-title">员工账号</h2>
          <Button type="primary" onClick={() => setCreateOpen(true)}>
            新建员工
          </Button>
        </div>
        <p className="vpms-muted vpms-dict-hint">
          创建账号后请妥善告知初始密码；须至少保留一名在职的院长/管理员账号。接诊医生须选择角色为兽医或院长。
        </p>
        <div className="vpms-table-scroll">
          <Table size="small" rowKey="id" columns={columns} dataSource={initialRows} pagination={false} />
        </div>
      </section>

      <Modal
        title="新建员工"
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
          onFinish={async (v: {
            email: string;
            password: string;
            displayName: string;
            role: StaffAdminRow["role"];
          }) => {
            const fd = new FormData();
            fd.set("email", v.email);
            fd.set("password", v.password);
            fd.set("displayName", v.displayName);
            fd.set("role", v.role);
            const res = await createStaff(fd);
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
          <Form.Item name="email" label="邮箱" rules={[{ required: true }, { type: "email", message: "邮箱格式" }]}>
            <Input autoComplete="off" />
          </Form.Item>
          <Form.Item
            name="password"
            label="初始密码"
            rules={[{ required: true }, { min: 6, message: "至少 6 位" }]}
          >
            <Input.Password autoComplete="new-password" />
          </Form.Item>
          <Form.Item name="displayName" label="显示名称" rules={[{ required: true }]}>
            <Input />
          </Form.Item>
          <Form.Item name="role" label="角色" rules={[{ required: true }]} initialValue="receptionist">
            <Select options={roleOptions} />
          </Form.Item>
          <Form.Item>
            <Button type="primary" htmlType="submit">
              保存
            </Button>
          </Form.Item>
        </Form>
      </Modal>

      <Modal
        title="编辑员工"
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
            email: string;
            displayName: string;
            role: StaffAdminRow["role"];
            isActive: boolean;
          }) => {
            if (!editRow) return;
            const fd = new FormData();
            fd.set("id", editRow.id);
            fd.set("email", v.email);
            fd.set("displayName", v.displayName);
            fd.set("role", v.role);
            fd.set("isActive", v.isActive ? "true" : "false");
            const res = await updateStaff(fd);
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
          <Form.Item name="email" label="邮箱" rules={[{ required: true }, { type: "email" }]}>
            <Input />
          </Form.Item>
          <Form.Item name="displayName" label="显示名称" rules={[{ required: true }]}>
            <Input />
          </Form.Item>
          <Form.Item name="role" label="角色" rules={[{ required: true }]}>
            <Select options={roleOptions} />
          </Form.Item>
          <Form.Item name="isActive" label="在职" valuePropName="checked">
            <Switch checkedChildren="在职" unCheckedChildren="停用" />
          </Form.Item>
          <Form.Item>
            <Button type="primary" htmlType="submit">
              保存
            </Button>
          </Form.Item>
        </Form>
      </Modal>

      <Modal
        title={pwdRow ? `重置密码：${pwdRow.displayName}` : "重置密码"}
        open={!!pwdRow}
        onCancel={() => {
          setPwdRow(null);
          pwdForm.resetFields();
        }}
        footer={null}
        destroyOnHidden
      >
        <Form
          form={pwdForm}
          layout="vertical"
          onFinish={async (v: { newPassword: string }) => {
            if (!pwdRow) return;
            const fd = new FormData();
            fd.set("id", pwdRow.id);
            fd.set("newPassword", v.newPassword);
            const res = await resetStaffPassword(fd);
            if (res.success) {
              message.success("密码已更新");
              setPwdRow(null);
              pwdForm.resetFields();
            } else {
              message.error(res.message);
            }
          }}
        >
          <Form.Item
            name="newPassword"
            label="新密码"
            rules={[{ required: true }, { min: 6, message: "至少 6 位" }]}
          >
            <Input.Password autoComplete="new-password" />
          </Form.Item>
          <Form.Item>
            <Button type="primary" htmlType="submit">
              确认重置
            </Button>
          </Form.Item>
        </Form>
      </Modal>
    </>
  );
}
