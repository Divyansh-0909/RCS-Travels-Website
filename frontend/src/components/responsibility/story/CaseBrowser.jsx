import { useCallback, useEffect, useId, useMemo, useRef, useState } from 'react';
import ListFilterPopover from "@/components/ui/ListFilterPopover";
import EmptyState from "@/components/ui/EmptyState";
import { useIsMobile } from '@/hooks/useIsMobile';
import { ChevronRight, Copy, ListFilter, Search, X, CalendarDays, Users, SourceIcon, CaseStatusIcon, LoaderCircle, Check, CircleAlert, SearchX, RefreshCw } from './ui/icons';
import { Feedback } from './ui/feedback';
import { flexRender, getCoreRowModel, useReactTable } from '@tanstack/react-table';
import { Button, buttonVariants } from '@/components/responsibility/ui/button';
import { Badge } from '@/components/responsibility/ui/badge';
import { Avatar, AvatarFallback } from '@/components/responsibility/ui/avatar';
import { Label } from '@/components/responsibility/ui/label';
import { Tooltip, TooltipContent, TooltipProvider, TooltipTrigger } from './ui/tooltip';
import { Combobox, ComboboxClear, ComboboxInput, ComboboxContent, ComboboxList, ComboboxItem, ComboboxEmpty } from './ui/case-combobox';
import { Table, TableHeader, TableBody, TableRow, TableHead, TableCell, TableCaption } from './ui/table';
import { Bone, CaseRowsSkeleton, SuggestionsSkeleton } from './ReviewSkeletons';

export const DEFAULT_FILTERS = { status: 'all', reporter: 'all', period: 'all' };
const dateFormat = new Intl.DateTimeFormat('en-IN', { day: 'numeric', month: 'short', timeZone: 'Asia/Kolkata' });
const timeFormat = new Intl.DateTimeFormat('en-IN', { hour: 'numeric', minute: '2-digit', hour12: true, timeZone: 'Asia/Kolkata' });
const SHORT_STATUS = { 'Needs review': 'Review', 'In review': 'Processing', 'Waiting for details': 'Waiting' };
function StatusBadge({ status }) {
  const short = SHORT_STATUS[status];
  return (
    <Badge variant="secondary" className="case-status relative w-max max-w-none whitespace-nowrap" data-case-status={status} title={short ? status : undefined}>
      <CaseStatusIcon status={status} data-icon="inline-start" className="size-3" />
      {short && <span className="sr-only">{status}</span>}
      <span aria-hidden={short ? true : undefined}>{short ?? status}</span>
    </Badge>
  );
}

function CaseReporter({ reporter, reporterInitial }) {
  return (
    <span className="source-label">
      {(reporter === 'Driver' || reporter === 'Rider') && (
        <Avatar className="size-6" aria-hidden="true">
          <AvatarFallback className="text-xs">{reporterInitial || reporter[0]}</AvatarFallback>
        </Avatar>
      )}
      {reporter === 'Booking record' && (
        <span className="grid size-6 shrink-0 place-items-center" aria-hidden="true">
          <SourceIcon by={reporter} monochrome />
        </span>
      )}
      {reporter}
    </span>
  );
}

export function CaseSearch({ cases, input, setInput, onSelect, clearCase, loading = false, error = false, onOpenId }) {
  const [open, setOpen] = useState(false), [selected, setSelected] = useState(null);
  // Phones get a placeholder short enough to show in full beside the filter and refresh buttons.
  const isMobile = useIsMobile();
  return <Combobox items={cases} value={input ? selected : null} inputValue={input}
    onInputValueChange={setInput} onValueChange={item => { setSelected(item); if (item) { onSelect(item); setOpen(false); } }}
    itemToStringLabel={item => item.id} autoHighlight open={open && !!input.trim()} onOpenChange={setOpen}
    filter={null}>
    <div className="case-search relative min-w-0">
      <Label htmlFor="responsibility-case-id" className="sr-only">Search cases</Label>
      <ComboboxInput id="responsibility-case-id" aria-label="Search cases" placeholder={isMobile ? "Case or booking ID" : "Search case or booking ID"} autoComplete="off" maxLength={200} onKeyDown={event => { if (event.key === "Enter" && !cases.length && !loading && !error && input.trim()) { event.preventDefault(); onOpenId?.(input.trim()); setOpen(false); } }} className="case-search-field review-squircle-field" />
      <Search className="pointer-events-none absolute left-3 top-1/2 size-4 -translate-y-1/2 text-ink-muted" aria-hidden="true" />
      {input && <ComboboxClear keepMounted type="button" aria-label="Clear search" onClick={() => { clearCase(); setOpen(false); }} className={buttonVariants({ variant: 'ghost', size: 'icon', className: 'responsibility-input-action absolute right-0 top-1/2 size-11 -translate-y-1/2 opacity-80 hover:bg-transparent hover:text-inherit hover:opacity-100 dark:hover:bg-transparent' })}><X aria-hidden="true" /></ComboboxClear>}
    </div>
    <ComboboxContent><ComboboxEmpty className={loading ? "text-sm empty:hidden" : undefined}>{loading ? <SuggestionsSkeleton /> : <span className="option-label"><SearchX size={16} />{error ? "Search is unavailable. Try refreshing." : "No matching open cases. Enter a full case ID to open it."}</span>}</ComboboxEmpty><ComboboxList>{item => <ComboboxItem key={item.id} value={item}>
      <span className="flex w-full items-center justify-between gap-3"><span className="font-medium">{item.id}</span><ChevronRight aria-hidden="true" size={14} /></span>
      <span className="text-xs text-ink-muted">{item.booking} · {item.status}</span>
    </ComboboxItem>}</ComboboxList></ComboboxContent>
  </Combobox>;
}

export function CaseFilters({ value, onApply }) {
  const fields = [
    { key: 'status', label: 'Review status', options: [
      ['all', 'All open cases'], ['Needs review', 'Needs review'], ['In review', 'In review'], ['Waiting for details', 'Waiting for details'],
    ].map(([id, title]) => [id, <>{id === 'all' ? <ListFilter size={16} /> : <CaseStatusIcon status={id} size={16} />}<span>{title}</span></>]) },
    { key: 'reporter', label: 'Reported by', options: [
      ['all', 'Anyone'], ['Driver', 'Driver'], ['Rider', 'Rider'], ['Booking record', 'Booking record'],
    ].map(([id, title]) => [id, <>{id === 'all' ? <Users size={16} /> : <SourceIcon by={id} monochrome />}<span>{title}</span></>]) },
    { key: 'period', label: 'Opened', icon: CalendarDays, options: [['all', 'Any time'], ['today', 'Today'], ['week', 'Last 7 days'], ['month', 'Last 30 days']] },
  ].map(field => ({ ...field, type: 'select' }));
  return <ListFilterPopover idPrefix="case-filter" title="Filter cases" triggerLabel="Filter cases"
    description="Choose which open cases to show." fields={fields} value={value} defaults={DEFAULT_FILTERS}
    onApply={onApply} count={Object.values(value).filter(item => item !== 'all').length} />;
}

function CaseIdCopy({ id, onCopy }) {
  const [open, setOpen] = useState(false), tooltipId = useId();
  const [state, setState] = useState('idle'), timer = useRef(null), mounted = useRef(true);
  useEffect(() => { mounted.current = true; return () => { mounted.current = false; clearTimeout(timer.current); }; }, []);
  function reportState(next) {
    if (!mounted.current) return;
    clearTimeout(timer.current); setState(next);
    if (next === 'success') timer.current = setTimeout(() => setState('idle'), 2000);
  }
  const Icon = state === 'loading' ? LoaderCircle : state === 'success' ? Check : state === 'error' ? CircleAlert : Copy;
  const tooltip = state === 'loading' ? 'Copying case ID' : state === 'success' ? 'Copied' : state === 'error' ? 'Copy failed. Try again' : 'Copy case ID';
  return <Tooltip open={open} onOpenChange={setOpen}>
    <TooltipTrigger render={<Button variant="ghost" size="icon" />} type="button" aria-label={'Copy case ID ' + id} aria-describedby={open ? tooltipId : undefined} disabled={state === 'loading'} aria-busy={state === 'loading'} data-copy-state={state}
      className="case-id-copy"
      onClick={event => { event.stopPropagation(); onCopy([id], reportState); }}><Icon className={state === 'loading' ? 'icon-spin' : ''} /></TooltipTrigger>
    <TooltipContent id={tooltipId}>{tooltip}</TooltipContent>
  </Tooltip>;
}

export function OpenCasesTable({ cases, total, onSelect, onReset, footerRef, loading = false, error = false, onRetry, direction = "desc", onDirectionChange, pageIndex = 0, pageSize = 5, onPrevious, onNext, hasNext = false, filtered = false }) {
  const [copyNotice, setCopyNotice] = useState(null);
  const sorting = [{ id: "opened", desc: direction === "desc" }];
  const sortRef = useRef({ direction, onDirectionChange });
  useEffect(() => { sortRef.current = { direction, onDirectionChange }; }, [direction, onDirectionChange]);
  const lastCopy = useRef({ ids: [], reportState: null });
  // Keep cell component identities stable when the page changes input mode.
  const selectCase = useRef(onSelect);
  useEffect(() => { selectCase.current = onSelect; }, [onSelect]);
  const copyIds = useCallback(async (ids, reportState) => { lastCopy.current = { ids, reportState }; reportState?.('loading'); setCopyNotice({ kind: 'loading', text: 'Copying case IDs…' }); try { await navigator.clipboard.writeText(ids.join('\n')); reportState?.('success'); setCopyNotice({ kind: 'success', text: ids.length === 1 ? 'Case ID copied.' : `${ids.length} case IDs copied.` }); return true; } catch { reportState?.('error'); setCopyNotice({ kind: 'error', text: 'Copy failed. Please try again.' }); return false; } }, []);

  const columns = useMemo(() => [
    { accessorKey: 'id', header: 'Case', cell: ({ row }) => <div className="case-id-cell"><CaseIdCopy id={row.original.id} onCopy={copyIds} /><Button variant="ghost" size="sm" className="case-id-link" onClick={() => selectCase.current(row.original)} aria-label={'Review case ' + row.original.id}>{row.original.id}</Button></div> },
    { accessorKey: 'status', header: 'Status', cell: ({ row }) => <StatusBadge status={row.original.status} /> },
    { accessorKey: 'booking', header: 'Booking' },
    { accessorKey: 'reporter', header: 'Reported by', cell: ({ row }) => <CaseReporter reporter={row.original.reporter} reporterInitial={row.original.reporterInitial} /> },
    { accessorKey: 'opened', header: () => <Button variant="ghost" className="table-sort-button" onClick={() => sortRef.current.onDirectionChange(sortRef.current.direction === "desc" ? "asc" : "desc")}>Opened</Button>, cell: ({ row }) => <time dateTime={row.original.opened} title={dateFormat.format(new Date(row.original.opened)) + ', ' + timeFormat.format(new Date(row.original.opened)).toUpperCase()}>{dateFormat.format(new Date(row.original.opened))}<span className="case-opened-time">{timeFormat.format(new Date(row.original.opened)).toUpperCase()}</span></time> },
  ], [copyIds]);
  const tableCases = useMemo(() => loading || error ? [] : cases, [loading, error, cases]);
  // React Compiler is not enabled; this controlled TanStack table uses its normal React API.
  // eslint-disable-next-line react-hooks/incompatible-library
  const table = useReactTable({ data: tableCases, columns, state: { sorting, pagination: { pageIndex, pageSize } }, getRowId: row => row.id, getCoreRowModel: getCoreRowModel(), manualSorting: true, manualPagination: true, pageCount: Math.max(1, Math.ceil(total / pageSize)) });
  return <TooltipProvider><section className="open-cases" aria-label="Open responsibility cases">
    <div className="case-table-frame">
      <Table><TableCaption className="sr-only">Open responsibility cases. Select a case row or case ID to review it. Dates and times are in India time.</TableCaption>
        <TableHeader>{table.getHeaderGroups().map(group => <TableRow key={group.id}>{group.headers.map(header => <TableHead key={header.id} data-column={header.column.id} aria-sort={header.column.getIsSorted() ? header.column.getIsSorted() === 'desc' ? 'descending' : 'ascending' : undefined}>{flexRender(header.column.columnDef.header, header.getContext())}</TableHead>)}</TableRow>)}</TableHeader>
        <TableBody aria-busy={loading || undefined}>{loading ? <CaseRowsSkeleton rows={pageSize} /> : error || !cases.length ?
          <CaseTableEmpty error={error} total={total} filtered={filtered} onRetry={onRetry} onReset={onReset} />
          : table.getRowModel().rows.map(row =>
            <TableRow
              key={row.id}
              className="case-row"
              onClick=
              {
                event =>
                  { if (!event.target.closest('button, a, input, select, textarea, [role=button], [role=checkbox], [role=menuitem]')) selectCase.current(row.original); }
              }
            >
              {row.getVisibleCells().map(cell => <TableCell data-column={cell.column.id} key={cell.id}>{flexRender(cell.column.columnDef.cell, cell.getContext())}</TableCell>)}
            </TableRow>)}
        </TableBody>
      </Table>
    </div>
    <CasePagination footerRef={footerRef} loading={loading} error={error} cases={cases} total={total} pageIndex={pageIndex} pageSize={pageSize} pageCount={table.getPageCount()} onPrevious={onPrevious} onNext={onNext} hasNext={hasNext} />
    {copyNotice && <Feedback kind={copyNotice.kind} action={copyNotice.kind === 'error' ? <Button variant="outline" size="sm" className="compact-action" onClick={() => copyIds(lastCopy.current.ids, lastCopy.current.reportState)}><RefreshCw />Retry</Button> : null}>{copyNotice.text}</Feedback>}
  </section></TooltipProvider>;
}

function CaseTableEmpty({ error, total, filtered, onRetry, onReset }) {
  const noOpenCases = total === 0 && !filtered;
  return (
    <TableRow><TableCell colSpan={5} className="h-40 text-center">
      {error ? (
        <div className="case-empty-state">
          <Feedback kind="error">Couldn’t load cases.</Feedback>
          <Button variant="outline" size="sm" onClick={onRetry}><RefreshCw />Retry</Button>
        </div>
      ) : (
        <EmptyState tone="light" glyph={noOpenCases ? 'none' : 'search'}
          title={noOpenCases ? 'No open cases' : 'No matching cases'}
          message={noOpenCases ? 'Cases needing a review will appear here.' : 'Try another search or reset the filters.'}
          secondaryAction={noOpenCases ? undefined : { label: 'Clear search and filters', onClick: onReset }} />
      )}
    </TableCell></TableRow>
  );
}
function CasePagination({ footerRef, loading, error, cases, total, pageIndex, pageSize, pageCount, onPrevious, onNext, hasNext }) {
  return (<div ref={footerRef} className="case-table-footer" role="group" aria-label="Case list pagination">
    <div className="chapter-actions-frame"><div className="chapter-actions-inner case-table-footer-content">
      <div className="flex flex-wrap items-center gap-3"><p>{loading ? <Bone w="9rem" /> : error ? 'Cases unavailable' : <><span className="hidden sm:inline">{`${cases.length ? pageIndex * pageSize + 1 : 0}-${Math.min(pageIndex * pageSize + cases.length, total)} of `} {total} open cases</span></>}</p></div>
      <div className="case-pagination-controls flex flex-wrap items-center gap-2"><span>{loading ? <Bone w="5rem" /> : <>Page {pageIndex + 1} of {Math.max(1, pageCount)}</>}</span><Button variant="outline" size="sm" className="compact-action" onClick={onPrevious} disabled={loading || !!error || pageIndex === 0}>Previous</Button><Button size="sm" className="primary-action compact-action" onClick={onNext} disabled={loading || !!error || !hasNext}>Next</Button></div>
    </div></div>
  </div>);
}
