import type { Tone } from "@/lib/accr";
/** Days left on an accreditation, as a number inside a ring that empties as time passes. */
export default function Countdown({ days, left, tone }: { days: number | null; left: number; tone: Tone }) {
  return (
    <div className={`countdown tone-${tone}`}>
      <svg aria-hidden="true" viewBox="0 0 120 120"><circle cx="60" cy="60" r="53" className="countdown-track" />{left > 0 && <circle cx="60" cy="60" r="53" pathLength="100" strokeDasharray={`${Math.round(left * 100)} 100`} transform="rotate(-90 60 60)" className="countdown-left" />}</svg>
      <p>{days === null ? <span>No expiry date yet</span> : <><b>{Math.abs(days)}</b><span>{Math.abs(days) === 1 ? "day" : "days"} {days < 0 ? "since it lapsed" : "left"}</span></>}</p>
    </div>
  );
}
