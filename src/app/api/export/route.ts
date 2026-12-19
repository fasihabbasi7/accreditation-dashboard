import { currentUser } from "@/lib/auth";
import { scopedRecords } from "@/lib/data";
import { STATUS, today } from "@/lib/accr";
import { csvCell } from "@/lib/csv";
// UC-10 Export accreditation report (CSV)
export async function GET() {
  const u = await currentUser();
  if (!u) return new Response("Unauthorized", { status: 401 });
  const recs = await scopedRecords(u);
  const head = ["Programme code", "Title", "Campus", "Department", "Council", "Status", "Level/Category", "Batches", "Approved intake", "Valid from", "Valid to", "Open observations"];
  const rows = recs.map((r) => [r.programme.code, r.programme.title, r.programme.campus, r.programme.department, r.council.code, STATUS[r.eff].label, r.rating, r.batches, r.approvedIntake,
    r.validFrom?.toISOString().slice(0, 10), r.validTo?.toISOString().slice(0, 10), r.capVisible ? r.observations.filter((o) => o.status !== "VERIFIED").length : ""]);
  const csv = [head, ...rows].map((row) => row.map(csvCell).join(",")).join("\n");
  return new Response(csv, { headers: { "Content-Type": "text/csv", "Content-Disposition": `attachment; filename="accreditation-report-${today().toISOString().slice(0, 10)}.csv"` } });
}
