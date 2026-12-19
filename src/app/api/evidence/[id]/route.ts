import { readFile } from "fs/promises";
import path from "path";
import { currentUser, inCapScope } from "@/lib/auth";
import { db } from "@/lib/db";
// UC-11 Private download: the file is only sent to a signed-in user who may see the programme's evidence.
export async function GET(_: Request, { params }: { params: Promise<{ id: string }> }) {
  const u = await currentUser();
  if (!u) return new Response("Unauthorized", { status: 401 });
  const id = Number((await params).id);
  const e = Number.isInteger(id) ? await db.evidence.findUnique({ where: { id }, include: { record: { include: { programme: true } } } }) : null;
  if (!e || !inCapScope(u, e.record.programme)) return new Response("Not found", { status: 404 });
  const file = await readFile(path.join(process.cwd(), "uploads", e.storedName)).catch(() => null);
  if (!file) return new Response("Not found", { status: 404 });
  return new Response(new Uint8Array(file), { headers: { "Content-Type": e.mime, "X-Content-Type-Options": "nosniff",
    "Content-Disposition": `attachment; filename*=UTF-8''${encodeURIComponent(e.fileName)}` } });
}
