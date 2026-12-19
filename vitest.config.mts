import { defineConfig } from "vitest/config";
export default defineConfig({
  test: { include: ["tests/unit/**/*.test.ts"], coverage: { provider: "v8", include: ["src/lib/accr.ts", "src/lib/csv.ts", "src/lib/files.ts", "src/lib/password.ts"], reporter: ["text", "json-summary"] } },
});
