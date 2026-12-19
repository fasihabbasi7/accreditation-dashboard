import { addProgramme } from "@/app/actions";
import { requireUser } from "@/lib/auth";
import Flash from "@/components/Flash";
import Plate from "@/components/Plate";
export default async function NewProgramme({ searchParams }: { searchParams: Promise<Record<string, string>> }) {
  const sp = await searchParams;
  const u = await requireUser(["QA_DIRECTOR", "CAMPUS_QEC"]);
  return (
    <>
      <Plate title="Add programme" note="Fields marked * are required." />
      <div className="page-in pt-7"><Flash sp={sp} />
      <form action={addProgramme} className="card grid grid-cols-1 lg:grid-cols-2 gap-4 max-w-[760px]">
        <label className="block"><span className="label">Programme code *</span><input name="code" className="input" placeholder="e.g. BSDS-ISB" /></label>
        <label className="block"><span className="label">Title *</span><input name="title" className="input" placeholder="BS Data Science" /></label>
        <label className="block"><span className="label">Level</span><select name="level" className="input">{["BS", "BE", "MS", "PhD", "MBBS", "BDS"].map((l) => <option key={l}>{l}</option>)}</select></label>
        <label className="block"><span className="label">Start year *</span><input name="startYear" type="number" className="input" defaultValue={new Date().getFullYear()} /></label>
        <label className="block"><span className="label">Department *</span><input name="department" className="input" /></label>
        <label className="block"><span className="label">Faculty</span><input name="faculty" className="input" /></label>
        <label className="block"><span className="label">Campus *</span>{u.role === "CAMPUS_QEC"
          ? <input name="campus" className="input bg-soft" value={u.campus!} readOnly />
          : <select name="campus" className="input">{["Islamabad", "Karachi", "Lahore", "BUHS Karachi"].map((c) => <option key={c}>{c}</option>)}</select>}</label>
        <div className="lg:col-span-2 flex gap-2"><button className="btn">Save programme</button><a href="/programmes" className="btn-ghost">Cancel</a></div>
      </form></div>
    </>
  );
}
