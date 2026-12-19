"use client";
import { useState } from "react";
// P-04: browsers show date pickers in their own format, so the chosen date is repeated as DD Mon YYYY.
export default function DateField({ label, name, value = "" }: { label: string; name: string; value?: string }) {
  const [v, setV] = useState(value);
  const text = v ? new Date(`${v}T00:00:00Z`).toLocaleDateString("en-GB", { day: "2-digit", month: "short", year: "numeric", timeZone: "UTC" }) : "";
  return (
    <label className="block"><span className="label">{label}</span>
      <input type="date" name={name} defaultValue={value} onChange={(e) => setV(e.target.value)} className="input" />
      <span className="block text-[11px] text-mute mt-0.5 min-h-[16px]">{text}</span></label>
  );
}
