import {useRef,useState} from 'react';
import {Link} from 'react-router-dom';
import { AppNavMenu, useAppNavAvailable } from '@/components/ui/AppRail';
import { Moon, RefreshCw, Sun, LoaderCircle, MenuIcon } from './ui/icons';
import { Breadcrumb, BreadcrumbEllipsis, BreadcrumbItem, BreadcrumbLink, BreadcrumbList, BreadcrumbPage, BreadcrumbSeparator } from './ui/breadcrumb';
import { Button } from '@/components/responsibility/ui/button';
import { CaseSearch, CaseFilters } from './CaseBrowser';

// Keep the compact control sizes from the approved Responsibility review design.
export const ORIGINAL_CASE_INPUT = 'relative h-auto min-h-9 bg-surface py-[7px] pl-[2.125rem] pr-11 text-base leading-5 sm:text-sm';
export const ORIGINAL_REFRESH_ACTION = "relative min-h-9 min-w-11 shrink-0 gap-1.5 px-3 py-[7px] text-sm leading-5 before:absolute before:inset-x-0 before:-inset-y-[5px] before:content-['']";
export const ORIGINAL_SAVE_ACTION = "relative min-h-9 w-fit max-w-full self-end gap-1.5 px-3 py-2 text-sm leading-5 before:absolute before:inset-x-0 before:-inset-y-1 before:content-[''] sm:shrink-0 sm:self-center";

// The theme switch is a development aid; production follows the app-wide theme setting.
const SHOW_THEME_TOGGLE = import.meta.env.DEV;

// Where the reviewer is: Admin Dashboard > Responsibility review (> the open case).
function ReviewBreadcrumb({ caseId }) {
  return <Breadcrumb aria-label="Breadcrumb"><BreadcrumbList>
    <BreadcrumbItem><BreadcrumbLink render={<Link to="/dashboard" viewTransition />}>Admin Dashboard</BreadcrumbLink></BreadcrumbItem>
    <BreadcrumbSeparator />
    <BreadcrumbItem>{caseId ? <BreadcrumbLink render={<Link to="/dashboard/responsibility" aria-label="Responsibility review" />}><span className="crumb-full">Responsibility review</span><BreadcrumbEllipsis className="crumb-short" /></BreadcrumbLink> : <BreadcrumbPage>Responsibility review</BreadcrumbPage>}</BreadcrumbItem>
    {caseId && <><BreadcrumbSeparator /><BreadcrumbItem><BreadcrumbPage>Case {caseId}</BreadcrumbPage></BreadcrumbItem></>}
  </BreadcrumbList></Breadcrumb>;
}

// Phones have no rail: this button, styled like the Filter button and placed at the right of the top bar, opens the same links full screen.
function AppNavButton() {
  const [open,setOpen]=useState(false),button=useRef(null);
  if(!useAppNavAvailable())return null;
  return <><span ref={button} className="inline-flex md:hidden"><Button type="button" variant="outline" className={'review-nav-toggle review-icon-action '+ORIGINAL_REFRESH_ACTION} aria-label="Open menu" aria-expanded={open} aria-haspopup="dialog" title="Menu" onClick={()=>setOpen(true)}><MenuIcon aria-hidden="true"/></Button></span><AppNavMenu open={open} onOpenChange={setOpen} anchorRef={button}/></>;
}

export function ReviewTopBar({ theme, setTheme, caseId }) {
  return <header className="review-topbar" data-testid="original-topbar">
    <div className="review-topbar-lead"><ReviewBreadcrumb caseId={caseId} /></div>
    <div className="review-topbar-actions">
    {SHOW_THEME_TOGGLE && <Button type="button" variant="outline" size="icon-sm" className="review-theme-toggle review-icon-action" aria-label="Dark mode" aria-pressed={theme === 'dark'} title={theme === 'dark' ? 'Switch to light mode' : 'Switch to dark mode'} onClick={() => setTheme(theme === 'dark' ? 'light' : 'dark')}>{theme === 'dark' ? <Sun aria-hidden="true" /> : <Moon aria-hidden="true" />}</Button>}<AppNavButton /></div>
  </header>;
}

export function CaseHeader({ input, setInput, cases, onSelect, clearCase, refreshCase, filters, onFilter, caseOpen, refreshing = false, searchLoading = false, searchError = false, onOpenId }) {
  // The heading and its filter, refresh and search controls share one row, in that order.
  return <div className="case-header-row" data-testid="original-case-header">
    <h1 className="text-[1.75rem] font-bold leading-9 tracking-[-0.02em] sm:text-[2rem] sm:leading-10">Responsibility review</h1>
    <div className="case-toolbar control-search-expand" data-case-open={caseOpen}>
      {!caseOpen && <CaseFilters value={filters} onApply={onFilter} actionClassName={ORIGINAL_REFRESH_ACTION} />}
      <Button type="button" variant="outline" aria-label={refreshing ? 'Refreshing cases' : 'Refresh cases'} disabled={refreshing} aria-busy={refreshing} onClick={refreshCase} title="Refresh cases" className={"case-refresh review-icon-action " + ORIGINAL_REFRESH_ACTION}>{refreshing ? <LoaderCircle className="icon-spin" /> : <RefreshCw />}</Button>
      <CaseSearch cases={cases} input={input} setInput={setInput} onSelect={onSelect} clearCase={clearCase} inputClassName={ORIGINAL_CASE_INPUT} loading={searchLoading} error={searchError} onOpenId={onOpenId} />
    </div>
  </div>;
}
