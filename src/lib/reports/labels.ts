export function billItemTypeLabelZh(t: string): string {
  switch (t) {
    case "registration_fee":
      return "挂号费";
    case "consultation_fee":
      return "诊查费";
    case "drug":
      return "药品";
    case "service":
      return "检查 / 服务";
    default:
      return t;
  }
}
