import { useId } from "react";
import { Badge } from "../responsibility/ui/badge";

/** @param {{ title: string, meta?: import("react").ReactNode, children: import("react").ReactNode }} props */
export function DetailSection({ title, meta, children }) {
    const titleId = useId();
    return (
        <section aria-labelledby={titleId} className="min-w-0">
            <div className="flex min-h-10 flex-wrap items-center justify-between gap-x-3 gap-y-1 py-2">
                <h3 id={titleId} className="text-sm font-medium leading-5 text-ink">{title}</h3>
                {meta != null && <div className="sheet-section-meta ms-auto min-w-0 text-end text-xs leading-5">{meta}</div>}
            </div>
            {children}
        </section>
    );
}

export function DetailCard({ children, className = "" }) {
    return <div className={`sheet-panel min-w-0 ${className}`}>{children}</div>;
}

/** @param {{ title: import("react").ReactNode, children?: import("react").ReactNode, aside?: import("react").ReactNode }} props */
export function DetailHero({ title, children, aside }) {
    return (
        <header className="flex min-w-0 items-center justify-between gap-x-3 border-b border-border py-3">
            <div className="min-w-0">
                <h4 className="text-xl font-semibold tracking-tight text-ink wrap-anywhere sm:text-2xl">{title}</h4>
                {children}
            </div>
            {aside}
        </header>
    );
}

/** @param {{ children: import("react").ReactNode, columns?: 2 | 3, className?: string }} props */
export function DetailFieldList({ children, columns, className = "" }) {
    return <dl className={`record-fields ${className}`} data-summary-columns={columns}>{children}</dl>;
}

export function DetailField({ label, children }) {
    return (
        <div className="record-field grid min-w-0 items-start">
            <dt>{label}</dt>
            <dd className="min-w-0">{children}</dd>
        </div>
    );
}

export function FactPill({ children }) {
    return <Badge variant="outline" className="font-normal text-ink-muted">{children}</Badge>;
}
