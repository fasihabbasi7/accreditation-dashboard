/** One key figure in the timeline header. */
export default function Kpi({ label, value, sub, tone }: { label: string; value: number; sub: string; tone: string }) {
  return <div className={`kpi stat tone-${value ? tone : "none"}`}><span className="stat-label">{label}</span>{" "}<b>{value}</b>{" "}<span className="stat-sub">{sub}</span></div>;
}
