import NoticePill from "./NoticePill";
import Icon from "@/components/icons/Icon.jsx";
import { mdiContentCopy } from "@mdi/js";
import { useTranslation } from "react-i18next";
import { websiteCopy } from "@/i18nCopy";
import { DialogContent } from "../responsibility/story/ui/motion-dialog";

export { DetailCard, DetailSection, DetailHero, DetailFieldList, DetailField, FactPill } from "./RecordDetailParts";

export default function RecordDetailSheet({ title, description = undefined, restoreFocus, copied, admin = false, children }) {
    useTranslation();
    return (
        <DialogContent variant="sheet" title={title} description={description} restoreFocus={restoreFocus}>
            <div data-admin-record-sheet={admin ? "" : undefined} className="record-sheet-content flex min-w-0 flex-col gap-3">{children}</div>
            {copied && (
                <NoticePill role="status" className="record-copy-notice pointer-events-none absolute bottom-4 left-1/2 z-10 flex -translate-x-1/2 items-center gap-2 font-semibold">
                    <Icon path={mdiContentCopy} size={0.7} aria-hidden="true" />
                    {websiteCopy("Copied to clipboard")}
                </NoticePill>
            )}
        </DialogContent>
    );
}
