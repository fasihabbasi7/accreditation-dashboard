import "@fontsource-variable/urbanist/wght.css";
import "./globals.css";
import type { Metadata } from "next";
import { cookies } from "next/headers";
export const metadata: Metadata = { title: "Accreditation Dashboard, BU Quality Directorate", description: "Accreditation status of Bahria University programmes" };
export default async function RootLayout({ children }: { children: React.ReactNode }) {
  const theme = (await cookies()).get("theme")?.value === "light" ? "light" : "dark";
  return <html lang="en" data-theme={theme} suppressHydrationWarning><body>{children}</body></html>;
}
