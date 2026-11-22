import { Link, useLocation } from "react-router-dom";
import { useAuth, useUser } from "@clerk/clerk-react";
import { useTranslation as useCopyLanguage } from "react-i18next";
import Icon from "@mdi/react";
import {
  mdiHome, mdiHomeOutline, mdiAccountKey, mdiAccountKeyOutline, mdiAccountCircle, mdiAccountCircleOutline,
  mdiCog, mdiCogOutline, mdiShieldCheck, mdiShieldCheckOutline, mdiTextBoxCheck, mdiTextBoxCheckOutline,
} from "@mdi/js";
import { websiteCopy as dc } from "../../i18nCopy";
import { legalPaths } from "../../constants/legal";

// The signed-in app's main navigation: one icon per destination, filled when it is
// the current page and outlined otherwise. The admin dashboard only appears for the
// admin role (UX only; the API enforces access). Signed-out visitors see nothing.
const adminItems = [
  { to: "/dashboard", label: "Admin dashboard", icon: mdiAccountKeyOutline, activeIcon: mdiAccountKey, match: path => path === "/dashboard" || path.startsWith("/dashboard/") },
];
const accountItems = [
  { to: "/manage-account", label: "Manage account", icon: mdiAccountCircleOutline, activeIcon: mdiAccountCircle, match: path => path === "/manage-account" },
  { to: "/settings", label: "Settings", icon: mdiCogOutline, activeIcon: mdiCog, match: path => path === "/settings" },
  { to: "/safety", label: "Safety", icon: mdiShieldCheckOutline, activeIcon: mdiShieldCheck, match: path => path === "/safety" },
  { to: legalPaths[0], label: "Legal", icon: mdiTextBoxCheckOutline, activeIcon: mdiTextBoxCheck, match: path => legalPaths.includes(path) },
];
const homeItem = { to: "/", label: "Home", icon: mdiHomeOutline, activeIcon: mdiHome, match: path => path === "/" };

function RailLink({ item, pathname }) {
  const active = item.match(pathname);
  const label = dc(item.label);
  return (
    <li>
      <Link
        to={item.to}
        viewTransition
        aria-label={label}
        title={label}
        aria-current={active ? "page" : undefined}
        data-active={active || undefined}
        className="app-rail-link group grid size-9 place-items-center rounded-lg text-ink outline-none select-none hover:bg-canvas focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary data-[active]:bg-canvas active:scale-95 motion-safe:transition-transform motion-safe:duration-150 motion-safe:ease-out"
      >
        <Icon
          path={active ? item.activeIcon : item.icon}
          size={0.85}
          className="opacity-55 group-hover:opacity-100 group-focus-visible:opacity-100 group-data-[active]:opacity-100 motion-safe:transition-opacity motion-safe:duration-150 motion-safe:ease-out"
        />
      </Link>
    </li>
  );
}

export default function AppRail() {
  useCopyLanguage();
  const { isSignedIn } = useAuth();
  const { user } = useUser();
  const { pathname } = useLocation();
  if (!isSignedIn) return null;
  const isAdmin = user?.publicMetadata?.role === "admin";
  return (
    <nav aria-label={dc("Main navigation")} className="app-rail sticky top-0 z-40 flex h-[100dvh] w-13 shrink-0 flex-col items-center bg-surface-muted py-2.5">
      <ul className="flex flex-col items-center gap-3">
        <RailLink item={homeItem} pathname={pathname} />
        {isAdmin && adminItems.map(item => <RailLink key={item.to} item={item} pathname={pathname} />)}
        {accountItems.map(item => <RailLink key={item.to} item={item} pathname={pathname} />)}
      </ul>
    </nav>
  );
}

// Pages that show the rail beside their own content.
export function WithAppRail({ children, className = "" }) {
  return (
    <div className={`flex min-h-[100dvh] w-full ${className}`}>
      <AppRail />
      <div className="min-w-0 flex-1">{children}</div>
    </div>
  );
}
