import { Link, useLocation } from "react-router-dom";
import { Dialog } from "@base-ui/react/dialog";
import { useAuth, useUser } from "@clerk/clerk-react";
import { useEffect, useRef, useState } from "react";
import { useTranslation as useCopyLanguage, useTranslation } from "react-i18next";
import Icon from '@/components/icons/Icon.jsx';
import {
  mdiHome, mdiHomeOutline, mdiAccountKey, mdiAccountKeyOutline, mdiAccountCircle, mdiAccountCircleOutline,
  mdiCog, mdiCogOutline, mdiShieldCheck, mdiShieldCheckOutline, mdiTextBoxCheck, mdiTextBoxCheckOutline, mdiClose, mdiChevronDown, mdiHelpCircle, mdiHelpCircleOutline,
} from "@mdi/js";
import { websiteCopy as dc } from "../../i18nCopy";
import { legalPaths, legalDocs } from "../../constants/legal";
import { ADMIN_SECTIONS, MANAGE_ACCOUNT_SECTIONS, SETTINGS_SECTION_KEYS, SAFETY_SECTIONS, HELP_SECTIONS } from "../../constants/accountSections";
import "./account-pane.css";

// The signed-in app's main navigation: one icon per destination, filled when it is
// the current page and outlined otherwise. The admin dashboard only appears for the
// admin role (UX only; the API enforces access). Signed-out visitors see nothing.
const adminItems = [
  { to: "/dashboard", label: "Admin dashboard", icon: mdiAccountKeyOutline, activeIcon: mdiAccountKey, match: path => path === "/dashboard" || path.startsWith("/dashboard/") },
];
const helpItem = { to: "/help", label: "Help", icon: mdiHelpCircleOutline, activeIcon: mdiHelpCircle, match: path => path === "/help" };
const accountItems = [
  { to: "/manage-account", label: "Manage account", icon: mdiAccountCircleOutline, activeIcon: mdiAccountCircle, match: path => path === "/manage-account" },
  { to: "/settings", label: "Settings", icon: mdiCogOutline, activeIcon: mdiCog, match: path => path === "/settings" },
  { to: "/safety", label: "Safety", icon: mdiShieldCheckOutline, activeIcon: mdiShieldCheck, match: path => path === "/safety" },
  { to: legalPaths[0], label: "Legal", icon: mdiTextBoxCheckOutline, activeIcon: mdiTextBoxCheck, match: path => legalPaths.includes(path) },
  helpItem,
];
const homeItem = { to: "/", label: "Home", icon: mdiHomeOutline, activeIcon: mdiHome, match: path => path === "/" };

function RailLink({ item, pathname, labelled = false, onNavigate }) {
  const active = item.match(pathname);
  const label = dc(item.label);
  return (
    <li>
      <Link
        to={item.to}
        viewTransition
        aria-label={labelled ? undefined : label}
        title={labelled ? undefined : label}
        onClick={onNavigate}
        aria-current={active ? "page" : undefined}
        data-active={active || undefined}
        className={`app-rail-link group ${labelled ? "flex h-11 w-full items-center gap-3 px-3 text-base rounded-[10px] supports-[corner-shape:squircle]:rounded-[18px] supports-[corner-shape:squircle]:[corner-shape:squircle]" : "grid size-9 place-items-center p-0 rounded-[10px] supports-[corner-shape:squircle]:rounded-[18px] supports-[corner-shape:squircle]:[corner-shape:squircle]"} text-ink outline-none select-none hover:bg-canvas focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-focus data-[active]:bg-canvas ${labelled ? "active:scale-[0.98]" : "active:scale-95"} motion-safe:transition-transform motion-safe:duration-150 motion-safe:ease-out`}
      >
        <Icon
          path={active ? item.activeIcon : item.icon}
          // The icon-only rail uses a 20px icon in a 36px squircle.
          size={labelled ? 0.85 : 20 / 24}
          className="shrink-0 opacity-55 group-hover:opacity-100 group-focus-visible:opacity-100 group-data-[active]:opacity-100 motion-safe:transition-opacity motion-safe:duration-150 motion-safe:ease-out"
        />
        {labelled && <span className="min-w-0 truncate opacity-70 group-hover:opacity-100 group-focus-visible:opacity-100 group-data-[active]:opacity-100 motion-safe:transition-opacity motion-safe:duration-150 motion-safe:ease-out">{label}</span>}
      </Link>
    </li>
  );
}

function useRailItems() {
  const { isSignedIn } = useAuth();
  const { user } = useUser();
  const isAdmin = user?.publicMetadata?.role === "admin";
  return isSignedIn ? [homeItem, ...(isAdmin ? adminItems : []), ...accountItems] : null;
}

export default function AppRail() {
  useCopyLanguage();
  const { isSignedIn } = useAuth();
  const { user } = useUser();
  const { pathname } = useLocation();
  if (!isSignedIn) return null;
  const isAdmin = user?.publicMetadata?.role === "admin";
  return (
    <nav aria-label={dc("Main navigation")} className="app-rail sticky top-0 z-40 hidden h-[100dvh] md:flex w-13 shrink-0 flex-col items-center bg-surface-muted pt-[calc(var(--app-rail-first-center,1.75rem)_-_1.125rem)] pb-2.5">
      <ul className="flex flex-col items-center gap-4">
        <RailLink item={homeItem} pathname={pathname} />
        {isAdmin && adminItems.map(item => <RailLink key={item.to} item={item} pathname={pathname} />)}
        {accountItems.map(item => <RailLink key={item.to} item={item} pathname={pathname} />)}
      </ul>
    </nav>
  );
}

// Each destination's own section list (its second menu), as links. A section opens the page on
// that section through location state, which AccountLayout hands to the page's onSelect.
function useSections() {
  const { t: website } = useTranslation("website");
  const { t: legal } = useTranslation("legal");
  const plain = (path, labels) => labels.map((label, section) => ({ key: label, label: dc(label), to: path, state: { section } }));
  return {
    "/dashboard": [...plain("/dashboard", ADMIN_SECTIONS), { key: "responsibility", label: dc("Responsibility review"), to: "/dashboard/responsibility" }],
    "/manage-account": plain("/manage-account", MANAGE_ACCOUNT_SECTIONS),
    "/settings": SETTINGS_SECTION_KEYS.map((key, section) => ({ key, label: website(key), to: "/settings", state: { section } })),
    "/safety": plain("/safety", SAFETY_SECTIONS),
    "/help": plain("/help", HELP_SECTIONS),
    [legalPaths[0]]: legalPaths.map(path => ({ key: path, label: legal(`documents.${path.slice(1)}.tab`, { defaultValue: legalDocs[path].tab }), to: path })),
  };
}

const rowMotion = "motion-safe:transition-transform motion-safe:duration-150 motion-safe:ease-out";
const fadeMotion = "motion-safe:transition-opacity motion-safe:duration-150 motion-safe:ease-out";

// One destination in the phone menu: the page name alone (no icon) in the section-list type (as on the account pages),
// opening a dropdown of that page's sections in the menu's own smaller type.
function MenuGroup({ item, sections, pathname, activeSection, onNavigate }) {
  const active = item.match(pathname);
  const [open, setOpen] = useState(active);
  const label = dc(item.label);
  const head = <>
    <span className={`min-w-0 flex-1 truncate text-left text-xl font-semibold leading-snug opacity-55 group-hover:opacity-100 group-focus-visible:opacity-100 group-data-[active]:opacity-100 ${fadeMotion}`}>{label}</span>
  </>;
  const baseRowClass = `group flex min-h-12 w-full items-center gap-3 rounded-[10px] supports-[corner-shape:squircle]:rounded-[18px] supports-[corner-shape:squircle]:[corner-shape:squircle] px-3 py-2 text-ink outline-none select-none hover:bg-surface-muted focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-focus active:scale-[0.98] ${rowMotion}`;
  if (!sections?.length) return <li>
    <Link to={item.to} viewTransition onClick={onNavigate} aria-current={active ? "page" : undefined} data-active={active || undefined} className={`${baseRowClass} data-[active]:bg-surface-muted`}>{head}</Link>
  </li>;
  const panel = `app-nav-sections-${item.to.replace(/[^a-z0-9]+/gi, "-").replace(/^-|-$/g, "") || "home"}`;
  return <li>
    <button type="button" aria-expanded={open} aria-controls={panel} onClick={() => setOpen(value => !value)} data-active={active || undefined} className={baseRowClass}>
      {head}
      <Icon path={mdiChevronDown} size={0.75} data-open={open || undefined} className="app-nav-chevron shrink-0 text-ink-muted" />
    </button>
    <div id={panel} data-open={open || undefined} aria-hidden={!open} inert={open ? undefined : ""} className="app-nav-dropdown">
      <div className="app-nav-dropdown-inner">
        <ul className="flex flex-col gap-0.5 pb-2 pl-4 pt-1">
          {sections.map((section, index) => {
            const current = pathname === section.to && (!section.state || section.state.section === activeSection);
            return <li key={section.key} className="app-nav-dropdown-item" style={{ "--menu-item-index": index }}>
              <Link to={section.to} state={section.state} viewTransition onClick={onNavigate} aria-current={current ? "page" : undefined} data-active={current || undefined} className={`group flex h-11 w-full items-center justify-start rounded-[10px] supports-[corner-shape:squircle]:rounded-[18px] supports-[corner-shape:squircle]:[corner-shape:squircle] px-3 text-left text-lg font-semibold text-ink outline-none select-none hover:bg-surface-muted focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-focus data-[active]:bg-surface-muted active:scale-[0.98] ${rowMotion}`}>
                <span className={`min-w-0 truncate opacity-55 group-hover:opacity-100 group-focus-visible:opacity-100 group-data-[active]:opacity-100 ${fadeMotion}`}>{section.label}</span>
              </Link>
            </li>;
          })}
        </ul>
      </div>
    </div>
  </li>;
}

// Phones: the rail's destinations as a full-screen menu on the main canvas background. Destinations with
// sections open as dropdowns. The page supplies the trigger button so it matches its own controls.
// The landing page's hamburger motion (NavBar): the surface's own box grows from the button that
// opened it to the full screen (top, left, width, height and corner radius) over 360ms with
// cubic-bezier(0.16, 1, 0.3, 1), and its contents fade in 120ms later over 180ms. Closing runs it
// back into the button. An interrupted run commits its current frame, so a reversal starts there.
// As on the landing page the surface starts as the full-width top band (down to the button's row)
// and grows downward, so the menu never shows as a narrow column.
const MENU_EASE = "cubic-bezier(0.16, 1, 0.3, 1)";
export function AppNavMenu({ open, onOpenChange, anchorRef, activeSection }) {
  useCopyLanguage();
  const { pathname } = useLocation();
  const items = useRailItems();
  const sections = useSections();
  const [shown, setShown] = useState(open);
  const popup = useRef(null), body = useRef(null), running = useRef([]), opening = useRef(false);
  useEffect(() => { if (open) { opening.current = true; setShown(true); } }, [open]);
  function play(expanding, done) {
    const fresh = !running.current.length;
    running.current.forEach(animation => { try { animation.commitStyles(); } catch { /* detached */ } animation.cancel(); });
    const element = popup.current;
    if (!element) { done?.(); return; }
    const reduced = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    const rect = anchorRef?.current?.getBoundingClientRect();
    const band = { top: "0px", left: "0px", width: `${window.innerWidth}px`, height: `${Math.round((rect ? rect.bottom : 44) + 12)}px`, borderRadius: "0px" };
    const screen = { top: "0px", left: "0px", width: `${window.innerWidth}px`, height: `${window.innerHeight}px`, borderRadius: "0px" };
    const now = getComputedStyle(element);
    const start = expanding && fresh ? band : { top: now.top, left: now.left, width: now.width, height: now.height, borderRadius: now.borderRadius };
    const surface = element.animate([start, expanding ? screen : band], { duration: reduced ? 0 : 360, easing: MENU_EASE, fill: "forwards" });
    const fade = body.current?.animate([{ opacity: expanding ? 0 : 1 }, { opacity: expanding ? 1 : 0 }], { duration: reduced ? 0 : 180, delay: reduced || !expanding ? 0 : 120, easing: "ease-out", fill: "forwards" });
    running.current = [surface, fade].filter(Boolean);
    surface.finished.then(() => done?.(), () => {});
  }
  const attach = node => { popup.current = node; if (node && opening.current) { opening.current = false; play(true); } };
  const requestClose = () => play(false, () => { running.current = []; setShown(false); onOpenChange(false); });
  if (!items) return null;
  return <Dialog.Root open={shown} onOpenChange={value => value ? onOpenChange(true) : requestClose()}>
    <Dialog.Portal>
      <Dialog.Popup ref={attach} className="app-nav-menu fixed left-0 top-0 z-[220] flex h-[100dvh] w-full flex-col overflow-hidden bg-canvas text-ink outline-none">
        <div ref={body} className="flex min-h-0 flex-1 flex-col">
        <div className="flex min-h-14 shrink-0 items-center justify-end px-3 py-3">
          <Dialog.Title className="sr-only">{dc("Menu")}</Dialog.Title>
          <Dialog.Close aria-label={dc("Close menu")} className="grid size-9 place-items-center rounded-lg text-ink outline-none hover:bg-surface-muted focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-focus active:scale-95 motion-safe:transition-transform motion-safe:duration-150 motion-safe:ease-out"><Icon path={mdiClose} size={0.85} /></Dialog.Close>
        </div>
        <nav aria-label={dc("Main navigation")} className="min-h-0 flex-1 overflow-y-auto px-3 pb-6">
          <ul className="flex flex-col gap-3">
            {items.map(item => <MenuGroup key={item.to} item={item} sections={sections[item.to]} pathname={pathname} activeSection={activeSection} onNavigate={requestClose} />)}
          </ul>
        </nav>
        </div>
      </Dialog.Popup>
    </Dialog.Portal>
  </Dialog.Root>;
}

export function useAppNavAvailable() { return !!useRailItems(); }

// Shared left-edge squircle rounding so both AccountLayout (<aside>) and WithAppRail
// (main panel) frame the page cleanly next to AppRail on tablet/laptop viewports.
export const RAIL_PANEL_CORNERS =
  "md:rounded-l-[24px] supports-[corner-shape:squircle]:md:rounded-l-[48px] supports-[corner-shape:squircle]:md:[corner-shape:squircle]";

// Pages that show the rail beside their own content.
export function WithAppRail({ children, className = "" }) {
  const hasRail = !!useRailItems();
  return (
    <div className={`flex min-h-[100dvh] w-full ${hasRail ? "bg-canvas md:bg-surface-muted" : "bg-canvas"} ${className}`}>
      <AppRail />
      <div className={`relative min-w-0 flex-1 bg-canvas ${hasRail ? RAIL_PANEL_CORNERS : ""}`}>
        {hasRail && (
          <div aria-hidden="true" className="app-rail-mask pointer-events-none fixed inset-y-0 left-13 z-[41] hidden w-14 overflow-hidden md:block">
            <div className={`h-full w-[calc(100%+3.5rem)] ${RAIL_PANEL_CORNERS} shadow-[0_0_0_64px_var(--surface-muted)]`} />
          </div>
        )}
        <div className="account-vt-stage min-w-0 overflow-x-clip">
          {children}
        </div>
      </div>
    </div>
  );
}
