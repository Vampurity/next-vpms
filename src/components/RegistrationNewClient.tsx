"use client";

import { App, Button, Card, Form, Radio, Select, Space } from "antd";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useCallback, useEffect, useState } from "react";
import { createRegistration, listPetsByOwnerId } from "@/actions/registrations";
import { searchArchive, type ArchiveSearchHit } from "@/actions/archive";

type DoctorOpt = { id: string; displayName: string };
type DeptOpt = { id: string; name: string };

type Props = {
  allowCreate: boolean;
  doctors: DoctorOpt[];
  departments: DeptOpt[];
  initialPetId: string | null;
  initialPetNickname: string | null;
};

export function RegistrationNewClient({
  allowCreate,
  doctors,
  departments,
  initialPetId,
  initialPetNickname,
}: Props) {
  const { message } = App.useApp();
  const router = useRouter();
  const [form] = Form.useForm<{ doctorId: string; visitType: string; departmentId?: string }>();

  const [query, setQuery] = useState("");
  const [hits, setHits] = useState<ArchiveSearchHit[]>([]);
  const [searching, setSearching] = useState(false);
  const [pets, setPets] = useState<{ id: string; nickname: string }[]>([]);
  const [petsQueried, setPetsQueried] = useState(false);
  const [petId, setPetId] = useState<string | null>(initialPetId);
  const [petLabel, setPetLabel] = useState<string | null>(initialPetNickname);

  const runSearch = useCallback(async () => {
    setSearching(true);
    try {
      const r = await searchArchive(query);
      setHits(r);
      setPets([]);
      setPetsQueried(false);
    } finally {
      setSearching(false);
    }
  }, [query]);

  useEffect(() => {
    if (initialPetId && initialPetNickname) {
      setPetId(initialPetId);
      setPetLabel(initialPetNickname);
    }
  }, [initialPetId, initialPetNickname]);

  const loadPets = async (ownerId: string) => {
    const list = await listPetsByOwnerId(ownerId);
    setPets(list);
    setPetsQueried(true);
    setPetId(null);
    setPetLabel(null);
  };

  if (!allowCreate) {
    return (
      <Card title="现场挂号" size="small">
        <p className="vpms-readonly-hint">
          当前账号无权现场挂号。请使用前台/助理或院长账号登录，或请同事代为挂号。
        </p>
        <p>
          <Link href="/registrations">查看候诊列表</Link>
        </p>
      </Card>
    );
  }

  return (
    <Space direction="vertical" size="middle" style={{ width: "100%" }}>
      <Card title="1. 选择宠物" size="small">
        {petId && petLabel ? (
          <p>
            已选：<strong>{petLabel}</strong>（
            <Link href={`/pets/${petId}`}>打开档案</Link>）
            <Button type="link" onClick={() => { setPetId(null); setPetLabel(null); }}>
              重新选择
            </Button>
          </p>
        ) : (
          <>
            <p className="vpms-muted">从档案检索主人，再选择宠物；也可在宠物档案页点击「现场挂号」直达。</p>
            <Space wrap>
              <input
                className="vpms-input-plain"
                placeholder="手机号 / 主人姓名 / 宠物昵称"
                value={query}
                onChange={(e) => setQuery(e.target.value)}
                onKeyDown={(e) => {
                  if (e.key === "Enter") {
                    e.preventDefault();
                    void runSearch();
                  }
                }}
              />
              <Button type="primary" loading={searching} onClick={() => void runSearch()}>
                检索
              </Button>
            </Space>
            {hits.length > 0 ? (
              <ul className="vpms-archive-hits">
                {hits.map((h) => (
                  <li key={h.id}>
                    <button type="button" className="vpms-link-btn" onClick={() => void loadPets(h.id)}>
                      {h.name} · {h.phone}
                    </button>
                  </li>
                ))}
              </ul>
            ) : null}
            {pets.length > 0 ? (
              <ul className="vpms-archive-hits">
                {pets.map((p) => (
                  <li key={p.id}>
                    <button
                      type="button"
                      className="vpms-link-btn"
                      onClick={() => {
                        setPetId(p.id);
                        setPetLabel(p.nickname);
                      }}
                    >
                      {p.nickname}
                    </button>
                  </li>
                ))}
              </ul>
            ) : null}
            {petsQueried && pets.length === 0 ? (
              <p className="vpms-muted">该主人下暂无宠物，请先在档案中建档。</p>
            ) : null}
          </>
        )}
      </Card>

      <Card title="2. 医生与就诊类型" size="small">
        <Form
          form={form}
          layout="vertical"
          requiredMark="optional"
          initialValues={{ visitType: "outpatient" }}
          onFinish={async (values) => {
            if (!petId) {
              message.warning("请先选择宠物");
              return;
            }
            const fd = new FormData();
            fd.set("petId", petId);
            fd.set("doctorId", values.doctorId);
            fd.set("visitType", values.visitType);
            if (values.departmentId) {
              fd.set("departmentId", values.departmentId);
            }
            const r = await createRegistration(fd);
            if (r.success) {
              message.success("挂号成功，已进入候诊");
              router.push("/registrations");
            } else {
              message.error(r.message);
            }
          }}
        >
          <Form.Item
            label="接诊医生"
            name="doctorId"
            rules={[{ required: true, message: "请选择医生" }]}
          >
            <Select
              placeholder="选择医生"
              options={doctors.map((d) => ({ value: d.id, label: d.displayName }))}
              showSearch
              optionFilterProp="label"
            />
          </Form.Item>
          <Form.Item label="就诊类型" name="visitType" rules={[{ required: true }]}>
            <Radio.Group>
              <Radio value="outpatient">门诊</Radio>
              <Radio value="emergency">急诊</Radio>
              <Radio value="vaccine">疫苗</Radio>
            </Radio.Group>
          </Form.Item>
          {departments.length > 0 ? (
            <Form.Item label="科室（可选）" name="departmentId">
              <Select
                allowClear
                placeholder="不选则仅按医生分诊"
                options={departments.map((d) => ({ value: d.id, label: d.name }))}
                showSearch
                optionFilterProp="label"
              />
            </Form.Item>
          ) : null}
          <Form.Item>
            <Button type="primary" htmlType="submit" disabled={!petId}>
              确认挂号
            </Button>
          </Form.Item>
        </Form>
      </Card>
    </Space>
  );
}
