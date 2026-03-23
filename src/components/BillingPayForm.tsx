"use client";

import { App, Button, Form, Select, Space } from "antd";
import { useRouter } from "next/navigation";
import { payBill } from "@/actions/billing";

type Props = {
  billId: string;
};

const OPTIONS = [
  { value: "Cash", label: "现金" },
  { value: "WeChat", label: "微信" },
  { value: "Alipay", label: "支付宝" },
  { value: "Card", label: "银行卡" },
  { value: "Debt", label: "挂账（记入主人欠费）" },
];

export function BillingPayForm({ billId }: Props) {
  const { message } = App.useApp();
  const router = useRouter();

  return (
    <Form
      layout="vertical"
      initialValues={{ paymentMethod: "Cash" }}
      onFinish={async (v: { paymentMethod: string }) => {
        const r = await payBill(billId, v.paymentMethod);
        if (r.success) {
          message.success("收款成功");
          router.push(`/billing/receipt/${billId}`);
        } else {
          message.error(r.message);
        }
      }}
    >
      <Form.Item label="支付方式" name="paymentMethod" rules={[{ required: true }]}>
        <Select options={OPTIONS} style={{ maxWidth: 320 }} />
      </Form.Item>
      <Form.Item>
        <Space>
          <Button type="primary" htmlType="submit">
            确认收款
          </Button>
          <Button type="default" className="vpms-no-print" onClick={() => router.back()}>
            返回
          </Button>
        </Space>
      </Form.Item>
    </Form>
  );
}
