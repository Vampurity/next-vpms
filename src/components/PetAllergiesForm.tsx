"use client";

import { App, Button, Form, Input, Modal, Popconfirm, Space, Tag } from "antd";
import { useState } from "react";
import { useRouter } from "next/navigation";
import { addPetAllergies, removePetAllergy, updatePetAllergyLabel } from "@/actions/pets";

type AllergyRow = { id: string; label: string };

type Props = { petId: string; allergies: AllergyRow[]; allowEdit?: boolean };

export function PetAllergiesForm({ petId, allergies, allowEdit = true }: Props) {
  const [form] = Form.useForm();
  const { message } = App.useApp();
  const router = useRouter();
  const [renameOpen, setRenameOpen] = useState(false);
  const [renaming, setRenaming] = useState<AllergyRow | null>(null);
  const [renameValue, setRenameValue] = useState("");

  const openRename = (row: AllergyRow) => {
    setRenaming(row);
    setRenameValue(row.label);
    setRenameOpen(true);
  };

  const submitRename = async () => {
    if (!renaming) return;
    const r = await updatePetAllergyLabel(petId, renaming.id, renameValue);
    if (r.success) {
      message.success("标签已更新");
      setRenameOpen(false);
      setRenaming(null);
      router.refresh();
    } else {
      message.error(r.message);
    }
  };

  if (!allowEdit) {
    return (
      <>
        {allergies.length === 0 ? (
          <p className="vpms-muted">暂无标签。</p>
        ) : (
          <ul className="vpms-tags">
            {allergies.map((a) => (
              <li key={a.id} className="vpms-tag vpms-tag-warn">
                {a.label}
              </li>
            ))}
          </ul>
        )}
        <p className="vpms-readonly-hint" style={{ marginTop: 8 }}>
          兽医账号不可维护过敏标签，请由前台/助理或院长操作。
        </p>
      </>
    );
  }

  return (
    <>
      {allergies.length === 0 ? (
        <p className="vpms-muted">暂无标签，可在下方添加。</p>
      ) : (
        <ul className="vpms-tags vpms-allergy-tags-editable">
          {allergies.map((a) => (
            <li key={a.id} className="vpms-allergy-tag-row">
              <Tag className="vpms-tag vpms-tag-warn" style={{ marginInlineEnd: 0 }}>
                {a.label}
              </Tag>
              <Space size="small" className="vpms-allergy-tag-actions">
                <Button type="link" size="small" onClick={() => openRename(a)}>
                  改名
                </Button>
                <Popconfirm
                  title="确定删除该过敏标签？"
                  okText="删除"
                  cancelText="取消"
                  onConfirm={async () => {
                    const r = await removePetAllergy(petId, a.id);
                    if (r.success) {
                      message.success("已删除");
                      router.refresh();
                    } else {
                      message.error(r.message);
                    }
                  }}
                >
                  <Button type="link" size="small" danger>
                    删除
                  </Button>
                </Popconfirm>
              </Space>
            </li>
          ))}
        </ul>
      )}

      <p className="vpms-muted vpms-policy-hint" style={{ marginTop: 12 }}>
        维护规则：展示为高亮标签；可追加（逗号分隔批量）、单条改名或删除；同一宠物下标签文本不可重复。
      </p>

      <Form
        form={form}
        layout="inline"
        className="vpms-allergy-form"
        style={{ marginTop: 8 }}
        onFinish={async (values: { labels: string }) => {
          const r = await addPetAllergies(petId, values.labels ?? "");
          if (r.success) {
            message.success("已添加过敏标签");
            form.resetFields();
            router.refresh();
          } else {
            message.error(r.message);
          }
        }}
      >
        <Form.Item
          name="labels"
          rules={[{ required: true, message: "请输入标签" }]}
          style={{ flex: 1, minWidth: 200, marginBottom: 0 }}
        >
          <Input placeholder="补充标签，逗号分隔" />
        </Form.Item>
        <Form.Item style={{ marginBottom: 0 }}>
          <Button type="default" htmlType="submit">
            添加
          </Button>
        </Form.Item>
      </Form>

      <Modal
        title="修改过敏标签"
        open={renameOpen}
        onOk={submitRename}
        onCancel={() => {
          setRenameOpen(false);
          setRenaming(null);
        }}
        okText="保存"
        destroyOnHidden
      >
        <Input
          value={renameValue}
          onChange={(e) => setRenameValue(e.target.value)}
          placeholder="新标签文案"
          maxLength={200}
          showCount
        />
      </Modal>
    </>
  );
}
