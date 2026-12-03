import { createContext, useContext } from 'react';
import { Collapsible as Primitive } from '@base-ui/react/collapsible';
import * as Legacy from '../../ui/collapsible';
import * as LegacyTrace from '../../ui/trace';
import { cn } from '../../utils';
import { ChevronRight } from './icons';

// Keep historical record viewers unchanged; detail popups share the step 3 primitive.
const RecordDisclosureContext = createContext(false);
export function RecordDisclosureScope({ children }) {
  return <RecordDisclosureContext.Provider value={true}>{children}</RecordDisclosureContext.Provider>;
}
export function Collapsible(props) {
  const animate = useContext(RecordDisclosureContext);
  return animate ? <Primitive.Root data-slot="collapsible" {...props} /> : <Legacy.Collapsible {...props} />;
}
export function CollapsibleTrigger({ asChild, children, ...props }) {
  const animate = useContext(RecordDisclosureContext);
  if (!animate) return <Legacy.CollapsibleTrigger asChild={asChild} {...props}>{children}</Legacy.CollapsibleTrigger>;
  return asChild ? <Primitive.Trigger data-slot="collapsible-trigger" render={children} {...props} /> : <Primitive.Trigger data-slot="collapsible-trigger" {...props}>{children}</Primitive.Trigger>;
}
export function CollapsibleContent({ className, children, forceMount, ...props }) {
  const animate = useContext(RecordDisclosureContext);
  if (!animate) return <Legacy.CollapsibleContent className={className} forceMount={forceMount} {...props}>{children}</Legacy.CollapsibleContent>;
  return <Primitive.Panel data-slot="collapsible-content" className="record-expand-panel" keepMounted={forceMount} {...props}><div className={className}>{children}</div></Primitive.Panel>;
}
export function TraceCollapsible({ className, ...props }) {
  return <Collapsible data-slot="trace-collapsible" className={cn('min-w-0', className)} {...props} />;
}
export function TraceCollapsibleTrigger({ className, children, ...props }) {
  const animate = useContext(RecordDisclosureContext);
  if (!animate) return <LegacyTrace.TraceCollapsibleTrigger className={className} {...props}>{children}</LegacyTrace.TraceCollapsibleTrigger>;
  return <Primitive.Trigger data-slot="trace-collapsible-trigger" className={cn('group/trace flex min-h-11 w-full min-w-0 items-center gap-2 rounded-lg text-left text-sm leading-5 outline-none focus-visible:outline-solid focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary', className)} {...props}>{children}<ChevronRight aria-hidden="true" className="record-expand-chevron ml-auto size-4 shrink-0 text-ink-muted group-aria-expanded/trace:rotate-90" /></Primitive.Trigger>;
}
export function TraceCollapsibleContent({ className, children, keepMounted = false, ...props }) {
  const animate = useContext(RecordDisclosureContext);
  if (!animate) return <LegacyTrace.TraceCollapsibleContent className={className} keepMounted={keepMounted} {...props}>{children}</LegacyTrace.TraceCollapsibleContent>;
  return <Primitive.Panel data-slot="trace-collapsible-content" className="record-expand-panel" keepMounted={keepMounted} {...props}><div className={cn('ml-[calc(0.5rem-1px)] min-w-0 border-l border-border pl-4 text-ink-muted', className)}>{children}</div></Primitive.Panel>;
}
