"use client";

import { App, Button, Card, DatePicker, Form, Input, Radio, Select } from "antd";
import dayjs, { type Dayjs } from "dayjs";
import { createPet } from "@/actions/pets";

type Props = { ownerId: string; allowEdit?: boolean };

export function PetForm({ ownerId, allowEdit = true }: Props) {
  const [form] = Form.useForm();
  const { message } = App.useApp();

  if (!allowEdit) {
    return (
      <Card title="新建宠物档案" size="small">
        <p className="vpms-readonly-hint">
          当前账号为执业兽医，仅可查看档案。新建宠物请由前台/助理或院长操作。
        </p>
      </Card>
    );
  }

  return (
    <Card title="新建宠物档案" size="small">
      <Form
        form={form}
        layout="vertical"
        requiredMark="optional"
        initialValues={{ gender: "Unknown" }}
        onFinish={async (values: {
          nickname: string;
          breed?: string;
          gender: string;
          birthDate?: Dayjs;
          ageNote?: string;
          weightKg?: string;
          coatColor?: string;
          isNeutered?: "true" | "false";
          photoUrl?: string;
          allergyLabels?: string;
        }) => {
          const fd = new FormData();
          fd.set("ownerId", ownerId);
          fd.set("nickname", values.nickname);
          fd.set("breed", values.breed ?? "");
          fd.set("gender", values.gender);
          if (values.birthDate) {
            fd.set("birthDate", values.birthDate.format("YYYY-MM-DD"));
          } else {
            fd.set("birthDate", "");
          }
          fd.set("ageNote", values.ageNote ?? "");
          fd.set("weightKg", values.weightKg ?? "");
          fd.set("coatColor", values.coatColor ?? "");
          fd.set(
            "isNeutered",
            values.isNeutered === "true" ? "true" : values.isNeutered === "false" ? "false" : ""
          );
          fd.set("photoUrl", values.photoUrl ?? "");
          fd.set("allergyLabels", values.allergyLabels ?? "");
          const r = await createPet(fd);
          if (r.success) {
            message.success("宠物档案已保存");
            form.resetFields();
            form.setFieldsValue({ gender: "Unknown" });
          } else {
            message.error(r.message);
          }
        }}
      >
        <Form.Item
          label="昵称"
          name="nickname"
          rules={[{ required: true, message: "请输入宠物昵称" }]}
        >
          <Input placeholder="必填" />
        </Form.Item>
        <Form.Item label="品种" name="breed">
          <Input placeholder="可选" />
        </Form.Item>
        <Form.Item label="性别" name="gender">
          <Radio.Group>
            <Radio.Button value="Male">公</Radio.Button>
            <Radio.Button value="Female">母</Radio.Button>
            <Radio.Button value="Unknown">未知</Radio.Button>
          </Radio.Group>
        </Form.Item>
        <Form.Item label="生日" name="birthDate">
          <DatePicker style={{ width: "100%" }} placeholder="可选" disabledDate={(d) => d.isAfter(dayjs())} />
        </Form.Item>
        <Form.Item label="年龄备注" name="ageNote">
          <Input placeholder="如：约2岁（可与生日二选一）" />
        </Form.Item>
        <Form.Item label="体重 (kg)" name="weightKg">
          <Input placeholder="可选，如 4.5" inputMode="decimal" />
        </Form.Item>
        <Form.Item label="毛色" name="coatColor">
          <Input placeholder="可选" />
        </Form.Item>
        <Form.Item label="绝育" name="isNeutered">
          <Select
            allowClear
            placeholder="未填"
            options={[
              { value: "true", label: "已绝育" },
              { value: "false", label: "未绝育" },
            ]}
          />
        </Form.Item>
        <Form.Item label="照片 URL" name="photoUrl">
          <Input placeholder="MVP 暂用链接，后续可接上传" />
        </Form.Item>
        <Form.Item
          label="过敏标签"
          name="allergyLabels"
          extra="多个用逗号分隔，如：青霉素, 鸡肉"
        >
          <Input.TextArea placeholder="可选" rows={2} />
        </Form.Item>
        <Form.Item>
          <Button type="primary" htmlType="submit">
            保存宠物
          </Button>
        </Form.Item>
      </Form>
    </Card>
  );
}
