import { notFound } from "next/navigation";
import { db } from "@/lib/db";
import { campusFilter, canEdit, inCapScope, requireUser } from "@/lib/auth";
import { STATUS, VISIT, daysUntil, effectiveStatus, expiryBand, fmt, isOverdue, toneOf } from "@/lib/accr";
import { addObservation, addVisit, saveRecord, setVisitOutcome } from "@/app/actions";
import Link from "next/link";
import Ambient from "@/components/Ambient";
import Icon from "@/components/Icons";
import Flash from "@/components/Flash";
import Countdown from "@/components/Countdown";
import ObsActions from "@/components/ObsActions";
import Stage from "@/components/Stage";
import DateField from "@/components/DateField";
import EvidenceForm from "@/components/EvidenceForm";
import { CRITERIA, fmtSize } from "@/lib/files";

const iso = (d?: Date | null) => (d ? d.toISOString().slice(0, 10) : "");

function RecordForm({ programmeId, councils, r }: { programmeId: number; councils: { id: number; code: string }[]; r?: any }) {
  return (
    <form action={saveRecord} className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3 form-box">
      <input type="hidden" name="programmeId" value={programmeId} /><input type="hidden" name="recordId" value={r?.id ?? ""} />
      <label className="block"><span className="label">Council *</span><select name="councilId" defaultValue={r?.councilId} className="input" disabled={!!r}>{councils.map((c) => <option key={c.id} value={c.id}>{c.code}</option>)}</select>{r && <input type="hidden" name="councilId" value={r.councilId} />}</label>
      <label className="block"><span className="label">Status *</span><select name="status" defaultValue={r?.status} className="input">{Object.entries(STATUS).filter(([k]) => k !== "EXPIRED").map(([k, v]) => <option key={k} value={k}>{v.label}</option>)}</select></label>
      <label className="block"><span className="label">Level / category</span><input name="rating" defaultValue={r?.rating ?? ""} className="input" /></label>
      <label className="block"><span className="label">Batches covered</span><input name="batches" defaultValue={r?.batches ?? ""} className="input" /></label>
      <DateField label="Council decision date" name="decisionDate" value={iso(r?.decisionDate)} />
      <DateField label="Valid from" name="validFrom" value={iso(r?.validFrom)} />
      <DateField label="Valid to" name="validTo" value={iso(r?.validTo)} />
      <label className="block"><span className="label">Approved intake</span><input type="number" name="approvedIntake" defaultValue={r?.approvedIntake ?? ""} className="input" /></label>
      <label className="block"><span className="label">Decision letter ref.</span><input name="letterRef" defaultValue={r?.letterRef ?? ""} className="input" /></label>
      <div className="sm:col-span-2 lg:col-span-4"><button className="btn">{r ? "Update record" : "Add accreditation record"}</button></div>
    </form>
  );
}

// UC-04, UC-05, UC-06 on the programme page
export default async function ProgrammePage({ params, searchParams }: { params: Promise<{ id: string }>; searchParams: Promise<Record<string, string>> }) {
  const { id } = await params; const sp = await searchParams;
  const u = await requireUser();
  if (!/^\d{1,9}$/.test(id)) notFound();
  const p = await db.programme.findFirst({ where: { id: Number(id), ...campusFilter(u) },
    include: { records: { include: { council: true, visits: { orderBy: { scheduledOn: "desc" } }, observations: { orderBy: { dueOn: "asc" } }, evidence: { orderBy: { uploadedAt: "desc" }, include: { uploadedBy: true } } } } } });
  if (!p) notFound();
  const councils = await db.council.findMany({ where: { active: true }, orderBy: { code: "asc" } });
  const edit = canEdit(u.role), capVisible = inCapScope(u, p), canUpload = capVisible && u.role !== "VIEWER";
  // The countdown shows the record that lapses first.
  const lead = [...p.records].sort((a, b) => (daysUntil(a.validTo) ?? 1e6) - (daysUntil(b.validTo) ?? 1e6))[0];
  const leadEff = lead && effectiveStatus(lead), leadDays = lead ? daysUntil(lead.validTo) : null;
  const held = leadEff === "ACCREDITED" || leadEff === "CONDITIONAL";
  const leadText = leadEff === "EXPIRED" ? `Accreditation lapsed on ${fmt(lead.validTo)}.` : held ? `${leadEff === "CONDITIONAL" ? "Conditionally accredited" : "Accredited"} by ${lead?.council.code} until ${fmt(lead.validTo)}.` : lead ? `No accreditation yet. Status with ${lead.council.code}: ${STATUS[leadEff!].label.toLowerCase()}.` : "";
  const share = (r: { validFrom: Date | null; validTo: Date | null }) => r.validFrom && r.validTo ? Math.max(0, Math.min(1, (r.validTo.getTime() - Date.now()) / (r.validTo.getTime() - r.validFrom.getTime()))) : 0;
  return (
    <>
      <div className="plate"><Ambient /><div className="page-in grid grid-cols-1 md:grid-cols-[1fr_210px] gap-x-10 items-center">
        <div className="py-9 flex gap-6 items-start"><span className="tile tile-big max-sm:!hidden"><Icon name={lead?.council.code ?? "cap"} size={34} /></span><div><Link href="/programmes" className="text-[14px] text-(--haze) hover:text-white underline underline-offset-4">Programme registry</Link>
          <h1 className="page !text-[clamp(28px,3.6vw,44px)] mt-3">{p.title}</h1>
          <p className="text-(--haze) mt-3 text-[16px]">{p.code}. {p.department}, {p.campus} campus. {p.faculty ? `${p.faculty}, since` : "Since"} {p.startYear}.</p>
          {lead && <p className="font-semibold text-[18px] mt-5">{leadText}</p>}</div></div>
        <div className="w-[190px] mx-auto pb-8 md:py-8"><Countdown days={leadEff === "ACCREDITED" || leadEff === "CONDITIONAL" || leadEff === "EXPIRED" ? leadDays : null} left={lead ? share(lead) : 0} tone={lead ? toneOf(leadEff!, leadDays) : "none"} /></div>
      </div></div>
      <div className="page-in pt-7"><Flash sp={sp} />

      {p.records.map((r) => {
        const eff = effectiveStatus(r), days = daysUntil(r.validTo), band = expiryBand(days);
        const total = r.validFrom && r.validTo ? r.validTo.getTime() - r.validFrom.getTime() : 0;
        const used = total ? Math.min(100, Math.max(0, ((Date.now() - r.validFrom!.getTime()) / total) * 100)) : 0;
        return (
          <section key={r.id} className="card charter mb-6"><div className="charter-in">
            <div className="flex flex-wrap gap-2 items-center justify-between">
              <div className="flex flex-wrap items-center gap-x-3 gap-y-2"><span className="tile"><Icon name={r.council.code} /></span><h2 className="head !text-[22px]">{r.council.code}</h2><span className={`pill ${STATUS[eff].cls}`}>{STATUS[eff].label}</span>
                {band && band !== "Expired" && (r.status === "ACCREDITED" || r.status === "CONDITIONAL") && <span className={`pill ${days! <= 90 ? "pill-r" : "pill-a"}`}>Expires in {band}</span>}</div>
              <div className="text-[14px] text-mute">{r.council.name}</div>
            </div>
            <div className="facts mt-5">
              <div><div className="label">{r.council.ratingLabel ?? "Level / category"}</div><b>{r.rating ?? "—"}</b></div>
              <div><div className="label">Batches covered</div><b>{r.batches ?? "—"}</b></div>
              <div><div className="label">Approved intake</div><b>{r.approvedIntake ?? "—"}</b></div>
              <div><div className="label">Decision letter</div><b>{r.letterRef ?? "—"}</b></div>
              <div><div className="label">Decision date</div><b>{fmt(r.decisionDate)}</b></div>
              <div><div className="label">Validity</div><b>{r.validTo ? `${fmt(r.validFrom)} to ${fmt(r.validTo)}` : "—"}</b></div>
            </div>
            {total > 0 && <div><div className="rule" aria-hidden="true"><i style={{ width: `${used}%`, background: eff === "EXPIRED" ? "var(--c-late)" : band ? "var(--c-soon)" : undefined }} /><u style={{ left: `calc(${used}% - 1px)` }} /></div>
              <div className="flex justify-between text-[14px] text-mute mt-2"><span>{fmt(r.validFrom)}</span><b className="text-ink">{days! >= 0 ? `${days} days of validity remaining` : `Expired ${-days!} days ago`}</b><span>{fmt(r.validTo)}</span></div></div>}
            {edit && <details className="mt-3"><summary>Edit record</summary><RecordForm programmeId={p.id} councils={councils} r={r} /></details>}

            <div className="grid grid-cols-1 lg:grid-cols-2 gap-8 mt-8">
              <div className="min-w-0">
                <h3 className="head mb-1">Visits</h3>
                <div className="overflow-x-auto"><table className="tbl"><thead><tr><th>Type</th><th>Date</th><th>SAR due</th><th>Outcome</th></tr></thead><tbody>
                  {r.visits.map((v) => (<tr key={v.id}><td>{VISIT[v.type] ?? v.type}</td><td>{fmt(v.scheduledOn)}</td><td>{fmt(v.sarDueOn)}</td>
                    <td>{edit && v.outcome === "SCHEDULED" ? (
                      <form action={setVisitOutcome} className="flex gap-1"><input type="hidden" name="visitId" value={v.id} /><input type="hidden" name="programmeId" value={p.id} />
                        <select name="outcome" aria-label="Visit outcome" className="input py-0.5 w-auto"><option value="COMPLETED">Completed</option><option value="POSTPONED">Postponed</option></select><button className="btn-ghost py-0.5">Set</button></form>
                    ) : <span className={`pill ${v.outcome === "COMPLETED" ? "pill-g" : v.outcome === "POSTPONED" ? "pill-r" : "pill-b"}`}>{v.outcome[0] + v.outcome.slice(1).toLowerCase()}</span>}</td></tr>))}
                  {r.visits.length === 0 && <tr><td colSpan={4} className="text-mute">No visits recorded</td></tr>}
                </tbody></table></div>
                {edit && <details className="mt-3"><summary>+ Schedule visit</summary>
                  <form action={addVisit} className="grid grid-cols-1 lg:grid-cols-2 gap-2 form-box">
                    <input type="hidden" name="recordId" value={r.id} /><input type="hidden" name="programmeId" value={p.id} />
                    <label className="block"><span className="label">Type</span><select name="type" className="input"><option value="ZERO">Zero</option><option value="ACCREDITATION">Accreditation</option><option value="INTERIM">Interim</option><option value="RE_ACCREDITATION">Re-accreditation</option></select></label>
                    <DateField label="Visit date *" name="scheduledOn" />
                    <DateField label="SAR due" name="sarDueOn" />
                    <label className="block"><span className="label">Panel</span><input name="panel" className="input" /></label>
                    <div className="lg:col-span-2"><button className="btn">Save visit</button></div></form></details>}
              </div>
              <div className="min-w-0">
                <h3 className="head mb-1">Observations &amp; corrective actions</h3>
                <div className="overflow-x-auto"><table className="tbl"><thead><tr><th>Criterion</th><th>Action / owner</th><th>Due</th><th>Status</th></tr></thead><tbody>
                  {capVisible && r.observations.map((o) => (<tr key={o.id}><td><b>{o.criterion}</b> <span className={`sev sev-${o.severity}`}>{o.severity === "MAJOR" ? "Major" : "Minor"}</span><div className="text-[14px] text-mute">{o.description}</div></td>
                    <td className="text-[14px]">{o.action}<div className="text-mute">{o.owner}</div></td>
                    <td><span className={isOverdue(o) ? "due" : "whitespace-nowrap"}>{fmt(o.dueOn)}</span></td>
                    <td><Stage status={o.status} /><ObsActions o={o} role={u.role} returnTo={`/programmes/${p.id}`} /></td></tr>))}
                  {r.observations.length === 0 && <tr><td colSpan={4} className="text-mute">No observations</td></tr>}
                  {!capVisible && r.observations.length > 0 && <tr><td colSpan={4} className="text-mute">Corrective actions are shown to the owning department only.</td></tr>}
                </tbody></table></div>
                {edit && <details className="mt-3"><summary>+ Log observation</summary>
                  <form action={addObservation} className="grid grid-cols-1 lg:grid-cols-2 gap-2 form-box">
                    <input type="hidden" name="recordId" value={r.id} /><input type="hidden" name="programmeId" value={p.id} />
                    <label className="block"><span className="label">Criterion *</span><input name="criterion" className="input" placeholder="e.g. Faculty" /></label>
                    <label className="block"><span className="label">Severity</span><select name="severity" className="input"><option value="MAJOR">Major</option><option value="MINOR">Minor</option></select></label>
                    <label className="block lg:col-span-2"><span className="label">Description *</span><input name="description" className="input" /></label>
                    <label className="block lg:col-span-2"><span className="label">Corrective action</span><input name="action" className="input" /></label>
                    <label className="block"><span className="label">Owner *</span><input name="owner" className="input" /></label>
                    <DateField label="Due date *" name="dueOn" />
                    <div className="lg:col-span-2"><button className="btn">Save observation</button></div></form></details>}
              </div>
            </div>
            {capVisible && <div className="mt-8">
              <h3 className="head mb-1">Evidence</h3>
              <div className="overflow-x-auto"><table className="tbl"><thead><tr><th>File</th><th>Criterion</th><th>Supports action</th><th>Uploaded</th></tr></thead><tbody>
                {r.evidence.map((e) => (<tr key={e.id}><td><a className="link underline" href={`/api/evidence/${e.id}`}>{e.fileName}</a> <span className="text-[14px] text-mute">{fmtSize(e.size)}</span></td><td>{e.criterion}</td>
                  <td className="text-[14px]">{r.observations.find((o) => o.id === e.observationId)?.description ?? "—"}</td><td className="text-[14px]">{fmt(e.uploadedAt)} · {e.uploadedBy.name}</td></tr>))}
                {r.evidence.length === 0 && <tr><td colSpan={4} className="text-mute">No evidence uploaded</td></tr>}
              </tbody></table></div>
              {canUpload && <details className="mt-3"><summary>+ Upload evidence</summary>
                <EvidenceForm recordId={r.id} programmeId={p.id} criteria={[...new Set([...CRITERIA, ...r.observations.map((o) => o.criterion)])]} actions={r.observations.filter((o) => o.status !== "VERIFIED").map((o) => ({ id: o.id, label: `${o.criterion}: ${o.description}` }))} /></details>}
            </div>}
          </div></section>
        );
      })}
      {p.records.length === 0 && <div className="card text-mute mb-6">No accreditation records yet for this programme.</div>}
      {edit && <section className="card"><h2 className="head">Add accreditation record</h2><RecordForm programmeId={p.id} councils={councils} /></section>}
      </div>
    </>
  );
}
