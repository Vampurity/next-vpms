import Link from "next/link";
import { notFound } from "next/navigation";
import { fetchMedicalRecordReadBundle } from "@/lib/emr/medical-record-read-bundle";
import { getSession } from "@/lib/auth/session";

export const dynamic = "force-dynamic";

type Props = { params: Promise<{ id: string }> };

export default async function MedicalRecordReadonlyPage({ params }: Props) {
  const { id } = await params;
  const session = await getSession();
  if (!session) {
    notFound();
  }

  const result = await fetchMedicalRecordReadBundle(id, session);

  if (result.kind === "db_error") {
    return (
      <main className="vpms-main">
        <div className="vpms-alert" role="status">
          {result.message}
        </div>
        <p>
          <Link href="/">返回首页</Link>
        </p>
      </main>
    );
  }

  if (result.kind === "not_found" || result.kind === "forbidden") {
    notFound();
  }

  const { row, rxLines, svcLines } = result;

  const created =
    row.createdAt instanceof Date ? row.createdAt : new Date(String(row.createdAt));

  return (
    <main className="vpms-main vpms-main-wide">
      <nav className="vpms-nav">
        <Link href={`/pets/${row.petId}`}>← 返回宠物 {row.petNickname}</Link>
        {row.registrationId ? (
          <>
            {" · "}
            <Link href={`/registrations/${row.registrationId}/record`}>挂号病历页</Link>
          </>
        ) : null}
        {" · "}
        <Link href={`/records/${id}/print`}>病历打印版式</Link>
      </nav>

      <header className="vpms-header">
        <h1 className="vpms-title">病历详情（只读）</h1>
        <p className="vpms-sub">
          {created.toLocaleString("zh-CN")} · {row.doctorName ?? "医生"} · 主人 {row.ownerName}
        </p>
      </header>

      {row.isVoided ? (
        <div className="vpms-alert" role="status">
          已作废{row.voidReason ? `：${row.voidReason}` : ""}
        </div>
      ) : null}

      <section className="vpms-card">
        <h2 className="vpms-card-title">病历正文</h2>
        <dl className="vpms-dl">
          <div className="vpms-dl-full">
            <dt>主诉</dt>
            <dd>{row.chiefComplaint?.trim() || "—"}</dd>
          </div>
          <div className="vpms-dl-full">
            <dt>现病史</dt>
            <dd>{row.presentIllness?.trim() || "—"}</dd>
          </div>
          <div className="vpms-dl-full">
            <dt>体格检查</dt>
            <dd>{row.physicalExam?.trim() || "—"}</dd>
          </div>
          <div className="vpms-dl-full">
            <dt>初步诊断</dt>
            <dd>{row.diagnosis?.trim() || "—"}</dd>
          </div>
          <div className="vpms-dl-full">
            <dt>治疗方案</dt>
            <dd>{row.treatmentPlan?.trim() || "—"}</dd>
          </div>
        </dl>
      </section>

      <section className="vpms-card">
        <h2 className="vpms-card-title">检查 / 服务明细</h2>
        {svcLines.length === 0 ? (
          <p className="vpms-muted">暂无检查/服务项目</p>
        ) : (
          <div className="vpms-table-wrap">
            <table className="vpms-table">
              <thead>
                <tr>
                  <th>项目</th>
                  <th>分类</th>
                  <th>数量</th>
                  <th>单价</th>
                  <th>小计</th>
                </tr>
              </thead>
              <tbody>
                {svcLines.map((l) => (
                  <tr key={l.id}>
                    <td>{l.serviceName}</td>
                    <td>{l.category?.trim() || "—"}</td>
                    <td>{l.quantity}</td>
                    <td>¥{l.unitPrice}</td>
                    <td>¥{l.lineTotal}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
        {svcLines.length > 0 ? (
          <p className="vpms-rx-total">
            服务合计：¥
            {(
              Math.round(svcLines.reduce((s, l) => s + Number(l.lineTotal), 0) * 100) / 100
            ).toFixed(2)}
          </p>
        ) : null}
      </section>

      <section className="vpms-card">
        <h2 className="vpms-card-title">处方明细</h2>
        {rxLines.length === 0 ? (
          <p className="vpms-muted">暂无处方明细</p>
        ) : (
          <div className="vpms-table-wrap">
            <table className="vpms-table">
              <thead>
                <tr>
                  <th>药品</th>
                  <th>规格</th>
                  <th>单位</th>
                  <th>剂量</th>
                  <th>频次</th>
                  <th>天数</th>
                  <th>用法</th>
                  <th>数量</th>
                  <th>单价</th>
                  <th>小计</th>
                </tr>
              </thead>
              <tbody>
                {rxLines.map((l) => (
                  <tr key={l.id}>
                    <td>{l.drugName}</td>
                    <td>{l.spec ?? "—"}</td>
                    <td>{l.unit}</td>
                    <td>{l.dosage}</td>
                    <td>{l.frequency}</td>
                    <td>{l.days ?? "—"}</td>
                    <td>{l.usageText?.trim() || "—"}</td>
                    <td>{l.quantity}</td>
                    <td>¥{l.unitPrice}</td>
                    <td>¥{l.lineTotal}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
        {rxLines.length > 0 ? (
          <p className="vpms-rx-total">
            处方合计：¥
            {(
              Math.round(rxLines.reduce((s, l) => s + Number(l.lineTotal), 0) * 100) / 100
            ).toFixed(2)}
          </p>
        ) : null}
      </section>
    </main>
  );
}
