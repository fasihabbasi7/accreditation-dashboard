import Link from "next/link";
import { campusFilter, canEdit, requireUser } from "@/lib/auth";
import { scopedRecords } from "@/lib/data";
import { db } from "@/lib/db";
import { STATUS, fmt, toneOf } from "@/lib/accr";
import Flash from "@/components/Flash";
import Icon from "@/components/Icons";
import Plate from "@/components/Plate";

// UC-03 Manage programme registry (search & filter)
export default async function Programmes({ searchParams }: { searchParams: Promise<Record<string, string>> }) {
  const sp = await searchParams;
  const u = await requireUser();
  const all = await scopedRecords(u);
  const councils = await db.council.findMany({ orderBy: { code: "asc" } });
  // Programmes without any council record are listed too, so a new programme cannot get lost (SC-03).
  const bare = await db.programme.findMany({ where: { ...campusFilter(u), records: { none: {} } }, orderBy: { code: "asc" } });
  const campuses = [...new Set([...all.map((r) => r.programme.campus), ...bare.map((p) => p.campus)])];
  const q = (sp.q ?? "").toLowerCase();
  const rows = all.filter((r) =>
    (!sp.campus || r.programme.campus === sp.campus) && (!sp.council || r.council.code === sp.council) &&
    (!sp.status || r.eff === sp.status) && (!q || `${r.programme.code} ${r.programme.title} ${r.programme.department}`.toLowerCase().includes(q)));
  const bareRows = bare.filter((p) => (!sp.campus || p.campus === sp.campus) && !sp.council && (!sp.status || sp.status === "NONE") && (!q || `${p.code} ${p.title} ${p.department}`.toLowerCase().includes(q)));
  return (
    <>
      <Plate title="Programme registry" note={<>{rows.length} of {all.length} programme–council records{bare.length > 0 && `, and ${bare.length} programme(s) without a record`}</>} action={canEdit(u.role) && <Link href="/programmes/new" className="btn-plate btn-ice">Add programme</Link>} />
      <div className="page-in pt-7"><Flash sp={sp} />
      <form className="card grid grid-cols-2 lg:grid-cols-5 gap-3 mb-4 items-end">
        <label className="block col-span-2"><span className="label">Search</span><input name="q" defaultValue={sp.q} className="input" placeholder="Code, title or department" /></label>
        <label className="block"><span className="label">Campus</span><select name="campus" defaultValue={sp.campus} className="input"><option value="">All</option>{campuses.map((c) => <option key={c}>{c}</option>)}</select></label>
        <label className="block"><span className="label">Council</span><select name="council" defaultValue={sp.council} className="input"><option value="">All</option>{councils.map((c) => <option key={c.id}>{c.code}</option>)}</select></label>
        <div className="flex gap-2 items-end"><label className="block flex-1"><span className="label">Status</span><select name="status" defaultValue={sp.status} className="input"><option value="">All</option><option value="NONE">No record yet</option>{Object.entries(STATUS).map(([k, v]) => <option key={k} value={k}>{v.label}</option>)}</select></label><button className="btn h-[40px]">Filter</button></div>
      </form>
      <div className="card !p-0 overflow-x-auto min-w-0">
        <table className="tbl"><thead><tr><th>Programme</th><th>Campus</th><th>Council</th><th>Status</th><th>Level / category</th><th>Batches</th><th>Valid to</th><th>Open obs.</th></tr></thead>
          <tbody>{rows.map((r) => (
            <tr key={r.id}>
              <td><div className="flex items-center gap-3.5"><span className="tile"><Icon name={r.council.code} /></span><div><Link href={`/programmes/${r.programmeId}`} className="link">{r.programme.code}</Link><div className="text-[14px] text-mute">{r.programme.title}</div></div></div></td>
              <td>{r.programme.campus}</td><td>{r.council.code}</td>
              <td><span className={`pill ${STATUS[r.eff].cls}`}>{STATUS[r.eff].label}</span></td>
              <td>{r.rating ?? "—"}</td><td>{r.batches ?? "—"}</td><td className="whitespace-nowrap">{fmt(r.validTo)}{(r.status === "ACCREDITED" || r.status === "CONDITIONAL") && r.days !== null && <div className={`text-[14px] font-semibold tone-${toneOf(r.eff, r.days)}`}>{r.days < 0 ? `lapsed ${-r.days} days ago` : `${r.days} days left`}</div>}</td>
              <td>{r.capVisible ? r.observations.filter((o) => o.status !== "VERIFIED").length : "—"}</td></tr>))}
            {bareRows.map((p) => (
              <tr key={`p${p.id}`}><td><Link href={`/programmes/${p.id}`} className="link">{p.code}</Link><div className="text-[14px] text-mute">{p.title}</div></td>
                <td>{p.campus}</td><td>—</td><td><span className="pill pill-n">No record yet</span></td><td>—</td><td>—</td><td>—</td><td>—</td></tr>))}
            {rows.length + bareRows.length === 0 && <tr><td colSpan={8} className="text-mute !py-10 text-center">No records match these filters.</td></tr>}
          </tbody></table>
      </div></div>
    </>
  );
}
