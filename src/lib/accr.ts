export const DAY = 86400000;
/** Today's date in Pakistan as midnight UTC, which is how dates typed into the forms are stored. */
export function today(now = new Date()) {
  return new Date(`${new Intl.DateTimeFormat("en-CA", { timeZone: "Asia/Karachi" }).format(now)}T00:00:00Z`);
}
export const STATUS: Record<string, { label: string; cls: string }> = {
  NOT_APPLIED: { label: "Not Applied", cls: "pill-n" },
  ZERO_VISIT: { label: "Zero Visit Done", cls: "pill-b" },
  IN_PROCESS: { label: "In Process", cls: "pill-a" },
  ACCREDITED: { label: "Accredited", cls: "pill-g" },
  CONDITIONAL: { label: "Conditional", cls: "pill-a" },
  EXPIRED: { label: "Expired", cls: "pill-r" },
};
export const OBS_STATUS: Record<string, { label: string; cls: string }> = {
  OPEN: { label: "Open", cls: "pill-r" }, IN_PROGRESS: { label: "In Progress", cls: "pill-a" },
  SUBMITTED: { label: "Submitted", cls: "pill-b" }, VERIFIED: { label: "Verified", cls: "pill-g" },
};
/** Whole calendar days from today: 0 = today, -1 = yesterday. All date rules use this one function. */
export const daysUntil = (d: Date | null, now = new Date()) => (d ? Math.floor(d.getTime() / DAY) - today(now).getTime() / DAY : null);
/** BR-01: an Accredited/Conditional record is Expired from the day after its valid-to date. */
export function effectiveStatus(r: { status: string; validTo: Date | null }, now = new Date()) {
  const left = daysUntil(r.validTo, now);
  return (r.status === "ACCREDITED" || r.status === "CONDITIONAL") && left !== null && left < 0 ? "EXPIRED" : r.status;
}
/** BR-02: alert bands at 12, 6 and 3 months before expiry. */
export function expiryBand(days: number | null) {
  if (days === null) return null;
  if (days < 0) return "Expired";
  if (days <= 90) return "≤ 3 months";
  if (days <= 180) return "≤ 6 months";
  if (days <= 365) return "≤ 12 months";
  return null;
}
export const fmt = (d: Date | null) => (d ? d.toLocaleDateString("en-GB", { day: "2-digit", month: "short", year: "numeric", timeZone: "UTC" }) : "—");
/** BR-03: a CAP item is overdue from the day after its due date, until it is Verified. */
export const isOverdue = (o: { dueOn: Date | null; status: string }, now = new Date()) => o.status !== "VERIFIED" && (daysUntil(o.dueOn, now) ?? 0) < 0;
/** Visits from today up to and including day 30. */
export const inVisitWindow = (d: Date, now = new Date()) => { const n = daysUntil(d, now)!; return n >= 0 && n <= 30; };
export const VISIT: Record<string, string> = { ZERO: "Zero", ACCREDITATION: "Accreditation", INTERIM: "Interim", RE_ACCREDITATION: "Re-accreditation" };
export type Tone = "good" | "soon" | "late" | "none";
/** Colour by time left: over 6 months, 3 to 6 months, under 3 months or lapsed, or no accreditation yet. */
export function toneOf(status: string, days: number | null): Tone {
  if (status === "EXPIRED") return "late";
  if (status !== "ACCREDITED" && status !== "CONDITIONAL") return "none";
  return days !== null && days <= 90 ? "late" : days !== null && days <= 180 ? "soon" : "good";
}
