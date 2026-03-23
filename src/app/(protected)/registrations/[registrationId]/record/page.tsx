import { and, asc, eq, sql } from "drizzle-orm";
import Link from "next/link";
import { notFound } from "next/navigation";
import { listActiveEmrTemplates } from "@/actions/medical-records";
import { listActiveDrugsForRx } from "@/actions/prescriptions";
import { listActiveServicesForRecord } from "@/actions/record-services";
import { MedicalRecordEditor } from "@/components/MedicalRecordEditor";
import { PrescriptionEditor } from "@/components/PrescriptionEditor";
import { RecordServiceEditor } from "@/components/RecordServiceEditor";
import {
  getDb,
  drugs,
  medicalRecords,
  owners,
  pets,
  prescriptionLines,
  recordServiceLines,
  registrations,
  serviceCatalog,
  staffUsers,
} from "@/db";
import { canEditMedicalRecord, canProcessBilling } from "@/lib/auth/permissions";
import { registrationStatusLabelZh, visitTypeLabelZh } from "@/lib/registration-labels";
import { getSession } from "@/lib/auth/session";

export const dynamic = "force-dynamic";

async function loadPrescriptionLines(db: ReturnType<typeof getDb>, medicalRecordId: string) {
  return db
    .select({
      id: prescriptionLines.id,
      drugId: prescriptionLines.drugId,
      drugName: drugs.name,
      spec: drugs.spec,
      unit: drugs.unit,
      dosage: prescriptionLines.dosage,
      frequency: prescriptionLines.frequency,
      days: prescriptionLines.days,
      usageText: prescriptionLines.usageText,
      quantity: prescriptionLines.quantity,
      unitPrice: prescriptionLines.unitPrice,
      lineTotal: prescriptionLines.lineTotal,
    })
    .from(prescriptionLines)
    .innerJoin(drugs, eq(drugs.id, prescriptionLines.drugId))
    .where(eq(prescriptionLines.medicalRecordId, medicalRecordId))
    .orderBy(asc(prescriptionLines.createdAt));
}

async function loadRecordServiceLines(db: ReturnType<typeof getDb>, medicalRecordId: string) {
  return db
    .select({
      id: recordServiceLines.id,
      serviceId: recordServiceLines.serviceId,
      serviceName: recordServiceLines.description,
      category: serviceCatalog.category,
      quantity: recordServiceLines.quantity,
      unitPrice: recordServiceLines.unitPrice,
      lineTotal: recordServiceLines.lineTotal,
    })
    .from(recordServiceLines)
    .leftJoin(serviceCatalog, eq(serviceCatalog.id, recordServiceLines.serviceId))
    .where(eq(recordServiceLines.medicalRecordId, medicalRecordId))
    .orderBy(asc(recordServiceLines.createdAt));
}

type Props = { params: Promise<{ registrationId: string }> };

export default async function RegistrationMedicalRecordPage({ params }: Props) {
  const { registrationId } = await params;
  const session = await getSession();

  if (!session) {
    notFound();
  }

  let dbError: string | null = null;
  let reg: {
    id: string;
    status: string;
    visitType: string;
    queueNumber: number;
    petId: string;
    doctorId: string;
    petNickname: string;
    ownerName: string;
    ownerPhone: string;
    doctorName: string;
  } | null = null;
  let mr: {
    id: string;
    templateId: string | null;
    chiefComplaint: string | null;
    presentIllness: string | null;
    physicalExam: string | null;
    diagnosis: string | null;
    treatmentPlan: string | null;
    isVoided: boolean;
    voidReason: string | null;
  } | null = null;
  let templates: Awaited<ReturnType<typeof listActiveEmrTemplates>> = [];
  let rxLines: Awaited<ReturnType<typeof loadPrescriptionLines>> = [];
  let drugOptions: Awaited<ReturnType<typeof listActiveDrugsForRx>> = [];
  let svcLines: Awaited<ReturnType<typeof loadRecordServiceLines>> = [];
  let serviceOptions: Awaited<ReturnType<typeof listActiveServicesForRecord>> = [];

  try {
    const db = getDb();

    const [row] = await db
      .select({
        id: registrations.id,
        status: registrations.status,
        visitType: registrations.visitType,
        queueNumber: registrations.queueNumber,
        petId: registrations.petId,
        doctorId: registrations.doctorId,
        petNickname: pets.nickname,
        ownerName: owners.name,
        ownerPhone: owners.phone,
        doctorName: staffUsers.displayName,
      })
      .from(registrations)
      .innerJoin(pets, eq(pets.id, registrations.petId))
      .innerJoin(owners, eq(owners.id, pets.ownerId))
      .innerJoin(staffUsers, eq(staffUsers.id, registrations.doctorId))
      .where(and(eq(registrations.id, registrationId), sql`${registrations.queueDate} = CURRENT_DATE`))
      .limit(1);

    if (!row) {
      notFound();
    }

    if (session.role === "vet" && row.doctorId !== session.userId) {
      notFound();
    }

    reg = row;

    const [rec] = await db
      .select({
        id: medicalRecords.id,
        templateId: medicalRecords.templateId,
        chiefComplaint: medicalRecords.chiefComplaint,
        presentIllness: medicalRecords.presentIllness,
        physicalExam: medicalRecords.physicalExam,
        diagnosis: medicalRecords.diagnosis,
        treatmentPlan: medicalRecords.treatmentPlan,
        isVoided: medicalRecords.isVoided,
        voidReason: medicalRecords.voidReason,
      })
      .from(medicalRecords)
      .where(eq(medicalRecords.registrationId, registrationId))
      .limit(1);

    mr = rec ?? null;

    templates = await listActiveEmrTemplates();

    if (mr) {
      drugOptions = await listActiveDrugsForRx();
      rxLines = await loadPrescriptionLines(db, mr.id);
      serviceOptions = await listActiveServicesForRecord();
      svcLines = await loadRecordServiceLines(db, mr.id);
    }
  } catch {
    dbError =
      "无法连接数据库。请配置 DATABASE_URL 并执行 npm run db:push（或 db:migrate）。";
  }

  if (dbError) {
    return (
      <main className="vpms-main">
        <div className="vpms-alert" role="status">
          {dbError}
        </div>
        <p>
          <Link href="/registrations">返回候诊列表</Link>
        </p>
      </main>
    );
  }

  if (!reg) {
    notFound();
  }

  const mayEditRole = canEditMedicalRecord(session, reg.doctorId);
  const editableStatus =
    reg.status === "Consulting" ||
    reg.status === "Completed" ||
    reg.status === "Pending_Payment";
  const allowEdit =
    mayEditRole &&
    !mr?.isVoided &&
    (reg.status === "Consulting" || (Boolean(mr) && editableStatus));

  return (
    <main className="vpms-main vpms-main-wide">
      <nav className="vpms-nav">
        <Link href="/registrations">← 返回候诊列表</Link>
        {" · "}
        <Link href={`/pets/${reg.petId}`}>宠物档案</Link>
        {mr && !mr.isVoided ? (
          <>
            {" · "}
            <Link href={`/records/${mr.id}`}>只读病历页</Link>
            {" · "}
            <Link href={`/records/${mr.id}/print`}>病历打印版式</Link>
          </>
        ) : null}
      </nav>

      <header className="vpms-header">
        <h1 className="vpms-title">电子病历</h1>
        <p className="vpms-sub">
          排队号 {reg.queueNumber} · {visitTypeLabelZh(reg.visitType)} ·{" "}
          {registrationStatusLabelZh(reg.status)} · 宠物{" "}
          <Link href={`/pets/${reg.petId}`}>{reg.petNickname}</Link> · 主人 {reg.ownerName}（
          {reg.ownerPhone}）· 接诊 {reg.doctorName}
        </p>
      </header>

      {reg.status === "Pending_Payment" && canProcessBilling(session) ? (
        <div className="vpms-alert" role="status">
          当前为「待缴费」。请至{" "}
          <Link href={`/billing/registrations/${registrationId}`}>收银台</Link>{" "}
          合并账单并完成收款。
        </div>
      ) : null}

      {reg.status === "Waiting" && !mr ? (
        <div className="vpms-alert" role="status">
          当前为「候诊」状态。请叫号进入「就诊中」后，接诊兽医或院长可在此新建病历。
        </div>
      ) : null}

      {reg.status === "Cancelled" ? (
        <div className="vpms-alert" role="status">
          该挂号已取消，病历仅可查看（若曾保存）；不可再编辑保存。
        </div>
      ) : null}

      {!mayEditRole ? (
        <p className="vpms-muted">您当前为只读查看（前台账号不可修改医生病历）。</p>
      ) : null}

      {mayEditRole && !allowEdit && reg.status !== "Cancelled" && !mr?.isVoided ? (
        <p className="vpms-muted">
          {reg.status === "Waiting"
            ? "候诊中不可保存病历，请先完成叫号。"
            : "当前状态不可保存，请确认挂号仍处于就诊中或已完成且已有病历草稿。"}
        </p>
      ) : null}

      <section className="vpms-card">
        <h2 className="vpms-card-title">结构化录入</h2>
        {templates.length === 0 ? (
          <p className="vpms-muted">
            暂无可用病历模板。请执行 <code>npm run db:seed:templates</code> 导入常用模板。
          </p>
        ) : null}
        <MedicalRecordEditor
          registrationId={registrationId}
          allowEdit={allowEdit}
          templates={templates}
          initial={{
            medicalRecordId: mr?.id ?? null,
            templateId: mr?.templateId ?? null,
            chiefComplaint: mr?.chiefComplaint ?? "",
            presentIllness: mr?.presentIllness ?? "",
            physicalExam: mr?.physicalExam ?? "",
            diagnosis: mr?.diagnosis ?? "",
            treatmentPlan: mr?.treatmentPlan ?? "",
            isVoided: mr?.isVoided ?? false,
            voidReason: mr?.voidReason ?? null,
          }}
        />
      </section>

      <section className="vpms-card">
        <h2 className="vpms-card-title">检查 / 服务项目</h2>
        <p className="vpms-muted" style={{ marginBottom: 12 }}>
          对接诊疗项目目录（价目），可多行添加；保存写入 <code>record_service_lines</code>，待缴费时由收银合并进账单（与处方、挂号费、诊查费一致）。
        </p>
        <RecordServiceEditor
          registrationId={registrationId}
          medicalRecordId={mr?.id ?? null}
          allowEdit={allowEdit}
          services={serviceOptions}
          initialLines={svcLines.map((l) => ({
            id: l.id,
            serviceId: l.serviceId,
            serviceName: l.serviceName,
            category: l.category,
            quantity: String(l.quantity),
            unitPrice: String(l.unitPrice),
            lineTotal: String(l.lineTotal),
          }))}
        />
      </section>

      <section className="vpms-card">
        <h2 className="vpms-card-title">处方开具</h2>
        <p className="vpms-muted" style={{ marginBottom: 12 }}>
          从药品库选择药品，填写剂量、频次、天数与用法；数量 × 零售价为小计，保存时写入单价与小计快照。
        </p>
        <PrescriptionEditor
          registrationId={registrationId}
          medicalRecordId={mr?.id ?? null}
          allowEdit={allowEdit}
          drugs={drugOptions}
          initialLines={rxLines}
        />
      </section>
    </main>
  );
}
