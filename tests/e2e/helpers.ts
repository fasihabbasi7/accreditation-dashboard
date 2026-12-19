import { test as base, expect, type Page } from "@playwright/test";
import Database from "libsql";
import { mkdirSync } from "fs";

export const DB = process.env.TEST_DB ?? "dev.db";
export const SNAP = `${DB}.snapshot`;
export const SHOTS = process.env.SHOT_DIR ?? "test-results/evidence";
export const db = new Database(DB, { timeout: 10_000 });
const TABLES = ["User", "Council", "Programme", "AccreditationRecord", "Visit", "Observation", "Evidence", "AuditLog"];

/** Put the sample data back before every test, so tests never depend on each other. */
export function resetDb() {
  const have = new Set((db.prepare("select name from sqlite_master where type='table'").all() as { name: string }[]).map((r) => r.name));
  const t = TABLES.filter((x) => have.has(x));
  db.exec(`ATTACH '${SNAP}' AS snap`);
  db.pragma("foreign_keys = OFF");
  db.transaction(() => {
    for (const x of [...t].reverse()) db.exec(`DELETE FROM main."${x}"`);
    for (const x of t) db.exec(`INSERT INTO main."${x}" SELECT * FROM snap."${x}"`);
  })();
  db.exec("DETACH snap");
}
export const test = base.extend<{ evidence: void }>({
  evidence: [async ({ page }, use, info) => {
    resetDb(); mkdirSync(SHOTS, { recursive: true });
    await use();
    const id = info.title.split(" ")[0];
    if (page.url() !== "about:blank") await page.screenshot({ path: `${SHOTS}/${id}.png` }).catch(() => {});
  }, { auto: true }],
});
export { expect };

export const ACC = { director: "director@bu.demo", qec: "qec.isb@bu.demo", hod: "hod.cs@bu.demo", viewer: "viewer@bu.demo" };
export async function login(page: Page, who: keyof typeof ACC, pw = "demo123") {
  await page.goto("/login");
  await page.locator("[name=email]").fill(ACC[who]); await page.locator("[name=password]").fill(pw);
  await page.getByRole("button", { name: "Sign in" }).click();
  await page.waitForURL((u) => u.pathname === "/" || u.search.includes("error"));
}
export const one = <T = any>(sql: string, ...p: unknown[]) => db.prepare(sql).get(...p) as T;
export const pid = (code: string) => one<{ id: number }>("select id from Programme where code=?", code).id;
export const rid = (code: string) => one<{ id: number }>("select r.id from AccreditationRecord r join Programme p on p.id=r.programmeId where p.code=?", code).id;
export const cid = (code: string) => one<{ id: number }>("select id from Council where code=?", code).id;
export const openProg = (page: Page, code: string) => page.goto(`/programmes/${pid(code)}`);

/** Business date in Pakistan, plus n days, as yyyy-mm-dd. */
export function day(n = 0) {
  const t = new Intl.DateTimeFormat("en-CA", { timeZone: "Asia/Karachi" }).format(new Date());
  return new Date(Date.parse(`${t}T00:00:00Z`) + n * 86400000).toISOString().slice(0, 10);
}
/** The exact form in which a date typed into a form is stored. */
export const stored = (n: number) => `${day(n)}T00:00:00.000+00:00`;

/** Overwrite form values the way an attacker would in browser dev tools, then submit. */
export async function tamper(page: Page, form: ReturnType<Page["locator"]>, vals: Record<string, string>) {
  await form.first().evaluate((f: HTMLFormElement, v) => {
    f.noValidate = true;
    for (const [k, x] of Object.entries(v)) f.querySelectorAll<HTMLInputElement>(`[name="${k}"]`).forEach((el) => {
      if (el.tagName === "SELECT") { const o = document.createElement("option"); o.value = x; o.text = x; el.appendChild(o); }
      if (["number", "date", "email"].includes(el.type)) el.type = "text";
      el.value = x;
    });
    f.requestSubmit();
  }, vals);
}
export const err = (page: Page) => page.getByRole("alert").filter({ hasText: /\S/ }).first();
export const ok = (page: Page) => page.getByRole("status").filter({ hasText: /\S/ }).first();
export const addRecordForm = (page: Page) => page.locator("form", { has: page.getByRole("button", { name: "Add accreditation record" }) });
export const visitForm = (page: Page) => page.locator("form", { has: page.locator("[name=scheduledOn]") });
export const obsForm = (page: Page) => page.locator("form", { has: page.locator("[name=criterion]") }).filter({ has: page.locator("[name=dueOn]") });
export const kpi = async (page: Page, label: string) => (await page.locator(".kpi", { hasText: label }).first().innerText()).replace(/\s+/g, " ");
