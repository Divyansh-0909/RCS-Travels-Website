import { Badge } from "../responsibility/ui/badge";
import NoticePill from "./NoticePill";
import Icon from "@/components/icons/Icon.jsx";
import { mdiContentCopy } from "@mdi/js";
import { useTranslation } from "react-i18next";
import { websiteCopy } from "@/i18nCopy";
import { DialogContent } from "../responsibility/story/ui/motion-dialog";

export default function RecordDetailSheet({ title, restoreFocus, copied, children }) {
    useTranslation();
    return (
        <DialogContent variant="sheet" title={title} className="admin-detail-sheet" restoreFocus={restoreFocus}>
            <div className="flex min-w-0 flex-col gap-4">{children}</div>
            {copied && (
                <NoticePill role="status" className="record-copy-notice pointer-events-none absolute bottom-4 left-1/2 z-10 flex -translate-x-1/2 items-center gap-2 font-semibold">
                    <Icon path={mdiContentCopy} size={0.7} aria-hidden="true" />
                    {websiteCopy("Copied to clipboard")}
                </NoticePill>
            )}
        </DialogContent>
    );
}

export function DetailCard({ children, className = "" }) {
    return <div className={`sheet-panel min-w-0 rounded-xl bg-surface-muted p-4 ${className}`}>{children}</div>;
}

export function DetailLabel({ children }) {
    return <p className="px-1 text-xs leading-5 text-ink-muted">{children}</p>;
}

export function FactPill({ children }) {
    return <Badge variant="secondary" className="bg-surface px-2.5 py-1 font-semibold text-ink-muted">{children}</Badge>;
}
