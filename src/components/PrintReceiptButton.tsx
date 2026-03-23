"use client";

import { Button } from "antd";

export function PrintReceiptButton() {
  return (
    <Button type="default" className="vpms-no-print" onClick={() => window.print()}>
      打印小票
    </Button>
  );
}
