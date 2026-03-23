import { SignJWT, jwtVerify, type JWTPayload } from "jose";

export const SESSION_COOKIE = "vpms_session";

function getSecretKey() {
  const s = process.env.AUTH_SECRET;
  if (!s) {
    if (process.env.NODE_ENV === "production") {
      throw new Error("缺少环境变量 AUTH_SECRET");
    }
    return new TextEncoder().encode("dev-insecure-auth-secret-change-me");
  }
  return new TextEncoder().encode(s);
}

export type StaffSession = {
  userId: string;
  role: "receptionist" | "vet" | "admin";
  displayName: string;
};

function parseStaffSession(payload: JWTPayload): StaffSession | null {
  const sub = payload.sub;
  const role = payload.role;
  const name = payload.name;
  if (typeof sub !== "string" || typeof role !== "string" || typeof name !== "string") {
    return null;
  }
  if (role !== "receptionist" && role !== "vet" && role !== "admin") {
    return null;
  }
  return { userId: sub, role, displayName: name };
}

export async function signStaffSession(user: StaffSession): Promise<string> {
  return new SignJWT({ role: user.role, name: user.displayName })
    .setProtectedHeader({ alg: "HS256" })
    .setSubject(user.userId)
    .setIssuedAt()
    .setExpirationTime("7d")
    .sign(getSecretKey());
}

export async function verifyStaffToken(token: string): Promise<StaffSession | null> {
  try {
    const { payload } = await jwtVerify(token, getSecretKey());
    return parseStaffSession(payload);
  } catch {
    return null;
  }
}
