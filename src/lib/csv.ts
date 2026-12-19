/** One quoted CSV cell. Text that a spreadsheet would run as a formula gets a leading apostrophe. */
export function csvCell(v: unknown) {
  let t = String(v ?? "");
  if (typeof v === "string" && /^[=+\-@\t\r]/.test(t)) t = `'${t}`;
  return `"${t.replace(/"/g, '""')}"`;
}
