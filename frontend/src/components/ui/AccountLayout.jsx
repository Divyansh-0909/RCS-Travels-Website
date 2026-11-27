import IconButton from "./IconButton";
import { useTranslation as useCopyLanguage } from "react-i18next";
import { websiteCopy as dc } from "../../i18nCopy";
import { useState, useEffect, useRef } from 'react';
import { useLocation } from 'react-router-dom';
import { createPortal } from 'react-dom';
import Icon from '@mdi/react';
import { mdiClose, mdiHome, mdiMenu } from '@mdi/js';
import { useViewNavigate } from "../../hooks/useViewNavigate";
import { useExitAnim } from "../../hooks/useExitAnim";
import BrandWordmark from './BrandWordmark';
import AppRail, { AppNavMenu } from './AppRail';
import { useAuth } from '@clerk/clerk-react';

// Every panel these pages float over their content gets the same dim behind it
// as Outstation's booking panel: the page recedes instead of competing with the
// panel for attention, and there is somewhere obvious to click to get out.
// Pages own their panels, so they raise this by passing `panelOpen`.
//
// Portalled to <body> for the same reason Outstation's is — it can't be clipped
// or re-anchored by whatever the page wraps its content in. z-150 sits under the
// panels themselves (z-200) and over the page's own fixed chrome.
const PanelBackdrop = ({ open, onClose }) => {
    useCopyLanguage();
    // 300ms = the length of animate-datetime-out, the exit every panel over
    // these pages uses. The fade itself is shorter and holds at 0 for the rest,
    // so the dim is gone before the panel it sits behind has finished leaving.
    const { mounted, closing } = useExitAnim(open, 300);

    useEffect(() => {
        if (!open || !onClose) return;
        const onKey = (e) => { if (e.key === "Escape") onClose(); };
        window.addEventListener("keydown", onKey);
        return () => window.removeEventListener("keydown", onKey);
    }, [open, onClose]);

    if (!mounted) return null;

    return createPortal(
        <div
            onClick={onClose}
            className={`fixed inset-0 z-150 cursor-pointer bg-black/60 ${closing ? "animate-panel-fade-out" : "animate-backdrop"} motion-reduce:animate-none`}
        />,
        document.body,
    );
};

const AccountLayout = ({ items, selected, onSelect, title, children, headerActions = null, startOnContent = false, panelOpen = false, onPanelClose }) => {
    useCopyLanguage();
    const navigate = useViewNavigate();
    // On phones the section list and the content take turns on the full screen;
    // on sm+ both columns are always visible and this state is inert. Pages that
    // are opened onto a specific tab (navbar's Ride History) start on content.
    // Signed-in phones reach the sections from the app menu, so they open straight onto content.
    const { isSignedIn } = useAuth();
    const [menuOpen, setMenuOpen] = useState(!startOnContent && !isSignedIn);
    useEffect(() => { if (isSignedIn) setMenuOpen(false); }, [isSignedIn]);
    // Signed-in pages navigate from the left rail; signed-out visitors keep the wordmark home link.
    const [navOpen, setNavOpen] = useState(false);
    const navButton = useRef(null);
    // A section picked in the app menu arrives as location state; show it.
    const location = useLocation();
    const select = useRef(onSelect);
    select.current = onSelect;
    useEffect(() => {
        const section = location.state?.section;
        if (Number.isInteger(section) && section >= 0 && section < items.length) { select.current(section); setMenuOpen(false); }
    }, [location.key, location.state, items.length]);

    // The section list in two dresses. Phones show it full screen on the page
    // itself; sm+ shows it in the side panel, styled like the rail it sits against.
    const sectionList = (inPanel) => (
        <ul className="flex w-full flex-col items-start gap-1">
            {items.map((item, i) => (
                <li key={i} className="w-full max-w-full">
                    <button
                        type="button"
                        onClick={() => { onSelect(i); setMenuOpen(false); }}
                        data-active={selected === i || undefined}
                        className={inPanel
                            ? "group flex w-full cursor-pointer select-none items-center justify-start rounded-lg px-4 py-2 text-left text-ink outline-none hover:bg-canvas data-[active]:bg-canvas focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary active:scale-[0.98] motion-safe:transition-transform motion-safe:duration-150 motion-safe:ease-out"
                            : `flex w-full cursor-pointer select-none items-center justify-start rounded-md px-4 py-2 text-left transition-[background-color,transform] duration-150 ease-out focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary active:scale-[0.99] ${selected === i ? "bg-surface-muted text-ink" : "text-ink active:bg-surface-muted/60"}`}
                    >
                        <h4 className={`break-words font-semibold leading-snug ${inPanel
                            ? "text-lg opacity-70 group-hover:opacity-100 group-focus-visible:opacity-100 group-data-[active]:opacity-100 motion-safe:transition-opacity motion-safe:duration-150 motion-safe:ease-out"
                            : "text-xl"}`}>{item}</h4>
                    </button>
                </li>
            ))}
        </ul>
    );

    return (
        <div className="flex h-[100dvh] w-[100vw] max-w-full overflow-hidden bg-surface">
        <AppRail />
        {/* sm+: the sections continue the rail's surface and end in squircle
            corners on the right. Browsers without corner-shape get plain rounding.
            A hairline divides it from the rail, which only shows signed in on md+. */}
        <aside className={`hidden sm:flex h-[100dvh] w-56 lg:w-64 shrink-0 flex-col overflow-y-auto rounded-r-[56px] [corner-shape:squircle] bg-surface-muted px-3 text-ink ${isSignedIn ? "md:border-l md:border-border" : ""}`}>
            <div className="flex min-h-[90px] shrink-0 flex-wrap items-center gap-x-3 px-4">
                {!isSignedIn && <BrandWordmark as="h3" onClick={() => navigate('/')} className="cursor-pointer text-ink opacity-[0.85] transition-opacity duration-300 hover:opacity-[1]" />}
                {title && <>
                    {!isSignedIn && <span className="text-ink-muted/50 text-xl font-light select-none">/</span>}
                    <h3 className="text-ink-muted text-xl">{title}</h3>
                </>}
            </div>
            <div className="pt-2 pb-6">{sectionList(true)}</div>
        </aside>
        <div className="box-border min-w-0 flex-1 h-[100dvh] flex flex-col justify-center items-center overflow-x-hidden px-3 sm:px-10 bg-surface text-ink">
            <PanelBackdrop open={panelOpen} onClose={onPanelClose} />
            <div className="flex h-[58px] w-full shrink-0 justify-start items-center gap-3 sm:h-[90px]">
                {!isSignedIn && <Icon onClick={() => navigate('/')} className="sm:hidden block cursor-pointer text-ink opacity-[0.85] transition-opacity duration-300 hover:opacity-[1]" path={mdiHome} size={1.2} />}
                {title && (
                    <div className="flex items-center gap-3 sm:hidden">
                        {!isSignedIn && <span className="text-ink-muted/50 text-xl font-light select-none">/</span>}
                        <h3 className="text-ink-muted text-xl pl-1">{title}</h3>
                    </div>
                )}
                {isSignedIn && <>
                    {/* Phones have no rail: the same links open full screen from this button, at the right of the header. */}
                    <button ref={navButton} type="button" aria-label={dc("Open menu")} aria-expanded={navOpen} aria-haspopup="dialog" onClick={() => setNavOpen(true)} className="ml-auto grid size-9 shrink-0 place-items-center rounded-xl border border-border bg-transparent text-ink outline-none hover:bg-surface-muted focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary active:scale-[0.97] motion-safe:transition-transform motion-safe:duration-150 motion-safe:ease-out md:hidden"><Icon path={mdiMenu} size={0.75} /></button>
                    <AppNavMenu open={navOpen} onOpenChange={setNavOpen} anchorRef={navButton} />
                </>}
                <IconButton type="button" aria-label={menuOpen ? dc("Hide sections") : dc("Show sections")} onClick={() => setMenuOpen((open) => !open)} className={`ml-auto shrink-0 sm:hidden ${isSignedIn ? "hidden" : ""}`}><Icon path={menuOpen ? mdiClose : mdiMenu} size={1.2} /></IconButton>
            </div>
            <div className="w-full min-w-0 flex-1 min-h-0 flex gap-5 justify-center items-center">
                <div className={`${menuOpen ? "flex animate-account-menu" : "hidden"} w-full sm:hidden justify-start items-start h-full`}>
                    {sectionList(false)}
                </div>
                <div className={`${menuOpen ? "hidden" : "flex animate-account-content"} w-full min-w-0 sm:flex flex-col justify-start items-start h-full min-h-0 overflow-hidden bg-surface pb-5 [&>ul]:px-0 sm:[&>ul]:px-5`}>
                    <div className="flex w-full flex-col items-stretch gap-4 pb-6 px-5 max-sm:px-1 max-sm:pt-3 sm:flex-row sm:items-center sm:justify-between">
                        <div className="flex min-w-0 items-center gap-3">
                            <h3 className="min-w-0 flex-1 break-words text-4xl sm:text-5xl text-ink font-semibold leading-tight tracking-[-0.04em]">{items[selected]}</h3>
                        </div>
                        {headerActions && <div className="shrink-0 max-sm:w-full">{headerActions}</div>}
                    </div>
                    {children}
                </div>
            </div>
        </div>
        </div>
    );
};

export default AccountLayout;
