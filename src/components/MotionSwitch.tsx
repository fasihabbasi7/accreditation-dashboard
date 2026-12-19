"use client";
import { useEffect, useState } from "react";
import { MOTION_EVENT, MOTION_KEY, motionOff } from "./Ambient";
/** Stops or starts the moving background. The choice is remembered in this browser. */
export default function MotionSwitch() {
  const [off, setOff] = useState(false);
  useEffect(() => setOff(motionOff()), []);
  const flip = () => { try { localStorage.setItem(MOTION_KEY, off ? "on" : "off"); } catch {} setOff(!off); dispatchEvent(new Event(MOTION_EVENT)); };
  return <button type="button" className="link cursor-pointer" onClick={flip}>{off ? "Play background animation" : "Pause background animation"}</button>;
}
