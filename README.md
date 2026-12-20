# Accreditation Dashboard

A web app that tracks which university degree programmes are accredited by their professional councils, warns before an accreditation expires, and follows the corrective actions that come out of each council visit.

It is one module of the BU Quality Directorate Portal, built as a student project for a Software Quality Assurance course at Bahria University, Islamabad. The project's focus was testing: 77 system test cases, 19 logged defects, root cause analysis and a corrective action plan.

**[Try the live demo](https://fasihabbasi7.github.io/accreditation-dashboard/)**: pick a role on the sign-in page; the password is `demo123`.

> **Student project with sample data.** This is not an official Bahria University system. All programmes, dates and records are made up.

![Dashboard](docs/screenshots/dashboard.jpg)

## What it does
- **Records** each programme, its council (such as NCEAC, PEC or PMDC) and the dates its accreditation is valid.
- **Warns** 12, 6 and 3 months before an accreditation expires.
- **Tracks** each problem a council finds on a visit until the fix is verified.
- **Shows** coverage, upcoming expiries and a two-year timeline you can play forward to see what lapses if nothing is renewed.
- **Logs** every change in an audit log and exports reports as CSV.

## Four roles
| Role | Sees | Can do |
|---|---|---|
| QA Director | All campuses | Everything; only this role verifies corrective actions and manages councils |
| Campus QEC | One campus | Add programmes, update records, schedule visits, log observations |
| Head of Department | One department's actions | Work on and submit corrective actions, upload evidence |
| Management Viewer | All campuses | Read only |

The server checks each user's role, campus and department on every action, not only in the screens.

| Sign in | Programme page | On a phone |
|---|---|---|
| ![Sign in](docs/screenshots/login.jpg) | ![Programme page](docs/screenshots/programme.jpg) | ![Phone](docs/screenshots/phone.jpg) |

## Testing
| | Result |
|---|---|
| Unit tests (Vitest) | 42 tests of the business rules: expiry bands, overdue rule, date limits, file checks |
| System tests (Playwright) | 77 cases covering every use case, including forged requests, in a real browser |
| Accessibility (axe-core) | WCAG 2.1 AA scan of 9 pages in dark and light mode, inside the system tests |
| Test cycles | v0.1: 47 of 74 passed. v0.2: 74 of 74. v0.10: 77 of 77 |

The first cycle found 18 defects, 3 of them critical, such as one campus's staff being able to change another campus's data with a forged request. All were traced to root causes, fixed and retested.

## Run it
Needs Node.js 22 or newer. Works on Windows, macOS and Linux.

```bash
npm install
npm run setup     # creates .env, the SQLite database and the sample data
npm run build
npm start         # open http://localhost:3000
```

Demo accounts, all with the password `demo123`: `director@bu.demo`, `qec.isb@bu.demo`, `hod.cs@bu.demo`, `viewer@bu.demo`. The sign-in page also has a button for each role.

Run the tests:

```bash
npm test                          # unit tests with coverage
npx playwright install chromium   # once
npm run test:e2e                  # system tests; keep "npm start" running in another terminal
```

## About the live demo
The demo on GitHub Pages runs entirely in your browser. Its pages are saved copies of the real app, taken on 20 December 2026, so the dates and days left stay as they were that day and changes are not saved. To try saving, run the full app as described above. The `docs` folder holds the demo.

## Built with
Next.js 16, TypeScript, Tailwind CSS 4, Prisma 7, SQLite through libSQL, Recharts, Vitest, Playwright and axe-core. The typeface is Urbanist (SIL Open Font License), bundled with the app.

| Part | File |
|---|---|
| Business rules and dates | `src/lib/accr.ts` |
| Sessions, roles and scope checks | `src/lib/auth.ts` |
| Server actions and validation | `src/app/actions.ts` |
| Data model | `prisma/schema.prisma` |
| Tests | `tests/unit`, `tests/e2e` |

Not built: email notifications, PDF and Excel export, university single sign-on.

## Authors
Fasih Abbasi and Talha Azhar. Released under the [MIT License](LICENSE).
