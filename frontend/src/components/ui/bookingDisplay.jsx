import { websiteCopy as dc } from "../../i18nCopy";
import Icon from '@/components/icons/Icon.jsx';
import { mdiContentCopy } from "@mdi/js";
import { labelOf } from "../../constants/vehicles";

// Shared display helpers for booking/driver cards (admin dashboard + ride history).

// The car, not the category. A history row that said "Cab Economy" could no
// longer tell a hatchback from a sedan, and the two are different fares.
export const vehicleLabel = labelOf;

// Soft-tinted chip colors per booking status; active trip states share the brand blue.
export const statusChip = (status) => {
    if (status === "completed") return "text-green-700 bg-green-600/10";
    if (status === "cancelled") return "text-red-600 bg-red-500/10";
    // no_driver is a failed request, not a cancellation — muted rather than red
    if (status === "no_driver") return "text-[var(--text-muted)] bg-[var(--background-primary)]/10";
    if (status === "pending") return "text-amber-600 bg-amber-500/10";
    return "text-primary bg-primary/10";
};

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
    <span className="group relative inline-flex items-center align-middle">
        <span className="pointer-events-none absolute bottom-full left-1/2 -translate-x-1/2 mb-2 px-2 py-1 rounded-md bg-primary text-[var(--foreground)] text-xs font-semibold whitespace-nowrap opacity-0 translate-y-1 transition-[opacity,transform] duration-200 group-hover:opacity-100 group-hover:translate-y-0">{dc("copy")}</span>
        <Icon onClick={() => onCopy(value)} className="cursor-pointer mb-0.5 text-gray-500 transition-color duration-300 hover:text-[var(--text-foreground)]" path={mdiContentCopy} size={0.6} />
    </span>
);

/**
 * @param {{ value?: string | null, onCopy?: (value: string) => void, className?: string }} props
 */
export function PhoneValue({ value, onCopy, className }) {
    const phone = (value ?? "").trim().replace(/^\+91\s*/, "");

    return (
        <>
            <span className={className}>{phone || "-"}</span>
            {phone && phone !== "-" && onCopy && <CopyBtn value={phone} onCopy={onCopy} />}
        </>
    );
}
