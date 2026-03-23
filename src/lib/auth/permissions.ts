import type { StaffSession } from "./jwt-staff";

/** 前台与院长可增改档案；兽医仅查看（与 mvp-doc §2 权限描述一致）。 */
export function canMutateArchiveCrm(session: StaffSession | null): boolean {
  if (!session) return false;
  return session.role === "receptionist" || session.role === "admin";
}

export function canAccessAdminArea(session: StaffSession | null): boolean {
  return session?.role === "admin";
}

/** 现场挂号：前台与院长（mvp-doc §3.2）。 */
export function canCreateRegistration(session: StaffSession | null): boolean {
  if (!session) return false;
  return session.role === "receptionist" || session.role === "admin";
}

/** 收银结算：前台与院长（mvp-doc §3.4、§2）。 */
export function canProcessBilling(session: StaffSession | null): boolean {
  if (!session) return false;
  return session.role === "receptionist" || session.role === "admin";
}

/** 经营分析 / 多页报表：与收银权限一致（前台可看基础报表，院长同权；兽医不可见流水级统计）。 */
export function canViewBusinessReports(session: StaffSession | null): boolean {
  return canProcessBilling(session);
}

/** 库存入库：前台与院长（mvp-doc §3.5、§2 库存出入库）。 */
export function canManageInventory(session: StaffSession | null): boolean {
  if (!session) return false;
  return session.role === "receptionist" || session.role === "admin";
}

/** 候诊列表叫号、取消、完结：前台、兽医、院长。兽医仅能操作本人为接诊医生的记录（在 Action 中校验）。 */
export function canOperateRegistrationQueue(session: StaffSession | null): boolean {
  if (!session) return false;
  return session.role === "receptionist" || session.role === "vet" || session.role === "admin";
}

/**
 * 编辑/保存病历：兽医（本人接诊）与院长；前台不可改医生病历（mvp-doc §4.2）。
 */
export function canEditMedicalRecord(
  session: StaffSession | null,
  registrationDoctorId: string
): boolean {
  if (!session) return false;
  if (session.role === "admin") return true;
  if (session.role === "vet" && session.userId === registrationDoctorId) return true;
  return false;
}

export function roleLabelZh(role: StaffSession["role"]): string {
  switch (role) {
    case "receptionist":
      return "前台/助理";
    case "vet":
      return "执业兽医";
    case "admin":
      return "院长/管理员";
    default:
      return role;
  }
}
