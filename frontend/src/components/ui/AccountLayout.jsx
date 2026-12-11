import { useTranslation as useCopyLanguage } from "react-i18next";
import { websiteCopy as dc } from "../../i18nCopy";
import { useState, useEffect, useLayoutEffect, useRef, useId } from 'react';
import { Link, useLocation } from 'react-router-dom';
import Icon from '@/components/icons/Icon.jsx';
import { mdiClose, mdiHome, mdiMenu } from '@mdi/js';
import { useViewNavigate } from "../../hooks/useViewNavigate";
import { useInputMode } from "../../hooks/useInputMode";
import { EASE_OUT, animateSwapElement } from "../../lib/motion";
import BrandWordmark from './BrandWordmark';
import AppRail, { AppNavMenu, RAIL_PANEL_CORNERS } from './AppRail';
import { useAuth } from '@clerk/clerk-react';
import { Breadcrumb, BreadcrumbItem, BreadcrumbList, BreadcrumbPage, BreadcrumbSeparator } from '../responsibility/story/ui/breadcrumb';
import { Button as ReviewButton } from '../responsibility/ui/button';
import './account-pane.css';
import './spring-motion.css';

/** @param {{ items: string[], selected: number, onSelect: (index: number) => void, title?: string, children?: import("react").ReactNode, headerActions?: import("react").ReactNode, startOnContent?: boolean }} props */
const AccountLayout = ({ items, selected, onSelect, title, children, headerActions = null, startOnContent = false }) => {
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

        // The Liquid Glass swap: the title clears out of a blur, then the section rises in 60 ms behind it.
        const dir = selected > prev.selected ? 1 : -1;
        headingAnimRef.current = animateSwapElement(headingRef.current, { y: dir * 6, blur: 6, duration: 300 });
        bodyAnimRef.current = animateSwapElement(sectionBodyRef.current, { y: dir * 16, duration: 320, delay: 60, easing: EASE_OUT });
    }, [selected, location.pathname, menuOpen]);

    // sm+ side panel: one indicator slides (on a spring, see spring-motion.css) to the selected section.
    const panelListRef = useRef(null);
    const indicatorRef = useRef(null);
    useLayoutEffect(() => {
        const list = panelListRef.current, indicator = indicatorRef.current;
        if (!list || !indicator) return undefined;
        const place = () => {
            const item = list.querySelector('[data-active]');
            if (!item || !item.offsetHeight) { indicator.removeAttribute('data-ready'); return; }
            indicator.style.height = `${item.offsetHeight}px`;
            indicator.style.transform = `translateY(${item.offsetTop}px)`;
            // Appear in place first; transitions only apply once it has a position.
            if (!indicator.hasAttribute('data-ready')) requestAnimationFrame(() => indicator.setAttribute('data-ready', ''));
        };
        place();
        const observer = new ResizeObserver(place);
        observer.observe(list);
        return () => observer.disconnect();
    }, [selected, items.length]);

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
        <ul ref={inPanel ? panelListRef : undefined} data-indicator={inPanel || undefined} className={`flex w-full flex-col items-start gap-1 ${inPanel ? "account-section-list relative" : ""}`}>
            {inPanel && <li aria-hidden="true" ref={indicatorRef} className="account-section-indicator" />}
            {items.map((item, i) => (
                <li key={i} className="w-full max-w-full">
                    <ReviewButton variant="ghost" size="sm"
                        type="button"
                        onClick={() => { onSelect(i); setMenuOpen(false); }}
                        aria-current={selected === i ? "true" : undefined}
                        data-active={selected === i || undefined}
                        className={inPanel
                            ? "group flex w-full cursor-pointer select-none items-center justify-start account-squircle-control px-4 py-2 text-left text-ink outline-none hover:bg-transparent dark:hover:bg-transparent data-[active]:bg-surface-muted focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-focus active:scale-[0.98] motion-safe:transition-transform motion-safe:duration-150 motion-safe:ease-out"
                            : `flex w-full cursor-pointer select-none items-center justify-start account-squircle-control px-4 py-2 text-left transition-[background-color,transform] duration-150 ease-out focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-focus active:scale-[0.99] ${selected === i ? "bg-surface-muted text-ink" : "text-ink active:bg-surface-muted/60"}`}
                    >
                        <span className={`block break-words font-semibold leading-snug ${inPanel
                            ? "text-lg opacity-70 group-hover:opacity-100 group-focus-visible:opacity-100 group-data-[active]:opacity-100 motion-safe:transition-opacity motion-safe:duration-150 motion-safe:ease-out"
                            : "text-xl"}`}>{item}</span>
                    </ReviewButton>
                </li>
            ))}
        </ul>
    );

    return (
        <div className={`account-layout flex h-[100dvh] w-[100vw] max-w-full overflow-hidden ${isSignedIn ? "bg-canvas md:bg-surface-muted" : "bg-canvas"}`}>
        <AppRail />
        {/* sm+: section sidebar sits on canvas with left squircle corners meeting AppRail
            on tablet/laptop (md+) and a right divider separating it from the main content. */}
        <aside className={`account-sidebar hidden sm:flex h-[100dvh] w-57 shrink-0 flex-col overflow-y-auto border-r border-border bg-canvas px-3 text-ink ${isSignedIn ? RAIL_PANEL_CORNERS : ""}`}>
            <div className="account-sidebar__header flex shrink-0 flex-wrap items-center gap-x-3 px-4">
                {!isSignedIn && <BrandWordmark as={Link} to="/" viewTransition aria-label={dc("Home")} className="cursor-pointer text-ink opacity-85 transition-opacity duration-300 hover:opacity-100" />}
                {title && <>
                    {!isSignedIn && <span className="text-ink-muted/50 text-xl font-light select-none">/</span>}
                    <h3 className="whitespace-nowrap text-ink-muted text-xl">{title}</h3>
                </>}
            </div>
            <div className="pt-4 pb-6">{sectionList(true)}</div>
        </aside>
        <div className="account-vt-stage account-pane">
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
                            ? <ReviewButton ref={navButton} type="button" variant="outline" aria-label={dc("Open menu")} aria-expanded={navOpen} aria-haspopup="dialog" onClick={() => setNavOpen(true)} className="account-pane__tool account-pane__icon-tool"><Icon path={mdiMenu} /></ReviewButton>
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
