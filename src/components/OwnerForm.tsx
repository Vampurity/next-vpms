"use client";

import { App, Button, Card, Form, Input } from "antd";
import { createOwner } from "@/actions/owners";

type Props = { allowEdit?: boolean };

export function OwnerForm({ allowEdit = true }: Props) {
  const [form] = Form.useForm();
  const { message } = App.useApp();

  if (!allowEdit) {
    return (
      <Card title="新建主人档案" size="small">
        <p className="vpms-readonly-hint">
          当前账号为执业兽医，仅可查看与检索档案。新建或修改主人信息请由前台/助理或院长操作。
        </p>
      </Card>
    );
  }

  return (
    <Card title="新建主人档案" size="small">
      <p className="vpms-muted vpms-policy-hint">
        手机号全库唯一；保存前会去除首尾空格，与档案页编辑、顶部检索规则一致。
      </p>
      <Form
        form={form}
        layout="vertical"
        requiredMark="optional"
        onFinish={async (values: {
          name: string;
          phone: string;
          wechatId?: string;
          address?: string;
          notes?: string;
        }) => {
          const fd = new FormData();
          fd.set("name", values.name);
          fd.set("phone", values.phone);
          fd.set("wechatId", values.wechatId ?? "");
          fd.set("address", values.address ?? "");
          fd.set("notes", values.notes ?? "");
          const r = await createOwner(fd);
          if (r.success) {
            message.success("主人档案已保存");
            form.resetFields();
          } else {
            message.error(r.message);
          }
        }}
      >
        <Form.Item
          label="姓名"
          name="name"
          rules={[{ required: true, message: "请输入姓名" }]}
        >
          <Input placeholder="主人姓名" autoComplete="name" />
        </Form.Item>
        <Form.Item
          label="手机号"
          name="phone"
          rules={[{ required: true, message: "请输入手机号" }]}
        >
          <Input placeholder="必填，用于检索" autoComplete="tel" />
        </Form.Item>
        <Form.Item label="微信" name="wechatId">
          <Input placeholder="可选" />
        </Form.Item>
        <Form.Item label="地址" name="address">
          <Input.TextArea placeholder="可选" rows={2} />
        </Form.Item>
        <Form.Item label="备注" name="notes">
          <Input.TextArea placeholder="可选" rows={2} />
        </Form.Item>
        <Form.Item>
          <Button type="primary" htmlType="submit">
            保存
          </Button>
        </Form.Item>
      </Form>
    </Card>
  );
}
