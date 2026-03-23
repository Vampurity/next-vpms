import { cookies } from "next/headers";
import { SESSION_COOKIE, verifyStaffToken, type StaffSession } from "./jwt-staff";

export { SESSION_COOKIE, type StaffSession } from "./jwt-staff";

export async function getSession(): Promise<StaffSession | null> {
  const token = (await cookies()).get(SESSION_COOKIE)?.value;
  if (!token) {
    return null;
  }
  return verifyStaffToken(token);
}
