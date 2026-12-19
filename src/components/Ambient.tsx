"use client";
import { useEffect, useRef } from "react";

const SWEEP = 26, MID = 234, SWING = 27; // seconds for one sweep and back, middle direction and swing in degrees
export const MOTION_KEY = "background-motion", MOTION_EVENT = "background-motion";
export const motionOff = () => { try { return localStorage.getItem(MOTION_KEY) === "off"; } catch { return false; } };

/** A beam of light that slowly sweeps behind the page, and dust that glows where the beam falls. Decoration only. */
export default function Ambient() {
  const box = useRef<HTMLDivElement>(null), beam = useRef<HTMLElement>(null), cool = useRef<HTMLElement>(null), dust = useRef<HTMLCanvasElement>(null);
  useEffect(() => {
    const c = dust.current!, g = c.getContext("2d")!, calm = matchMedia("(prefers-reduced-motion: reduce)");
    let w = 1, h = 1, f = 0, last = 0, seed = 7;
    const rnd = () => ((seed = (seed * 16807) % 2147483647) / 2147483647);
    const motes = Array.from({ length: 130 }, () => ({ x: rnd(), y: rnd(), r: 0.5 + rnd() * 1.3, v: 0.004 + rnd() * 0.009, p: rnd() * 6.28 }));
    const draw = (t: number) => {
      const a = MID + SWING * Math.sin((t / SWEEP) * 2 * Math.PI);
      beam.current!.style.transform = `rotate(${a}deg)`; cool.current!.style.transform = `translate(${Math.sin(t / 7) * 14}%, ${Math.cos(t / 9) * 12}%)`;
      g.clearRect(0, 0, w, h);
      const n = Math.min(motes.length, Math.round((w * h) / 9000));
      for (let i = 0; i < n; i++) {
        const m = motes[i], x = ((m.x + Math.sin(t / 11 + m.p) * 0.018 + 1) % 1) * w, y = (((m.y - t * m.v) % 1) + 1) % 1 * h;
        const off = (Math.atan2(x - w * 0.97, y + 120) * -180) / Math.PI + 180 - a; // angle between this speck and the beam
        const lit = Math.exp(-((off / 10) ** 2));
        g.globalAlpha = 0.07 + lit * (0.5 + 0.35 * Math.sin(t * 1.3 + m.p)); g.fillStyle = lit > 0.25 ? "#FFE2A0" : "#B9C9E6";
        g.beginPath(); g.arc(x, y, m.r * (1 + lit * 0.5), 0, 6.283); g.fill();
      }
    };
    const still = () => calm.matches || motionOff();
    const loop = (now: number) => { f = requestAnimationFrame(loop); if (now - last < 32) return; last = now; draw(now / 1000); }; // 30 pictures a second are enough
    const start = () => { cancelAnimationFrame(f); if (still()) draw(0); else f = requestAnimationFrame(loop); };
    const size = new ResizeObserver(([e]) => { w = c.width = Math.max(1, Math.round(e.contentRect.width)); h = c.height = Math.max(1, Math.round(e.contentRect.height)); draw(still() ? 0 : performance.now() / 1000); });
    size.observe(box.current!); start(); addEventListener(MOTION_EVENT, start); calm.addEventListener("change", start);
    return () => { cancelAnimationFrame(f); size.disconnect(); removeEventListener(MOTION_EVENT, start); calm.removeEventListener("change", start); };
  }, []);
  return <div className="ambient" aria-hidden="true" ref={box}><i className="amb-cool" ref={cool} /><i className="amb-beam" ref={beam} /><canvas ref={dust} /></div>;
}
