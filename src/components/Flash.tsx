export default function Flash({ sp }: { sp: { ok?: string; error?: string; denied?: string } }) {
  const bad = sp.error ?? (sp.denied ? "Your role does not have access to that page." : "");
  if (bad) return <div role="alert" className="mb-5 bg-(--bad-bg) border-l-4 border-(--late) px-4 py-3 text-(--bad-ink) font-medium">{bad}</div>;
  if (sp.ok) return <div role="status" className="mb-5 bg-(--ok-bg) border-l-4 border-(--good) px-4 py-3 text-(--ok-ink) font-medium">{sp.ok}</div>;
  return null;
}
