// Seed data for the prototype. All records are ILLUSTRATIVE sample data,
// not official Bahria University accreditation records.
import "dotenv/config";
import { PrismaClient } from "../src/generated/prisma/client";
import { PrismaLibSql } from "@prisma/adapter-libsql";
import { hashPassword } from "../src/lib/password";

const db = new PrismaClient({ adapter: new PrismaLibSql({ url: process.env.DATABASE_URL ?? "file:./dev.db" }) });
import { DAY, today } from "../src/lib/accr";
// Dates are whole days, stored the same way as dates typed into the forms.
const rel = (days: number) => new Date(today().getTime() + days * DAY);

async function main() {
  await db.auditLog.deleteMany(); await db.evidence.deleteMany(); await db.observation.deleteMany(); await db.visit.deleteMany();
  await db.accreditationRecord.deleteMany(); await db.programme.deleteMany(); await db.council.deleteMany(); await db.user.deleteMany();

  const pw = hashPassword("demo123");
  await db.user.createMany({ data: [
    { name: "Director QA (demo)", email: "director@bu.demo", password: pw, role: "QA_DIRECTOR" },
    { name: "QEC Islamabad (demo)", email: "qec.isb@bu.demo", password: pw, role: "CAMPUS_QEC", campus: "Islamabad" },
    { name: "HoD Computer Science (demo)", email: "hod.cs@bu.demo", password: pw, role: "HOD", campus: "Islamabad", department: "Computer Science" },
    { name: "Management Viewer (demo)", email: "viewer@bu.demo", password: pw, role: "VIEWER" },
  ]});

  const c = async (code: string, name: string, type: string, ratingLabel: string | null) =>
    (await db.council.create({ data: { code, name, type, ratingLabel } })).id;
  const PEC = await c("PEC", "Pakistan Engineering Council", "STATUTORY", "Level");
  const NCEAC = await c("NCEAC", "National Computing Education Accreditation Council", "HEC_COUNCIL", null);
  const NBEAC = await c("NBEAC", "National Business Education Accreditation Council", "HEC_COUNCIL", "Category");
  const PMDC = await c("PMDC", "Pakistan Medical and Dental Council", "STATUTORY", null);
  const PNC = await c("PNC", "Pakistan Nursing Council", "STATUTORY", null);
  const PBC = await c("PBC", "Pakistan Bar Council", "STATUTORY", null);

  const P = async (code: string, title: string, level: string, department: string, faculty: string, campus: string, startYear: number) =>
    (await db.programme.create({ data: { code, title, level, department, faculty, campus, startYear } })).id;

  type R = { p: number; c: number; status: string; rating?: string; batches?: string; intake?: number; from?: number; to?: number; dec?: number; ref?: string };
  const rec = async (r: R) => (await db.accreditationRecord.create({ data: {
    programmeId: r.p, councilId: r.c, status: r.status, rating: r.rating, batches: r.batches, approvedIntake: r.intake,
    validFrom: r.from !== undefined ? rel(r.from) : null, validTo: r.to !== undefined ? rel(r.to) : null,
    decisionDate: r.dec !== undefined ? rel(r.dec) : null, letterRef: r.ref } })).id;

  const csI = await P("BSCS-ISB", "BS Computer Science", "BS", "Computer Science", "Engineering Sciences", "Islamabad", 2001);
  const itI = await P("BSIT-ISB", "BS Information Technology", "BS", "Computer Science", "Engineering Sciences", "Islamabad", 2005);
  const seI = await P("BSE-ISB", "BS Software Engineering", "BS", "Software Engineering", "Engineering Sciences", "Islamabad", 2010);
  const aiI = await P("BSAI-ISB", "BS Artificial Intelligence", "BS", "Computer Science", "Engineering Sciences", "Islamabad", 2022);
  const eeI = await P("BEE-ISB", "BE Electrical Engineering", "BE", "Electrical Engineering", "Engineering Sciences", "Islamabad", 2008);
  const ceI = await P("BCE-ISB", "BE Computer Engineering", "BE", "Computer Engineering", "Engineering Sciences", "Islamabad", 2008);
  const bbaI = await P("BBA-ISB", "Bachelor of Business Administration", "BS", "Management Sciences", "Management Sciences", "Islamabad", 2000);
  const mbaI = await P("MBA-ISB", "Master of Business Administration", "MS", "Management Sciences", "Management Sciences", "Islamabad", 2000);
  const llbI = await P("LLB-ISB", "LLB (5 years)", "BS", "Law", "Law", "Islamabad", 2017);
  const csK = await P("BSCS-KHI", "BS Computer Science", "BS", "Computer Science", "Engineering Sciences", "Karachi", 2001);
  const itK = await P("BSIT-KHI", "BS Information Technology", "BS", "Computer Science", "Engineering Sciences", "Karachi", 2005);
  const eeK = await P("BEE-KHI", "BE Electrical Engineering", "BE", "Electrical Engineering", "Engineering Sciences", "Karachi", 2007);
  const bbaK = await P("BBA-KHI", "Bachelor of Business Administration", "BS", "Management Sciences", "Management Sciences", "Karachi", 2000);
  const csL = await P("BSCS-LHR", "BS Computer Science", "BS", "Computer Science", "Engineering Sciences", "Lahore", 2014);
  const itL = await P("BSIT-LHR", "BS Information Technology", "BS", "Computer Science", "Engineering Sciences", "Lahore", 2014);
  const bbaL = await P("BBA-LHR", "Bachelor of Business Administration", "BS", "Management Sciences", "Management Sciences", "Lahore", 2014);
  const mbbs = await P("MBBS-BUHS", "MBBS", "MBBS", "Medicine", "Health Sciences", "BUHS Karachi", 2008);
  const bds = await P("BDS-BUHS", "BDS", "BDS", "Dentistry", "Health Sciences", "BUHS Karachi", 2012);
  const nur = await P("BSN-BUHS", "BS Nursing", "BS", "Nursing", "Health Sciences", "BUHS Karachi", 2019);

  const r1 = await rec({ p: csI, c: NCEAC, status: "ACCREDITED", batches: "Fall 2022", intake: 250, from: -520, to: 210, dec: -520, ref: "NCEAC/ACC/DEMO-101" });
  await rec({ p: itI, c: NCEAC, status: "ACCREDITED", batches: "Fall 2022", intake: 150, from: -520, to: 210, dec: -520, ref: "NCEAC/ACC/DEMO-102" });
  const r3 = await rec({ p: seI, c: NCEAC, status: "IN_PROCESS", batches: "Fall 2023", intake: 150 });
  const r4 = await rec({ p: aiI, c: NCEAC, status: "ZERO_VISIT", batches: "Fall 2022 (zero visit)", intake: 100, dec: -700 });
  const r5 = await rec({ p: eeI, c: PEC, status: "ACCREDITED", rating: "Level-II", batches: "2021, 2022", intake: 120, from: -300, to: 75, dec: -300, ref: "PEC/EAB/DEMO-55" });
  const r6 = await rec({ p: ceI, c: PEC, status: "CONDITIONAL", rating: "Level-II", batches: "2022", intake: 100, from: -200, to: 160, dec: -200, ref: "PEC/EAB/DEMO-56" });
  await rec({ p: bbaI, c: NBEAC, status: "ACCREDITED", rating: "Category W", intake: 200, from: -400, to: 690, dec: -400, ref: "NBEAC/DEMO-12" });
  await rec({ p: mbaI, c: NBEAC, status: "ACCREDITED", rating: "Category X", intake: 120, from: -400, to: 690, dec: -400, ref: "NBEAC/DEMO-13" });
  await rec({ p: llbI, c: PBC, status: "ACCREDITED", intake: 100, from: -900, to: 340, dec: -900 });
  await rec({ p: csK, c: NCEAC, status: "ACCREDITED", batches: "Fall 2022", intake: 200, from: -520, to: 210, dec: -520 });
  await rec({ p: itK, c: NCEAC, status: "ACCREDITED", batches: "Fall 2022", intake: 100, from: -520, to: 210, dec: -520 });
  const r12 = await rec({ p: eeK, c: PEC, status: "ACCREDITED", rating: "Level-II", batches: "2020, 2021", intake: 120, from: -700, to: -20, dec: -700 });
  await rec({ p: bbaK, c: NBEAC, status: "IN_PROCESS", intake: 150 });
  await rec({ p: csL, c: NCEAC, status: "ACCREDITED", batches: "Spring 2022", intake: 150, from: -520, to: 210, dec: -520 });
  await rec({ p: itL, c: NCEAC, status: "ACCREDITED", batches: "Spring 2022", intake: 100, from: -520, to: 210, dec: -520 });
  await rec({ p: bbaL, c: NBEAC, status: "NOT_APPLIED" });
  await rec({ p: mbbs, c: PMDC, status: "ACCREDITED", intake: 150, from: -600, to: 500, dec: -600 });
  await rec({ p: bds, c: PMDC, status: "ACCREDITED", intake: 75, from: -600, to: 120, dec: -600 });
  await rec({ p: nur, c: PNC, status: "IN_PROCESS", intake: 50 });

  await db.visit.createMany({ data: [
    { recordId: r3, type: "ACCREDITATION", scheduledOn: rel(24), sarDueOn: rel(10), panel: "NCEAC panel (demo)" },
    { recordId: r5, type: "RE_ACCREDITATION", scheduledOn: rel(45), sarDueOn: rel(20), panel: "PEC EAB panel (demo)" },
    { recordId: r6, type: "INTERIM", scheduledOn: rel(90), sarDueOn: rel(60) },
    { recordId: r4, type: "ACCREDITATION", scheduledOn: rel(130), sarDueOn: rel(100) },
    { recordId: r1, type: "ACCREDITATION", scheduledOn: rel(-520), outcome: "COMPLETED", panel: "NCEAC panel (demo)" },
    { recordId: r12, type: "RE_ACCREDITATION", scheduledOn: rel(-30), outcome: "POSTPONED" },
  ]});

  await db.observation.createMany({ data: [
    { recordId: r6, criterion: "Faculty", severity: "MAJOR", description: "PhD faculty ratio below council requirement", action: "Hire 2 PhD faculty; submit appointment letters", owner: "HoD Computer Engineering", dueOn: rel(-12), status: "IN_PROGRESS", createdAt: rel(-150) },
    { recordId: r6, criterion: "Laboratories", severity: "MINOR", description: "Embedded systems lab equipment list outdated", action: "Update inventory and procure 10 kits", owner: "Lab Engineer", dueOn: rel(40), status: "OPEN", createdAt: rel(-150) },
    { recordId: r1, criterion: "CQI", severity: "MINOR", description: "PLO attainment not reviewed for one batch", action: "Run PLO attainment analysis and minute it in DAC", owner: "HoD Computer Science", dueOn: rel(15), status: "SUBMITTED", createdAt: rel(-75) },
    { recordId: r1, criterion: "Curriculum", severity: "MINOR", description: "Two electives lacked updated course outlines", action: "Revise outlines via BoS", owner: "HoD Computer Science", dueOn: rel(-60), status: "VERIFIED", createdAt: rel(-200) },
    { recordId: r12, criterion: "Re-accreditation", severity: "MAJOR", description: "Validity lapsed; re-accreditation visit postponed", action: "Request new visit date; submit SAR", owner: "QEC Karachi", dueOn: rel(-5), status: "OPEN", createdAt: rel(-20) },
    { recordId: r5, criterion: "OBE", severity: "MINOR", description: "CLO-PLO mapping missing for 3 courses", action: "Complete mapping in OBE system", owner: "OBE Coordinator EE", dueOn: rel(20), status: "IN_PROGRESS", createdAt: rel(-40) },
  ]});
  console.log("Seeded demo data");
}
main().finally(() => db.$disconnect());
