import { createHmac } from "crypto";
import { test, expect, login, db, one, pid, day, stored, rid, openProg, tamper, err, ok, kpi } from "./helpers";

const SECRET = process.env.SESSION_SECRET ?? "dev-only-secret-change-me";
const token = (body: string) => `${body}.${createHmac("sha256", SECRET).update(body).digest("hex")}`;
const setSession = (page: any, value: string, baseURL: string) => page.context().addCookies([{ name: "session", value, url: baseURL }]);

test.describe("Authentication and access control", () => {
  test("TC-AUTH-01 Valid credentials open the dashboard", async ({ page }) => {
    await login(page, "director");
    await expect(page.getByRole("heading", { name: "Accreditation overview" })).toBeVisible();
    expect(one("select count(*) n from AuditLog where action='LOGIN'").n).toBe(1);
  });
  test("TC-AUTH-02 Wrong password is rejected with a neutral message", async ({ page }) => {
    await login(page, "director", "wrong"); await expect(err(page)).toContainText("Invalid email or password");
  });
  test("TC-AUTH-03 Empty email and password are rejected", async ({ page }) => {
    await page.goto("/login"); await tamper(page, page.locator("form"), { email: "", password: "" });
    await expect(err(page)).toContainText("Email and password are required");
  });
  test("TC-AUTH-04 Every page redirects to login without a session", async ({ page }) => {
    for (const p of ["/", "/programmes", "/programmes/new", "/observations", "/alerts", "/councils", "/audit", `/programmes/${pid("BSCS-ISB")}`]) {
      await page.goto(p); await expect(page, p).toHaveURL(/\/login/);
    }
  });
  test("TC-AUTH-05 Sign out ends the session", async ({ page }) => {
    await login(page, "director"); await page.getByRole("button", { name: "Sign out" }).click();
    await page.waitForURL(/login/); await page.goto("/"); await expect(page).toHaveURL(/login/);
  });
  test("TC-AUTH-06 Tampered session cookie is treated as signed out", async ({ page, baseURL }) => {
    await login(page, "viewer");
    const c = (await page.context().cookies()).find((x) => x.name === "session")!;
    const parts = c.value.split("."); parts[0] = String(one("select id from User where role='QA_DIRECTOR'").id);
    await setSession(page, parts.join("."), baseURL!);
    await page.goto("/councils"); await expect(page).toHaveURL(/login/);
  });
  test("TC-AUTH-07 Server refuses a session older than 8 hours", async ({ page, baseURL }) => {
    await login(page, "director");
    const c = (await page.context().cookies()).find((x) => x.name === "session")!;
    expect(c.value.split(".").length, "session token holds user id, expiry time and signature").toBe(3);
    const id = c.value.split(".")[0];
    await setSession(page, token(`${id}.${Date.now() - 60_000}`), baseURL!);
    await page.goto("/"); await expect(page).toHaveURL(/login/);
  });
  test("TC-AUTH-08 Role and page access matrix", async ({ page }) => {
    const allow: Record<string, string[]> = { director: ["/councils", "/audit", "/programmes/new"], qec: ["/programmes/new"], hod: [], viewer: [] };
    for (const who of ["director", "qec", "hod", "viewer"] as const) {
      await page.context().clearCookies(); await login(page, who);
      for (const p of ["/councils", "/audit", "/programmes/new"]) {
        await page.goto(p);
        if (allow[who].includes(p)) await expect(page, `${who} ${p}`).toHaveURL(new RegExp(p));
        else await expect(err(page), `${who} ${p}`).toContainText("does not have access");
      }
    }
  });
  test("TC-AUTH-10 A session signed with the key printed in the source code is refused", async ({ page, baseURL }) => {
    const id = one("select id from User where role='QA_DIRECTOR'").id, k = "dev-only-secret-change-me";
    for (const body of [`${id}`, `${id}.${Date.now() + 3_600_000}`]) {
      await setSession(page, `${body}.${createHmac("sha256", k).update(body).digest("hex")}`, baseURL!);
      await page.goto("/councils"); await expect(page, "forged director session").toHaveURL(/login/);
    }
  });
  test("TC-AUTH-09 Campus QEC cannot open another campus's programme by URL", async ({ page }) => {
    await login(page, "qec"); const r = await openProg(page, "BSCS-KHI");
    expect(r!.status()).toBe(404); await expect(page.getByText("BS Computer Science")).toHaveCount(0);
  });
});

test.describe("Dashboard", () => {
  test("TC-DASH-01 Coverage KPI equals an independent database calculation", async ({ page }) => {
    const t = day(0);
    const a = one(`select count(*) n from AccreditationRecord r join Council c on c.id=r.councilId where c.active=1 and r.status in ('ACCREDITED','CONDITIONAL') and substr(r.validTo,1,10)>=?`, t).n;
    const n = one("select count(*) n from AccreditationRecord r join Council c on c.id=r.councilId where c.active=1").n;
    await login(page, "director");
    expect(await kpi(page, "Accreditation coverage")).toContain(`${Math.round((a / n) * 100)}% ${a} of ${n}`);
  });
  test("TC-DASH-02 Renewals KPI counts day 180 and excludes day 181", async ({ page }) => {
    db.prepare("update AccreditationRecord set validTo=?").run(stored(700));
    db.prepare("update AccreditationRecord set validTo=? where id=?").run(stored(180), rid("BSCS-ISB"));
    db.prepare("update AccreditationRecord set validTo=? where id=?").run(stored(181), rid("BSIT-ISB"));
    await login(page, "director"); expect(await kpi(page, "Renewals due")).toMatch(/months 1 validity/);
  });
  test("TC-DASH-03 Open and overdue observation counts are correct", async ({ page }) => {
    const open = one("select count(*) n from Observation where status<>'VERIFIED'").n;
    const over = one("select count(*) n from Observation where status<>'VERIFIED' and substr(dueOn,1,10)<?", day(0)).n;
    await login(page, "director"); expect(await kpi(page, "Open observations")).toContain(`Open observations ${open} ${over} overdue`);
  });
  test("TC-DASH-04 Campus QEC sees only own-campus figures", async ({ page }) => {
    const n = one("select count(*) n from AccreditationRecord r join Programme p on p.id=r.programmeId where p.campus='Islamabad'").n;
    await login(page, "qec"); expect(await kpi(page, "Accreditation coverage")).toContain(`of ${n} `);
    await expect(page.getByText("Islamabad campus")).toBeVisible();
  });
  test("TC-DASH-05 Both charts are drawn with council and status labels", async ({ page }) => {
    await login(page, "viewer");
    for (const c of ["PEC", "NCEAC", "NBEAC"]) await expect(page.locator(".recharts-wrapper").first().getByText(c, { exact: true })).toBeVisible();
    await expect(page.locator(".recharts-wrapper").nth(1).getByText("Expired")).toBeVisible();
  });
  test("TC-DASH-06 Looking ahead on the horizon shows how many records would still be valid", async ({ page }) => {
    await login(page, "director"); const total = one("select count(*) n from AccreditationRecord").n;
    for (const d of [0, 75, 76, 365, 730]) {
      const n = one("select count(*) n from AccreditationRecord where status in ('ACCREDITED','CONDITIONAL') and substr(validTo,1,10)>=?", day(d)).n;
      await page.getByLabel("Look ahead").fill(String(d)); await expect(page.locator(".horizon-line"), `${d} days ahead`).toContainText(`${n} of ${total}`);
      await expect(page.locator(".lane .is-lapsed"), `lapsed labels ${d} days ahead`).toHaveCount(one("select count(*) n from AccreditationRecord where status in ('ACCREDITED','CONDITIONAL')").n - n);
    }
  });
});

test.describe("Programme registry", () => {
  const add = async (page: any, v: Record<string, string>) => {
    await page.goto("/programmes/new");
    await tamper(page, page.locator("form", { has: page.locator("[name=startYear]") }), { code: "BSDS-ISB", title: "BS Data Science", department: "Computer Science", faculty: "Engineering Sciences", startYear: "2026", ...v });
    await page.waitForURL(/ok=|error=/);
  };
  test("TC-REG-01 Campus, council and status filters combine", async ({ page }) => {
    await login(page, "director"); await page.goto("/programmes?campus=Islamabad&council=PEC&status=CONDITIONAL");
    await expect(page.locator("tbody tr")).toHaveCount(1); await expect(page.locator("tbody tr")).toContainText("BCE-ISB");
  });
  test("TC-REG-02 Text search ignores letter case", async ({ page }) => {
    await login(page, "director"); await page.goto("/programmes"); await page.locator("[name=q]").fill("nUrSiNg");
    await page.getByRole("button", { name: "Filter" }).click(); await page.waitForURL(/q=/);
    await expect(page.locator("tbody tr")).toHaveCount(1); await expect(page.locator("tbody tr")).toContainText("BSN-BUHS");
  });
  test("TC-REG-03 A search with no match shows the empty message", async ({ page }) => {
    await login(page, "director"); await page.goto("/programmes?q=zzzz"); await expect(page.getByText("No records match these filters")).toBeVisible();
  });
  test("TC-REG-04 A new programme is saved and listed in the registry", async ({ page }) => {
    await login(page, "director"); await add(page, { campus: "Islamabad" }); await expect(ok(page)).toContainText("Programme added");
    await page.goto("/programmes?q=BSDS"); await expect(page.locator("tbody")).toContainText("BSDS-ISB");
  });
  test("TC-REG-05 Duplicate programme code is rejected, even in lower case", async ({ page }) => {
    await login(page, "director"); await add(page, { code: "bscs-isb" }); await expect(err(page)).toContainText("BSCS-ISB already exists");
  });
  test("TC-REG-06 Each mandatory field left blank is rejected", async ({ page }) => {
    await login(page, "director"); const n = one("select count(*) n from Programme").n;
    for (const k of ["code", "title", "department"]) { await add(page, { [k]: "" }); await expect(err(page), k).toContainText("are required"); }
    expect(one("select count(*) n from Programme").n).toBe(n);
  });
  test("TC-REG-07 Start year limits: 1949 and next year rejected, 1950 and this year accepted", async ({ page }) => {
    await login(page, "director"); const y = Number(day().slice(0, 4));
    for (const [v, good] of [[1949, false], [1950, true], [y, true], [y + 1, false]] as const) {
      await add(page, { code: `T-${v}`, startYear: String(v) });
      if (good) await expect(ok(page), String(v)).toContainText("added"); else await expect(err(page), String(v)).toContainText("Start year");
    }
  });
  test("TC-REG-08 Campus QEC cannot create a programme for another campus", async ({ page }) => {
    await login(page, "qec"); await add(page, { code: "HACK-1", campus: "Karachi" });
    expect(one("select campus from Programme where code='HACK-1'").campus).toBe("Islamabad");
  });
});
