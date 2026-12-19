import Link from "next/link";
import { requireUser } from "@/lib/auth";
import { alertSummary } from "@/lib/data";
import { VISIT, expiryBand, fmt } from "@/lib/accr";
import Plate from "@/components/Plate";

// UC-08 View expiry & overdue alerts
export default async function Alerts() {
  const u = await requireUser();
  const { expiry, overdue, visits } = await alertSummary(u);
  const bands = ["Expired", "≤ 3 months", "≤ 6 months", "≤ 12 months"];
  return (
    <>
      <Plate title="Alerts" note="Worked out from validity dates, corrective action due dates and visit dates.">
        <div className="grid grid-cols-2 lg:grid-cols-4 gap-x-6 gap-y-5 pb-8">{bands.map((b, i) => (
          <div key={b} className={`band band-${i}`}><div className="figure">{expiry.filter((r) => expiryBand(r.days) === b).length}</div><div className="label">{b === "Expired" ? "Expired" : `Expiring in ${b}`}</div></div>))}</div>
      </Plate>
      <div className="page-in pt-7">
      <section className="card !p-0 overflow-x-auto min-w-0 mb-6"><h2 className="head px-6 pt-5 pb-2">Expiry alerts</h2>
        <table className="tbl"><thead><tr><th>Band</th><th>Programme</th><th>Campus</th><th>Council</th><th>Valid to</th><th>Recommended action</th></tr></thead><tbody>
          {expiry.sort((a, b) => a.days! - b.days!).map((r) => { const b = expiryBand(r.days)!; return (
            <tr key={r.id}><td><span className={`pill ${b === "Expired" || b === "≤ 3 months" ? "pill-r" : b === "≤ 6 months" ? "pill-a" : "pill-b"}`}>{b}</span></td>
              <td><Link className="link" href={`/programmes/${r.programmeId}`}>{r.programme.code}</Link></td><td>{r.programme.campus}</td><td>{r.council.code}</td><td>{fmt(r.validTo)}</td>
              <td className="text-[14.5px]">{b === "Expired" ? "Escalate to Dean & QA Director; request visit" : b === "≤ 3 months" ? "Confirm visit date; SAR must be submitted" : b === "≤ 6 months" ? "Start SAR preparation" : "Plan re-accreditation cycle"}</td></tr>); })}
        </tbody></table></section>
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        <section className="card !p-0 overflow-x-auto min-w-0"><h2 className="head px-6 pt-5 pb-2">Overdue corrective actions ({overdue.length})</h2>
          <table className="tbl"><thead><tr><th>Programme</th><th>Criterion</th><th>Owner</th><th>Due</th></tr></thead><tbody>
            {overdue.map((o) => <tr key={o.id}><td>{o.rec.programme.code}</td><td>{o.criterion}</td><td>{o.owner}</td><td><span className="due">{fmt(o.dueOn)}</span></td></tr>)}</tbody></table></section>
        <section className="card !p-0 overflow-x-auto min-w-0"><h2 className="head px-6 pt-5 pb-2">Visits in next 30 days ({visits.length})</h2>
          <table className="tbl"><thead><tr><th>Programme</th><th>Visit</th><th>Date</th><th>SAR due</th></tr></thead><tbody>
            {visits.map((v) => <tr key={v.id}><td>{v.rec.programme.code}</td><td>{VISIT[v.type] ?? v.type}</td><td>{fmt(v.scheduledOn)}</td><td>{fmt(v.sarDueOn)}</td></tr>)}</tbody></table></section>
      </div></div>
    </>
  );
}
