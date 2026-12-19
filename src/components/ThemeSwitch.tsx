"use client";
import { useState } from "react";
/** Dark or light. The choice is kept in a cookie, so the server draws the right one at once. */
export default function ThemeSwitch({ initial }: { initial: "dark" | "light" }) {
  const [theme, setTheme] = useState(initial);
  const flip = () => { const t = theme === "dark" ? "light" : "dark"; document.documentElement.dataset.theme = t; document.cookie = `theme=${t}; path=/; max-age=31536000; samesite=lax`; setTheme(t); };
  return (
    <button type="button" onClick={flip} className="theme-switch" aria-label={theme === "dark" ? "Switch to light mode" : "Switch to dark mode"} title={theme === "dark" ? "Light mode" : "Dark mode"}>
      <svg aria-hidden="true" viewBox="0 0 24 24" width="19" height="19" fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round">
        {theme === "dark" ? <><circle cx="12" cy="12" r="4.2" />{[0, 45, 90, 135, 180, 225, 270, 315].map((a) => <path key={a} d="M12 2.6v2.3" transform={`rotate(${a} 12 12)`} />)}</> : <path d="M20 14.2A8.3 8.3 0 1 1 9.8 4a6.7 6.7 0 0 0 10.2 10.2Z" strokeLinejoin="round" />}
      </svg>
    </button>
  );
}
