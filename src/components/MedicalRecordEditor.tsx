"use client";

import { App, Button, Form, Input, Modal, Select } from "antd";
import { useRouter } from "next/navigation";
import { useMemo, useState } from "react";
import {
  saveMedicalRecordFromRegistration,
  voidMedicalRecord,
  type EmrTemplateRow,
} from "@/actions/medical-records";

const { TextArea } = Input;

type Props = {
  registrationId: string;
  allowEdit: boolean;
  templates: EmrTemplateRow[];
  initial: {
    medicalRecordId: string | null;
    templateId: string | null;
    chiefComplaint: string;
    presentIllness: string;
    physicalExam: string;
    diagnosis: string;
    treatmentPlan: string;
    isVoided: boolean;
    voidReason: string | null;
  };
};

export function MedicalRecordEditor({
  registrationId,
  allowEdit,
  templates: templatesProp,
  initial,
}: Props) {
  const { message } = App.useApp();
  const router = useRouter();
  const [form] = Form.useForm<{
    templateId?: string;
    chiefComplaint: string;
    presentIllness: string;
    physicalExam: string;
    diagnosis: string;
    treatmentPlan: string;
  }>();
  const [saving, setSaving] = useState(false);
  const [voidOpen, setVoidOpen] = useState(false);
  const [voidReason, setVoidReason] = useState("");
  const [voiding, setVoiding] = useState(false);

  const templateById = useMemo(() => {
    const m = new Map<string, EmrTemplateRow>();
    for (const t of templatesProp) {
      m.set(t.id, t);
    }
    return m;
  }, [templatesProp]);

  const disabled = !allowEdit || initial.isVoided;

  return (
    <>
      {initial.isVoided ? (
        <div className="vpms-alert" role="status">
          本病历已作废
          {initial.voidReason ? `：${initial.voidReason}` : ""}
        </div>
      ) : null}

      <Form
        form={form}
        layout="vertical"
        initialValues={{
          templateId: initial.templateId ?? undefined,
          chiefComplaint: initial.chiefComplaint,
          presentIllness: initial.presentIllness,
          physicalExam: initial.physicalExam,
          diagnosis: initial.diagnosis,
          treatmentPlan: initial.treatmentPlan,
        }}
        onFinish={async (values) => {
          if (disabled) return;
          setSaving(true);
          try {
            const fd = new FormData();
            if (values.templateId) {
              fd.set("templateId", values.templateId);
            }
            fd.set("chiefComplaint", values.chiefComplaint ?? "");
            fd.set("presentIllness", values.presentIllness ?? "");
            fd.set("physicalExam", values.physicalExam ?? "");
            fd.set("diagnosis", values.diagnosis ?? "");
            fd.set("treatmentPlan", values.treatmentPlan ?? "");
            const r = await saveMedicalRecordFromRegistration(registrationId, fd);
            if (r.success) {
              message.success("病历已保存");
              router.refresh();
            } else {
              message.error(r.message);
            }
          } finally {
            setSaving(false);
          }
        }}
      >
        <Form.Item label="病历模板（一键套用）">
          <Form.Item name="templateId" noStyle>
            <Select
              allowClear
              placeholder="选择模板填充主诉、现病史、查体、诊断与方案"
              disabled={disabled}
              style={{ minWidth: 280 }}
              options={templatesProp.map((t) => ({ label: t.name, value: t.id }))}
              onChange={(tid) => {
                if (!tid || disabled) return;
                const t = templateById.get(String(tid));
                if (!t) return;
                form.setFieldsValue({
                  chiefComplaint: t.chiefComplaint ?? "",
                  presentIllness: t.presentIllness ?? "",
                  physicalExam: t.physicalExam ?? "",
                  diagnosis: t.diagnosis ?? "",
                  treatmentPlan: t.treatmentPlan ?? "",
                });
              }}
            />
          </Form.Item>
        </Form.Item>

        <Form.Item
          name="chiefComplaint"
          label="主诉"
          rules={disabled ? [] : [{ required: true, message: "请填写主诉" }]}
        >
          <TextArea rows={2} disabled={disabled} />
        </Form.Item>
        <Form.Item name="presentIllness" label="现病史">
          <TextArea rows={4} disabled={disabled} />
        </Form.Item>
        <Form.Item name="physicalExam" label="体格检查">
          <TextArea rows={4} disabled={disabled} />
        </Form.Item>
        <Form.Item name="diagnosis" label="初步诊断">
          <TextArea rows={3} disabled={disabled} />
        </Form.Item>
        <Form.Item name="treatmentPlan" label="治疗方案">
          <TextArea rows={4} disabled={disabled} />
        </Form.Item>

        {!disabled ? (
          <Form.Item>
            <Button type="primary" htmlType="submit" loading={saving}>
              保存病历
            </Button>
          </Form.Item>
        ) : null}
      </Form>

      {allowEdit && initial.medicalRecordId && !initial.isVoided ? (
        <>
          <Button danger type="default" onClick={() => setVoidOpen(true)}>
            作废病历（留痕）
          </Button>
          <Modal
            title="作废病历"
            open={voidOpen}
            okText="确认作废"
            okButtonProps={{ danger: true, loading: voiding }}
            onCancel={() => {
              setVoidOpen(false);
              setVoidReason("");
            }}
            onOk={async () => {
              setVoiding(true);
              try {
                const res = await voidMedicalRecord(initial.medicalRecordId!, voidReason);
                if (res.success) {
                  message.success("已作废");
                  setVoidOpen(false);
                  setVoidReason("");
                  router.refresh();
                } else {
                  message.error(res.message);
                }
              } finally {
                setVoiding(false);
              }
            }}
          >
            <p className="vpms-muted">作废后不可再编辑，需填写原因以备审计。</p>
            <Input.TextArea
              rows={3}
              value={voidReason}
              onChange={(e) => setVoidReason(e.target.value)}
              placeholder="作废原因"
            />
          </Modal>
        </>
      ) : null}
    </>
  );
}
