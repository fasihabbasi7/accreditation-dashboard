import { OBS_STATUS } from "@/lib/accr";
const STEPS = ["OPEN", "IN_PROGRESS", "SUBMITTED", "VERIFIED"];
/** Status of a corrective action with its place in the four-step workflow. */
export default function Stage({ status }: { status: string }) {
  const at = STEPS.indexOf(status);
  return <><span className={`pill ${OBS_STATUS[status].cls}`}>{OBS_STATUS[status].label}</span><div className="stage" aria-hidden="true">{STEPS.map((s, i) => <i key={s} className={i <= at ? "on" : ""} />)}</div></>;
}
