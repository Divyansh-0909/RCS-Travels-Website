import { useLayoutEffect } from "react";
import { useLocation } from "react-router-dom";
import { useTheme } from "../context/ThemeContext";
import { useInputMode } from "../hooks/useInputMode";

const legacyPaths = new Set(["/", "/outstation"]);

const usesLegacyTheme = (pathname) => legacyPaths.has(pathname);

// Only the marketing pages keep their established dark treatment. The booking
// and tracking journey (/book, /booking/:id, /t/:token) follows the resolved
// preference (light or dark), like the account pages and Responsibility Review.
export default function ThemeRouteSync() {
  const { pathname } = useLocation();
  const { resolvedTheme } = useTheme();
  useInputMode();

  useLayoutEffect(() => {
    const normalizedPath = pathname.replace(/\/+$/, "") || "/";
    const nextTheme = usesLegacyTheme(normalizedPath) ? "legacy" : resolvedTheme;
    document.documentElement.dataset.theme = nextTheme;
    document.documentElement.dataset.appearance = resolvedTheme;
    document.documentElement.classList.toggle("dark", nextTheme === "dark");
  }, [pathname, resolvedTheme]);

  return null;
}
