import { logout } from "@/app/actions";
import { ROLE_LABEL, type Role } from "@/lib/auth";
import { cookies } from "next/headers";
import ThemeSwitch from "./ThemeSwitch";
import NavLinks from "./NavLinks";
import Logo from "./Logo";
import MotionSwitch from "./MotionSwitch";

const NAV = [
  { href: "/", label: "Dashboard" }, { href: "/programmes", label: "Programme Registry" },
  { href: "/observations", label: "Observations & CAP" }, { href: "/alerts", label: "Alerts" },
  { href: "/councils", label: "Councils", roles: ["QA_DIRECTOR"] }, { href: "/audit", label: "Audit Log", roles: ["QA_DIRECTOR"] },
];
export default async function Shell({ user, alertCount, children }: { user: { name: string; role: string; campus: string | null }; alertCount: number; children: React.ReactNode }) {
  const theme = (await cookies()).get("theme")?.value === "light" ? "light" : "dark";
  const links = NAV.filter((n) => !n.roles || n.roles.includes(user.role)).map((n) => ({ href: n.href, label: n.label, count: n.href === "/alerts" ? alertCount : undefined }));
  return (
    <>
      <header className="mast"><div className="mast-in">
        <div className="mast-name"><Logo /><span>Accreditation<br />Dashboard</span></div>
        <NavLinks links={links} />
        <ThemeSwitch initial={theme} />
        <div className="who"><i aria-hidden="true">{user.name.split(/\s+/).filter((w) => /^\w/.test(w)).map((w) => w[0]).slice(0, 2).join("")}</i><div><div>{user.name}</div><span>{ROLE_LABEL[user.role as Role]}, {user.campus ?? "all campuses"}</span>{" "}<form action={logout} className="inline"><button>Sign out</button></form></div></div>
      </div></header>
      <main>{children}</main>
      <footer className="page-in note-bar"><span>Version 0.10. All data shown is illustrative sample data, not official accreditation records.</span><MotionSwitch /></footer>
    </>
  );
}
