"use client";
import Link from "next/link";
import { useEffect, useMemo, useRef, useState } from "react";
import Icon from "./Icons";
import { toneOf } from "@/lib/accr";

export type Item = { id: number; pid: number; code: string; title: string; council: string; lane: string; status: string; label: string; days: number | null; validTo: string; counts: boolean };
const SPAN = 730, PAST = 50, DRAWN = 40;
const DAY = 86400000;
const short = (code: string) => code.replace(/-[A-Z]+$/, "");
const holds = (i: Item, at: number) => (i.status === "ACCREDITED" || i.status === "CONDITIONAL") && i.days !== null && i.days >= at;

/** All programmes on one time line. Moving the line ahead shows what lapses if nothing is renewed. */
export default function Horizon({ items, today, children }: { items: Item[]; today: number; children?: React.ReactNode }) {
  const [at, setAt] = useState(0), [playing, setPlaying] = useState(false), [w, setW] = useState(1000);
  const sea = useRef<HTMLDivElement>(null), drag = useRef(false);
  useEffect(() => { const o = new ResizeObserver(([e]) => setW(e.contentRect.width)); o.observe(sea.current!); return () => o.disconnect(); }, []);
  useEffect(() => {
    if (!playing) return;
    let f = 0, last = performance.now();
    const step = (now: number) => { const d = now - last; last = now; setAt((a) => { const n = Math.min(SPAN, a + (d / 9000) * SPAN); if (n >= SPAN) setPlaying(false); return n; }); f = requestAnimationFrame(step); };
    f = requestAnimationFrame(step); return () => cancelAnimationFrame(f);
  }, [playing]);

  const small = w < 560, chip = small ? 78 : 186, row = small ? 36 : 52, dock = chip + 14, sail = Math.max(110, w - dock - chip - 8);
  const chipText = (ok: boolean, left: number) => (ok ? (small ? `${left}d` : `${left} days`) : small ? "" : "lapsed");
  const x = (d: number) => ((Math.max(-PAST, Math.min(SPAN, d)) + PAST) / (SPAN + PAST)) * sail;
  const lanes = useMemo(() => {
    const dated = items.filter((i) => i.days !== null && (i.status === "ACCREDITED" || i.status === "CONDITIONAL")).sort((a, b) => a.days! - b.days!).slice(0, DRAWN);
    const names = [...new Set(items.map((i) => i.lane))], n = (l: string) => items.filter((i) => i.lane === l).length;
    return names.sort((a, b) => n(b) - n(a)).map((name) => {
      const rows: number[] = [];
      const placed = dated.filter((i) => i.lane === name).map((i) => { const px = x(i.days!); let r = rows.findIndex((end) => px - end >= chip + 6); if (r < 0) r = rows.push(0) - 1; rows[r] = px; return { i, px, r }; });
      const waiting = items.filter((i) => i.lane === name && !(i.status === "ACCREDITED" || i.status === "CONDITIONAL"));
      return { name, all: items.filter((i) => i.lane === name && i.counts), placed, waiting, h: Math.max(1, rows.length, Math.min(3, waiting.length)) * row + 12 };
    });
  }, [items, w]); // eslint-disable-line react-hooks/exhaustive-deps

  const days = Math.round(at), counted = items.filter((i) => i.counts), held = counted.filter((i) => holds(i, days)).length;
  const date = (d: number) => new Date(today + d * DAY).toLocaleDateString("en-GB", { day: "numeric", month: "long", year: "numeric", timeZone: "UTC" });
  const lapsing = items.filter((i) => holds(i, 0) && !holds(i, days)).sort((a, b) => a.days! - b.days!);
  const next = items.filter((i) => holds(i, days)).sort((a, b) => a.days! - b.days!)[0];
  const ticks = useMemo(() => { const t: { d: number; text: string }[] = [], b = new Date(today); for (let m = 1; m <= 24; m++) { const q = new Date(Date.UTC(b.getUTCFullYear(), b.getUTCMonth() + m, 1)); if (q.getUTCMonth() % (w < 560 ? 12 : 3) === 0) t.push({ d: (q.getTime() - today) / DAY, text: q.toLocaleDateString("en-GB", { month: "short", year: "2-digit", timeZone: "UTC" }) }); } return t; }, [today, w]);
  const move = (e: React.PointerEvent) => { const b = sea.current!.getBoundingClientRect(); setPlaying(false); setAt(Math.max(0, Math.min(SPAN, ((e.clientX - b.left - 7) / sail) * (SPAN + PAST) - PAST))); };

  return (
    <section className="horizon">
      <div className="horizon-top"><h2>Two-year timeline</h2><div className="stats">{children}</div>
        <button type="button" className="play" onClick={() => { if (at >= SPAN) setAt(0); setPlaying((p) => !p); }}><svg aria-hidden="true" viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round"><path d={playing ? "M9 6v12M15 6v12" : "M8 5.500v13l10.500-6.500z"} /></svg>{playing ? "Pause" : at >= SPAN ? "Play again" : "Play ahead"}</button></div>
      <div className="horizon-head">
        <p className="horizon-line" aria-live={playing ? "off" : "polite"}>
          {days === 0 ? <>{held} of {counted.length} records hold valid accreditation today.</> : <>By {date(days)}, {held} of {counted.length} would still be valid.</>}
        </p>
        <p className="horizon-note">
          {days === 0 ? (next ? <>Next to lapse is {next.code}, in {next.days} {next.days === 1 ? "day" : "days"}. Each label starts at its expiry date. Drag the gold line to look ahead.</> : "No dated accreditation to show yet.")
            : lapsing.length ? <>Without renewal, {lapsing.slice(0, 5).map((i) => i.code).join(", ")}{lapsing.length > 5 ? ` and ${lapsing.length - 5} more` : ""} will have lapsed.</> : "Nothing lapses before this date."}
        </p>
      </div>
      <div className="horizon-body">
        <div className="lane-names" aria-hidden="true">
          {lanes.map((l) => <div key={l.name} style={{ height: l.h }}><b>{l.name}</b><span>{l.all.filter((i) => holds(i, days)).length} of {l.all.length} valid</span></div>)}
        </div>
        <div className="sea" ref={sea}
          onPointerDown={(e) => { if ((e.target as Element).closest("a")) return; drag.current = true; e.currentTarget.setPointerCapture(e.pointerId); move(e); }}
          onPointerMove={(e) => drag.current && move(e)} onPointerUp={() => (drag.current = false)} onPointerCancel={() => (drag.current = false)}>
          <div className="passed" style={{ width: 7 + x(days) }} />
          {ticks.map((t) => <i key={t.d} className="tick" style={{ left: 7 + x(t.d) }}>{Math.abs(x(t.d) - x(days)) > (days ? 74 : 50) && <span>{t.text}</span>}</i>)}
          {lanes.map((l) => (
            <ul key={l.name} className="lane" style={{ height: l.h }} aria-label={l.name}>
              {l.placed.map(({ i, px, r }) => { const ok = holds(i, days), left = i.days! - days; return (
                <li key={i.id} style={{ left: px, top: 8 + r * row }}>
                  <Link href={`/programmes/${i.pid}`} className={`chip tone-${toneOf(ok ? i.status : "EXPIRED", left)} ${ok ? "" : "is-lapsed"}`} style={{ width: chip }} aria-label={`${short(i.code)} ${chipText(ok, left)} ${i.title}, ${i.council}, ${i.lane}, ${i.days! < 0 ? "expired" : "valid to"} ${i.validTo}`}>
                    {!small && <span className="chip-icon"><Icon name={i.council} size={19} /></span>}<b>{short(i.code)}</b>{" "}<span className="chip-days">{chipText(ok, left)}</span>
                    <span className="tip"><b>{i.code}</b>{i.title}<br />{i.council}, {i.days! < 0 ? "expired" : "valid to"} {i.validTo}</span>
                  </Link></li>); })}
              {l.waiting.slice(0, 3).map((i, n) => (
                <li key={i.id} style={{ left: w - dock + 12, top: 8 + n * row }}>
                  <Link href={`/programmes/${i.pid}`} className="chip tone-none" style={{ width: chip }} aria-label={`${short(i.code)} ${i.title}, ${i.council}, ${i.lane}, ${i.label}`}>{!small && <span className="chip-icon"><Icon name={i.council} size={19} /></span>}<b>{short(i.code)}</b>
                    <span className="tip tip-left"><b>{i.code}</b>{i.title}<br />{i.council}, {i.label.toLowerCase()}</span></Link></li>))}
            </ul>))}
          <div className="dock" style={{ width: dock }}><span>{small ? "No date" : "No date yet"}</span></div>
          <div className="needle" style={{ left: 7 + x(days) }}><span>{days === 0 ? "Today" : date(days).replace(/ (\w{3})\w* /, " $1 ")}</span></div>
        </div>
      </div>
      <div className="horizon-foot">
        <label className="scrub"><span>Look ahead</span><input type="range" min={0} max={SPAN} step={1} value={days} aria-valuetext={date(days)} onChange={(e) => { setPlaying(false); setAt(Number(e.target.value)); }} /></label>
        {days > 0 && !playing && <button type="button" className="btn-plate" onClick={() => setAt(0)}>Back to today</button>}
        <ul className="key"><li className="tone-good">Over 6 months</li><li className="tone-soon">3 to 6 months</li><li className="tone-late">Under 3 months</li><li className="tone-late is-lapsed">Lapsed</li></ul>
      </div>
    </section>
  );
}
