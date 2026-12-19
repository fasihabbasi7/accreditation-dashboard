"use client";
import { Bar, BarChart, CartesianGrid, Cell, LabelList, ResponsiveContainer, Tooltip, XAxis, YAxis } from "recharts";
const tick = { fontSize: 13, fill: "var(--label)" }, tip = { contentStyle: { borderRadius: 14, border: "1px solid var(--edge)", background: "var(--sheet)", color: "var(--color-ink)", fontSize: 14 }, itemStyle: { color: "var(--color-ink)" }, cursor: { fill: "var(--hover)" } };
export function CouncilChart({ data }: { data: { council: string; Accredited: number; Other: number }[] }) {
  return (
    <>
      <div className="flex gap-5 text-[13px] mb-2"><span className="flex items-center gap-2"><i className="w-3 h-3 bg-(--c-good)" />Accredited</span><span className="flex items-center gap-2"><i className="w-3 h-3 bg-(--c-rest)" />Not yet or at risk</span></div>
      <ResponsiveContainer width="100%" height={230}>
        <BarChart data={data} margin={{ top: 4, right: 4, left: -28, bottom: 0 }}>
          <CartesianGrid stroke="var(--hair)" vertical={false} />
          <XAxis dataKey="council" tick={tick} tickLine={false} axisLine={{ stroke: "var(--edge)" }} interval={0} /><YAxis allowDecimals={false} tick={tick} tickLine={false} axisLine={false} />
          <Tooltip {...tip} />
          <Bar dataKey="Accredited" stackId="a" fill="var(--c-good)" stroke="var(--sheet)" strokeWidth={2} maxBarSize={30} isAnimationActive={false} />
          <Bar dataKey="Other" name="Not yet or at risk" stackId="a" fill="var(--c-rest)" stroke="var(--sheet)" strokeWidth={2} maxBarSize={30} radius={[4, 4, 0, 0]} isAnimationActive={false} />
        </BarChart>
      </ResponsiveContainer>
    </>
  );
}
const TONE: Record<string, string> = { Accredited: "var(--c-good)", Conditional: "var(--c-soon)", "In Process": "var(--c-run)", "Zero Visit Done": "var(--c-zero)", "Not Applied": "var(--c-none)", Expired: "var(--c-late)" };
export function StatusChart({ data }: { data: { name: string; value: number }[] }) {
  return (
    <ResponsiveContainer width="100%" height={258}>
      <BarChart data={data} layout="vertical" margin={{ top: 0, right: 34, left: 24, bottom: 0 }}>
        <XAxis type="number" hide /><YAxis type="category" dataKey="name" width={96} tick={tick} tickLine={false} axisLine={false} interval={0} />
        <Tooltip {...tip} />
        <Bar dataKey="value" name="Records" maxBarSize={18} radius={[0, 4, 4, 0]} isAnimationActive={false}>
          {data.map((d) => <Cell key={d.name} fill={TONE[d.name] ?? "#888"} />)}<LabelList dataKey="value" position="right" style={{ fill: "var(--color-ink)", fontSize: 14, fontWeight: 600 }} />
        </Bar>
      </BarChart>
    </ResponsiveContainer>
  );
}
