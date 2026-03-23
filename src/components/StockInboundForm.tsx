"use client";

import { App, Button, Card, Form, Input, InputNumber, Select } from "antd";
import type { DrugOptionForInbound } from "@/actions/inventory-stock";
import { recordStockInbound } from "@/actions/inventory-stock";

type Props = {
  options: DrugOptionForInbound[];
  allowEdit: boolean;
};

export function StockInboundForm({ options, allowEdit }: Props) {
  const [form] = Form.useForm();
  const { message } = App.useApp();

  if (!allowEdit) {
    return (
      <Card title="库存入库" size="small">
        <p className="vpms-readonly-hint">
          当前账号为执业兽医，可查看库存与预警。入库请由前台/助理或院长在库存页操作。
        </p>
      </Card>
    );
  }

  return (
    <Card title="库存入库" size="small">
      <p className="vpms-muted" style={{ marginBottom: 12 }}>
        选择药品、填写数量与备注；可选入库时间用于补录。保存后增加当前库存并写入入库流水（ref_type=manual_in）。
      </p>
      <Form
        form={form}
        layout="vertical"
        requiredMark="optional"
        onFinish={async (values: {
          drugId: string;
          quantity: number;
          note?: string;
          occurredAtLocal?: string;
        }) => {
          const r = await recordStockInbound({
            drugId: values.drugId,
            quantity: String(values.quantity),
            note: values.note,
            occurredAtIso: values.occurredAtLocal
              ? new Date(values.occurredAtLocal).toISOString()
              : null,
          });
          if (r.success) {
            message.success("入库已记账");
            form.resetFields();
          } else {
            message.error(r.message);
          }
        }}
      >
        <Form.Item
          label="药品"
          name="drugId"
          rules={[{ required: true, message: "请选择药品" }]}
        >
          <Select
            showSearch
            placeholder="搜索药品名称"
            optionFilterProp="label"
            options={options.map((d) => ({
              value: d.id,
              label: `${d.name}${d.spec ? `（${d.spec}）` : ""} · ${d.unit}`,
            }))}
          />
        </Form.Item>
        <Form.Item
          label="入库数量"
          name="quantity"
          rules={[{ required: true, message: "请输入数量" }]}
        >
          <InputNumber
            className="vpms-input-number-wide"
            min={0.0001}
            step={0.0001}
            style={{ width: "100%" }}
            placeholder="正数"
          />
        </Form.Item>
        <Form.Item label="备注" name="note">
          <Input.TextArea rows={2} placeholder="供应商、批次等（可选）" />
        </Form.Item>
        <Form.Item label="入库时间（可选）" name="occurredAtLocal">
          <Input type="datetime-local" />
        </Form.Item>
        <Form.Item>
          <Button type="primary" htmlType="submit">
            确认入库
          </Button>
        </Form.Item>
      </Form>
    </Card>
  );
}
