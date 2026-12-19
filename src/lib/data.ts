import { db } from "./db";
import { campusFilter, inCapScope } from "./auth";
import { daysUntil, effectiveStatus, expiryBand, inVisitWindow, isOverdue } from "./accr";

type U = { role: string; campus: string | null; department: string | null };
export async function scopedRecords(u: U) {
  const recs = await db.accreditationRecord.findMany({
    where: { programme: campusFilter(u) },
    include: { programme: true, council: true, visits: true, observations: true },
    orderBy: [{ programme: { campus: "asc" } }, { programme: { code: "asc" } }],
  });
  return recs.map((r) => {
    const capVisible = inCapScope(u, r.programme); // a HoD does not see other departments' corrective actions
    return { ...r, observations: capVisible ? r.observations : [], capVisible, eff: effectiveStatus(r), days: daysUntil(r.validTo) };
  });
}
export async function alertSummary(u: U) {
  const recs = await scopedRecords(u);
  const expiry = recs.filter((r) => (r.status === "ACCREDITED" || r.status === "CONDITIONAL") && expiryBand(r.days));
  const overdue = recs.flatMap((r) => r.observations.filter((o) => isOverdue(o)).map((o) => ({ ...o, rec: r })));
  const visits = recs.flatMap((r) => r.visits.filter((v) => v.outcome === "SCHEDULED" && inVisitWindow(v.scheduledOn)).map((v) => ({ ...v, rec: r })));
  return { recs, expiry, overdue, visits, count: expiry.length + overdue.length + visits.length };
}
