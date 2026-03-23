/** MVP 挂号费 / 诊查费（与就诊类型挂钩，可后续改为读 service_catalog） */
export const VISIT_TYPE_FEES: Record<
  "outpatient" | "emergency" | "vaccine",
  { registration: string; consultation: string }
> = {
  outpatient: { registration: "10.00", consultation: "30.00" },
  emergency: { registration: "20.00", consultation: "60.00" },
  vaccine: { registration: "5.00", consultation: "20.00" },
};

export function feesForVisitType(visitType: string) {
  if (visitType === "emergency" || visitType === "vaccine") {
    return VISIT_TYPE_FEES[visitType];
  }
  return VISIT_TYPE_FEES.outpatient;
}
