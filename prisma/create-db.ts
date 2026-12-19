// Creates a fresh local database and, on first run, a .env file with a random session key.
import { existsSync, readFileSync, rmSync, writeFileSync } from "fs";
import { randomBytes } from "crypto";
import Database from "libsql";
import { config } from "dotenv";

if (!existsSync(".env")) {
  writeFileSync(".env", `DATABASE_URL="file:./dev.db"\nSESSION_SECRET="${randomBytes(32).toString("hex")}"\n`);
  console.log("Created .env with a random SESSION_SECRET");
}
config({ quiet: true });
const file = (process.env.DATABASE_URL ?? "file:./dev.db").replace(/^file:/, "");
for (const f of [file, `${file}-journal`, `${file}-wal`, `${file}-shm`]) rmSync(f, { force: true });
const db = new Database(file);
db.exec(readFileSync("prisma/schema.sql", "utf8"));
db.close();
console.log(`Created ${file}`);
