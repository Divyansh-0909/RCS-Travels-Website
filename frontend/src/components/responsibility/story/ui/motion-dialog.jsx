import { useRef } from 'react';
import { Dialog as DialogPrimitive } from '@base-ui/react/dialog';
import { ScrollArea } from '@base-ui/react/scroll-area';
import { X, FileText } from './icons';
import { buttonVariants } from '@/components/responsibility/ui/button';
import { cn } from '@/components/responsibility/utils';
import { websiteCopy } from '@/i18nCopy';
import { useTranslation } from 'react-i18next';
import './record-dialog.css';

// Shadcn-style Base UI dialog primitives retain focus and the CSS transition lifecycle.
export const Dialog = DialogPrimitive.Root;
export const DialogTrigger = DialogPrimitive.Trigger;

// variant="sheet" follows the shadcn/ui Base UI Sheet (right side): a full-height panel on the
// right edge with a plain header, a ghost close button in the corner and one surface. Colors: record-dialog.css.
export function DialogContent({ title, description, children, restoreFocus, icon: HeadingIcon = FileText, className, variant = 'center', closeDisabled = false, closeLabel }) {
  useTranslation();
  const titleRef = useRef(null), sheet = variant === 'sheet';
  const placement = sheet
    ? 'review-sheet fixed inset-y-0 right-0 control-dialog-position grid h-full w-3/4 grid-rows-[auto_minmax(0,1fr)] border-l border-border sm:max-w-xl'
    : 'fixed left-1/2 top-1/2 control-dialog-position grid max-h-[calc(100dvh-2rem)] w-[calc(100vw-2rem)] max-w-3xl -translate-x-1/2 -translate-y-1/2 grid-rows-[auto_minmax(0,1fr)] rounded-2xl border border-border';
  return <DialogPrimitive.Portal>
    <DialogPrimitive.Backdrop data-slot="dialog-overlay" data-variant={variant} className="control-dialog-backdrop responsibility-story-layer review-dialog-overlay fixed inset-0 control-dialog-overlay-layer" />
    <DialogPrimitive.Popup
      data-slot="dialog-content" data-variant={variant} aria-modal="true"
      className={cn("control-dialog-surface responsibility-layer responsibility-story-layer review-dialog text-ink outline-none [overflow-wrap:anywhere]", placement, className)}
      initialFocus={titleRef}
      finalFocus={restoreFocus ? () => restoreFocus() ?? true : undefined}>
      <div className={cn("review-dialog-header flex items-start gap-4 p-4", sheet ? "pr-14" : "border-b border-border")}>
        <div className={cn("grid min-w-0 flex-1", sheet ? "gap-1.5" : "gap-1")}>
          <DialogPrimitive.Title ref={titleRef} tabIndex={-1} className={cn("inline-flex min-w-0 items-center gap-2 font-medium outline-none", sheet ? "text-base leading-5" : "text-lg leading-6")}>{HeadingIcon && <HeadingIcon size={18} className="shrink-0" />}{title}</DialogPrimitive.Title>
          {description && <DialogPrimitive.Description className="text-sm leading-5 text-ink-muted">{description}</DialogPrimitive.Description>}
        </div>
        <DialogPrimitive.Close type="button" data-slot="button" data-variant={sheet ? 'ghost' : 'outline'} data-motion-press="true" disabled={closeDisabled} aria-label={closeLabel ?? websiteCopy("Close details")}
          className={buttonVariants({ variant: sheet ? 'ghost' : 'outline', size: 'icon', className: sheet ? 'review-dialog-close absolute top-3 right-3' : 'review-dialog-close shrink-0 rounded-lg' })}>
          <X aria-hidden="true" />
        </DialogPrimitive.Close>
      </div>
      <ScrollArea.Root className="review-dialog-scroll relative min-h-0">
        <ScrollArea.Viewport data-slot="dialog-body" className={cn("h-full min-h-0 overscroll-contain outline-none focus-visible:outline-solid focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-focus", sheet ? "px-4 pb-4" : "p-4")}>
          <ScrollArea.Content className="review-dialog-scroll-content">{children}</ScrollArea.Content>
        </ScrollArea.Viewport>
        <ScrollArea.Scrollbar data-slot="dialog-scrollbar" className="review-dialog-scrollbar">
          <ScrollArea.Thumb className="review-dialog-scrollbar-thumb" />
        </ScrollArea.Scrollbar>
      </ScrollArea.Root>
    </DialogPrimitive.Popup>
  </DialogPrimitive.Portal>;
}
