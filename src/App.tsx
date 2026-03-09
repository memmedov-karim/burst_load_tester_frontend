import { Outlet, Link, useLocation } from "react-router-dom";
import { useEffect, useMemo, useState } from "react";
import { Button } from "./components/ui/button";
import { Moon, Sun } from "lucide-react";
import { cn } from "./lib/utils";

const storageKey = "burst-theme";

type ThemeMode = "dark" | "light";

export default function App() {
  const location = useLocation();
  const [theme, setTheme] = useState<ThemeMode>("dark");

  useEffect(() => {
    const stored = localStorage.getItem(storageKey) as ThemeMode | null;
    const prefersDark = window.matchMedia("(prefers-color-scheme: dark)").matches;
    const next = stored ?? (prefersDark ? "dark" : "light");
    setTheme(next);
  }, []);

  useEffect(() => {
    document.documentElement.classList.toggle("dark", theme === "dark");
    document.documentElement.classList.toggle("light", theme === "light");
    localStorage.setItem(storageKey, theme);
  }, [theme]);

  const title = useMemo(() => {
    if (location.pathname.startsWith("/tests/")) {
      return "Test Results";
    }
    return "Request Builder";
  }, [location.pathname]);

  return (
    <div className="min-h-screen w-full bg-[radial-gradient(circle_at_top,_rgba(59,130,246,0.2),_transparent_45%),radial-gradient(circle_at_bottom,_rgba(14,165,233,0.18),_transparent_45%)] text-foreground">
      <div className="flex min-h-screen w-full flex-col px-6 py-6">
        <header className="mb-6 flex items-center justify-between">
          <div className="flex items-center gap-3">
            <div className="h-10 w-10 rounded-2xl bg-gradient-to-br from-blue-500/80 via-sky-400/70 to-cyan-300/70 shadow-glow" />
            <div>
              <p className="text-sm uppercase tracking-[0.3em] text-mutedForeground">Burst</p>
              <h1 className="text-xl font-display text-foreground">Performance Lab</h1>
            </div>
          </div>
          <div className="flex items-center gap-3">
            <Link
              to="/"
              className={cn(
                "text-sm font-medium transition-colors",
                title === "Request Builder" ? "text-foreground" : "text-mutedForeground hover:text-foreground"
              )}
            >
              Builder
            </Link>
            <Button
              variant="ghost"
              size="icon"
              onClick={() => setTheme(theme === "dark" ? "light" : "dark")}
            >
              {theme === "dark" ? <Sun className="h-4 w-4" /> : <Moon className="h-4 w-4" />}
            </Button>
          </div>
        </header>
        <main className="flex-1">
          <div className="mb-4 flex items-center justify-between">
            <div>
              <p className="text-sm text-mutedForeground">Developer-focused burst testing</p>
              <h2 className="text-2xl font-display text-foreground">{title}</h2>
            </div>
          </div>
          <Outlet />
        </main>
      </div>
    </div>
  );
}
