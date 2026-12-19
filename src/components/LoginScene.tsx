"use client";
import { useEffect, useRef, useState } from "react";
import Ambient from "./Ambient";
import Icon from "./Icons";
import { Arches } from "./Spotlight";

// Example programmes for the picture on the sign-in page: name, council, row, days left.
const ROWS = ["Islamabad", "Karachi", "Health Sciences", "Lahore"];
const ITEMS: [string, string, number, number][] = [["BEE", "PEC", 0, 75], ["BSCS", "NCEAC", 0, 222], ["LLB", "PBC", 0, 368], ["BBA", "NBEAC", 0, 530], ["BSCS", "NCEAC", 1, 150], ["BSIT", "NCEAC", 1, 300], ["BBA", "NBEAC", 1, 460], ["BDS", "PMDC", 2, 110], ["BSN", "PNC", 2, 262], ["MBBS", "PMDC", 2, 420], ["BSCS", "NCEAC", 3, 188], ["BSIT", "NCEAC", 3, 340], ["BBA", "NBEAC", 3, 500]];
const SPAN = 660, W = 1440, LEFT = 236, H = 132;
const tone = (left: number) => (left < 0 ? "lapsed" : left <= 90 ? "late" : left <= 180 ? "soon" : "good");

/** A tilted, moving view of the dashboard's timeline. Decorative, so it is hidden from screen readers. */
export default function LoginScene() {
  const [at, setAt] = useState(0), scene = useRef<HTMLDivElement>(null);
  useEffect(() => {
    if (matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    let f = 0; const t0 = performance.now();
    // 1 s still, 14 s ahead, 2 s hold, 2 s back to today
    const step = (now: number) => { const t = ((now - t0) / 1000) % 19, b = Math.max(0, (t - 17) / 2); setAt((t < 1 ? 0 : t < 15 ? (t - 1) / 14 : t < 17 ? 1 : 1 - b * b * (3 - 2 * b)) * 545); f = requestAnimationFrame(step); };
    f = requestAnimationFrame(step); return () => cancelAnimationFrame(f);
  }, []);
  const x = (d: number) => LEFT + (d / SPAN) * (W - LEFT);
  const valid = ITEMS.filter((i) => i[3] >= at).length, next = ITEMS.filter((i) => i[3] >= at).sort((a, b) => a[3] - b[3])[0];
  const months = Math.round(at / 30.4), when = months < 1 ? "Today" : `In ${months} ${months === 1 ? "month" : "months"}`;
  const tilt = (e: React.PointerEvent) => { const b = e.currentTarget.getBoundingClientRect(), s = e.currentTarget as HTMLElement; s.style.setProperty("--mx", String((e.clientX - b.left) / b.width - 0.5)); s.style.setProperty("--my", String((e.clientY - b.top) / b.height - 0.5)); };
  return (
    <div className="scene" aria-hidden="true" onPointerMove={tilt} ref={scene}>
      <i className="beam beam-scene" /><Ambient />
      <div className="scene-board" style={{ width: W, height: H * ROWS.length }}>
        {Array.from({ length: 10 }, (_, i) => <i key={i} style={{ left: x((i * SPAN) / 10) }} />)}
        {ROWS.map((r, n) => <div key={r} className="scene-row" style={{ top: n * H, height: H }}>{r}</div>)}
        <div className="scene-past" style={{ left: LEFT, width: x(at) - LEFT }} />
        {ITEMS.map(([name, council, row, days], n) => { const left = Math.ceil(days - at), t = tone(left); return (
          <div key={n} className={`pass is-${t}`} style={{ left: x(days), top: row * H + 17 }}>
            <span className="pass-tile"><Icon name={council} size={25} /></span>
            <span className="pass-name"><b>{name}</b>{council}</span>
            <span className="pass-days">{left < 0 ? "Lapsed" : <><b>{left}</b>days</>}</span>
            <span className="pass-bar"><i style={{ width: `${Math.max(0, Math.min(100, (left / 365) * 100))}%` }} /></span>
          </div>); })}
        <div className="scene-line" style={{ left: x(at) }}><span>{when}</span></div>
      </div>
      <div className="float float-gauge flute"><Arches />
        <p><b>{valid}</b><span>of {ITEMS.length} programmes<br />still accredited</span></p>
      </div>
      {next && <div className={`float float-next is-${tone(next[3] - at)}`}>
        <span className="pass-tile"><Icon name="clock" size={25} /></span>
        <p><span>Next to lapse</span><b>{next[0]}, {ROWS[next[2]]}</b></p><em>{Math.ceil(next[3] - at)}<small>days</small></em>
      </div>}
      <p className="scene-note">Example data</p>
    </div>
  );
}
