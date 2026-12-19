import { test, expect, login, db, one, pid, rid, cid, day, stored, openProg, tamper, err, ok, addRecordForm, visitForm, obsForm } from "./helpers";

const blank = (code = "BSDS-ISB", campus = "Islamabad") => db.prepare("insert into Programme(code,title,level,department,faculty,campus,startYear) values(?,?,?,?,?,?,2026)").run(code, "BS Data Science", "BS", "Computer Science", "Engineering Sciences", campus);
const addRec = async (page: any, v: Record<string, string>) => { await tamper(page, addRecordForm(page), { councilId: String(cid("NCEAC")), status: "ACCREDITED", validFrom: day(-10), validTo: day(700), ...v }); await page.waitForURL(/ok=|error=/); };
const count = (t: string) => one(`select count(*) n from "${t}"`).n as number;

test.describe("Accreditation record", () => {
  test("TC-REC-01 Accredited record with valid data is saved and audited", async ({ page }) => {
    blank(); await login(page, "qec"); await openProg(page, "BSDS-ISB"); await addRec(page, { approvedIntake: "60", batches: "Fall 2026", letterRef: "NCEAC/T-1" });
    await expect(ok(page)).toContainText("saved"); await expect(page.locator("section.card").first()).toContainText("Accredited");
    expect(one("select count(*) n from AuditLog where action='CREATE' and entity like 'Record%'").n).toBe(1);
  });
  test("TC-REC-02 Validity date decision table", async ({ page }) => {
    blank(); await login(page, "qec");
    const rules: [string, string, string, boolean][] = [["ACCREDITED", "", "", false], ["ACCREDITED", day(-1), "", false], ["CONDITIONAL", "", day(9), false], ["IN_PROCESS", "", "", true]];
    for (const [status, validFrom, validTo, good] of rules) {
      await openProg(page, "BSDS-ISB"); await addRec(page, { status, validFrom, validTo });
      if (good) await expect(ok(page), status).toContainText("saved"); else await expect(err(page), status).toContainText("need validity dates");
    }
  });
  test("TC-REC-03 Valid-to equal to valid-from is rejected; one day later is accepted", async ({ page }) => {
    blank(); await login(page, "qec"); await openProg(page, "BSDS-ISB");
    await addRec(page, { validFrom: day(5), validTo: day(5) }); await expect(err(page)).toContainText("Valid-to must be after valid-from");
    await openProg(page, "BSDS-ISB"); await addRec(page, { validFrom: day(5), validTo: day(6) }); await expect(ok(page)).toContainText("saved");
  });
  test("TC-REC-04 Approved intake: 0, -1, 1.5 and text rejected; 1 accepted", async ({ page }) => {
    blank(); await login(page, "qec");
    for (const v of ["0", "-1", "1.5", "abc"]) { await openProg(page, "BSDS-ISB"); await addRec(page, { approvedIntake: v }); await expect(err(page), v).toContainText("positive whole number"); }
    await openProg(page, "BSDS-ISB"); await addRec(page, { approvedIntake: "1" }); await expect(ok(page)).toContainText("saved");
  });
  test("TC-REC-05 Second record for the same programme and council is rejected", async ({ page }) => {
    await login(page, "qec"); await openProg(page, "BSCS-ISB"); await addRec(page, {}); await expect(err(page)).toContainText("already has a record for that council");
  });
  test("TC-REC-06 Editing a record keeps its council decision date", async ({ page }) => {
    const before = one("select decisionDate d from AccreditationRecord where id=?", rid("BSCS-ISB")).d; expect(before).toBeTruthy();
    await login(page, "qec"); await openProg(page, "BSCS-ISB"); await page.getByText("Edit record").first().click();
    const f = page.locator("form", { has: page.getByRole("button", { name: "Update record" }) }); await f.locator("[name=approvedIntake]").fill("260");
    await f.getByRole("button", { name: "Update record" }).click(); await page.waitForURL(/ok=/);
    const a = one("select decisionDate d, approvedIntake i from AccreditationRecord where id=?", rid("BSCS-ISB"));
    expect(a.i).toBe(260); expect(String(a.d).slice(0, 10), "decision date after edit").toBe(String(before).slice(0, 10));
  });
  test("TC-REC-07 Campus QEC cannot add a record to another campus's programme", async ({ page }) => {
    blank("BSDS-KHI", "Karachi"); const n = count("AccreditationRecord");
    await login(page, "qec"); await openProg(page, "BSCS-ISB");
    await tamper(page, addRecordForm(page), { programmeId: String(pid("BSDS-KHI")), councilId: String(cid("NCEAC")), status: "ACCREDITED", validFrom: day(-1), validTo: day(900) });
    await page.waitForTimeout(1200); expect(count("AccreditationRecord"), "records in database").toBe(n);
  });
  test("TC-REC-08 An unknown status value is rejected by the server", async ({ page }) => {
    blank(); const n = count("AccreditationRecord"); await login(page, "qec"); await openProg(page, "BSDS-ISB");
    await tamper(page, addRecordForm(page), { councilId: String(cid("NCEAC")), status: "SUPER_ACCREDITED" }); await page.waitForTimeout(1200);
    expect(count("AccreditationRecord"), "records in database").toBe(n);
  });
  test("TC-REC-09 A record cannot be added under an inactive council", async ({ page }) => {
    blank(); db.prepare("update Council set active=0 where code='PNC'").run(); const n = count("AccreditationRecord");
    await login(page, "qec"); await openProg(page, "BSDS-ISB"); await expect(addRecordForm(page).locator("option", { hasText: "PNC" })).toHaveCount(0);
    await tamper(page, addRecordForm(page), { councilId: String(cid("PNC")), status: "IN_PROCESS" }); await page.waitForTimeout(1200);
    expect(count("AccreditationRecord"), "records in database").toBe(n);
  });
});

test.describe("Visits", () => {
  const add = async (page: any, v: Record<string, string>) => { await openProg(page, "BSE-ISB"); await tamper(page, visitForm(page), v); await page.waitForURL(/ok=|error=/); };
  test("TC-VIS-01 A visit is scheduled and listed", async ({ page }) => {
    await login(page, "qec"); await add(page, { type: "INTERIM", scheduledOn: day(50), sarDueOn: day(40) }); await expect(ok(page)).toContainText("Visit scheduled"); await expect(page.locator("table").first()).toContainText("Interim");
  });
  test("TC-VIS-02 SAR due on the visit date is accepted; one day after is rejected", async ({ page }) => {
    await login(page, "qec"); await add(page, { scheduledOn: day(50), sarDueOn: day(50) }); await expect(ok(page)).toContainText("Visit scheduled");
    await add(page, { scheduledOn: day(50), sarDueOn: day(51) }); await expect(err(page)).toContainText("SAR due date must be on or before");
  });
  test("TC-VIS-03 A visit without a date is rejected", async ({ page }) => {
    await login(page, "qec"); await add(page, { scheduledOn: "" }); await expect(err(page)).toContainText("Visit date is required");
  });
  test("TC-VIS-04 Visit outcome changes from Scheduled to Completed", async ({ page }) => {
    await login(page, "qec"); await openProg(page, "BSE-ISB"); await page.locator("[name=outcome]").first().selectOption("COMPLETED"); await page.getByRole("button", { name: "Set" }).first().click();
    await page.waitForURL(/ok=/); expect(one("select outcome o from Visit where recordId=?", rid("BSE-ISB")).o).toBe("COMPLETED");
  });
  test("TC-VIS-05 Campus QEC cannot change another campus's visit", async ({ page }) => {
    const v = db.prepare("insert into Visit(recordId,type,scheduledOn) values(?,?,?)").run(rid("BSCS-KHI"), "INTERIM", stored(60)).lastInsertRowid;
    await login(page, "qec"); await openProg(page, "BSE-ISB"); await tamper(page, page.locator("form", { has: page.locator("[name=outcome]") }), { visitId: String(v) }); await page.waitForTimeout(1200);
    expect(one("select outcome o from Visit where id=?", v).o, "Karachi visit outcome").toBe("SCHEDULED");
  });
});

test.describe("Observations", () => {
  const good = () => ({ criterion: "Faculty", severity: "MAJOR", description: "PhD ratio low", action: "Hire faculty", owner: "HoD SE", dueOn: day(30) });
  test("TC-OBS-01 A complete observation is saved as Open", async ({ page }) => {
    await login(page, "qec"); await openProg(page, "BSE-ISB"); await tamper(page, obsForm(page), good()); await page.waitForURL(/ok=/);
    expect(one("select status s from Observation where recordId=?", rid("BSE-ISB")).s).toBe("OPEN"); await expect(page.locator("tbody").getByText("PhD ratio low")).toBeVisible();
  });
  test("TC-OBS-02 Each mandatory field left blank is rejected", async ({ page }) => {
    await login(page, "qec"); const n = count("Observation");
    for (const k of ["criterion", "description", "owner", "dueOn"]) { await openProg(page, "BSE-ISB"); await tamper(page, obsForm(page), { ...good(), [k]: "" }); await expect(err(page), k).toContainText("are required"); }
    expect(count("Observation")).toBe(n);
  });
  test("TC-OBS-03 Campus QEC cannot log an observation on another campus's record", async ({ page }) => {
    const n = count("Observation"); await login(page, "qec"); await openProg(page, "BSE-ISB"); await tamper(page, obsForm(page), { ...good(), recordId: String(rid("BSCS-KHI")) }); await page.waitForTimeout(1200);
    expect(count("Observation"), "observations in database").toBe(n);
  });
});
