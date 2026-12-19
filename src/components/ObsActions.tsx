import { updateObservation } from "@/app/actions";
const BTN: Record<string, { to: string; label: string; roles: string[] }[]> = {
  OPEN: [{ to: "IN_PROGRESS", label: "Start", roles: ["QA_DIRECTOR", "CAMPUS_QEC", "HOD"] }],
  IN_PROGRESS: [{ to: "SUBMITTED", label: "Submit evidence", roles: ["QA_DIRECTOR", "CAMPUS_QEC", "HOD"] }],
  SUBMITTED: [{ to: "VERIFIED", label: "Verify", roles: ["QA_DIRECTOR"] }, { to: "IN_PROGRESS", label: "Return", roles: ["QA_DIRECTOR"] }],
  VERIFIED: [],
};
export default function ObsActions({ o, role, returnTo }: { o: { id: number; status: string }; role: string; returnTo: string }) {
  const btns = BTN[o.status].filter((b) => b.roles.includes(role));
  if (!btns.length) return null;
  return (
    <div className="flex flex-wrap gap-1.5 mt-2">{btns.map((b) => (
      <form key={b.to} action={updateObservation}><input type="hidden" name="id" value={o.id} /><input type="hidden" name="status" value={b.to} /><input type="hidden" name="returnTo" value={returnTo} />
        <button className="btn-ghost !py-1 !px-2.5 !text-[13px]">{b.label}</button></form>))}</div>
  );
}
