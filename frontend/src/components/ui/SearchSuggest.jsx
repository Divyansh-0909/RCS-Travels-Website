import { useRef, useState } from 'react';
import { Combobox } from '@base-ui/react/combobox';
import { ScrollArea } from '@base-ui/react/scroll-area';
import { cn } from '@/components/responsibility/utils';
import { useMorphRef } from '@/lib/morph';
import { ChevronRight, Search, X } from '@/components/responsibility/story/ui/icons';
import { Bone } from '@/components/responsibility/story/ReviewSkeletons';
import { websiteCopy as dc } from '../../i18nCopy';
import '@/components/responsibility/story/story.css';
import './account-pane.css';
import './search-suggest.css';

/**
 * The website's search field, with optional suggestions under it.
 *
 * - The field is the account list search: 36px (the compact control height), search icon, clear button.
 * - Pass `items` to get suggestions. The panel grows down out of the field (lib/morph.js), also while
 *   typing; nothing in it is highlighted until the user arrows down or moves the pointer over it.
 * - Enter with nothing highlighted calls `onSubmit(text)`; picking a suggestion calls `onSelect(item, input)`.
 *
 * @param {{
 *   value: string, onValueChange: (value: string) => void, onSubmit?: (value: string) => void,
 *   label: string, placeholder?: string, name?: string, id?: string, className?: string,
 *   items?: any[], getItemKey?: (item: any) => string, getItemTitle?: (item: any) => string, getItemMeta?: (item: any) => import('react').ReactNode,
 *   onSelect?: (item: any, input: HTMLInputElement | null) => void, onClear?: () => void,
 *   loading?: boolean, loadingLabel?: string, emptyTitle?: string, emptyMessage?: string, minLength?: number,
 * }} props
 */
export default function SearchSuggest({
  value, onValueChange, onSubmit, label, placeholder = label, name, id, className = '',
  items, getItemKey = (item) => item.id, getItemTitle = (item) => String(item), getItemMeta, onSelect, onClear,
  loading = false, loadingLabel = dc('Searching…'), emptyTitle = dc('No matches'), emptyMessage, minLength = 1,
}) {
  const fieldRef = useRef(null);
  const inputRef = useRef(null);
  const highlighted = useRef(undefined);
  const [open, setOpen] = useState(false);
  const [selected, setSelected] = useState(null);
  const suggests = items !== undefined;
  const morphRef = useMorphRef(true, { whileTyping: true, trigger: () => fieldRef.current });

  function submit(event) {
    event?.preventDefault();
    if (highlighted.current !== undefined) return;
    setOpen(false);
    onSubmit?.(value.trim());
  }

  return (
    <Combobox.Root
      items={loading ? [] : items ?? []}
      value={value ? selected : null}
      inputValue={value}
      onInputValueChange={(next) => onValueChange(next)}
      onValueChange={(item) => {
        setSelected(item);
        if (!item) return;
        setOpen(false);
        onSelect?.(item, inputRef.current);
      }}
      onItemHighlighted={(item) => { highlighted.current = item; }}
      itemToStringLabel={getItemTitle}
      open={suggests && open && value.trim().length >= minLength}
      onOpenChange={setOpen}
      filter={null}
    >
      <form role="search" onSubmit={submit} className={cn('account-pane__search-form search-suggest', className)}>
        <label ref={fieldRef} className="account-pane__search search-suggest__field">
          <Search size={16} className="shrink-0 text-ink-muted" aria-hidden="true" />
          <Combobox.Input
            ref={inputRef}
            id={id}
            name={name}
            aria-label={label}
            placeholder={placeholder}
            autoComplete="off"
            maxLength={200}
            data-slot="input"
            className="w-full min-w-0 border-0 bg-transparent text-ink outline-none placeholder:text-ink-muted"
            onKeyDown={(event) => {
              if (event.key === 'Enter' && !event.nativeEvent.isComposing && highlighted.current === undefined) submit(event);
            }}
          />
          {value && (
            <Combobox.Clear type="button" aria-label={dc('Clear search')} className="search-suggest__clear" onClick={() => { setSelected(null); onClear?.(); }}>
              <X size={16} aria-hidden="true" />
            </Combobox.Clear>
          )}
        </label>
      </form>
      {suggests && (
        <Combobox.Portal>
          <Combobox.Positioner anchor={fieldRef} sideOffset={6} align="start" className="responsibility-layer responsibility-story-layer isolate z-[150]">
            <Combobox.Popup
              ref={morphRef}
              data-slot="combobox-content"
              className="case-suggestions search-suggest__panel rounded-lg border border-border bg-surface-raised text-ink shadow-md"
              onPointerMove={(event) => event.currentTarget.setAttribute('data-pointer-moved', '')}
            >
              <Combobox.Empty className="empty:hidden">
                {loading ? <SuggestionSkeleton label={loadingLabel} /> : (
                  <div className="search-suggest__empty">
                    <span className="search-suggest__empty-icon" aria-hidden="true"><Search size={16} /></span>
                    <span className="grid gap-0.5">
                      <span className="search-suggest__empty-title">{emptyTitle}</span>
                      {emptyMessage && <span className="search-suggest__empty-message">{emptyMessage}</span>}
                    </span>
                  </div>
                )}
              </Combobox.Empty>
              <ScrollArea.Root className="relative">
                <ScrollArea.Viewport data-slot="case-suggestion-viewport" tabIndex={-1} className="max-h-72 overscroll-contain">
                  <ScrollArea.Content style={{ minWidth: 0 }}>
                    <Combobox.List className="p-1">
                      {(item) => (
                        <Combobox.Item key={getItemKey(item)} value={item} className="search-suggest__item">
                          <span className="flex w-full items-center justify-between gap-3">
                            <span className="min-w-0 truncate font-medium">{getItemTitle(item)}</span>
                            <ChevronRight size={14} aria-hidden="true" className="shrink-0 text-ink-muted" />
                          </span>
                          {getItemMeta && <span className="w-full truncate text-xs text-ink-muted">{getItemMeta(item)}</span>}
                        </Combobox.Item>
                      )}
                    </Combobox.List>
                  </ScrollArea.Content>
                </ScrollArea.Viewport>
                <ScrollArea.Scrollbar className="case-suggestion-scrollbar"><ScrollArea.Thumb className="case-suggestion-thumb" /></ScrollArea.Scrollbar>
              </ScrollArea.Root>
            </Combobox.Popup>
          </Combobox.Positioner>
        </Combobox.Portal>
      )}
    </Combobox.Root>
  );
}

function SuggestionSkeleton({ label }) {
  return (
    <div className="p-1">
      <span className="sr-only" role="status">{label}</span>
      {[0, 1, 2].map((index) => (
        <div key={index} className="search-suggest__item">
          <span className="flex w-full items-center justify-between gap-3"><Bone w="5.5rem" /><Bone shape="icon" /></span>
          <span className="text-xs"><Bone w="8rem" /></span>
        </div>
      ))}
    </div>
  );
}
