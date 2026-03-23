"use client";

import { App, Button, Card, Form, Input } from "antd";
import { useEffect } from "react";
import { updateOwner } from "@/actions/owners";
import { useRouter } from "next/navigation";

export type OwnerEditFormValues = {
  id: string;
  name: string;
  phone: string;
  wechatId: string | null;
  address: string | null;
  notes: string | null;
};

type Props = { owner: OwnerEditFormValues; allowEdit: boolean };

export function OwnerEditForm({ owner, allowEdit }: Props) {
  const [form] = Form.useForm();
  const { message } = App.useApp();
  const router = useRouter();

  useEffect(() => {
    form.setFieldsValue({
      name: owner.name,
      phone: owner.phone,
      wechatId: owner.wechatId ?? "",
      address: owner.address ?? "",
      notes: owner.notes ?? "",
    });
  }, [form, owner]);

  if (!allowEdit) {
    return (
      <section className="vpms-card vpms-owner-readonly">
        <h2 className="vpms-card-title">联系信息</h2>
        <p className="vpms-readonly-hint vpms-muted vpms-queue-refresh-hint">
          手机号策略：全库唯一（与新建、检索一致）；执业兽医仅可查看。
        </p>
        <dl className="vpms-dl">
          <div>
            <dt>姓名</dt>
            <dd>{owner.name}</dd>
          </div>
          <div>
            <dt>手机</dt>
            <dd>{owner.phone}</dd>
          </div>
          <div>
            <dt>微信</dt>
            <dd>{owner.wechatId ?? "—"}</dd>
          </div>
          <div>
            <dt>地址</dt>
            <dd>{owner.address ?? "—"}</dd>
          </div>
          <div className="vpms-dl-full">
            <dt>备注</dt>
            <dd>{owner.notes ?? "—"}</dd>
          </div>
        </dl>
      </section>
    );
  }

  return (
    <Card title="编辑主人档案" size="small" className="vpms-card">
      <p className="vpms-muted vpms-policy-hint">
        手机号全库唯一；保存前会去除首尾空格，与新建档案、顶部检索规则一致。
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
          fd.set("ownerId", owner.id);
          fd.set("name", values.name);
          fd.set("phone", values.phone);
          fd.set("wechatId", values.wechatId ?? "");
          fd.set("address", values.address ?? "");
          fd.set("notes", values.notes ?? "");
          const r = await updateOwner(fd);
          if (r.success) {
            message.success("主人档案已更新");
            router.refresh();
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
            保存修改
          </Button>
        </Form.Item>
      </Form>
    </Card>
  );
}
