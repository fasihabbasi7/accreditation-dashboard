import { test, expect, login, db, one, rid, cid, day, stored, openProg, tamper, err, ok, kpi, addRecordForm, pid } from "./helpers";

const row = (page: any, t: string) => page.locator("tbody tr", { hasText: t });
const obs = (d: string) => one("select id,status from Observation where description like ?", `%${d}%`);

test.describe("Corrective action plan", () => {
  test("TC-CAP-01 Full workflow: Open to In Progress to Submitted to Verified, each step audited", async ({ page }) => {
    await login(page, "director"); await page.goto("/observations");
    for (const [b, s] of [["Start", "IN_PROGRESS"], ["Submit evidence", "SUBMITTED"], ["Verify", "VERIFIED"]]) {
      await row(page, "Embedded systems lab").getByRole("button", { name: b }).click(); await expect.poll(() => obs("Embedded systems lab").status).toBe(s); await page.goto("/observations");
    }
    expect(one("select count(*) n from AuditLog where entity like 'Observation #%'").n).toBe(3);
  });
  test("TC-CAP-02 QA Director returns a submitted action to In Progress", async ({ page }) => {
    await login(page, "director"); await page.goto("/observations"); await row(page, "PLO attainment").getByRole("button", { name: "Return" }).click();
    await expect.poll(() => obs("PLO attainment").status).toBe("IN_PROGRESS");
  });
  test("TC-CAP-03 Skipping a step (Open to Verified) is rejected by the server", async ({ page }) => {
    await login(page, "director"); await page.goto("/observations");
    await tamper(page, row(page, "Embedded systems lab").locator("form"), { status: "VERIFIED" }); await expect(err(page)).toContainText("Cannot move from"); expect(obs("Embedded systems lab").status).toBe("OPEN");
  });
  test("TC-CAP-04 HoD cannot verify a submitted action, even with a forged request", async ({ page }) => {
    db.prepare("insert into Observation(recordId,criterion,severity,description,owner,dueOn,status,createdAt) values(?,?,?,?,?,?,?,?)").run(rid("BSCS-ISB"), "Labs", "MINOR", "Lab manual missing", "HoD CS", stored(20), "OPEN", stored(-5));
    const id = obs("PLO attainment").id; await login(page, "hod"); await page.goto("/observations");
    await expect(row(page, "PLO attainment").getByRole("button", { name: "Verify" })).toHaveCount(0);
    await tamper(page, row(page, "Lab manual").locator("form"), { id: String(id), status: "VERIFIED" }); await expect(err(page)).toContainText("Only the QA Director"); expect(obs("PLO attainment").status).toBe("SUBMITTED");
  });
  test("TC-CAP-05 HoD list shows only the own department's actions", async ({ page }) => {
    await login(page, "hod"); await page.goto("/observations"); await expect(page.locator("tbody")).toContainText("BSCS-ISB");
    for (const c of ["BCE-ISB", "BEE-ISB", "BEE-KHI"]) await expect(page.locator("tbody")).not.toContainText(c);
  });
  test("TC-CAP-06 HoD gets no action buttons on another department's programme", async ({ page }) => {
    await login(page, "hod"); await openProg(page, "BCE-ISB"); await expect(page.getByRole("button", { name: /^(Start|Submit evidence)$/ })).toHaveCount(0);
  });
  test("TC-CAP-07 HoD cannot update another department's action with a forged request", async ({ page }) => {
    db.prepare("update Observation set status='OPEN' where id=?").run(obs("PLO attainment").id);
    const id = obs("Embedded systems lab").id; await login(page, "hod"); await page.goto("/observations");
    await tamper(page, row(page, "PLO attainment").locator("form"), { id: String(id), status: "IN_PROGRESS" }); await page.waitForTimeout(1200);
    expect(obs("Embedded systems lab").status, "Computer Engineering action status").toBe("OPEN");
  });
  test("TC-CAP-08 Viewer sees actions without any workflow button", async ({ page }) => {
    await login(page, "viewer"); await page.goto("/observations"); await expect(page.locator("tbody tr")).not.toHaveCount(0); await expect(page.locator("tbody button")).toHaveCount(0);
  });
});

test.describe("Alerts", () => {
  const only = (n: number | null) => { db.prepare("update AccreditationRecord set validTo=?").run(stored(2000)); if (n !== null) db.prepare("update AccreditationRecord set validTo=? where id=?").run(stored(n), rid("BSCS-ISB")); };
  test("TC-ALR-01 Expiry bands at each limit: -1, 90, 91, 180, 181, 365, 366 days", async ({ page }) => {
    await login(page, "director");
    for (const [n, band] of [[-1, "Expired"], [90, "≤ 3 months"], [91, "≤ 6 months"], [180, "≤ 6 months"], [181, "≤ 12 months"], [365, "≤ 12 months"], [366, null]] as const) {
      only(n); await page.goto("/alerts"); const r = page.locator("section").first().locator("tbody tr", { hasText: "BSCS-ISB" });
      if (band) await expect(r, `${n} days`).toContainText(band); else await expect(r, `${n} days`).toHaveCount(0);
    }
  });
  test("TC-ALR-02 A record is still Accredited on its last valid day", async ({ page }) => {
    only(0); await login(page, "director"); await page.goto("/programmes?q=BSCS-ISB"); await expect(page.locator("tbody tr").first().locator(".pill"), "status on the valid-to date").toHaveText("Accredited");
  });
  test("TC-ALR-03 An action is overdue from the day after its due date, not on it", async ({ page }) => {
    db.prepare("update Observation set dueOn=?").run(stored(99)); const id = obs("CLO-PLO").id; await login(page, "director");
    for (const [n, over] of [[-1, 1], [0, 0], [1, 0]] as const) { db.prepare("update Observation set dueOn=? where id=?").run(stored(n), id); await page.goto("/"); expect(await kpi(page, "Open observations"), `due in ${n} days`).toContain(`${over} overdue`); }
  });
  test("TC-ALR-04 Visit window includes today and day 30, excludes day 31", async ({ page }) => {
    db.prepare("delete from Visit").run(); const add = db.prepare("insert into Visit(recordId,type,scheduledOn) values(?,?,?)"); await login(page, "director");
    for (const [n, c] of [[-1, 0], [0, 1], [30, 1], [31, 0]] as const) { db.prepare("delete from Visit").run(); add.run(rid("BSCS-ISB"), "INTERIM", stored(n)); await page.goto("/alerts"); await expect(page.getByText(`Visits in next 30 days (${c})`), `visit in ${n} days`).toBeVisible(); }
  });
  test("TC-ALR-05 HoD alerts list only the own department's overdue actions", async ({ page }) => {
    await login(page, "hod"); await page.goto("/alerts"); await expect(page.locator("section").nth(1), "overdue actions shown to HoD Computer Science").not.toContainText("BCE-ISB");
  });
});

test.describe("Council configuration", () => {
  const add = async (page: any, v: Record<string, string>) => { await page.goto("/councils"); await tamper(page, page.locator("form", { has: page.locator("[name=ratingLabel]") }), v); await page.waitForURL(/ok=|error=/); };
  test("TC-CFG-01 A new council is usable in the record form at once", async ({ page }) => {
    await login(page, "director"); await add(page, { code: "nacte", name: "National Accreditation Council for Teacher Education" }); await expect(ok(page)).toContainText("Council added");
    await openProg(page, "BSCS-ISB"); await expect(addRecordForm(page).locator("option", { hasText: "NACTE" })).toHaveCount(1);
  });
  test("TC-CFG-02 Duplicate council code is rejected", async ({ page }) => { await login(page, "director"); await add(page, { code: "pec", name: "Copy" }); await expect(err(page)).toContainText("PEC already exists"); });
  test("TC-CFG-03 Blank code or name is rejected", async ({ page }) => { await login(page, "director"); for (const v of [{ code: "", name: "X" }, { code: "X1", name: "" }]) { await add(page, v); await expect(err(page)).toContainText("Code and name are required"); } });
  test("TC-CFG-04 Deactivated council leaves coverage and the new-record list", async ({ page }) => {
    const n = one("select count(*) n from AccreditationRecord where councilId<>?", cid("PEC")).n;
    await login(page, "director"); await page.goto("/councils"); await row(page, "Pakistan Engineering Council").getByRole("button").click(); await expect.poll(() => one("select active a from Council where code='PEC'").a).toBe(0);
    await page.goto("/"); expect(await kpi(page, "Accreditation coverage")).toContain(`of ${n} `);
    await openProg(page, "BSCS-ISB"); await expect(addRecordForm(page).locator("option", { hasText: "PEC" })).toHaveCount(0);
  });
});

test.describe("Export and audit", () => {
  const csv = async (page: any) => { const r = await page.request.get("/api/export"); return { r, lines: (await r.text()).trim().split(/\r?\n/) }; };
  test("TC-EXP-01 CSV has every record, with the effective status", async ({ page }) => {
    await login(page, "viewer"); const { r, lines } = await csv(page); expect(r.headers()["content-disposition"]).toMatch(/accreditation-report-\d{4}-\d\d-\d\d\.csv/);
    expect(lines.length).toBe(1 + one("select count(*) n from AccreditationRecord").n); expect(lines.find((l) => l.includes("BEE-KHI"))).toContain('"Expired"');
  });
  test("TC-EXP-02 Export without a session returns 401", async ({ page }) => { const { r } = await csv(page); expect(r.status()).toBe(401); });
  test("TC-EXP-03 Campus QEC export holds only own-campus rows", async ({ page }) => { await login(page, "qec"); const { lines } = await csv(page); expect(lines.slice(1).every((l) => l.includes('"Islamabad"'))).toBe(true); });
  test("TC-EXP-04 Text starting with = is exported as text, not as a formula", async ({ page }) => {
    db.prepare("update Programme set title='=1+1' where code='BSCS-ISB'").run(); await login(page, "director"); const { lines } = await csv(page);
    expect(lines.find((l) => l.includes("BSCS-ISB")), "exported title cell").not.toContain('"=1+1"');
  });
  test("TC-AUD-01 Login, create and update are in the audit log with user and time", async ({ page }) => {
    await login(page, "director"); await page.goto("/observations"); await row(page, "Embedded systems lab").getByRole("button", { name: "Start" }).click(); await expect.poll(() => obs("Embedded systems lab").status).toBe("IN_PROGRESS");
    await page.goto("/audit"); await expect(page.locator("tbody")).toContainText("LOGIN"); await expect(page.locator("tbody")).toContainText("OPEN → IN_PROGRESS"); await expect(page.locator("tbody tr").first()).toContainText("Director QA");
  });
});
