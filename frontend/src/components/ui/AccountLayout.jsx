import { useTranslation as useCopyLanguage } from "react-i18next";
import { websiteCopy as dc } from "../../i18nCopy";
import { useState, useEffect, useLayoutEffect, useRef, useId } from 'react';
import { useLocation } from 'react-router-dom';
import { createPortal } from 'react-dom';
import Icon from '@mdi/react';
import { mdiClose, mdiHome, mdiMenu } from '@mdi/js';
import { useViewNavigate } from "../../hooks/useViewNavigate";
import { useExitAnim } from "../../hooks/useExitAnim";
import { useInputMode } from "../../hooks/useInputMode";
import { animateStageElement } from "../../lib/motion";
import BrandWordmark from './BrandWordmark';
import AppRail, { AppNavMenu, RAIL_PANEL_CORNERS } from './AppRail';
import { useAuth } from '@clerk/clerk-react';
import { Breadcrumb, BreadcrumbItem, BreadcrumbList, BreadcrumbPage, BreadcrumbSeparator } from '../responsibility/story/ui/breadcrumb';
import { Button as ReviewButton, buttonVariants } from '../responsibility/ui/button';
import './account-pane.css';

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
    const inputMode = useInputMode();
    const select = useRef(onSelect);
    select.current = onSelect;
    useEffect(() => {
        const section = location.state?.section;
        if (Number.isInteger(section) && section >= 0 && section < items.length) { select.current(section); setMenuOpen(false); }
    }, [location.key, location.state, items.length]);

    const headingId = useId();
    const headingRef = useRef(null);
    const sectionBodyRef = useRef(null);
    const headingAnimRef = useRef(null);
    const bodyAnimRef = useRef(null);
    const prevStageRef = useRef({ selected, pathname: location.pathname, menuOpen });

    useLayoutEffect(() => {
        const prev = prevStageRef.current;
        prevStageRef.current = { selected, pathname: location.pathname, menuOpen };

        // Route-level tab switches (e.g. Legal documents) use the router ViewTransition,
        // and mobile menu -> content transitions already play .animate-account-content.
        if (prev.selected === selected || prev.pathname !== location.pathname) return;
        if (prev.menuOpen && !menuOpen) return;

        headingAnimRef.current?.cancel();
        bodyAnimRef.current?.cancel();

        const dir = selected > prev.selected ? 1 : -1;
        headingAnimRef.current = animateStageElement(headingRef.current, { y: dir * 6, duration: 180 });
        bodyAnimRef.current = animateStageElement(sectionBodyRef.current, { y: dir * 10, duration: 210 });
    }, [selected, location.pathname, menuOpen]);

    useEffect(() => {
        if (inputMode === "keyboard") {
            headingAnimRef.current?.cancel();
            bodyAnimRef.current?.cancel();
        }
    }, [inputMode]);

    useEffect(() => () => {
        headingAnimRef.current?.cancel();
        bodyAnimRef.current?.cancel();
    }, []);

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
                            ? "group flex w-full cursor-pointer select-none items-center justify-start rounded-lg px-4 py-2 text-left text-ink outline-none hover:bg-surface-muted data-[active]:bg-surface-muted focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary active:scale-[0.98] motion-safe:transition-transform motion-safe:duration-150 motion-safe:ease-out"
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
        <div className={`flex h-[100dvh] w-[100vw] max-w-full overflow-hidden ${isSignedIn ? "bg-canvas md:bg-surface-muted" : "bg-canvas"}`}>
        <AppRail />
        {/* sm+: section sidebar sits on canvas with left squircle corners meeting AppRail
            on tablet/laptop (md+) and a right divider separating it from the main content. */}
        <aside className={`account-sidebar hidden sm:flex h-[100dvh] w-57 shrink-0 flex-col overflow-y-auto border-r border-border bg-canvas px-3 text-ink ${isSignedIn ? RAIL_PANEL_CORNERS : ""}`}>
            <div className="flex min-h-[90px] shrink-0 flex-wrap items-center gap-x-3 px-4">
                {!isSignedIn && <BrandWordmark as="h3" onClick={() => navigate('/')} className="cursor-pointer text-ink opacity-[0.85] transition-opacity duration-300 hover:opacity-[1]" />}
                {title && <>
                    {!isSignedIn && <span className="text-ink-muted/50 text-xl font-light select-none">/</span>}
                    <h3 className="whitespace-nowrap text-ink-muted text-xl">{title}</h3>
                </>}
            </div>
            <div className="pt-2 pb-6">{sectionList(true)}</div>
        </aside>
        <div className="account-vt-stage account-pane">
            <PanelBackdrop open={panelOpen} onClose={onPanelClose} />
            <div className="account-pane__inner">
                <header className="account-pane__top">
                    {title && (
                        <Breadcrumb aria-label={dc("Breadcrumb")}>
                            <BreadcrumbList>
                                <BreadcrumbItem>{title}</BreadcrumbItem>
                                <BreadcrumbSeparator />
                                <BreadcrumbItem><BreadcrumbPage>{items[selected]}</BreadcrumbPage></BreadcrumbItem>
                            </BreadcrumbList>
                        </Breadcrumb>
                    )}
                    <div className="account-pane__utilities md:hidden">
                        {!isSignedIn && <ReviewButton type="button" variant="outline" aria-label={dc("Home")} className="account-pane__tool account-pane__icon-tool sm:hidden" onClick={() => navigate('/')}><Icon path={mdiHome} /></ReviewButton>}
                        {isSignedIn
                            ? <button ref={navButton} type="button" data-variant="outline" aria-label={dc("Open menu")} aria-expanded={navOpen} aria-haspopup="dialog" onClick={() => setNavOpen(true)} className={buttonVariants({ variant: "outline", className: "account-pane__tool account-pane__icon-tool" })}><Icon path={mdiMenu} /></button>
                            : <ReviewButton type="button" variant="outline" aria-label={menuOpen ? dc("Hide sections") : dc("Show sections")} aria-expanded={menuOpen} onClick={() => setMenuOpen((open) => !open)} className="account-pane__tool account-pane__icon-tool sm:hidden"><Icon path={menuOpen ? mdiClose : mdiMenu} /></ReviewButton>}
                    </div>
                    {isSignedIn && <AppNavMenu open={navOpen} onOpenChange={setNavOpen} anchorRef={navButton} activeSection={selected} />}
                </header>
                <div className={menuOpen ? "account-pane__section-menu flex animate-account-menu sm:hidden" : "hidden"}>
                    {sectionList(false)}
                </div>
                <main aria-labelledby={headingId} className={`account-pane__main ${menuOpen ? "hidden sm:flex" : "flex animate-account-content"}`}>
                    <div className="account-pane__titlebar">
                        <h1 ref={headingRef} id={headingId}>{items[selected]}</h1>
                        {headerActions && <div className="account-pane__actions">{headerActions}</div>}
                    </div>
                    <div ref={sectionBodyRef} className="account-pane__body [&>ul]:px-0 sm:[&>ul]:px-5">
                        {children}
                    </div>
                </main>
            </div>
        </div>
        </div>
    );
};

export default AccountLayout;
