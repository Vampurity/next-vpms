import { asc, eq } from "drizzle-orm";
import {
  getDb,
  drugs,
  medicalRecords,
  owners,
  pets,
  prescriptionLines,
  recordServiceLines,
  serviceCatalog,
  staffUsers,
} from "@/db";

export type MedicalRecordReadRow = {
  id: string;
  chiefComplaint: string | null;
  presentIllness: string | null;
  physicalExam: string | null;
  diagnosis: string | null;
  treatmentPlan: string | null;
  isVoided: boolean;
  voidReason: string | null;
  createdAt: Date;
  petId: string;
  petNickname: string;
  petBreed: string | null;
  petGender: string;
  ownerName: string;
  doctorName: string | null;
  doctorId: string;
  registrationId: string | null;
};

export type MedicalRecordRxLine = {
  id: string;
  drugId: string;
  drugName: string;
  spec: string | null;
  unit: string;
  dosage: string;
  frequency: string;
  days: number | null;
  usageText: string | null;
  quantity: string;
  unitPrice: string;
  lineTotal: string;
};

export type MedicalRecordSvcLine = {
  id: string;
  serviceName: string;
  category: string | null;
  quantity: string;
  unitPrice: string;
  lineTotal: string;
};

const DB_ERR =
  "无法连接数据库。请配置 DATABASE_URL 并执行 npm run db:push（或 db:migrate）。";

export async function fetchMedicalRecordReadBundle(
  recordId: string,
  session: { userId: string; role: string },
): Promise<
  | { kind: "db_error"; message: string }
  | { kind: "not_found" }
  | { kind: "forbidden" }
  | {
      kind: "ok";
      row: MedicalRecordReadRow;
      rxLines: MedicalRecordRxLine[];
      svcLines: MedicalRecordSvcLine[];
    }
> {
  try {
    const db = getDb();
    const [r] = await db
      .select({
        id: medicalRecords.id,
        chiefComplaint: medicalRecords.chiefComplaint,
        presentIllness: medicalRecords.presentIllness,
        physicalExam: medicalRecords.physicalExam,
        diagnosis: medicalRecords.diagnosis,
        treatmentPlan: medicalRecords.treatmentPlan,
        isVoided: medicalRecords.isVoided,
        voidReason: medicalRecords.voidReason,
        createdAt: medicalRecords.createdAt,
        petId: medicalRecords.petId,
        petNickname: pets.nickname,
        petBreed: pets.breed,
        petGender: pets.gender,
        ownerName: owners.name,
        doctorName: staffUsers.displayName,
        doctorId: medicalRecords.doctorId,
        registrationId: medicalRecords.registrationId,
      })
      .from(medicalRecords)
      .innerJoin(pets, eq(pets.id, medicalRecords.petId))
      .innerJoin(owners, eq(owners.id, pets.ownerId))
      .leftJoin(staffUsers, eq(staffUsers.id, medicalRecords.doctorId))
      .where(eq(medicalRecords.id, recordId))
      .limit(1);

    if (!r) {
      return { kind: "not_found" };
    }

    if (session.role === "vet" && r.doctorId !== session.userId) {
      return { kind: "forbidden" };
    }

    const rxLines = await db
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
      .where(eq(prescriptionLines.medicalRecordId, recordId))
      .orderBy(asc(prescriptionLines.createdAt));

    const svcLines = await db
      .select({
        id: recordServiceLines.id,
        serviceName: recordServiceLines.description,
        category: serviceCatalog.category,
        quantity: recordServiceLines.quantity,
        unitPrice: recordServiceLines.unitPrice,
        lineTotal: recordServiceLines.lineTotal,
      })
      .from(recordServiceLines)
      .leftJoin(serviceCatalog, eq(serviceCatalog.id, recordServiceLines.serviceId))
      .where(eq(recordServiceLines.medicalRecordId, recordId))
      .orderBy(asc(recordServiceLines.createdAt));

    return { kind: "ok", row: r, rxLines, svcLines };
  } catch {
    return { kind: "db_error", message: DB_ERR };
  }
}
