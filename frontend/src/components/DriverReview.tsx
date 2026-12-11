import { Badge } from "./responsibility/ui/badge";
import { DetailCard, DetailField, DetailFieldList, DetailSection } from "./ui/RecordDetailParts";
import { Button as ReviewButton } from "./responsibility/ui/button";
import { Textarea } from "./responsibility/ui/textarea";
import { Label } from "./responsibility/ui/label";
import InlineError from "./ui/InlineError";
import { useTranslation as useCopyLanguage } from "react-i18next";
import { websiteCopy as dc } from "../i18nCopy";
import { useEffect, useState } from "react"
import Icon from '@/components/icons/Icon.jsx'
import { mdiOpenInNew, mdiAlertCircleOutline, mdiCheck, mdiClose } from "@mdi/js"
import { useAuth } from "@clerk/clerk-react"
import { getDriverDocuments, reviewDocument, setDriverSuspension, setDriverGroup } from "../api/api"
import { labelOf } from "../constants/vehicles"
import { DriverGroup, VerificationStatus } from "../types/enums"

// Reviewing one captain's paperwork, stopping him driving, and moving him between
// the fleet and the partner pool.
//
// THE ONE RULE THIS SCREEN EXISTS TO ENFORCE: nobody approves a document he has
// not opened. The server already refuses to review anything the file check has
// not cleared — signedDocumentUrl returns null for it, so there is no link — and
// this screen makes that visible rather than letting an admin click Approve and
// discover a 409. A row with no link shows why instead, and its buttons are gone.
//
// Two verdicts live on every document and they are NOT the same thing:
//   scanStatus  the FILE — pending, scanning, clean, failed. Automatic.
//   status      the ADMIN — pending, approved, rejected. A person.
// Clean means the bytes are what they claim to be, not that the licence is valid.
// They are rendered as two separate chips for that reason; collapsing them into
// one "state" is how somebody eventually reads a scan pass as an approval.

type Document = {
    id: string
    type: string
    label: string
    required: boolean
    vehicleId: string | null
    isReplacement: boolean
    number: string | null
    expiresAt: string | null
    status: "pending" | "approved" | "rejected"
    rejectionReason: string | null
    reviewedAt: string | null
    uploadedAt: string
    scanStatus: "pending" | "scanning" | "clean" | "failed"
    scanReason: string | null
    /** Null for anything not `clean`. The server fails closed; so does this screen. */
    url: string | null
    reviewable: boolean
}

type Vehicle = {
    id: string
    class: string
    number: string
    model: string | null
    verificationStatus: VerificationStatus
    isActive: boolean
    missing: string[]
}

type Payload = {
    driver: {
        id: string
        name: string
        verificationStatus: VerificationStatus
        suspendedAt: string | null
        suspensionReason: string | null
        group: DriverGroup
    }
    vehicles: Vehicle[]
    documents: Document[]
    missing: string[]
    conduct: {
        cancellationCount30Days: number
        benefitRestrictedUntil: string | null
        complaints: Array<{
            id: string
            labels: string[]
            createdAt: string
            booking: { reference: string }
        }>
    }
}

const scanChip = (scan: Document["scanStatus"]) =>
    scan === "clean" ? "text-status-success bg-status-success/10"
        : scan === "failed" ? "text-status-danger bg-status-danger/10 dark:bg-status-danger/5"
            : "text-status-info bg-status-info/10"

const statusChipFor = (status: Document["status"]) =>
    status === "approved" ? "text-status-success bg-status-success/10"
        : status === "rejected" ? "text-status-danger bg-status-danger/10 dark:bg-status-danger/5"
            : "text-status-warning bg-status-warning/10"

// The group's own words. Never the raw key: "partner" on its own reads as a
// demotion, and "rcs" reads as nothing at all.
const GROUP_LABELS: Record<DriverGroup, string> = {
    admin: "Owner",
    rcs: "RCS fleet",
    partner: "Partner captain",
}

const groupChipFor = (group: DriverGroup) =>
    group === "rcs" ? "text-primary bg-primary/10"
        : group === "admin" ? "text-status-warning bg-status-warning/10"
            : "text-ink-muted bg-surface-muted"

const plainChip = "text-xs leading-4 font-medium px-2 py-0.5 rounded-full shrink-0"
// Every other chip on this screen prints an enum key straight from the wire, so
// it needs the capitalize. The group chip does not — its words are written above,
// and "RCS fleet" would come out of that rule as "RCS Fleet".
const chip = `${plainChip} capitalize`

const shortDate = (value: string) =>
    new Date(value).toLocaleDateString("en-GB", { day: "numeric", month: "short", year: "numeric" })

// Keep the loading state in the same tray section as the documents.
const PaperworkSkeleton = () => (
    <DetailSection title={dc("Paperwork and captain review")}>
        <DetailCard>
            <div className="motion-safe:animate-pulse divide-y divide-border" role="status" aria-label="Loading paperwork">
                {[0, 1].map((row) => (
                    <div key={row} className="grid gap-2 py-3" aria-hidden="true">
                        <div className="h-4 w-40 rounded bg-surface" />
                        <div className="h-3 w-44 rounded bg-surface" />
                        <div className="h-8 w-24 rounded-xl bg-surface" />
                    </div>
                ))}
            </div>
        </DetailCard>
    </DetailSection>
)

// An expiry is a date on a piece of paper, so it is compared by date and not by
// instant — a certificate valid "until 30 Aug" is valid all day on the 30th.
const hasLapsed = (expiresAt: string | null) =>
    Boolean(expiresAt) && new Date(`${expiresAt!.slice(0, 10)}T23:59:59.999Z`) < new Date()

const DriverReview = ({ driverId, onVerificationChange, onGroupChange }: {
    driverId: string
    /** Lets the list card update its chip without refetching the whole page. */
    onVerificationChange?: (status: VerificationStatus) => void
    /** Same job for the fleet chip, which the list card also shows. */
    onGroupChange?: (group: DriverGroup) => void
}) => {
    useCopyLanguage();
    const { getToken } = useAuth()
    const [data, setData] = useState<Payload | null>(null)
    const [loading, setLoading] = useState(true)
    const [error, setError] = useState<string | null>(null)

    // Which row is mid-action, so only its own buttons go quiet. A single global
    // "busy" would freeze eleven rows because one is saving.
    const [busyId, setBusyId] = useState<string | null>(null)
    // The row whose reject box is open, and what has been typed into it.
    const [rejecting, setRejecting] = useState<string | null>(null)
    const [reason, setReason] = useState("")

    const [suspendOpen, setSuspendOpen] = useState(false)
    const [suspendReason, setSuspendReason] = useState("")
    const [suspendBusy, setSuspendBusy] = useState(false)

    const [groupBusy, setGroupBusy] = useState(false)

    const load = async () => {
        setLoading(true)
        const result = await getDriverDocuments(driverId, getToken)
        if (result?.error) setError(result.error)
        else { setData(result); setError(null) }
        setLoading(false)
    }

    useEffect(() => { load() /* eslint-disable-next-line react-hooks/exhaustive-deps */ }, [driverId])

    const review = async (document: Document, status: "approved" | "rejected") => {
        if (status === "rejected" && reason.trim().length < 3) return
        setBusyId(document.id)

        const result = await reviewDocument(
            document.id,
            status === "rejected" ? { status, rejectionReason: reason.trim() } : { status },
            getToken,
        )
        setBusyId(null)

        if (result?.error) { setError(result.error); return }

        setRejecting(null)
        setReason("")
        // Refetched rather than patched in place: approving one document can
        // promote a replacement, clear another row, and change the captain's own
        // verdict, and guessing all of that on the client is how a screen starts
        // disagreeing with the database.
        await load()
        if (result?.driverVerificationStatus) onVerificationChange?.(result.driverVerificationStatus)
    }

    const toggleSuspension = async (suspended: boolean) => {
        if (suspended && suspendReason.trim().length < 3) return
        setSuspendBusy(true)
        const result = await setDriverSuspension(
            driverId,
            suspended
                ? { suspended: true, reason: suspendReason.trim(), scope: "independent_safety_or_integrity" }
                : { suspended: false },
            getToken,
        )
        setSuspendBusy(false)
        if (result?.error) { setError(result.error); return }
        setSuspendOpen(false)
        setSuspendReason("")
        await load()
    }

    // Patched in place rather than refetched, which is the opposite of what a
    // document review does — and for a reason. An approval can promote a
    // replacement, clear a second row and change the captain's own verdict, none
    // of which the client can work out. A group move changes one column and
    // nothing downstream of it, so re-minting eleven signed document URLs to
    // repaint one chip would be a round trip for no new information.
    const moveGroup = async (group: DriverGroup) => {
        setGroupBusy(true)
        const result = await setDriverGroup(driverId, { group }, getToken)
        setGroupBusy(false)
        if (result?.error) { setError(result.error); return }
        setData((current) => current && { ...current, driver: { ...current.driver, group: result.group } })
        onGroupChange?.(result.group)
    }

    if (loading) return <PaperworkSkeleton />

    if (error && !data) return (
        <DetailSection title={dc("Paperwork and captain review")}>
            <DetailCard>
                <div className="py-3">
                    <InlineError>{error}</InlineError>
                    <ReviewButton variant="outline" size="sm" onClick={load} className="mt-2">{dc("Try again")}</ReviewButton>
                </div>
            </DetailCard>
        </DetailSection>
    )

    if (!data) return null

    const driverOwned = data.documents.filter((d) => d.vehicleId === null)

    const row = (document: Document) => {
        const lapsed = hasLapsed(document.expiresAt)
        const isBusy = busyId === document.id

        return (
            <div key={document.id} className="py-3 last:pb-0">
                <div className="flex flex-wrap items-start justify-between gap-2">
                    <div className="min-w-0">
                        <h5 className="text-base font-semibold text-ink wrap-anywhere">{document.label}</h5>
                        <div className="mt-1 flex flex-wrap gap-1">
                            {document.isReplacement && (
                                <Badge variant="info">{dc("Renewal")}</Badge>
                            )}
                            <span className={`${chip} ${scanChip(document.scanStatus)}`}>
                                {document.scanStatus === "clean" ? dc("file ok") : dc("scan {{value0}}", {value0: (document.scanStatus)})}
                            </span>
                            {lapsed && <Badge variant="danger" className="dark:bg-status-danger/5">{dc("Expired")}</Badge>}
                        </div>
                    </div>
                    <span className={`${chip} ${statusChipFor(document.status)} capitalize`}>{document.status}</span>
                </div>

                <DetailFieldList>
                    {document.number && <DetailField label={dc("Document number")}><span className="font-semibold wrap-anywhere">{document.number}</span></DetailField>}
                    {document.expiresAt && (
                        <DetailField label={dc("Expires")}>
                            <span className={`font-semibold ${lapsed ? "text-status-danger" : ""}`}>{shortDate(document.expiresAt)}</span>
                        </DetailField>
                    )}
                    <DetailField label={dc("Uploaded")}><span className="font-semibold">{shortDate(document.uploadedAt)}</span></DetailField>
                </DetailFieldList>

                {document.status === "rejected" && document.rejectionReason && (
                    <p className="mt-1 text-sm text-status-danger wrap-anywhere"><span className="font-semibold">{dc("Rejected:")}</span> {document.rejectionReason}</p>
                )}

                {/* The file check failed or has not finished. No link exists, so no
                    review is offered — the server would refuse it anyway, and the
                    technical reason is here because this is the audience it was
                    written for. */}
                {!document.reviewable && (
                    <p className="text-sm text-status-warning mt-2 flex items-start gap-1.5">
                        <Icon path={mdiAlertCircleOutline} size={0.7} className="mt-0.5 shrink-0" />
                        <span>
                            {document.scanStatus === "failed"
                                ? dc("This file did not pass the check, so it cannot be opened or reviewed{{value0}}. The captain has been asked to upload it again.", {value0: (document.scanReason ? ` — ${document.scanReason}` : "")})
                                : dc("Still being checked. Review opens once the file passes.")}
                        </span>
                    </p>
                )}

                {document.reviewable && (
                    <div className="mt-2 flex flex-wrap items-center gap-2">
                        <ReviewButton asChild variant="outline" size="sm"><a
                            href={document.url ?? undefined}
                            target="_blank"
                            rel="noreferrer"
                        >
                            <Icon path={mdiOpenInNew} size={0.7} />{dc("Open document")}</a></ReviewButton>

                        {document.status !== "approved" && rejecting !== document.id && (
                            <ReviewButton variant="default" size="sm" className="sm:ml-auto"
                                disabled={isBusy}
                                onClick={() => review(document, "approved")}
                            >
                                <Icon path={mdiCheck} size={0.7} />
                                {isBusy ? dc("Saving…") : dc("Approve")}
                            </ReviewButton>
                        )}

                        {document.status !== "rejected" && (
                            <ReviewButton variant="outline" size="sm"
                                className="text-status-danger aria-expanded:border-status-danger"
                                aria-expanded={rejecting === document.id}
                                aria-controls={rejecting === document.id ? `reject-${document.id}` : undefined}
                                disabled={isBusy}
                                onClick={() => { setRejecting(rejecting === document.id ? null : document.id); setReason("") }}
                            >
                                <Icon path={mdiClose} size={0.7} />{dc("Reject")}</ReviewButton>
                        )}
                    </div>
                )}

                {/* The reason is collected BEFORE the request, not after a failure:
                    the server requires one, and the captain is shown it verbatim.
                    "Photo is blurry" tells him what to do; a rejection with no
                    reason gets the same file uploaded again. */}
                {rejecting === document.id && (
                    <div id={`reject-${document.id}`} className="mt-2 w-full">
                        <Label htmlFor={`reason-${document.id}`} className="text-sm text-ink-muted">{dc("Why are you rejecting this? The captain sees this message.")}</Label>
                        <Textarea
                            id={`reason-${document.id}`}
                            value={reason}
                            onChange={(e) => setReason(e.target.value)}
                            rows={2}
                            minLength={3}
                            maxLength={500}
                            placeholder={dc("e.g. The photo is too blurry to read the licence number")}
                            className="mt-1"
                        />
                        <div className="mt-2 flex flex-wrap gap-2">
                            <ReviewButton variant="negative" size="sm"
                                disabled={reason.trim().length < 3 || isBusy}
                                onClick={() => review(document, "rejected")}
                            >
                                {isBusy ? dc("Saving…") : dc("Send rejection")}
                            </ReviewButton>
                            <ReviewButton variant="outline" size="sm"
                                onClick={() => { setRejecting(null); setReason("") }}
                            >{dc("Cancel")}</ReviewButton>
                        </div>
                    </div>
                )}
            </div>
        )
    }

    // Already labels when they arrive — the admin endpoint maps them, because a
    // list nothing branches on has no reason to cross the wire as type slugs.
    const missingNote = (missing: string[]) => missing.length > 0 && (
        <p className="text-sm text-status-warning mt-2">{dc("Still to upload:") + " "}{missing.join(", ")}</p>
    )

    const { cancellationCount30Days, benefitRestrictedUntil, complaints } = data.conduct

    return (
        <>
            <DetailSection title={dc("Paperwork and captain review")} meta={dc("{{value0}} documents", { value0: data.documents.length })}>
                <DetailCard className="divide-y divide-border">
                    {error && <InlineError className="py-3">{error}</InlineError>}
                    <div className="py-3">
                        <h4 className="text-base font-semibold">{dc("The captain")}</h4>
                        {driverOwned.length === 0
                            ? <p className="mt-2 text-ink-muted">{dc("Nothing uploaded yet.")}</p>
                            : <div className="divide-y divide-border">{driverOwned.map(row)}</div>}
                        {missingNote(data.missing)}
                    </div>

                    {/* Keep each car's paperwork together and identify the active vehicle. */}
                    {data.vehicles.map((vehicle) => {
                        const documents = data.documents.filter((document) => document.vehicleId === vehicle.id)
                        return (
                            <div key={vehicle.id} className="py-3">
                                <h4 className="flex flex-wrap items-center gap-2 text-base font-semibold">
                                    <span className="min-w-0 wrap-anywhere">{vehicle.number} · {vehicle.model || labelOf(vehicle.class)}</span>
                                    {vehicle.isActive && <Badge variant="success">{dc("driving this one")}</Badge>}
                                </h4>
                                {documents.length === 0
                                    ? <p className="mt-2 text-ink-muted">{dc("Nothing uploaded for this car yet.")}</p>
                                    : <div className="divide-y divide-border">{documents.map(row)}</div>}
                                {missingNote(vehicle.missing)}
                            </div>
                        )
                    })}
                </DetailCard>
            </DetailSection>

            <DetailSection title={dc("Conduct")}>
                <DetailCard>
                    <DetailFieldList>
                        <DetailField label={dc("cancellations · 30 days")}>
                            <span className={`text-lg font-semibold tabular-nums ${cancellationCount30Days >= 5 ? "text-status-danger" : cancellationCount30Days >= 3 ? "text-status-warning" : "text-ink"}`}>{cancellationCount30Days}</span>
                        </DetailField>
                        {benefitRestrictedUntil && new Date(benefitRestrictedUntil) > new Date() && (
                            <DetailField label={dc("Benefits restricted until")}>
                                <span className="font-semibold text-status-warning">{shortDate(benefitRestrictedUntil)}</span>
                            </DetailField>
                        )}
                        <DetailField label={dc("Customer complaints")}>
                            {complaints.length === 0
                                ? <span className="text-ink-muted">{dc("No complaints recorded.")}</span>
                                : <ul className="divide-y divide-border">
                                    {complaints.map((complaint) => (
                                        <li key={complaint.id} className="grid gap-2 py-2 first:pt-0 last:pb-0">
                                            <p className="text-sm text-ink-muted"><span className="font-semibold text-ink wrap-anywhere">{complaint.booking.reference}</span> · {shortDate(complaint.createdAt)}</p>
                                            <div className="flex flex-wrap gap-2">
                                                {complaint.labels.map((label) => <Badge key={label} variant="danger" className="dark:bg-status-danger/5">{label}</Badge>)}
                                            </div>
                                        </li>
                                    ))}
                                </ul>}
                        </DetailField>
                    </DetailFieldList>
                </DetailCard>
            </DetailSection>

            <DetailSection title={dc("Fleet")} meta={<span className={`${plainChip} ${groupChipFor(data.driver.group)}`}>{GROUP_LABELS[data.driver.group]}</span>}>
                <DetailCard>
                    <div className="grid gap-2 py-3">
                        {/* The owner's own row. The server refuses to move it, so the button
                            is not offered — an admin should not find that out from a 409. */}
                        {data.driver.group === "admin" ? (
                            <p className="text-sm text-ink-muted">{dc("Every scheduled ride is held for him before it reaches the fleet, so this row can't be moved from here.")}</p>
                        ) : (
                            <>
                                <p className="text-sm text-ink-muted">
                                    {data.driver.group === "rcs"
                                        ? dc("Offered scheduled rides before partner captains, and ranked ahead of them on ride-now.")
                                        : dc("Offered scheduled rides only once the RCS fleet has passed on them.")}
                                </p>
                                {/* One click each way, and no confirmation: the move is
                                    reversible by the button that replaces this one, and it
                                    changes queue order rather than whether he can work. */}
                                <ReviewButton variant="outline" size="sm" className="justify-self-start"
                                    disabled={groupBusy}
                                    onClick={() => moveGroup(data.driver.group === "rcs" ? "partner" : "rcs")}
                                >
                                    {groupBusy
                                        ? dc("Saving…")
                                        : data.driver.group === "rcs"
                                            ? dc("Move to partner captains")
                                            : dc("Move to RCS fleet")}
                                </ReviewButton>
                            </>
                        )}
                    </div>
                </DetailCard>
            </DetailSection>

            <DetailSection title={dc("Suspension")}>
                <DetailCard>
                    <div className="grid gap-2 py-3">
                        {data.driver.suspendedAt ? (
                            <>
                                <DetailFieldList>
                                    <DetailField label={dc("Suspended")}><span className="font-semibold text-status-danger">{shortDate(data.driver.suspendedAt)}</span></DetailField>
                                    {data.driver.suspensionReason && <DetailField label={dc("Suspension reason")}><span className="text-base font-medium wrap-anywhere">{data.driver.suspensionReason}</span></DetailField>}
                                </DetailFieldList>
                                <ReviewButton variant="default" size="sm" className="justify-self-start"
                                    disabled={suspendBusy}
                                    onClick={() => toggleSuspension(false)}
                                >
                                    {suspendBusy ? dc("Saving…") : dc("Lift suspension")}
                                </ReviewButton>
                            </>
                        ) : suspendOpen ? (
                            <>
                                <Label htmlFor={`suspend-${driverId}`} className="text-sm text-ink-muted">{dc("Why is") + " "}{data.driver.name}{" " + dc("being suspended? He is shown this, and it is the only record of why.")}</Label>
                                <Textarea
                                    id={`suspend-${driverId}`}
                                    value={suspendReason}
                                    onChange={(e) => setSuspendReason(e.target.value)}
                                    rows={2}
                                    minLength={3}
                                    maxLength={500}
                                    placeholder={dc("e.g. Asked a rider for cash on top of the fare, 12 Aug")}
                                />
                                <div className="flex flex-wrap gap-2">
                                    <ReviewButton variant="negative" size="sm"
                                        disabled={suspendReason.trim().length < 3 || suspendBusy}
                                        onClick={() => toggleSuspension(true)}
                                    >
                                        {suspendBusy ? dc("Saving…") : dc("Suspend captain")}
                                    </ReviewButton>
                                    <ReviewButton variant="outline" size="sm"
                                        onClick={() => { setSuspendOpen(false); setSuspendReason("") }}
                                    >{dc("Cancel")}</ReviewButton>
                                </div>
                            </>
                        ) : (
                            <ReviewButton variant="outline" size="sm" className="justify-self-start text-status-danger"
                                onClick={() => setSuspendOpen(true)}
                            >{dc("Suspend captain")}</ReviewButton>
                        )}
                    </div>
                </DetailCard>
            </DetailSection>
        </>
    )
}

export default DriverReview
