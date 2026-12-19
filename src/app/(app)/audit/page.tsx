import Plate from "@/components/Plate";
import { requireUser } from "@/lib/auth";
import { db } from "@/lib/db";
export default async function Audit() {
  await requireUser(["QA_DIRECTOR"]);
  const logs = await db.auditLog.findMany({ include: { user: true }, orderBy: { at: "desc" }, take: 100 });
  return (<><Plate title="Audit log" note="The latest 100 sign-ins, changes and uploads." /><div className="page-in pt-7"><div className="card !p-0 overflow-x-auto min-w-0"><table className="tbl"><thead><tr><th>Time</th><th>User</th><th>Action</th><th>Entity</th></tr></thead><tbody>
    {logs.map((l) => <tr key={l.id}><td>{l.at.toLocaleString("en-GB")}</td><td>{l.user.name}</td><td>{l.action}</td><td>{l.entity}</td></tr>)}
    {logs.length === 0 && <tr><td colSpan={4} className="text-mute">No activity yet</td></tr>}</tbody></table></div></div></>);
}
