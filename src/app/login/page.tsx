import { Suspense } from "react";
import { LoginForm } from "@/components/LoginForm";

export default function LoginPage() {
  return (
    <main className="vpms-login-main">
      <h1 className="vpms-login-title">VPMS · 宠物医院</h1>
      <p className="vpms-login-lead">员工登录后继续操作</p>
      <Suspense fallback={<div className="vpms-login-fallback">加载中…</div>}>
        <LoginForm />
      </Suspense>
    </main>
  );
}
