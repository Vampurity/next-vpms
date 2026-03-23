"use server";

import { compare } from "bcryptjs";
import { eq } from "drizzle-orm";
import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import { getDb, staffUsers } from "@/db";
import { SESSION_COOKIE, signStaffSession } from "@/lib/auth/jwt-staff";

export async function login(formData: FormData): Promise<void> {
  const email = String(formData.get("email") ?? "")
    .trim()
    .toLowerCase();
  const password = String(formData.get("password") ?? "");
  if (!email || !password) {
    redirect("/login?error=empty");
  }

  try {
    const db = getDb();
    const [user] = await db.select().from(staffUsers).where(eq(staffUsers.email, email)).limit(1);
    if (!user?.isActive) {
      redirect("/login?error=auth");
    }
    const ok = await compare(password, user.passwordHash);
    if (!ok) {
      redirect("/login?error=auth");
    }

    const token = await signStaffSession({
      userId: user.id,
      role: user.role,
      displayName: user.displayName,
    });

    (await cookies()).set(SESSION_COOKIE, token, {
      httpOnly: true,
      secure: process.env.NODE_ENV === "production",
      sameSite: "lax",
      path: "/",
      maxAge: 60 * 60 * 24 * 7,
    });
  } catch (e) {
    console.error(e);
    redirect("/login?error=server");
  }

  redirect("/");
}

export async function logout(): Promise<void> {
  (await cookies()).delete(SESSION_COOKIE);
  redirect("/login");
}
