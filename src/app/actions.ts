"use server";
import { redirect } from "next/navigation";
import { revalidatePath } from "next/cache";
import { db } from "@/lib/db";
import { verifyPassword } from "@/lib/password";
import { audit, createSession, destroySession, inCapScope, inScope, requireUser } from "@/lib/auth";
import { STATUS } from "@/lib/accr";
import { CRITERIA, TYPES, checkFile, extOf } from "@/lib/files";
import { randomUUID } from "crypto";
import { mkdir, writeFile } from "fs/promises";
import path from "path";

const s = (f: FormData, k: string) => String(f.get(k) ?? "").trim();
/** A date from a form, or null when blank. Anything that is not a real date becomes "bad". */
const d = (f: FormData, k: string): Date | null => {
  const v = s(f, k); if (!v) return null;
  const x = new Date(`${v}T00:00:00Z`);
  return /^\d{4}-\d\d-\d\d$/.test(v) && !isNaN(x.getTime()) ? x : redirect("/?error=Enter+a+valid+date.");
};
/** Only paths inside this application are accepted as a return address. */
const safePath = (p: string) => (/^\/(?![\/\\])/.test(p) ? p : "/observations");
const OUT = "That item does not exist or is outside your scope.";
/** Loads a record only when the signed-in user may act on its programme. */
async function recordInScope(u: Awaited<ReturnType<typeof requireUser>>, id: number, test = inScope as typeof inCapScope) {
  const r = Number.isInteger(id) ? await db.accreditationRecord.findUnique({ where: { id }, include: { programme: true } }) : null;
  return r && test(u, r.programme) ? r : back("/programmes", OUT);
}
const back = (to: string, error: string): never => redirect(`${to}${to.includes("?") ? "&" : "?"}error=${encodeURIComponent(error)}`);

// UC-01 Log in
export async function login(f: FormData) {
  const email = s(f, "email").toLowerCase(), pw = s(f, "password");
  if (!email || !pw) back("/login", "Email and password are required.");
  const u = await db.user.findUnique({ where: { email } });
  if (!u || !verifyPassword(pw, u.password)) back("/login", "Invalid email or password.");
  await createSession(u!.id);
  await audit(u!.id, "LOGIN", "User");
  redirect("/");
}
export async function logout() { await destroySession(); redirect("/login"); }

// UC-03 Manage programme registry
export async function addProgramme(f: FormData) {
  const u = await requireUser(["QA_DIRECTOR", "CAMPUS_QEC"]);
  const code = s(f, "code").toUpperCase();
  const campus = u.role === "CAMPUS_QEC" ? u.campus! : s(f, "campus");
  const data = { code, title: s(f, "title"), level: s(f, "level"), department: s(f, "department"), faculty: s(f, "faculty"), campus, startYear: Number(s(f, "startYear")) };
  if (!code || !data.title || !data.department || !data.campus) back("/programmes/new", "Code, title, department and campus are required.");
  if (!["Islamabad", "Karachi", "Lahore", "BUHS Karachi"].includes(data.campus)) back("/programmes/new", "Choose a campus from the list.");
  if (!Number.isInteger(data.startYear) || data.startYear < 1950 || data.startYear > new Date().getFullYear()) back("/programmes/new", "Start year must be a valid past year.");
  if (await db.programme.findUnique({ where: { code } })) back("/programmes/new", `Programme code ${code} already exists.`);
  const p = await db.programme.create({ data });
  await audit(u.id, "CREATE", `Programme ${code}`);
  redirect(`/programmes/${p.id}?ok=Programme+added`);
}

// UC-04 Record accreditation decision (add or update)
export async function saveRecord(f: FormData) {
  const u = await requireUser(["QA_DIRECTOR", "CAMPUS_QEC"]);
  const recordId = Number(s(f, "recordId") || 0);
  const current = recordId ? await recordInScope(u, recordId) : null;
  const programmeId = current?.programmeId ?? Number(s(f, "programmeId"));
  const p = Number.isInteger(programmeId) ? await db.programme.findUnique({ where: { id: programmeId } }) : null;
  if (!p || !inScope(u, p)) back("/programmes", OUT);
  const path = `/programmes/${programmeId}`;
  const councilId = current?.councilId ?? Number(s(f, "councilId")); // the council of an existing record is locked
  const status = s(f, "status"), validFrom = d(f, "validFrom"), validTo = d(f, "validTo");
  if (!councilId || !status) back(path, "Council and status are required.");
  if (!(status in STATUS) || status === "EXPIRED") back(path, "Choose a status from the list."); // Expired is computed (BR-01)
  if (!current && !(await db.council.findFirst({ where: { id: councilId, active: true } }))) back(path, "Choose an active council.");
  if ((status === "ACCREDITED" || status === "CONDITIONAL") && (!validFrom || !validTo)) back(path, "Accredited/Conditional records need validity dates.");
  if (validFrom && validTo && validTo <= validFrom) back(path, "Valid-to must be after valid-from.");
  const intake = s(f, "approvedIntake") ? Number(s(f, "approvedIntake")) : null;
  if (intake !== null && (!Number.isInteger(intake) || intake <= 0)) back(path, "Approved intake must be a positive whole number.");
  const data = { councilId, status, rating: s(f, "rating") || null, batches: s(f, "batches") || null, approvedIntake: intake,
    validFrom, validTo, decisionDate: d(f, "decisionDate"), letterRef: s(f, "letterRef") || null };
  if (recordId) {
    await db.accreditationRecord.update({ where: { id: recordId }, data });
    await audit(u.id, "UPDATE", `Record #${recordId} → ${status}`);
  } else {
    const dup = await db.accreditationRecord.findFirst({ where: { programmeId, councilId } });
    if (dup) back(path, "This programme already has a record for that council. Edit the existing record instead.");
    const r = await db.accreditationRecord.create({ data: { ...data, programmeId } });
    await audit(u.id, "CREATE", `Record #${r.id} (${status})`);
  }
  revalidatePath("/");
  redirect(`${path}?ok=Accreditation+record+saved`);
}

// UC-05 Schedule & track visit
export async function addVisit(f: FormData) {
  const u = await requireUser(["QA_DIRECTOR", "CAMPUS_QEC"]);
  const rec = await recordInScope(u, Number(s(f, "recordId"))), path = `/programmes/${rec.programmeId}`;
  if (!["ZERO", "ACCREDITATION", "INTERIM", "RE_ACCREDITATION"].includes(s(f, "type"))) back(path, "Choose a visit type from the list.");
  const scheduledOn = d(f, "scheduledOn"), sarDueOn = d(f, "sarDueOn");
  if (!scheduledOn) back(path, "Visit date is required.");
  if (sarDueOn && scheduledOn && sarDueOn > scheduledOn) back(path, "SAR due date must be on or before the visit date.");
  await db.visit.create({ data: { recordId: rec.id, type: s(f, "type"), scheduledOn: scheduledOn!, sarDueOn, panel: s(f, "panel") || null } });
  await audit(u.id, "CREATE", "Visit");
  redirect(`${path}?ok=Visit+scheduled`);
}
export async function setVisitOutcome(f: FormData) {
  const u = await requireUser(["QA_DIRECTOR", "CAMPUS_QEC"]);
  const id = Number(s(f, "visitId")), outcome = s(f, "outcome");
  const v = Number.isInteger(id) ? await db.visit.findUnique({ where: { id } }) : null;
  const rec = v ? await recordInScope(u, v.recordId) : back("/programmes", OUT);
  if (!["COMPLETED", "POSTPONED"].includes(outcome)) back(`/programmes/${rec.programmeId}`, "Choose an outcome from the list.");
  await db.visit.update({ where: { id }, data: { outcome } });
  await audit(u.id, "UPDATE", `Visit #${id} → ${outcome}`);
  redirect(`/programmes/${rec.programmeId}?ok=Visit+updated`);
}

// UC-06 Log visit observation
export async function addObservation(f: FormData) {
  const u = await requireUser(["QA_DIRECTOR", "CAMPUS_QEC"]);
  const rec = await recordInScope(u, Number(s(f, "recordId"))), path = `/programmes/${rec.programmeId}`;
  if (!["MAJOR", "MINOR"].includes(s(f, "severity"))) back(path, "Choose a severity from the list.");
  if (!s(f, "criterion") || !s(f, "description") || !s(f, "owner") || !s(f, "dueOn")) back(path, "Criterion, description, owner and due date are required for an observation.");
  await db.observation.create({ data: { recordId: rec.id, criterion: s(f, "criterion"), severity: s(f, "severity"),
    description: s(f, "description"), action: s(f, "action") || null, owner: s(f, "owner"), dueOn: d(f, "dueOn") } });
  await audit(u.id, "CREATE", "Observation");
  redirect(`${path}?ok=Observation+logged`);
}

// UC-07 Manage corrective action plan (status workflow with role rules)
const NEXT: Record<string, string[]> = { OPEN: ["IN_PROGRESS"], IN_PROGRESS: ["SUBMITTED"], SUBMITTED: ["VERIFIED", "IN_PROGRESS"], VERIFIED: [] };
export async function updateObservation(f: FormData) {
  const u = await requireUser(["QA_DIRECTOR", "CAMPUS_QEC", "HOD"]);
  const id = Number(s(f, "id")), to = s(f, "status"), ret = safePath(s(f, "returnTo"));
  const o = Number.isInteger(id) ? await db.observation.findUnique({ where: { id } }) : null;
  if (!o) back(ret, "Observation not found.");
  await recordInScope(u, o!.recordId, inCapScope);
  if (!NEXT[o!.status].includes(to)) back(ret, `Cannot move from ${o!.status} to ${to}.`);
  if (to === "VERIFIED" && u.role !== "QA_DIRECTOR") back(ret, "Only the QA Director can verify closure of a corrective action.");
  if (to === "IN_PROGRESS" && o!.status === "SUBMITTED" && u.role !== "QA_DIRECTOR") back(ret, "Only the QA Director can return a submitted action.");
  await db.observation.update({ where: { id }, data: { status: to } });
  await audit(u.id, "UPDATE", `Observation #${id} ${o!.status} → ${to}`);
  revalidatePath("/");
  redirect(`${ret}${ret.includes("?") ? "&" : "?"}ok=Status+updated`);
}

// UC-11 Upload evidence: file type, size and content are checked here; files are stored outside the public folder
export async function uploadEvidence(f: FormData) {
  const u = await requireUser(["QA_DIRECTOR", "CAMPUS_QEC", "HOD"]);
  const rec = await recordInScope(u, Number(s(f, "recordId")), inCapScope), to = `/programmes/${rec.programmeId}`;
  const criterion = s(f, "criterion"), obsId = Number(s(f, "observationId") || 0), file = f.get("file");
  const obs = await db.observation.findMany({ where: { recordId: rec.id } });
  if (![...CRITERIA, ...obs.map((o) => o.criterion)].includes(criterion)) back(to, "Choose a criterion from the list.");
  if (obsId && !obs.some((o) => o.id === obsId)) back(to, OUT);
  if (!(file instanceof File)) return back(to, "Choose a file that is not empty.");
  const bytes = new Uint8Array(await file.arrayBuffer());
  const problem = checkFile(file.name, bytes.length, bytes);
  if (problem) back(to, problem);
  const ext = extOf(file.name), storedName = `${randomUUID()}.${ext}`, dir = path.join(process.cwd(), "uploads");
  await mkdir(dir, { recursive: true });
  await writeFile(path.join(dir, storedName), bytes);
  await db.evidence.create({ data: { recordId: rec.id, observationId: obsId || null, criterion, fileName: file.name.slice(0, 200), mime: TYPES[ext].mime, size: bytes.length, storedName, uploadedById: u.id } });
  await audit(u.id, "UPLOAD", `Evidence ${file.name.slice(0, 200)} (record #${rec.id})`);
  redirect(`${to}?ok=Evidence+uploaded`);
}

// UC-09 Manage councils
export async function addCouncil(f: FormData) {
  const u = await requireUser(["QA_DIRECTOR"]);
  const code = s(f, "code").toUpperCase();
  if (!["HEC_COUNCIL", "STATUTORY"].includes(s(f, "type"))) back("/councils", "Choose a council type from the list.");
  if (!code || !s(f, "name")) back("/councils", "Code and name are required.");
  if (await db.council.findUnique({ where: { code } })) back("/councils", `Council ${code} already exists.`);
  await db.council.create({ data: { code, name: s(f, "name"), type: s(f, "type"), ratingLabel: s(f, "ratingLabel") || null } });
  await audit(u.id, "CREATE", `Council ${code}`);
  redirect("/councils?ok=Council+added");
}
export async function toggleCouncil(f: FormData) {
  const u = await requireUser(["QA_DIRECTOR"]);
  const c = await db.council.findUnique({ where: { id: Number(s(f, "id")) } });
  if (c) { await db.council.update({ where: { id: c.id }, data: { active: !c.active } }); await audit(u.id, "UPDATE", `Council ${c.code} active=${!c.active}`); }
  redirect("/councils");
}
