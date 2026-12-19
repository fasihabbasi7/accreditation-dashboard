import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import { createHmac, timingSafeEqual } from "crypto";
import { db } from "./db";

function sign(v: string) {
  const secret = process.env.SESSION_SECRET;
  if (!secret) throw new Error("SESSION_SECRET is not set. Run: npm run setup");
  return createHmac("sha256", secret).update(v).digest("hex");
}
const SESSION_HOURS = 8;

export type Role = "QA_DIRECTOR" | "CAMPUS_QEC" | "HOD" | "VIEWER";
export const ROLE_LABEL: Record<Role, string> = {
  QA_DIRECTOR: "QA Director", CAMPUS_QEC: "Campus QEC", HOD: "Head of Department", VIEWER: "Management (view only)",
};

export async function createSession(userId: number) {
  const v = `${userId}.${Date.now() + SESSION_HOURS * 3600_000}`; // user id + expiry time, both signed
  (await cookies()).set("session", `${v}.${sign(v)}`, { httpOnly: true, sameSite: "lax", path: "/", maxAge: SESSION_HOURS * 3600 });
}
export async function destroySession() { (await cookies()).delete("session"); }

export async function currentUser() {
  const raw = (await cookies()).get("session")?.value;
  if (!raw) return null;
  const [id, exp, sig, extra] = raw.split(".");
  if (!id || !exp || !sig || extra !== undefined) return null;
  const a = Buffer.from(sig), b = Buffer.from(sign(`${id}.${exp}`));
  if (a.length !== b.length || !timingSafeEqual(a, b) || !(Number(exp) > Date.now())) return null;
  return db.user.findUnique({ where: { id: Number(id) } });
}
export async function requireUser(roles?: Role[]) {
  const u = await currentUser();
  if (!u) redirect("/login");
  if (roles && !roles.includes(u.role as Role)) redirect("/?denied=1");
  return u;
}
/** Campus scoping: QA Director and Viewer see all campuses; QEC and HoD see their own. */
export function campusFilter(u: { role: string; campus: string | null }) {
  return u.campus && (u.role === "CAMPUS_QEC" || u.role === "HOD") ? { campus: u.campus } : {};
}
/** Corrective actions and evidence: a HoD is also limited to the own department (FR-AUTH-03). */
type Scoped = { campus: string; department: string };
export const inScope = (u: { role: string; campus: string | null }, p: Scoped) => !campusFilter(u).campus || u.campus === p.campus;
export const inCapScope = (u: { role: string; campus: string | null; department: string | null }, p: Scoped) =>
  inScope(u, p) && (u.role !== "HOD" || u.department === p.department);
export const canEdit = (role: string) => role === "QA_DIRECTOR" || role === "CAMPUS_QEC";
export async function audit(userId: number, action: string, entity: string) {
  await db.auditLog.create({ data: { userId, action, entity } });
}
