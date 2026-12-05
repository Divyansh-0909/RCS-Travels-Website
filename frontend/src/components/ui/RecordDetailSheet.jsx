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
                <div role="status" className="pointer-events-none absolute bottom-4 left-1/2 z-10 flex w-max max-w-full -translate-x-1/2 items-center gap-2 rounded-full bg-primary px-4 py-2 text-sm font-semibold text-on-primary shadow-lg">
                    <Icon path={mdiContentCopy} size={0.7} aria-hidden="true" />
                    {websiteCopy("Copied to clipboard")}
                </div>
            )}
        </DialogContent>
    );
}
