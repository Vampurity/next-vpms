"use client";

import { Button } from "antd";

export function PrintMedicalRecordButton() {
  return (
    <Button type="primary" className="vpms-no-print" onClick={() => window.print()}>
      打印 / 导出 PDF
    </Button>
  );
}
