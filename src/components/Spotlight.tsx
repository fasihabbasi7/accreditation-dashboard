import Link from "next/link";
import Icon from "./Icons";

/** The accreditation that ends first, under a beam of light. */
export function NextCard({ next }: { next?: { days: number; title: string; campus: string; href: string } }) {
  const body = <><i className="beam" aria-hidden="true" /><span className="spot-icon" aria-hidden="true"><Icon name="clock" size={21} /></span><h2>Next to lapse</h2>
    <p className="spot-foot"><b>{next ? (next.days === 0 ? "Today" : `${next.days} ${next.days === 1 ? "day" : "days"}`) : "None"}</b><span>{next ? `${next.title}, ${next.campus}` : "No dated accreditation yet"}</span></p></>;
  return next ? <Link href={next.href} className="spot spot-next">{body}</Link> : <div className="spot spot-next">{body}</div>;
}

/** Coverage (BR-04) on fluted amber glass. */
export function CoverageCard({ pct, held, total }: { pct: number; held: number; total: number }) {
  return (
    <section className="spot flute kpi">
      <Arches />
      <h2>Accreditation coverage</h2>
      <p className="spot-foot"><b>{pct}%</b>{" "}<span>{held} of {total} programme–council records</span></p>
    </section>
  );
}
export function Arches() {
  return <svg aria-hidden="true" className="arches" viewBox="0 0 300 252">{[128, 106, 84, 62, 40].map((r, i) => <path key={r} d={`M${150 - r} 260V150a${r} ${r} 0 0 1 ${2 * r} 0V260`} strokeOpacity={0.16 + i * 0.1} strokeWidth={2 + i * 0.4} />)}</svg>;
}

/** How many accreditations end in each quarter. The busiest one is lit. */
export function Quarters({ data }: { data: { key: string; year: number; codes: string[] }[] }) {
  const max = Math.max(...data.map((d) => d.codes.length)), peak = max ? data.findIndex((d) => d.codes.length === max) : -1;
  return (
    <section className="spot spot-wide">
      <div className="spot-row"><h2>Accreditations ending, by quarter</h2>{peak >= 0 && <span className="spot-flag">Busiest: {data[peak].key} {data[peak].year}</span>}</div>
      <ul className="quarters">{data.map((d, i) => (
        <li key={i} className={i === peak ? "is-peak" : d.codes.length ? "" : "is-none"} tabIndex={d.codes.length ? 0 : undefined} aria-label={`${d.key} ${d.year}: ${d.codes.length}${d.codes.length ? `, ${d.codes.join(", ")}` : ""}`}>
          <span className="quarter-n">{d.codes.length || ""}</span><i style={{ height: `${d.codes.length ? Math.max(12, (d.codes.length / max) * 100) : 4}%` }} />
          <span className="quarter-tip" aria-hidden="true">{d.codes.join(", ")}</span></li>))}</ul>
      <ul className="quarter-names" aria-hidden="true">{data.map((d, i) => <li key={i}>{d.key}{(i === 0 || d.key === "Q1") && ` ${String(d.year).slice(2)}`}</li>)}</ul>
    </section>
  );
}
