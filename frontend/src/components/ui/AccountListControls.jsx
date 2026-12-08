import Icon from "@/components/icons/Icon.jsx";
import { mdiMagnify } from "@mdi/js";
import { websiteCopy as dc } from "../../i18nCopy";
import { Button as ReviewButton } from "../responsibility/ui/button";
import { Input } from "../responsibility/ui/input";

/** @param {{ value: string, onChange: (value: string) => void, onSubmit: () => void, name: string, id?: string, label: string, className?: string }} props */
export function AccountListSearch({ value, onChange, onSubmit, name, id = undefined, label, className = "" }) {
    return (
        <form role="search" onSubmit={event => { event.preventDefault(); onSubmit(); }} className={`account-pane__search-form ${className}`}>
            <label className="account-pane__search">
                <Icon path={mdiMagnify} size={0.85} className="shrink-0 text-ink-muted" aria-hidden="true" />
                <Input appearance="bare" aria-label={label} type="text" name={name} id={id} value={value} placeholder={label} onChange={event => onChange(event.target.value)} />
            </label>
        </form>
    );
}

export function AccountPagination({ page, totalPages, value, onPageChange, onInputChange, onCommit }) {
    return (
        <nav aria-label={dc("Pagination")} className="flex flex-wrap items-center justify-center gap-2 sm:gap-3">
            <ReviewButton variant="outline" size="sm" disabled={page <= 1} onClick={() => onPageChange(page - 1)}>{dc("Prev")}</ReviewButton>
            <span className="flex items-center gap-2 text-sm text-ink">
                <Input aria-label={dc("Page number")} appearance="compact" className="h-11 w-12 px-0 text-center tabular-nums" type="text" inputMode="numeric"
                    value={value} onChange={event => onInputChange(event.target.value.replace(/\D/g, ""))}
                    onKeyDown={event => { if (!event.nativeEvent.isComposing && event.key === "Enter") { event.preventDefault(); onCommit(); } }}
                    onBlur={onCommit} />
                <span>{dc("of")} {totalPages}</span>
            </span>
            <ReviewButton variant="outline" size="sm" disabled={page >= totalPages} onClick={() => onPageChange(page + 1)}>{dc("Next")}</ReviewButton>
        </nav>
    );
}
