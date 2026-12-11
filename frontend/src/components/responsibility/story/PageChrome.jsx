import {useRef,useState} from 'react';
import {Link} from 'react-router-dom';
import { AppNavMenu, useAppNavAvailable } from '@/components/ui/AppRail';
import { Moon, RefreshCw, Sun, LoaderCircle, MenuIcon } from './ui/icons';
import { Breadcrumb, BreadcrumbEllipsis, BreadcrumbItem, BreadcrumbLink, BreadcrumbList, BreadcrumbPage, BreadcrumbSeparator } from './ui/breadcrumb';
import { Button } from '@/components/responsibility/ui/button';
import { CaseSearch, CaseFilters } from './CaseBrowser';
import HoverLabel from '@/components/ui/HoverLabel';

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
  return <><Button ref={button} type="button" variant="outline" size="icon" className="review-nav-toggle review-icon-action compact-icon-action md:hidden" aria-label="Open menu" aria-expanded={open} aria-haspopup="dialog" onClick={()=>setOpen(true)}><MenuIcon aria-hidden="true"/></Button><AppNavMenu open={open} onOpenChange={setOpen} anchorRef={button}/></>;
}

export function ReviewTopBar({ theme, setTheme, caseId }) {
  return <header className="review-topbar" data-testid="original-topbar">
    <div className="review-topbar-lead"><ReviewBreadcrumb caseId={caseId} /></div>
    <div className="review-topbar-actions">
    {SHOW_THEME_TOGGLE && <HoverLabel label={theme === 'dark' ? 'Switch to light mode' : 'Switch to dark mode'} side="bottom" delay={400}><Button type="button" variant="outline" size="icon-sm" className="review-theme-toggle compact-icon-action" aria-label="Dark mode" aria-pressed={theme === 'dark'} onClick={() => setTheme(theme === 'dark' ? 'light' : 'dark')}>{theme === 'dark' ? <Sun aria-hidden="true" /> : <Moon aria-hidden="true" />}</Button></HoverLabel>}<AppNavButton /></div>
  </header>;
}

export function CaseHeader({ input, setInput, cases, onSelect, clearCase, refreshCase, filters, onFilter, caseOpen, refreshing = false, searchLoading = false, searchError = false, onOpenId }) {
  // The heading and its filter, refresh and search controls share one row, in that order.
  return <div className="case-header-row" data-testid="original-case-header">
    <h1 className="text-3xl font-bold tracking-tight">Responsibility review</h1>
    <div className="case-toolbar" data-case-open={caseOpen}>
      {!caseOpen && <CaseFilters value={filters} onApply={onFilter} />}
      <HoverLabel label={refreshing ? 'Refreshing cases' : 'Refresh cases'} delay={400}><Button type="button" variant="outline" aria-label={refreshing ? 'Refreshing cases' : 'Refresh cases'} disabled={refreshing} aria-busy={refreshing} onClick={refreshCase} size="icon" className="case-refresh review-icon-action compact-icon-action">{refreshing ? <LoaderCircle className="icon-spin" /> : <RefreshCw />}</Button></HoverLabel>
      <CaseSearch cases={cases} input={input} setInput={setInput} onSelect={onSelect} clearCase={clearCase} loading={searchLoading} error={searchError} onOpenId={onOpenId} />
    </div>
  </div>;
}
