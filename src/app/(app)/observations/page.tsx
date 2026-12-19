import Link from "next/link";
import { requireUser } from "@/lib/auth";
import { scopedRecords } from "@/lib/data";
import { OBS_STATUS, fmt, isOverdue } from "@/lib/accr";
import Flash from "@/components/Flash";
import Plate from "@/components/Plate";
import ObsActions from "@/components/ObsActions";
import Stage from "@/components/Stage";

// UC-07 Manage corrective action plans
export default async function Observations({ searchParams }: { searchParams: Promise<Record<string, string>> }) {
  const sp = await searchParams;
  const u = await requireUser();
  const recs = await scopedRecords(u);
  let obs = recs.flatMap((r) => r.observations.map((o) => ({ ...o, rec: r })));
  if (u.role === "HOD") obs = obs.filter((o) => o.rec.programme.department === u.department);
  if (sp.status) obs = obs.filter((o) => o.status === sp.status);
  obs.sort((a, b) => (a.dueOn?.getTime() ?? 0) - (b.dueOn?.getTime() ?? 0));
  const ret = `/observations${sp.status ? `?status=${sp.status}` : ""}`;
  return (
    <>
      <Plate title={<>Observations &amp; corrective action plans</>} note="Each action moves from Open to In Progress, Submitted and Verified. Only the QA Director can verify." />
      <div className="page-in pt-7"><Flash sp={sp} />
      <div className="flex flex-wrap gap-2 mb-4">
        <Link href="/observations" className={!sp.status ? "btn" : "btn-ghost"}>All</Link>
        {Object.entries(OBS_STATUS).map(([k, v]) => <Link key={k} href={`/observations?status=${k}`} className={sp.status === k ? "btn" : "btn-ghost"}>{v.label}</Link>)}
      </div>
      <div className="card !p-0 overflow-x-auto min-w-0"><table className="tbl">
        <thead><tr><th>Programme</th><th>Council</th><th>Observation</th><th>Corrective action</th><th>Owner</th><th>Due</th><th>Status</th></tr></thead>
        <tbody>{obs.map((o) => (
          <tr key={o.id}><td><Link href={`/programmes/${o.rec.programmeId}`} className="link">{o.rec.programme.code}</Link></td><td>{o.rec.council.code}</td>
            <td><b>{o.criterion}</b> <span className={`sev sev-${o.severity}`}>{o.severity === "MAJOR" ? "Major" : "Minor"}</span><div className="text-[14px] text-mute">{o.description}</div></td>
            <td className="text-[14px]">{o.action}</td><td className="text-[14px]">{o.owner}</td>
            <td><span className={isOverdue(o) ? "due" : "whitespace-nowrap"}>{fmt(o.dueOn)}</span></td>
            <td><Stage status={o.status} /><ObsActions o={o} role={u.role} returnTo={ret} /></td></tr>))}
          {obs.length === 0 && <tr><td colSpan={7} className="text-mute text-center py-6">No observations in this view.</td></tr>}
        </tbody></table></div></div>
    </>
  );
}
