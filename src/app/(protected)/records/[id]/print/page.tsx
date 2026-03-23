import Link from "next/link";
import { notFound } from "next/navigation";
import { PrintMedicalRecordButton } from "@/components/PrintMedicalRecordButton";
import { fetchMedicalRecordReadBundle } from "@/lib/emr/medical-record-read-bundle";
import { VPMS_HOSPITAL_PRINT_NAME, VPMS_PRINT_SYSTEM_LINE } from "@/lib/emr/print-branding";
import { getSession } from "@/lib/auth/session";

export const dynamic = "force-dynamic";

type Props = { params: Promise<{ id: string }> };

function petGenderLabel(g: string) {
  if (g === "Male") return "公";
  if (g === "Female") return "母";
  return "未知";
}

export default async function MedicalRecordPrintPage({ params }: Props) {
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

  const svcTotal =
    Math.round(svcLines.reduce((s, l) => s + Number(l.lineTotal), 0) * 100) / 100;
  const rxTotal =
    Math.round(rxLines.reduce((s, l) => s + Number(l.lineTotal), 0) * 100) / 100;

  return (
    <main className="vpms-main vpms-mr-print-wrap">
      <div className="vpms-no-print vpms-mr-print-toolbar">
        <Link href={`/records/${id}`}>← 返回病历详情</Link>
        {row.registrationId ? (
          <>
            <span className="vpms-muted"> · </span>
            <Link href={`/registrations/${row.registrationId}/record`}>挂号病历页</Link>
          </>
        ) : null}
        <span className="vpms-muted"> · </span>
        <PrintMedicalRecordButton />
        <p className="vpms-muted vpms-mr-print-hint">
          在打印对话框中选择「存储为 PDF」即可导出 PDF。
        </p>
      </div>

      <article className="vpms-mr-print-sheet">
        <header className="vpms-mr-print-header">
          <div className="vpms-mr-print-logo-block" aria-hidden>
            <div className="vpms-mr-print-logo-mark">VPMS</div>
            <div className="vpms-mr-print-logo-text">{VPMS_HOSPITAL_PRINT_NAME}</div>
          </div>
          <h1 className="vpms-mr-print-doc-title">门（急）诊病历单</h1>
          <p className="vpms-mr-print-doc-sub">{VPMS_PRINT_SYSTEM_LINE}</p>
        </header>

        <section className="vpms-mr-print-meta">
          <div className="vpms-mr-print-meta-grid">
            <p>
              <span className="vpms-mr-print-k">病历编号</span>
              {row.id}
            </p>
            <p>
              <span className="vpms-mr-print-k">就诊时间</span>
              {created.toLocaleString("zh-CN")}
            </p>
            <p>
              <span className="vpms-mr-print-k">宠物昵称</span>
              {row.petNickname}
            </p>
            <p>
              <span className="vpms-mr-print-k">品种</span>
              {row.petBreed?.trim() || "—"}
            </p>
            <p>
              <span className="vpms-mr-print-k">性别</span>
              {petGenderLabel(row.petGender)}
            </p>
            <p>
              <span className="vpms-mr-print-k">主人</span>
              {row.ownerName}
            </p>
            <p>
              <span className="vpms-mr-print-k">接诊医师</span>
              {row.doctorName ?? "—"}
            </p>
          </div>
        </section>

        {row.isVoided ? (
          <div className="vpms-mr-print-void" role="status">
            【已作废】{row.voidReason?.trim() || "无说明"}
          </div>
        ) : null}

        <section className="vpms-mr-print-section">
          <h2 className="vpms-mr-print-h2">病历记录</h2>
          <table className="vpms-mr-print-fields">
            <tbody>
              <tr>
                <th scope="row">主诉</th>
                <td>{row.chiefComplaint?.trim() || "—"}</td>
              </tr>
              <tr>
                <th scope="row">现病史</th>
                <td>{row.presentIllness?.trim() || "—"}</td>
              </tr>
              <tr>
                <th scope="row">体格检查</th>
                <td>{row.physicalExam?.trim() || "—"}</td>
              </tr>
              <tr>
                <th scope="row">初步诊断</th>
                <td>{row.diagnosis?.trim() || "—"}</td>
              </tr>
              <tr>
                <th scope="row">治疗方案</th>
                <td>{row.treatmentPlan?.trim() || "—"}</td>
              </tr>
            </tbody>
          </table>
        </section>

        <section className="vpms-mr-print-section">
          <h2 className="vpms-mr-print-h2">检查 / 服务项目</h2>
          {svcLines.length === 0 ? (
            <p className="vpms-mr-print-empty">暂无检查/服务项目</p>
          ) : (
            <>
              <table className="vpms-mr-print-table">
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
              <p className="vpms-mr-print-total">服务合计：¥{svcTotal.toFixed(2)}</p>
            </>
          )}
        </section>

        <section className="vpms-mr-print-section">
          <h2 className="vpms-mr-print-h2">处方明细</h2>
          {rxLines.length === 0 ? (
            <p className="vpms-mr-print-empty">暂无处方明细</p>
          ) : (
            <>
              <table className="vpms-mr-print-table vpms-mr-print-table-rx">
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
              <p className="vpms-mr-print-total">处方合计：¥{rxTotal.toFixed(2)}</p>
            </>
          )}
        </section>

        <footer className="vpms-mr-print-footer">
          <p className="vpms-mr-print-footer-note">
            本病历单由系统生成，仅供诊疗参考与主人留存；重要信息请以临床沟通为准。
          </p>
          <div className="vpms-mr-print-sign-grid">
            <div className="vpms-mr-print-sign-cell">
              <span className="vpms-mr-print-sign-label">接诊医师签名</span>
              <span className="vpms-mr-print-sign-line" />
            </div>
            <div className="vpms-mr-print-sign-cell">
              <span className="vpms-mr-print-sign-label">签名日期</span>
              <span className="vpms-mr-print-sign-line" />
            </div>
          </div>
        </footer>
      </article>
    </main>
  );
}
