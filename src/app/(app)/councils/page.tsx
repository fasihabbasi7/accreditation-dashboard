import { requireUser } from "@/lib/auth";
import { db } from "@/lib/db";
import { addCouncil, toggleCouncil } from "@/app/actions";
import Flash from "@/components/Flash";
import Plate from "@/components/Plate";

// UC-09 Manage councils (configurable master data)
export default async function Councils({ searchParams }: { searchParams: Promise<Record<string, string>> }) {
  const sp = await searchParams;
  await requireUser(["QA_DIRECTOR"]);
  const councils = await db.council.findMany({ orderBy: { code: "asc" }, include: { _count: { select: { records: true } } } });
  return (
    <>
      <Plate title="Accreditation councils" note="A new council can be used at once. An inactive council leaves the coverage figure." />
      <div className="page-in pt-7"><Flash sp={sp} />
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        <div className="card !p-0 overflow-x-auto min-w-0 lg:col-span-2"><table className="tbl"><thead><tr><th>Code</th><th>Name</th><th>Type</th><th>Rating label</th><th>Records</th><th>Active</th></tr></thead><tbody>
          {councils.map((c) => <tr key={c.id}><td className="font-semibold">{c.code}</td><td>{c.name}</td><td>{c.type === "HEC_COUNCIL" ? "HEC-established" : "Statutory"}</td><td>{c.ratingLabel ?? "—"}</td><td>{c._count.records}</td>
            <td><form action={toggleCouncil}><input type="hidden" name="id" value={c.id} /><button className={`pill ${c.active ? "pill-g" : "pill-n"} cursor-pointer underline decoration-dotted underline-offset-4`}>{c.active ? "Active" : "Inactive"}</button></form></td></tr>)}
        </tbody></table></div>
        <form action={addCouncil} className="card space-y-3"><h2 className="head">Add council</h2>
          <label className="block"><span className="label">Code *</span><input name="code" className="input" placeholder="e.g. NACTE" /></label>
          <label className="block"><span className="label">Name *</span><input name="name" className="input" /></label>
          <label className="block"><span className="label">Type</span><select name="type" className="input"><option value="HEC_COUNCIL">HEC-established</option><option value="STATUTORY">Statutory</option></select></label>
          <label className="block"><span className="label">Rating label</span><input name="ratingLabel" className="input" placeholder="Level / Category (optional)" /></label>
          <button className="btn">Add council</button></form>
      </div></div>
    </>
  );
}
