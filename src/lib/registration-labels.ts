/** 与 schema visit_type / registration_status 枚举一致的中文展示 */

export function visitTypeLabelZh(v: string): string {
  switch (v) {
    case "outpatient":
      return "门诊";
    case "emergency":
      return "急诊";
    case "vaccine":
      return "疫苗";
    default:
      return v;
  }
}

export function registrationStatusLabelZh(s: string): string {
  switch (s) {
    case "Waiting":
      return "候诊";
    case "Consulting":
      return "就诊中";
    case "Pending_Payment":
      return "待缴费";
    case "Completed":
      return "已完成";
    case "Cancelled":
      return "已取消";
    default:
      return s;
  }
}
