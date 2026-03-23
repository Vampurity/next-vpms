"use client";

import { App, Button, Card, DatePicker, Form, Input, Radio, Select } from "antd";
import dayjs, { type Dayjs } from "dayjs";
import { useEffect } from "react";
import { useRouter } from "next/navigation";
import { updatePet } from "@/actions/pets";

export type PetEditFormValues = {
  id: string;
  nickname: string;
  breed: string | null;
  gender: "Male" | "Female" | "Unknown";
  birthDate: string | null;
  ageNote: string | null;
  weightKg: string | null;
  coatColor: string | null;
  isNeutered: boolean | null;
  photoUrl: string | null;
};

type Props = { pet: PetEditFormValues; allowEdit: boolean };

function neuteredToSelect(v: boolean | null): "true" | "false" | undefined {
  if (v === true) return "true";
  if (v === false) return "false";
  return undefined;
}

export function PetEditForm({ pet, allowEdit }: Props) {
  const [form] = Form.useForm();
  const { message } = App.useApp();
  const router = useRouter();

  useEffect(() => {
    const birth = pet.birthDate ? dayjs(pet.birthDate) : undefined;
    form.setFieldsValue({
      nickname: pet.nickname,
      breed: pet.breed ?? "",
      gender: pet.gender,
      birthDate: birth,
      ageNote: pet.ageNote ?? "",
      weightKg: pet.weightKg ?? "",
      coatColor: pet.coatColor ?? "",
      isNeutered: neuteredToSelect(pet.isNeutered),
      photoUrl: pet.photoUrl ?? "",
    });
  }, [form, pet]);

  if (!allowEdit) {
    return (
      <section className="vpms-card vpms-owner-readonly">
        <h2 className="vpms-card-title">基本信息</h2>
        <p className="vpms-readonly-hint vpms-muted vpms-queue-refresh-hint">
          执业兽医仅可查看；增改品种、过敏等请由前台/助理或院长操作。
        </p>
        <dl className="vpms-dl">
          <div>
            <dt>昵称</dt>
            <dd>{pet.nickname}</dd>
          </div>
          <div>
            <dt>品种</dt>
            <dd>{pet.breed ?? "—"}</dd>
          </div>
          <div>
            <dt>性别</dt>
            <dd>{genderLabel(pet.gender)}</dd>
          </div>
          <div>
            <dt>生日</dt>
            <dd>{pet.birthDate ?? "—"}</dd>
          </div>
          <div>
            <dt>年龄备注</dt>
            <dd>{pet.ageNote ?? "—"}</dd>
          </div>
          <div>
            <dt>体重</dt>
            <dd>{pet.weightKg != null && pet.weightKg !== "" ? `${pet.weightKg} kg` : "—"}</dd>
          </div>
          <div>
            <dt>毛色</dt>
            <dd>{pet.coatColor ?? "—"}</dd>
          </div>
          <div>
            <dt>绝育</dt>
            <dd>
              {pet.isNeutered === true ? "已绝育" : pet.isNeutered === false ? "未绝育" : "—"}
            </dd>
          </div>
          <div className="vpms-dl-full">
            <dt>照片</dt>
            <dd>
              {pet.photoUrl ? (
                <a href={pet.photoUrl} target="_blank" rel="noreferrer">
                  打开链接
                </a>
              ) : (
                "—"
              )}
            </dd>
          </div>
        </dl>
      </section>
    );
  }

  return (
    <Card title="编辑宠物档案" size="small" className="vpms-card">
      <p className="vpms-muted vpms-policy-hint">
        规则与新建一致：过敏标签在下方单独维护（增删改）；同一宠物下标签文案唯一。
      </p>
      <Form
        form={form}
        layout="vertical"
        requiredMark="optional"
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
        }) => {
          const fd = new FormData();
          fd.set("petId", pet.id);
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
          const r = await updatePet(fd);
          if (r.success) {
            message.success("宠物档案已更新");
            router.refresh();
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
        <Form.Item>
          <Button type="primary" htmlType="submit">
            保存修改
          </Button>
        </Form.Item>
      </Form>
    </Card>
  );
}

function genderLabel(g: string) {
  if (g === "Male") return "公";
  if (g === "Female") return "母";
  return "未知";
}
