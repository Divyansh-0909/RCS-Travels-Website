import { websiteCopy as dc } from "../../i18nCopy";
import IconButton from "./IconButton";
import { mdiContentCopy } from "@mdi/js";
import { labelOf } from "../../constants/vehicles";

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
    <span className="group relative inline-flex items-center align-middle">
        <span aria-hidden="true" className="pointer-events-none absolute bottom-full left-1/2 -translate-x-1/2 mb-2 px-2 py-1 rounded-md bg-primary text-on-primary text-xs font-semibold whitespace-nowrap opacity-0 translate-y-1 transition-[opacity,transform] duration-200 group-hover:opacity-100 group-hover:translate-y-0 group-focus-within:opacity-100 group-focus-within:translate-y-0">{dc("copy")}</span>
        <IconButton ariaLabel={dc("copy")} onClick={() => onCopy(value)} icon={mdiContentCopy} size={0.6} compact="small" faceClassName="text-ink-muted group-hover:text-ink group-focus-visible:text-ink" />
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
