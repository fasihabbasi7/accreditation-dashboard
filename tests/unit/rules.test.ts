import { describe, expect, it } from "vitest";
import { daysUntil, effectiveStatus, expiryBand, fmt, inVisitWindow, isOverdue, today } from "../../src/lib/accr";
import { csvCell } from "../../src/lib/csv";
import { MAX_BYTES, checkFile, fmtSize } from "../../src/lib/files";
import { hashPassword, verifyPassword } from "../../src/lib/password";

const now = new Date("2026-12-15T10:00:00Z"); // 15:00 in Pakistan
const on = (d: string) => new Date(`${d}T00:00:00Z`);

describe("business date", () => {
  it("uses the Pakistan calendar day, not UTC", () => {
    expect(today(new Date("2026-12-15T18:59:59Z")).toISOString()).toContain("2026-12-15");
    expect(today(new Date("2026-12-15T19:00:00Z")).toISOString()).toContain("2026-12-16");
  });
  it("counts whole days at any time of day", () => {
    for (const t of ["2026-12-14T19:00:00Z", "2026-12-15T03:00:00Z", "2026-12-15T18:59:00Z"]) expect(daysUntil(on("2026-12-15"), new Date(t))).toBe(0);
    expect(daysUntil(on("2026-12-14"), now)).toBe(-1); expect(daysUntil(null, now)).toBeNull();
  });
});
describe("BR-01 effective status", () => {
  it.each([["ACCREDITED", "2026-12-14", "EXPIRED"], ["ACCREDITED", "2026-12-15", "ACCREDITED"], ["CONDITIONAL", "2026-12-14", "EXPIRED"], ["CONDITIONAL", "2026-12-16", "CONDITIONAL"], ["IN_PROCESS", "2026-12-01", "IN_PROCESS"]])("%s valid to %s is %s", (status, to, want) => expect(effectiveStatus({ status, validTo: on(to) }, now)).toBe(want));
  it("has no expiry without a date", () => expect(effectiveStatus({ status: "ACCREDITED", validTo: null }, now)).toBe("ACCREDITED"));
});
describe("BR-02 bands", () => {
  it.each([[-1, "Expired"], [0, "≤ 3 months"], [90, "≤ 3 months"], [91, "≤ 6 months"], [180, "≤ 6 months"], [181, "≤ 12 months"], [365, "≤ 12 months"], [366, null], [null, null]])("%s days is %s", (d, want) => expect(expiryBand(d)).toBe(want));
});
describe("BR-03 overdue and visit window", () => {
  it.each([["2026-12-14", "OPEN", true], ["2026-12-15", "OPEN", false], ["2026-12-14", "SUBMITTED", true], ["2026-12-14", "VERIFIED", false]])("due %s and %s gives %s", (d, status, want) => expect(isOverdue({ dueOn: on(d), status }, now)).toBe(want));
  it("is never overdue without a due date", () => expect(isOverdue({ dueOn: null, status: "OPEN" }, now)).toBe(false));
  it.each([["2026-12-14", false], ["2026-12-15", true], ["2027-01-14", true], ["2027-01-15", false]])("visit on %s in window: %s", (d, want) => expect(inVisitWindow(on(d), now)).toBe(want));
  it("formats dates as DD Mon YYYY", () => { expect(fmt(on("2027-03-05"))).toBe("05 Mar 2027"); expect(fmt(null)).toBe("—"); });
});
describe("CSV cells", () => {
  it.each([["=1+1", "\"'=1+1\""], ["+92", "\"'+92\""], ["@x", "\"'@x\""], ['a "b"', '"a ""b"""'], [-5, '"-5"'], [null, '""']])("%s becomes %s", (v, want) => expect(csvCell(v)).toBe(want));
});
describe("evidence files", () => {
  const pdf = new Uint8Array([0x25, 0x50, 0x44, 0x46]);
  it.each([["a.pdf", 10, null], ["A.PDF", MAX_BYTES, null], ["a.pdf", MAX_BYTES + 1, "larger"], ["a.pdf", 0, "not empty"], ["a.exe", 10, "not allowed"], ["pdf", 10, "not allowed"], ["a.png", 10, "does not match"]])("%s of %s bytes", (name, size, want) => { const r = checkFile(name, size, pdf); if (want) expect(r).toContain(want); else expect(r).toBeNull(); });
  it("shows readable sizes", () => { expect(fmtSize(100)).toBe("1 KB"); expect(fmtSize(2 * 1048576)).toBe("2.0 MB"); });
});
describe("passwords", () => {
  it("verifies only the right password and salts each hash", () => { const h = hashPassword("demo123"); expect(verifyPassword("demo123", h)).toBe(true); expect(verifyPassword("Demo123", h)).toBe(false); expect(hashPassword("demo123")).not.toBe(h); });
});
