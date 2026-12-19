import { PrismaClient } from "@/generated/prisma/client";
import { PrismaLibSql } from "@prisma/adapter-libsql";

const g = globalThis as unknown as { prisma?: PrismaClient };
const adapter = new PrismaLibSql({ url: process.env.DATABASE_URL ?? "file:./dev.db" });
export const db = g.prisma ?? new PrismaClient({ adapter });
if (process.env.NODE_ENV !== "production") g.prisma = db;
