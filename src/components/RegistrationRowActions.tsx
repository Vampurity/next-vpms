"use client";

import { App, Button, Space } from "antd";
import {
  callRegistration,
  cancelRegistration,
  completeRegistration,
} from "@/actions/registrations";

type Props = {
  registrationId: string;
  showCall: boolean;
  showComplete: boolean;
  showCancel: boolean;
};

export function RegistrationRowActions({
  registrationId,
  showCall,
  showComplete,
  showCancel,
}: Props) {
  const { message } = App.useApp();

  if (!showCall && !showComplete && !showCancel) {
    return <span className="vpms-muted">—</span>;
  }

  return (
    <Space size="small" wrap>
      {showCall ? (
        <Button
          type="primary"
          size="small"
          onClick={async () => {
            const r = await callRegistration(registrationId);
            if (r.success) {
              message.success("已叫号，状态：就诊中");
            } else {
              message.error(r.message);
            }
          }}
        >
          叫号
        </Button>
      ) : null}
      {showComplete ? (
        <Button
          size="small"
          onClick={async () => {
            const r = await completeRegistration(registrationId);
            if (r.success) {
              message.success("已进入待缴费，请前台收银结算");
            } else {
              message.error(r.message);
            }
          }}
        >
          结束接诊
        </Button>
      ) : null}
      {showCancel ? (
        <Button
          danger
          size="small"
          onClick={async () => {
            const r = await cancelRegistration(registrationId);
            if (r.success) {
              message.success("已取消挂号");
            } else {
              message.error(r.message);
            }
          }}
        >
          取消
        </Button>
      ) : null}
    </Space>
  );
}
