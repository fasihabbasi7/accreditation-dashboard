import { execSync } from "child_process";
import { copyFileSync, rmSync } from "fs";
import Database from "libsql";
/** Load fresh sample data once and keep a copy that every test starts from. */
export default function setup() {
  const DB = process.env.TEST_DB ?? "dev.db", cwd = process.env.APP_DIR ?? process.cwd();
  execSync("npx tsx prisma/seed.ts", { cwd, stdio: "inherit" });
  const d = new Database(DB); d.pragma("wal_checkpoint(TRUNCATE)"); d.close();
  rmSync(`${DB}.snapshot`, { force: true }); copyFileSync(DB, `${DB}.snapshot`);
}
