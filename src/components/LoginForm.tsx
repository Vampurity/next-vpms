"use client";

import { Alert, Button, Card, Input } from "antd";
import { useSearchParams } from "next/navigation";
import { login } from "@/actions/auth";

const errorText: Record<string, string> = {
  empty: "请输入邮箱与密码。",
  auth: "邮箱或密码不正确，或账号已停用。",
  server: "服务器错误，请确认数据库与 AUTH_SECRET 已配置。",
};

export function LoginForm() {
  const searchParams = useSearchParams();
  const err = searchParams.get("error");
  const message = err ? errorText[err] ?? "登录失败。" : null;

  return (
    <Card title="员工登录" style={{ maxWidth: 400, width: "100%" }}>
      {message ? (
        <Alert type="error" message={message} showIcon style={{ marginBottom: 16 }} />
      ) : null}
      <form action={login} className="vpms-login-form">
        <label className="vpms-login-label">
          <span>邮箱</span>
          <Input name="email" type="email" autoComplete="username" placeholder="staff_users.email" required />
        </label>
        <label className="vpms-login-label">
          <span>密码</span>
          <Input.Password name="password" autoComplete="current-password" required />
        </label>
        <Button type="primary" htmlType="submit" block>
          登录
        </Button>
      </form>
      <p className="vpms-muted" style={{ margin: "16px 0 0", fontSize: 12 }}>
        首次使用请执行 <code>npm run db:seed</code> 创建院长账号。
      </p>
      <p className="vpms-muted" style={{ margin: "8px 0 0", fontSize: 12 }}>
        登录成功后将进入档案首页。
      </p>
    </Card>
  );
}
