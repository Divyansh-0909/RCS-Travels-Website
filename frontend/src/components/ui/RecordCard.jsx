import Icon from '@/components/icons/Icon.jsx';
import { mdiChevronRight } from "@mdi/js";
import { FramePanel } from "../responsibility/story/ui/frame-panel";
import { angledVehicleImageOf } from "../../constants/vehicleImages";
import { websiteCopy as dc } from "../../i18nCopy";
import { splitAddress, vehicleLabel } from "./bookingDisplay";
import Skeleton from "./Skeleton";
import "./record-card.css";

const nameSegmenter = typeof Intl.Segmenter === "function" ? new Intl.Segmenter() : null;

export function RecordCard({ onClick, rim, children, ...props }) {
    return (
        <FramePanel
            as={onClick ? "button" : "div"}
            type={onClick ? "button" : undefined}
            onClick={onClick}
            aria-hidden={onClick ? undefined : true}
            className="record-card"
            label={<span className="record-card__meta">{rim}</span>}
            aside={onClick && <Icon aria-hidden="true" className="record-card__chevron" path={mdiChevronRight} size={0.75} />}
            {...props}
        >
            {children}
        </FramePanel>
    );
}

export function RecordCardName({ name }) {
    const characters = nameSegmenter
        ? Array.from(nameSegmenter.segment(name), ({ segment }) => segment)
        : Array.from(name);
    const shortened = characters.length > 12;

    return (
        <span className="block text-base font-semibold leading-5" title={shortened ? name : undefined}>
            {shortened ? (
                <>
                    <span aria-hidden="true">{characters.slice(0, 12).join("")}....</span>
                    <span className="sr-only">{name}</span>
                </>
            ) : name}
        </span>
    );
}

/**
 * @param {object} props
 * @param {{ pickupAddress?: string | null, dropAddress?: string | null, scheduledAt?: string | null,
 *           createdAt: string, status: string, sharing?: boolean, vehicleClass: string, fare: number }} props.booking
 * @param {import("react").MouseEventHandler<HTMLButtonElement>} props.onClick
 * @param {import("react").ReactNode} [props.children]
 */
export function RideRecordCard({ booking, onClick, children }) {
    const [pickup] = splitAddress(booking.pickupAddress);
    const [drop] = splitAddress(booking.dropAddress);
    const date = new Date(booking.scheduledAt ?? booking.createdAt);
    const day = date.toLocaleDateString("en-GB", { day: "numeric", month: "short" });
    const time = date.toLocaleTimeString("en-IN", { hour: "numeric", minute: "2-digit" });

    return (
        <RecordCard
            onClick={onClick}
            rim={
                <>
                    <span className="record-card__status record-card__status--ride" data-status={booking.status}>{booking.status.replaceAll("_", " ")}</span>
                    <span>{day} · {time}</span>
                    {booking.sharing && <span>{dc("Sharing")}</span>}
                </>
            }
        >
            <span className="record-card__route">
                <img className="record-card__vehicle" src={angledVehicleImageOf(booking.vehicleClass)} alt="" />
                <span className="min-w-0 flex-1">
                    <span className="block truncate text-base font-semibold leading-5" title={booking.dropAddress ?? undefined}>{drop}</span>
                    <span className="mt-1 block truncate text-sm leading-5 text-ink-muted" title={booking.pickupAddress ?? undefined}>{dc("from") + " "}{pickup}</span>
                </span>
            </span>
            <span className="record-card__ride-facts">
                <span className="flex flex-wrap items-baseline gap-x-2 text-sm leading-5">
                    <span className="font-semibold">₹{booking.fare.toLocaleString("en-IN")}</span>
                    <span className="text-xs text-ink-muted">{vehicleLabel(booking.vehicleClass)}</span>
                </span>
                {children}
            </span>
        </RecordCard>
    );
}

export function RecordCardLine({ className = "" }) {
    return <Skeleton rounded="" className={`record-card__placeholder ${className}`} />;
}

export function RideRecordCardSkeleton({ children = null }) {
    return (
        <RecordCard rim={<><RecordCardLine className="h-6 w-20 rounded-lg" /><RecordCardLine className="h-3 w-24 rounded" /></>}>
            <div className="record-card__route">
                <RecordCardLine className="record-card__vehicle rounded-xl" />
                <div className="min-w-0 flex-1 space-y-1">
                    <RecordCardLine className="h-5 w-3/4 rounded" />
                    <RecordCardLine className="h-5 w-1/2 rounded" />
                </div>
            </div>
            <div className="record-card__ride-facts">
                <div className="flex h-5 items-center gap-2">
                    <RecordCardLine className="h-4 w-10 rounded" />
                    <RecordCardLine className="h-3 w-16 rounded" />
                </div>
                {children}
            </div>
        </RecordCard>
    );
}
