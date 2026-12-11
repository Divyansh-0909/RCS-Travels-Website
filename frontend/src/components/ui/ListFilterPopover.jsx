import { useEffect, useRef, useState } from 'react';
import { cn } from '@/components/responsibility/utils';
import { Button, buttonVariants } from '@/components/responsibility/ui/button';
import { Badge } from '@/components/responsibility/ui/badge';
import { Label } from '@/components/responsibility/ui/label';
import { Input } from '@/components/responsibility/ui/input';
import { Select, SelectTrigger, SelectValue, SelectContent, SelectItem } from '@/components/responsibility/ui/select';
import { Popover, PopoverTrigger, PopoverContent, PopoverHeader, PopoverTitle, PopoverDescription } from '@/components/responsibility/story/ui/popover';
import { ListFilter, RotateCcw, CalendarDays } from '@/components/responsibility/story/ui/icons';
import { Calendar } from '@/components/responsibility/ui/calendar';
import { format, parseISO } from 'date-fns';
// The popover portals into `.responsibility-story-layer`, so it is styled by the
// Responsibility Review sheets. Both are scoped to that layer and page.
import '@/components/responsibility/appearance.css';
import '@/components/responsibility/story/story.css';
import './list-filter.css';
import HoverLabel from './HoverLabel';

export const ALL = 'all';

const toDate = value => (value ? parseISO(value) : undefined);
const toValue = date => (date ? format(date, 'yyyy-MM-dd') : '');

function useMediaQuery(query) {
  const [matches, setMatches] = useState(() => window.matchMedia(query).matches);
  useEffect(() => {
    const media = window.matchMedia(query);
    setMatches(media.matches);
    const onChange = event => setMatches(event.matches);
    media.addEventListener('change', onChange);
    return () => media.removeEventListener('change', onChange);
  }, [query]);
  return matches;
}

// Below 1024px (phone and tablet) the calendar opens above its field, so it never
// runs off the bottom of the filter panel or the screen.
const useOpensUpward = () => useMediaQuery('(max-width: 1023px)');

// From tablet width up the filter panel opens leftward from its button (right edges
// aligned); on phones it keeps opening rightward.
const useOpensLeftward = () => useMediaQuery('(min-width: 768px)');

// Values are YYYY-MM-DD strings ('' = unset). A single date lets a list
// keep either boundary optional while using the same calendar as a date range.
function DateField({ id, from, to, onChange, range = false, placeholder = range ? 'Pick a date range' : 'Pick a date' }) {
  const upward = useOpensUpward();
  const start = toDate(from);
  const end = toDate(to);
  const startText = start && format(start, 'd MMM yyyy');
  const text = startText && range && end ? `${startText} – ${format(end, 'd MMM yyyy')}` : startText;
  return <Popover>
    <PopoverTrigger id={id} data-slot="button" data-variant="outline" className={cn(buttonVariants({ variant: 'outline' }), 'responsibility-input-action case-filter-input list-filter-date w-full justify-start gap-2 text-left font-normal', !text && 'text-ink-muted')}>
      <CalendarDays size={16} aria-hidden="true" className="shrink-0" />
      <span className="min-w-0 truncate">{text ?? placeholder}</span>
    </PopoverTrigger>
    <PopoverContent morph side={upward ? 'top' : 'bottom'} align="start" className="list-filter-calendar w-auto gap-0 p-0">
      {range
        ? <Calendar mode="range" numberOfMonths={1} defaultMonth={start ?? end} selected={start || end ? { from: start, to: end } : undefined} onSelect={next => onChange(toValue(next?.from), toValue(next?.to))} />
        : <Calendar mode="single" defaultMonth={start} selected={start} onSelect={next => onChange(toValue(next))} />}
    </PopoverContent>
  </Popover>;
}

/**
 * The Responsibility Review filter (button + popover) for any list page.
 *
 * fields: one entry per control, in order.
 *   { key, label, type: 'select', options: [[value, label], ...] }   value ALL means "no filter"
 *   { key, label, type: 'text' | 'tel' | 'date', placeholder }         '' means "no filter"
 *   { key: [fromKey, toKey], label, type: 'date-range', placeholder }   shared range picker
 * value: the applied values, keyed like `fields`. defaults: the cleared values.
 * onApply(next) runs for Apply (the draft) and Reset (the defaults).
 */
export default function ListFilterPopover({ title, description, fields, value, defaults, onApply, count = 0, triggerLabel, resetLabel = 'Reset', applyLabel = 'Apply', triggerClassName, idPrefix = 'list-filter' }) {
  const [open, setOpen] = useState(false), [draft, setDraft] = useState(value);
  const leftward = useOpensLeftward();
  const openSelectsRef = useRef(new Set());
  const suppressOutsideDismissRef = useRef(false);
  const suppressEscapeDismissRef = useRef(false);
  useEffect(() => {
    if (!open) {
      openSelectsRef.current.clear();
      suppressOutsideDismissRef.current = false;
      suppressEscapeDismissRef.current = false;
      return;
    }
    // Radix Select sets body { pointer-events: none } while open, so a second
    // click / double-click on a filter input hits <html> outside Base UI's popup
    // tree and looks like an outside press unless captured before Radix closes.
    function onPointerDownCapture(event) {
      suppressOutsideDismissRef.current =
        openSelectsRef.current.size > 0 && !event.target?.closest?.('[data-slot="select-content"]');
    }
    function onKeyDownCapture(event) {
      if (event.key === 'Escape') {
        suppressEscapeDismissRef.current = openSelectsRef.current.size > 0;
      }
    }
    window.addEventListener('pointerdown', onPointerDownCapture, true);
    window.addEventListener('keydown', onKeyDownCapture, true);
    return () => {
      window.removeEventListener('pointerdown', onPointerDownCapture, true);
      window.removeEventListener('keydown', onKeyDownCapture, true);
    };
  }, [open]);

  const set = (key, next) => setDraft(previous => ({ ...previous, [key]: next }));
  const label = count > 0 ? `${triggerLabel}, ${count} active` : triggerLabel;

  return <Popover open={open} onOpenChange={(next, details) => {
    if (!next) {
      const nestedOpen = openSelectsRef.current.size > 0 || Boolean(details.event?.target?.closest?.('[data-slot="select-content"]'));
      if (details.reason === 'escape-key' && (suppressEscapeDismissRef.current || nestedOpen)) {
        suppressEscapeDismissRef.current = false;
        details.cancel();
        return;
      }
      if ((details.reason === 'outside-press' || details.reason === 'focus-out') && (suppressOutsideDismissRef.current || nestedOpen)) {
        suppressOutsideDismissRef.current = false;
        details.cancel();
        return;
      }
    }
    suppressOutsideDismissRef.current = false;
    suppressEscapeDismissRef.current = false;
    if (next) setDraft(value);
    setOpen(next);
  }}>
    <HoverLabel label={label} delay={400}><PopoverTrigger data-slot="button" data-variant="outline" aria-label={label} className={cn(buttonVariants({ variant: 'outline', className: triggerClassName }), count > 0 ? 'list-filter-count' : 'list-filter-icon')}><ListFilter aria-hidden="true" />{count > 0 && <Badge variant="secondary">{count}</Badge>}</PopoverTrigger></HoverLabel>
    <PopoverContent morph align={leftward ? 'end' : 'start'} className="case-filter-popover gap-0 p-0">
      <div className="case-filter-body flex flex-col gap-4 p-2.5 pb-5">
        <PopoverHeader><PopoverTitle>{title}</PopoverTitle>{description && <PopoverDescription>{description}</PopoverDescription>}</PopoverHeader>
        {fields.map(field => {
          const id = `${idPrefix}-${Array.isArray(field.key) ? field.key[0] : field.key}`;
          if (field.type === 'select') return <div key={id} className="grid gap-2"><Label htmlFor={id}>{field.label}</Label>
            <Select value={draft[field.key]} onOpenChange={isSelectOpen => {
              if (isSelectOpen) openSelectsRef.current.add(field.key);
              else openSelectsRef.current.delete(field.key);
            }} onValueChange={next => set(field.key, next)}>
              <SelectTrigger id={id} size="sm" className="case-filter-select px-3 py-2 text-sm *:data-[slot=select-value]:flex-1">{field.icon && <field.icon size={16} aria-hidden="true" />}<SelectValue /></SelectTrigger>
              <SelectContent position="popper" className="responsibility-layer control-select-layer">{field.options.map(([optionValue, optionLabel]) => <SelectItem value={optionValue} key={optionValue}><span className="option-label">{optionLabel}</span></SelectItem>)}</SelectContent>
            </Select>
          </div>;
          if (field.type === 'date-range') {
            const [fromKey, toKey] = field.key;
            return <div key={id} className="grid gap-2"><Label htmlFor={id}>{field.label}</Label>
              <DateField id={id} from={draft[fromKey]} to={draft[toKey]} range placeholder={field.placeholder} onChange={(from, to) => setDraft(previous => ({ ...previous, [fromKey]: from, [toKey]: to }))} />
            </div>;
          }
          if (field.type === 'date') return <div key={id} className="grid gap-2"><Label htmlFor={id}>{field.label}</Label>
            <DateField id={id} from={draft[field.key]} placeholder={field.placeholder} onChange={next => set(field.key, next)} />
          </div>;
          return <div key={id} className="grid gap-2"><Label htmlFor={id}>{field.label}</Label>
            <Input id={id} type={field.type} appearance="compact" inputMode={field.type === 'tel' ? 'numeric' : undefined} autoComplete="off" placeholder={field.placeholder} value={draft[field.key]} onChange={event => set(field.key, event.target.value)} onKeyDown={event => { if (event.key === 'Enter') { event.preventDefault(); onApply(draft); setOpen(false); } }} className="case-filter-input" />
          </div>;
        })}
      </div>
      <div className="case-filter-footer flex justify-between gap-3 border-t border-border bg-surface-muted p-2.5"><Button variant="outline" size="sm" className="compact-action filter-reset-action" onClick={() => { setDraft(defaults); onApply(defaults); setOpen(false); }}><RotateCcw />{resetLabel}</Button><Button size="sm" className="primary-action compact-action" onClick={() => { onApply(draft); setOpen(false); }}>{applyLabel}</Button></div>
    </PopoverContent>
  </Popover>;
}
