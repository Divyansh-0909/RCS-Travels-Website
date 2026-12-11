import SearchSuggest from "./SearchSuggest";
import { websiteCopy as dc } from "../../i18nCopy";
import { Button as ReviewButton } from "../responsibility/ui/button";
import { Input } from "../responsibility/ui/input";

/**
 * The list search on account and admin pages: SearchSuggest with the list's own submit.
 * Pass SearchSuggest's suggestion props (items, getItemTitle, getItemMeta, onSelect, loading,
 * emptyTitle, emptyMessage, minLength) to show suggestions under it.
 * @param {{ value: string, onChange: (value: string) => void, onSubmit: () => void, name: string, id?: string, label: string, className?: string } & Record<string, any>} props
 */
export function AccountListSearch({ value, onChange, onSubmit, name, id = undefined, label, className = "", ...suggestions }) {
    return <SearchSuggest value={value} onValueChange={onChange} onSubmit={() => onSubmit()} name={name} id={id} label={label} className={className} {...suggestions} />;
}

/**
 * The website's list pagination: Prev, where you are, Next. Lists that can jump to any page pass
 * `value`/`onInputChange`/`onCommit` and get a page-number field; lists that can only step
 * (cursor paging, as in Responsibility Review) leave them out and show "Page x of y".
 * @param {{ page: number, totalPages: number, onPageChange: (page: number) => void, value?: string, onInputChange?: (value: string) => void, onCommit?: () => void, hasNext?: boolean, disabled?: boolean, label?: string, className?: string }} props
 */
export function AccountPagination({ page, totalPages, onPageChange, value, onInputChange, onCommit, hasNext = page < totalPages, disabled = false, label = dc("Pagination"), className = "" }) {
    const pageField = value !== undefined;
    return (
        <nav aria-label={label} className={`flex flex-wrap items-center justify-center gap-2 sm:gap-3 ${className}`}>
            <ReviewButton variant="outline" size="sm" className="compact-action" disabled={disabled || page <= 1} onClick={() => onPageChange(page - 1)}>{dc("Prev")}</ReviewButton>
            <span className="flex items-center gap-2 text-sm text-ink">
                {pageField ? <>
                    <Input aria-label={dc("Page number")} appearance="compact" className="w-12 px-0 text-center tabular-nums" type="text" inputMode="numeric"
                        value={value} disabled={disabled} onChange={event => onInputChange?.(event.target.value.replace(/\D/g, ""))}
                        onKeyDown={event => { if (!event.nativeEvent.isComposing && event.key === "Enter") { event.preventDefault(); onCommit?.(); } }}
                        onBlur={onCommit} />
                    <span>{dc("of")} {totalPages}</span>
                </> : <span className="tabular-nums">{dc("Page")} {page} {dc("of")} {totalPages}</span>}
            </span>
            <ReviewButton variant="outline" size="sm" className="compact-action" disabled={disabled || !hasNext} onClick={() => onPageChange(page + 1)}>{dc("Next")}</ReviewButton>
        </nav>
    );
}
