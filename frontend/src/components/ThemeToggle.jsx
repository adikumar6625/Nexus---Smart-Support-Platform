import { useEffect, useState } from "react";

export default function ThemeToggle() {
  const [dark, setDark] = useState(() => {
    try {
      const saved = localStorage.getItem("nexus-theme");
      if (saved) return saved === "dark";
    } catch {}
    return window.matchMedia("(prefers-color-scheme: dark)").matches;
  });

  useEffect(() => {
    document.documentElement.dataset.theme = dark ? "dark" : "light";
  }, [dark]);

  function toggle() {
    const next = !dark;
    setDark(next);
    try {
      localStorage.setItem("nexus-theme", next ? "dark" : "light");
    } catch {}
  }

  return (
    <button
      type="button"
      className="btn-ghost theme-toggle"
      onClick={toggle}
      aria-pressed={dark}
    >
      Dark mode
    </button>
  );
}
