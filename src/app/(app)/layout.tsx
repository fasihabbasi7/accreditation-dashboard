import Shell from "@/components/Shell";
import { requireUser } from "@/lib/auth";
import { alertSummary } from "@/lib/data";
export const dynamic = "force-dynamic";
export default async function AppLayout({ children }: { children: React.ReactNode }) {
  const u = await requireUser();
  const a = await alertSummary(u);
  return <Shell user={u} alertCount={a.count}>{children}</Shell>;
}
