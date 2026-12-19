import Link from "next/link";
import { canEdit, requireUser } from "@/lib/auth";
import { alertSummary } from "@/lib/data";
import { OBS_STATUS, STATUS, daysUntil, fmt, toneOf, today } from "@/lib/accr";
import Ambient from "@/components/Ambient";
import Flash from "@/components/Flash";
import { CouncilChart, StatusChart } from "@/components/Charts";
import Kpi from "@/components/Kpi";
import { CoverageCard, NextCard, Quarters } from "@/components/Spotlight";
import Horizon, { type Item } from "@/components/Horizon";

// UC-02 View accreditation dashboard
export default async function Dashboard({ searchParams }: { searchParams: Promise<Record<string, string>> }) {
  const sp = await searchParams;
  const u = await requireUser();
  const { recs, expiry, overdue, visits } = await alertSummary(u);
  const eligible = recs.filter((r) => r.council.active);
  const accredited = eligible.filter((r) => r.eff === "ACCREDITED" || r.eff === "CONDITIONAL").length;
  const coverage = eligible.length ? Math.round((accredited / eligible.length) * 100) : 0;
  const due6 = expiry.filter((r) => r.days !== null && r.days >= 0 && r.days <= 180).length;
  const openObs = recs.flatMap((r) => r.observations).filter((o) => o.status !== "VERIFIED");
  const ageing = openObs.length ? Math.round(openObs.reduce((s, o) => s + (Date.now() - o.createdAt.getTime()) / 86400000, 0) / openObs.length) : 0;
  const expired = recs.filter((r) => r.eff === "EXPIRED").length;

  const councils = [...new Set(eligible.map((r) => r.council.code))];
  const byCouncil = councils.map((c) => {
    const rs = eligible.filter((r) => r.council.code === c);
    const a = rs.filter((r) => r.eff === "ACCREDITED" || r.eff === "CONDITIONAL").length;
    return { council: c, Accredited: a, Other: rs.length - a };
  });
  const byStatus = Object.entries(STATUS).map(([k, v]) => ({ name: v.label, value: eligible.filter((r) => r.eff === k).length })).filter((d) => d.value > 0);
  const at = today();
  const dated = recs.filter((r) => (r.eff === "ACCREDITED" || r.eff === "CONDITIONAL") && r.days !== null).sort((a, b) => a.days! - b.days!);
  const first = dated[0], next = first && { days: first.days!, title: first.programme.title, campus: first.programme.campus, href: `/programmes/${first.programmeId}` };
  const q0 = at.getUTCFullYear() * 4 + Math.floor(at.getUTCMonth() / 3); // this quarter and the eight after it
  const quarters = Array.from({ length: 9 }, (_, i) => ({ key: `Q${((q0 + i) % 4) + 1}`, year: Math.floor((q0 + i) / 4), codes: dated.filter((r) => r.validTo!.getUTCFullYear() * 4 + Math.floor(r.validTo!.getUTCMonth() / 3) === q0 + i).map((r) => r.programme.code) }));
  const actions = recs.flatMap((r) => r.observations.filter((o) => o.status !== "VERIFIED").map((o) => ({ ...o, rec: r, left: daysUntil(o.dueOn) }))).sort((a, b) => (a.left ?? 1e6) - (b.left ?? 1e6));
  const lanesByCampus = new Set(recs.map((r) => r.programme.campus)).size > 1;
  const items: Item[] = recs.map((r) => ({ id: r.id, pid: r.programmeId, code: r.programme.code, title: r.programme.title, council: r.council.code, lane: lanesByCampus ? r.programme.campus : r.council.code,
    status: r.status, label: STATUS[r.eff].label, days: r.days, validTo: fmt(r.validTo), counts: r.council.active }));
  return (
    <>
      <div className="plate"><Ambient /><div className="page-in">
        {(sp.error || sp.denied || sp.ok) && <div className="pt-5"><Flash sp={sp} /></div>}
        <div className="plate-head"><div><h1 className="page">Accreditation overview</h1><p className="mt-1.5">{u.campus && u.role !== "QA_DIRECTOR" ? `${u.campus} campus` : "All campuses"}, {fmt(at)}</p></div>
          <div className="flex flex-wrap gap-3"><a href="/api/export" className="btn-plate">Export CSV</a>{canEdit(u.role) && <Link href="/programmes/new" className="btn-plate btn-ice">Add programme</Link>}</div></div>
        <div className="spots"><NextCard next={next} /><CoverageCard pct={coverage} held={accredited} total={eligible.length} /><Quarters data={quarters} /></div>
        <Horizon items={items} today={at.getTime()}>
          <Kpi label="Renewals due ≤ 6 months" value={due6} sub="validity ends within 180 days" tone="soon" />
          <Kpi label="Expired / lapsed" value={expired} sub="need immediate action" tone="late" />
          <Kpi label="Open observations" value={openObs.length} sub={`${overdue.length} overdue, ${ageing} days old on average`} tone="plain" />
        </Horizon>
      </div></div>
      <div className="page-in pt-8">
        <div className="section-head"><h2 className="head">Next corrective actions</h2><p>{visits.length} {visits.length === 1 ? "visit" : "visits"} in the next 30 days. <Link href="/alerts" className="link">See all alerts</Link></p></div>
        <div className="grid grid-cols-1 lg:grid-cols-3 gap-[18px] mb-[18px]">
          {actions.slice(0, 3).map((o) => (
            <Link key={o.id} href={`/programmes/${o.rec.programmeId}`} className="card action">
              <span className="action-day">{o.dueOn ? <><b>{o.dueOn.getUTCDate()}</b>{o.dueOn.toLocaleDateString("en-GB", { month: "short", timeZone: "UTC" })}</> : "No date"}</span>
              <span className="action-text"><b>{o.rec.programme.code}, {o.criterion}</b><span>{o.description}</span></span>
              <span className={`tag tone-${o.left !== null && o.left < 0 ? "late" : o.status === "SUBMITTED" ? "info" : "soon"}`}>{o.left !== null && o.left < 0 ? `${-o.left} ${o.left === -1 ? "day" : "days"} late` : o.status === "SUBMITTED" ? "To verify" : OBS_STATUS[o.status].label}</span>
            </Link>))}
          {actions.length === 0 && <div className="card text-mute lg:col-span-3">No open corrective actions.</div>}
        </div>
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-[18px] mb-[18px]">
          <div className="card min-w-0"><h2 className="head mb-3">Status by council</h2><CouncilChart data={byCouncil} /></div>
          <div className="card min-w-0"><h2 className="head mb-3">Status of all records</h2><StatusChart data={byStatus} /></div>
        </div>
        <div className="card !p-0 overflow-x-auto min-w-0"><h2 className="head px-6 pt-5 pb-2">Upcoming expiries</h2>
          <table className="tbl"><thead><tr><th>Programme</th><th>Campus</th><th>Council</th><th>Valid to</th><th>Time left</th></tr></thead><tbody>
            {expiry.sort((a, b) => (a.days ?? 0) - (b.days ?? 0)).slice(0, 6).map((r) => (
              <tr key={r.id}><td><Link className="link" href={`/programmes/${r.programmeId}`}>{r.programme.code}</Link><div className="text-[14px] text-mute">{r.programme.title}</div></td><td>{r.programme.campus}</td><td>{r.council.code}</td><td className="whitespace-nowrap">{fmt(r.validTo)}</td>
                <td><span className={`tag tone-${toneOf(r.eff, r.days)}`}>{r.days! < 0 ? `Lapsed ${-r.days!} days ago` : `${r.days} days`}</span></td></tr>))}
            {expiry.length === 0 && <tr><td colSpan={5} className="text-mute">Nothing expires in the next 12 months.</td></tr>}
          </tbody></table></div>
      </div>
    </>
  );
}
