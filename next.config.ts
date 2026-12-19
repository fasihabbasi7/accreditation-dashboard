import type { NextConfig } from "next";
const nextConfig: NextConfig = {
  serverExternalPackages: ["@prisma/adapter-libsql", "@libsql/client", "libsql"],
  experimental: { serverActions: { bodySizeLimit: "6mb" } }, // evidence files are limited to 5 MB in the action
};
export default nextConfig;
