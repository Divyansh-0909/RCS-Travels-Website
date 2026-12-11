import { websiteCopy as dc } from "../../i18nCopy";
import IconButton from "./IconButton";
import { mdiContentCopy } from "@mdi/js";
import { labelOf } from "../../constants/vehicles";
import { DetailCard, DetailHero, DetailSection, FactPill } from "./RecordDetailParts";

// Shared display helpers for booking/driver cards (admin dashboard + ride history).

// The car, not the category. A history row that said "Cab Economy" could no
// longer tell a hatchback from a sedan, and the two are different fares.
export const vehicleLabel = labelOf;

// "Cyber Hub, DLF Cyber City, Gurugram" → ["Cyber Hub", "DLF Cyber City, Gurugram"]
export const splitAddress = (addr) => {
    const [main, ...rest] = (addr ?? "").split(",");
    return [main, rest.join(",").trim()];
};

export const formatDateTime = (d) =>
    `${new Date(d).toLocaleDateString("en-GB", { day: "numeric", month: "short" })} • ${new Date(d)
        .toLocaleTimeString("en-GB", { hour: "2-digit", minute: "2-digit", hour12: true })
        .toUpperCase()}`;

// Hover-copy icon with the app's "copy" tooltip, used on ride IDs and phone numbers.
export const CopyBtn = ({ value, onCopy }) => (
    <span className="group relative inline-flex shrink-0 items-center align-middle">
        <span aria-hidden="true" className="pointer-events-none absolute bottom-full left-1/2 -translate-x-1/2 mb-2 px-2 py-1 rounded-md bg-primary text-on-primary text-xs font-semibold whitespace-nowrap opacity-0 translate-y-1 transition-[opacity,transform] duration-200 group-hover:opacity-100 group-hover:translate-y-0 group-focus-within:opacity-100 group-focus-within:translate-y-0">{dc("copy")}</span>
        <IconButton ariaLabel={dc("copy")} onClick={() => onCopy(value)} icon={mdiContentCopy} size={0.6} compact="small" faceClassName="text-ink-muted group-hover:text-ink group-focus-visible:text-ink" />
    </span>
);

export function CopyValue({ value, onCopy }) {
    return (
        <span className="record-copy-value inline-flex max-w-full min-w-0 items-center whitespace-nowrap">
            <span className="min-w-0 truncate" title={value}>{value}</span>
            <CopyBtn value={value} onCopy={onCopy} />
        </span>
    );
}

/**
 * @param {{ value?: string | null, onCopy?: (value: string) => void, className?: string }} props
 */
export function PhoneValue({ value, onCopy, className }) {
    const phone = (value ?? "").trim().replace(/^\+91\s*/, "");

    return <span className={className}>{phone && phone !== "-" && onCopy
        ? <CopyValue value={phone} onCopy={onCopy} />
        : phone || "-"}</span>;
}

/**
 * @param {{ ride: { status: string, reference: string, pickupAddress: string, dropAddress: string, vehicleClass: string, scheduledAt: string | null, createdAt: string, fare: number, sharing: boolean }, onCopy: (value: string) => void, source?: string, isOutstation?: boolean }} props
 */
export function RideDetailOverview({ ride, onCopy, source, isOutstation }) {
    const vehicle = vehicleLabel(ride.vehicleClass);
    return (
        <DetailSection title={dc("Ride")} meta={<span className="record-card__status" data-status={ride.status}>{ride.status.replaceAll("_", " ")}</span>}>
            <DetailCard>
                <DetailHero title={`${vehicle} ${dc("Ride")}`} aside={
                    <p className="max-w-1/2 text-end text-2xl font-semibold tracking-tight text-ink tabular-nums wrap-anywhere">
                        <span className="sr-only">{dc("Fare")} </span>₹{ride.fare}
                    </p>
                }>
                    <p className="mt-0.5 text-sm text-ink-muted">{formatDateTime(ride.scheduledAt ?? ride.createdAt)}</p>
                </DetailHero>
                <dl className="ride-detail-route border-b border-border py-3">
                    <div className="ride-detail-stop">
                        <dt>{dc("Pickup")}</dt>
                        <dd>{ride.pickupAddress}</dd>
                    </div>
                    <div className="ride-detail-stop">
                        <dt>{dc("Drop")}</dt>
                        <dd>{ride.dropAddress}</dd>
                    </div>
                </dl>
                <div className="flex flex-wrap items-center justify-between gap-x-3">
                    <div className="flex min-w-0 max-w-full items-center gap-2">
                        <span className="shrink-0 text-xs text-ink-muted">{dc("Ride ID")}</span>
                        <span className="min-w-0 text-sm font-semibold"><CopyValue value={ride.reference} onCopy={onCopy} /></span>
                    </div>
                    <div className="flex min-w-0 flex-wrap gap-1.5 py-2">
                        {source && <FactPill>{source.charAt(0).toUpperCase() + source.slice(1)}</FactPill>}
                        <FactPill>{vehicle}</FactPill>
                        {isOutstation && <FactPill>{dc("Outstation")}</FactPill>}
                        {ride.sharing && <FactPill>{dc("Sharing")}</FactPill>}
                    </div>
                </div>
            </DetailCard>
        </DetailSection>
    );
}
