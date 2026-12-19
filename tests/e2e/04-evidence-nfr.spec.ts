import AxeBuilder from "@axe-core/playwright";
import { test, expect, login, db, one, rid, cid, day, stored, openProg, tamper, err, ok, pid } from "./helpers";

const MB = 1024 * 1024;
const pdf = (size = 2000) => { const b = Buffer.alloc(size, 0x20); b.write("%PDF-1.4\n"); return b; };
const form = (page: any) => page.locator("form", { has: page.locator("input[type=file]") });
/** UC-11 does not exist in v0.1: these cases are Blocked there, not Failed. */
async function open(page: any, code = "BSCS-ISB") { await openProg(page, code); if (!(await page.getByRole("heading", { name: "Evidence" }).count())) test.skip(true, "BLOCKED: evidence upload (UC-11) is not built in this version"); }
async function send(page: any, name: string, buffer: Buffer, mimeType = "application/pdf") {
  await form(page).first().evaluate((f: HTMLFormElement) => f.closest("details")?.setAttribute("open", ""));
  await form(page).first().locator("[name=criterion]").selectOption("Faculty");
  await form(page).first().locator("input[type=file]").setInputFiles({ name, mimeType, buffer });
  await form(page).first().getByRole("button", { name: "Upload evidence" }).click();
}
const n = () => one("select count(*) n from Evidence").n as number;

test.describe("Evidence", () => {
  test("TC-EVD-01 PDF is uploaded, listed, downloadable and audited", async ({ page }) => {
    await login(page, "qec"); await open(page); await send(page, "faculty-list.pdf", pdf()); await expect(ok(page)).toContainText("Evidence uploaded");
    const link = page.getByRole("link", { name: "faculty-list.pdf" }); await expect(link).toBeVisible();
    const r = await page.request.get((await link.getAttribute("href"))!); expect(r.status()).toBe(200); expect((await r.body()).length).toBe(2000);
    expect(one("select count(*) n from AuditLog where action='UPLOAD'").n).toBe(1);
  });
  test("TC-EVD-02 File types outside the allowed list are rejected", async ({ page }) => {
    await login(page, "qec"); await open(page); await send(page, "tool.exe", Buffer.from("MZ....")); await expect(err(page)).toContainText("File type not allowed"); expect(n()).toBe(0);
  });
  test("TC-EVD-03 File size: exactly 5 MB accepted, 5 MB + 1 byte and 0 bytes rejected", async ({ page }) => {
    await login(page, "qec"); await open(page); await send(page, "max.pdf", pdf(5 * MB)); await expect(ok(page)).toContainText("Evidence uploaded"); expect(n()).toBe(1);
    await open(page); await send(page, "over.pdf", pdf(5 * MB + 1)); await expect(err(page)).toContainText("5 MB"); expect(n()).toBe(1);
    await open(page); await send(page, "empty.pdf", Buffer.alloc(0)); await expect(err(page)).toContainText("Choose a file"); expect(n()).toBe(1);
  });
  test("TC-EVD-04 A program renamed to .pdf is rejected by its content", async ({ page }) => {
    await login(page, "qec"); await open(page); await send(page, "fake.pdf", Buffer.from("MZ this is not a pdf")); await expect(err(page)).toContainText("does not match"); expect(n()).toBe(0);
  });
  test("TC-EVD-05 Evidence is private: no session gives 401, other department gives 404", async ({ page, browser, baseURL }) => {
    await login(page, "qec"); await open(page, "BCE-ISB"); await send(page, "labs.pdf", pdf()); await expect(ok(page)).toContainText("Evidence uploaded");
    const href = (await page.getByRole("link", { name: "labs.pdf" }).getAttribute("href"))!;
    const c = await browser.newContext({ baseURL }); const p = await c.newPage(); expect((await p.request.get(href)).status()).toBe(401);
    await login(p, "hod"); expect((await p.request.get(href)).status()).toBe(404); await c.close();
  });
  test("TC-EVD-06 HoD uploads for own department only; Viewer cannot upload", async ({ page }) => {
    await login(page, "hod"); await open(page); await send(page, "own.pdf", pdf()); await expect(ok(page)).toContainText("Evidence uploaded"); expect(n()).toBe(1);
    await form(page).first().evaluate((f: HTMLFormElement) => f.closest("details")?.setAttribute("open", ""));
    await form(page).first().locator("input[type=file]").setInputFiles({ name: "x.pdf", mimeType: "application/pdf", buffer: pdf() });
    await tamper(page, form(page), { recordId: String(rid("BCE-ISB")) }); await expect(err(page)).toContainText("outside your scope"); expect(n()).toBe(1);
    await openProg(page, "BCE-ISB"); await expect(form(page)).toHaveCount(0);
    await page.context().clearCookies(); await login(page, "viewer"); await open(page); await expect(form(page)).toHaveCount(0);
  });
});

test.describe("Non-functional", () => {
  test("TC-NFR-01 An invalid programme address gives 404, not a server error", async ({ page }) => {
    await login(page, "director"); for (const p of ["/programmes/abc", "/programmes/999999", "/programmes/1.5"]) expect((await page.goto(p))!.status(), p).toBe(404);
  });
  test("TC-NFR-02 A forged return address cannot send the user to another site", async ({ page }) => {
    await login(page, "director"); await page.goto("/observations"); await page.route("https://evil.example/**", (r) => r.fulfill({ body: "evil" }));
    await tamper(page, page.locator("tbody form"), { returnTo: "https://evil.example/" }); await page.waitForTimeout(1500); expect(new URL(page.url()).hostname).not.toBe("evil.example");
  });
  test("TC-NFR-03 No serious accessibility violation on any page (axe, WCAG 2.1 AA)", async ({ page }) => {
    const bad: string[] = [];
    const scan = async (name: string) => { const r = await new AxeBuilder({ page }).withTags(["wcag2a", "wcag2aa", "wcag21a", "wcag21aa"]).analyze(); for (const v of r.violations.filter((v) => ["serious", "critical"].includes(v.impact ?? ""))) bad.push(`${name}: ${v.id} (${v.nodes.length})`); };
    await page.goto("/login"); await scan("dark login"); await login(page, "director");
    for (const theme of ["dark", "light"]) { if (theme === "light") { await page.goto("/"); await page.getByRole("button", { name: "Switch to light mode" }).click(); }
    for (const p of ["/", "/programmes", "/programmes/new", `/programmes/${pid("BSCS-ISB")}`, "/observations", "/alerts", "/councils", "/audit"]) { await page.goto(p); await page.evaluate(() => document.querySelectorAll("details").forEach((d) => (d.open = true))); await expect(page.locator("html")).toHaveAttribute("data-theme", theme); await scan(`${theme} ${p.replace(/\d+/, "[id]")}`); } }
    await page.context().clearCookies({ name: "session" }); await page.goto("/login"); await scan("light login");
    expect(bad).toEqual([]);
  });
  test("TC-NFR-04 Pages fit a 390 px phone screen without sideways scrolling", async ({ page }) => {
    await page.setViewportSize({ width: 390, height: 844 }); await login(page, "director"); const bad: string[] = [];
    for (const p of ["/", "/programmes", `/programmes/${pid("BSCS-ISB")}`, "/observations", "/alerts", "/councils"]) { await page.goto(p); const w = await page.evaluate(() => document.documentElement.scrollWidth); if (w > 390) bad.push(`${p.replace(/\d+/, "[id]")}: ${w}px`); }
    expect(bad).toEqual([]);
  });
  test("TC-NFR-05 Dashboard and registry load in under 3 s with 500 extra records", async ({ page }) => {
    const ip = db.prepare("insert into Programme(code,title,level,department,faculty,campus,startYear) values(?,?,?,?,?,?,2015)"), ir = db.prepare("insert into AccreditationRecord(programmeId,councilId,status,validFrom,validTo,updatedAt) values(?,?,?,?,?,?)"), c = cid("NCEAC");
    db.transaction(() => { for (let i = 0; i < 500; i++) ir.run(ip.run(`LOAD-${i}`, `Load test ${i}`, "BS", "Computer Science", "ES", "Islamabad").lastInsertRowid, c, "ACCREDITED", stored(-100), stored(i + 1), stored(0)); })();
    await login(page, "director"); const times: string[] = [];
    for (const p of ["/", "/programmes"]) { const t = Date.now(); await page.goto(p, { waitUntil: "load" }); const ms = Date.now() - t; times.push(`${p} ${ms} ms`); expect(ms, p).toBeLessThan(3000); }
    test.info().annotations.push({ type: "measure", description: times.join(", ") });
  });
  test("TC-NFR-06 Date fields show the chosen date as DD Mon YYYY", async ({ page }) => {
    await login(page, "qec"); await openProg(page, "BSE-ISB"); await page.getByText("+ Schedule visit").click(); await page.locator("[name=scheduledOn]").fill("2027-03-05");
    await expect(page.locator("form", { has: page.locator("[name=scheduledOn]") }), "readable date beside the picker").toContainText("05 Mar 2027");
  });
  test("TC-NFR-07 Dark is the default, and a chosen mode is kept after reload and sign-out", async ({ page }) => {
    const is = (t: string) => expect(page.locator("html")).toHaveAttribute("data-theme", t);
    await page.goto("/login"); await is("dark"); await login(page, "viewer"); await is("dark");
    await page.getByRole("button", { name: "Switch to light mode" }).click(); await is("light"); await page.reload(); await is("light");
    await page.getByRole("button", { name: "Sign out" }).click(); await page.waitForURL(/login/); await is("light");
  });
  test("TC-NFR-08 The background animation can be paused, stays paused after reload, and is still for people who turn off motion", async ({ page }) => {
    const angle = () => page.locator(".amb-beam").evaluate((e) => (e as HTMLElement).style.transform), moves = async () => { const a = await angle(); await page.waitForTimeout(600); return a !== (await angle()); };
    await login(page, "director"); expect(await moves()).toBe(true);
    await page.getByRole("button", { name: "Pause background animation" }).click(); expect(await moves()).toBe(false); await page.reload(); expect(await moves()).toBe(false);
    await page.getByRole("button", { name: "Play background animation" }).click(); expect(await moves()).toBe(true);
    await page.emulateMedia({ reducedMotion: "reduce" }); await page.waitForFunction(() => matchMedia("(prefers-reduced-motion: reduce)").matches); await page.waitForTimeout(150); expect(await moves()).toBe(false);
  });
});
