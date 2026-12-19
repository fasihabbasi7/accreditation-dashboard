"use client";
import { useState } from "react";
import { uploadEvidence } from "@/app/actions";
export default function EvidenceForm({ recordId, programmeId, criteria, actions }: { recordId: number; programmeId: number; criteria: string[]; actions: { id: number; label: string }[] }) {
  const [big, setBig] = useState(false);
  return (
    <form action={uploadEvidence} className="grid grid-cols-1 sm:grid-cols-2 gap-2 form-box"
      onSubmit={(e) => { const f = (e.currentTarget.elements.namedItem("file") as HTMLInputElement).files?.[0]; const tooBig = !!f && f.size > 5.5 * 1048576; setBig(tooBig); if (tooBig) e.preventDefault(); }}>
      <input type="hidden" name="recordId" value={recordId} /><input type="hidden" name="programmeId" value={programmeId} />
      <label className="block"><span className="label">Criterion *</span><select name="criterion" className="input">{criteria.map((c) => <option key={c}>{c}</option>)}</select></label>
      <label className="block"><span className="label">Supports corrective action</span><select name="observationId" className="input"><option value="">None</option>{actions.map((a) => <option key={a.id} value={a.id}>{a.label}</option>)}</select></label>
      <label className="block sm:col-span-2"><span className="label">File * (PDF, DOCX, XLSX, PNG or JPG, up to 5 MB)</span><input type="file" name="file" accept=".pdf,.docx,.xlsx,.png,.jpg,.jpeg" className="input" /></label>
      {big && <div role="alert" className="sm:col-span-2 text-[13px] text-(--late)">The file is larger than 5 MB.</div>}
      <div className="sm:col-span-2"><button className="btn">Upload evidence</button></div>
    </form>
  );
}
