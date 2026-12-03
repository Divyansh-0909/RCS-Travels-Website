import { fieldClass } from "../components/ui/fieldStyles";
import { ADMIN_SECTIONS } from "../constants/accountSections";
import { useTranslation as useCopyLanguage } from "react-i18next";
import { websiteCopy as dc } from "../i18nCopy";
import AccountLayout from "../components/ui/AccountLayout"
import { Button as ReviewButton } from "../components/responsibility/ui/button";
import { Dialog, DialogContent } from "../components/responsibility/story/ui/motion-dialog";
import { lazy, Suspense, useEffect, useRef, useState, type MouseEvent, type ReactNode } from "react"
import Icon from '@mdi/react';
import { mdiMagnify, mdiSortCalendarDescending, mdiContentCopy, mdiSortCalendarAscending } from '@mdi/js';
import { useApi } from "../hooks/useApi";
import AdminDashboardSkeleton from "../components/AdminDashboardSkeleton";
import DriverReview from "../components/DriverReview";
import DriverFinancePanel from "../components/DriverFinancePanel";
import { vehicleLabel, formatDateTime, CopyBtn, PhoneValue } from "../components/ui/bookingDisplay";
import { RecordCard, RecordCardName, RideRecordCard } from "../components/ui/RecordCard";
import Button from "../components/ui/Button";
import EmptyState from "../components/ui/EmptyState";
import FailureState from "../components/ui/FailureState";
import { Link } from "react-router-dom";
import ListFilterPopover, { ALL as FILTER_ALL } from "../components/ui/ListFilterPopover";
import { VerificationStatus, BookingStatus, CancelledBy, BookingSource, VehicleClass, DriverGroup } from "../types/enums";
import { VEHICLE_CLASS_NAMES } from "../constants/vehicles";
import pfpPlaceholder from "../assets/pfp-placeholder.webp";

const driverInitials = (name: string | null | undefined) => {
    const parts = (name ?? "").trim().split(/\s+/).filter(Boolean);
    return parts.length ? parts.slice(0, 2).map((part) => part[0]).join("").toUpperCase() : "D";
};


// Leaflet, Geoman and the whole rate card are a few hundred KB that the three
// list tabs never touch, so the editor only loads once its tab is opened.
const EditFares = lazy(() => import("./EditFares"))

const items = ADMIN_SECTIONS
// The last tab is the zone editor, which shares none of the list chrome — no
// search, no filters, no pagination, and no fetch on page change.
const FARES_TAB = 3

const driverGroupLabel = (group: DriverGroup) => {
    if (group === "rcs") return dc("RCS fleet")
    if (group === "admin") return dc("Owner")
    return dc("Partner captain")
}

const collapsedListGridClass = "grid w-full min-w-0 max-w-full grid-cols-1 items-start gap-4 @2xl:grid-cols-2 @min-[68rem]:grid-cols-3"
const joinedDate = (value: string) => dc("Joined") + " " + new Date(value).toLocaleDateString("en-GB", { day: "numeric", month: "short", year: "numeric" })

const bookingStatuses: BookingStatus[] = ["pending", "confirmed", "assigned", "en_route", "reached", "started", "completed", "cancelled", "no_driver"]

// Shapes returned by the admin API (backend/routes/admin.ts); DateTimes arrive as ISO strings.
type Booking = {
    id: string
    // The readable ride name, "RCS4831902" — what the row displays and what the
    // search box above accepts. `id` is still the uuid every request is keyed on.
    reference: string
    fare: number
    status: BookingStatus
    scheduledAt: string | null
    createdAt: string
    vehicleClass: VehicleClass
    sharing: boolean
    isOutstation: boolean
    source: BookingSource
    customerPhone: string
    pickupAddress: string
    dropAddress: string
    user: { name: string | null } | null
    driver: { name: string; phone: string } | null
    coRiders: { name: string | null; phone: string }[]
}

type Driver = {
    id: string
    name: string
    phone: string
    photoUrl?: string | null
    isOnline: boolean
    verificationStatus: VerificationStatus
    // Suspension is independent of verification and takes precedence on the list card.
    suspendedAt: string | null
    suspensionReason: string | null
    // Dispatch order, not eligibility. Moved from the paperwork panel below, and
    // shown here so "who is in the fleet" can be answered by reading the page.
    group: DriverGroup
    vehicleClass: VehicleClass
    vehicleNumber: string
    createdAt: string
}

type User = {
    id: string
    name: string | null
    phone: string
    photoUrl?: string | null
    gender: string | null
    bookingCode: string
    createdAt: string
    deletedAt: string | null
    _count: { bookings: number }
}

type DetailTarget = {
    kind: "booking" | "driver" | "user"
    id: string
}

const DetailSheet = ({ title, restoreFocus, copied, children }: {
    title: string
    restoreFocus: () => HTMLButtonElement | null
    copied: boolean
    children: ReactNode
}) => (
    <DialogContent variant="sheet" title={title} description={undefined} className="admin-detail-sheet" restoreFocus={restoreFocus}>
        <div className="flex min-w-0 flex-col gap-4">{children}</div>
        {copied && (
            <div role="status" className="pointer-events-none absolute bottom-4 left-1/2 z-10 flex w-max max-w-full -translate-x-1/2 items-center gap-2 rounded-full bg-primary px-4 py-2 text-sm font-semibold text-on-primary shadow-lg">
                <Icon path={mdiContentCopy} size={0.7} aria-hidden="true" />
                {dc("Copied to clipboard")}
            </div>
        )}
    </DialogContent>
)

const DetailCard = ({ children, className = "" }: { children: ReactNode; className?: string }) => (
    <div className={`sheet-panel min-w-0 rounded-xl bg-surface-muted p-4 ${className}`}>{children}</div>
)

const DetailLabel = ({ children }: { children: ReactNode }) => (
    <p className="px-1 text-xs leading-5 text-ink-muted">{children}</p>
)

const FactPill = ({ children }: { children: ReactNode }) => (
    <span className="rounded-full bg-surface px-2.5 py-1 text-xs font-semibold text-ink-muted">{children}</span>
)

// One chip per car.
// constants/vehicles.js is plain JS, so its keys widen to string — the cast puts
// them back on the enum the filter state and the API both expect.
const vehicleOptions = VEHICLE_CLASS_NAMES.map(cls => ({ value: cls as VehicleClass, label: vehicleLabel(cls) }))
// Same values ManageAccount writes, so the filter matches what's stored
const genderOptions = ["Male", "Female", "Others", "Rather not say"].map(g => ({ value: g, label: g }))

const AdminDashboard = () => {
    useCopyLanguage();
    const [selected, setSelected] = useState(0)
    const [loading, setLoading] = useState(false)
    const [error, setError] = useState<string | null>(null)
    const [status, setStatus] = useState<BookingStatus | null>(null)
    const [startDate, setStartDate] = useState<string | null>(null)
    const [endDate, setEndDate] = useState<string | null>(null)
    const [customerPhone, setCustomerPhone] = useState<string | null>(null)
    const [driverPhone, setDriverPhone] = useState<string | null>(null)
    const [customerName, setCustomerName] = useState<string | null>(null)
    const [driverName, setDriverName] = useState<string | null>(null)
    const [vehicleClass, setVehicleClass] = useState<VehicleClass | null>(null)
    const [vehicleNumber, setVehicleNumber] = useState<string | null>(null)
    const [verificationStatus, setVerificationStatus] = useState<VerificationStatus | null>(null)
    const [group, setGroup] = useState<DriverGroup | null>(null)
    const [isOnline, setIsOnline] = useState<boolean | null>(null)
    const [gender, setGender] = useState<string | null>(null)
    const [userPhone, setUserPhone] = useState<string | null>(null)
    const [isOutstation, setIsOutstation] = useState<boolean | null>(null)
    const [source, setSource] = useState<BookingSource | null>(null)
    const [cancelledBy, setCancelledBy] = useState<CancelledBy | null>(null)
    const [page, setPage] = useState(1) // (page - 1) * limit. If you send page=0, that's skip: -20,
    const [pageInput, setPageInput] = useState("1")
    const [limit, setLimit] = useState(10)
    const [totalBookings, setTotalBookings] = useState<number | null>(null)
    const [totalDrivers, setTotalDrivers] = useState<number | null>(null)
    const [totalUsers, setTotalUsers] = useState<number | null>(null)
    const [bookings, setBookings] = useState<Booking[]>([])
    const [drivers, setDrivers] = useState<Driver[]>([])
    const [users, setUsers] = useState<User[]>([])
    const [copied, setCopied] = useState(false)
    const [order, setOrder] = useState(true)
    const [search, setSearch] = useState("")
    const searchInit = useRef(true)
    const debounceRef = useRef<ReturnType<typeof setTimeout> | undefined>(undefined)
    const reqRef = useRef(0)


    const api = useApi()

    // Retain the selected record until the sheet finishes closing.
    const [detail, setDetail] = useState<DetailTarget | null>(null)
    const [detailOpen, setDetailOpen] = useState(false)
    const detailTrigger = useRef<HTMLButtonElement | null>(null)

    function openDetail(target: DetailTarget, event: MouseEvent<HTMLButtonElement>) {
        detailTrigger.current = event.currentTarget
        setCopied(false)
        setDetail(target)
        setDetailOpen(true)
    }

    function restoreDetailFocus() {
        return detailTrigger.current?.isConnected ? detailTrigger.current : null
    }

    const copyId = (id: string) => {
        if (!id) return
        navigator.clipboard.writeText(id)
        setCopied(true)
        setTimeout(() => setCopied(false), 2000)
    }

    const totalBookingsPages : number = Math.ceil((totalBookings ?? 0) / limit)
    const totalDriversPages : number = Math.ceil((totalDrivers ?? 0) / limit)
    const totalUsersPages : number = Math.ceil((totalUsers ?? 0) / limit)
    const totalPages : number = Math.max(1, selected === 0 ? totalBookingsPages : selected === 1 ? totalDriversPages : totalUsersPages)

    useEffect(() => {
        // The fares tab has no list to fetch, and loads its own rate card.
        if (selected === FARES_TAB) return
        selected === 0 ? searchBooking() : selected === 1 ? searchDrivers() : searchUsers()
    }, [page, selected])

    useEffect(() => {
        setPageInput(String(page))
    }, [page])

    function commitPage() {
        const n = parseInt(pageInput, 10)
        if (Number.isNaN(n)) {
            setPageInput(String(page))
            return
        }
        const clamped = Math.min(Math.max(1, n), totalPages)
        setPageInput(String(clamped))
        setPage(clamped)
    }

    // Backend rejects 1-char searches (min 2), so send null below that
    const searchParam = search.trim().length >= 2 ? search.trim() : null

    async function searchBooking(e?: { preventDefault: () => void } | null, overrides: Record<string, unknown> = {}) {
        e?.preventDefault();
        const id = ++reqRef.current
        setError(null)
        setLoading(true)
        try {
            const data = await api.getBookings({ search: searchParam, status, startDate, endDate, customerPhone, customerName, driverName, vehicleClass, source, isOutstation, cancelledBy, sortOrder: order ? "desc" : "asc", page, limit, ...overrides })
            if (id !== reqRef.current) return // a newer request superseded this one
            if (data?.error) {
                setError(data.error)
                return
            }
            setTotalBookings(data.total)
            setBookings(data.bookings)
        } catch (e) {
            if (id === reqRef.current) setError(e instanceof Error ? e.message : "Something went wrong")
        } finally {
            if (id === reqRef.current) setLoading(false)
        }
    }

    async function searchDrivers(e?: { preventDefault: () => void } | null, overrides: Record<string, unknown> = {}) {
        e?.preventDefault();
        const id = ++reqRef.current
        setError(null)
        setLoading(true)
        try {
            const data = await api.getDrivers({ search: searchParam, driverName, driverPhone, vehicleClass, vehicleNumber, verificationStatus, group, isOnline, startDate, endDate, sortOrder: order ? "desc" : "asc", page, limit, ...overrides })
            if (id !== reqRef.current) return
            if (data?.error) {
                setError(data.error)
                return
            }
            setTotalDrivers(data.total)
            setDrivers(data.drivers)
        } catch (e) {
            if (id === reqRef.current) setError(e instanceof Error ? e.message : "Something went wrong")
        } finally {
            if (id === reqRef.current) setLoading(false)
        }
    }

    async function searchUsers(e?: { preventDefault: () => void } | null, overrides: Record<string, unknown> = {}) {
        e?.preventDefault();
        const id = ++reqRef.current
        setError(null)
        setLoading(true)
        try {
            const data = await api.getUsers({ search: searchParam, userName: customerName, userPhone, gender, startDate, endDate, sortOrder: order ? "desc" : "asc", page, limit, ...overrides })
            if (id !== reqRef.current) return
            if (data?.error) {
                setError(data.error)
                return
            }
            setTotalUsers(data.total)
            setUsers(data.users)
        } catch (e) {
            if (id === reqRef.current) setError(e instanceof Error ? e.message : "Something went wrong")
        } finally {
            if (id === reqRef.current) setLoading(false)
        }
    }

    function runSearch() {
        if (page !== 1) {
            setPage(1) // page effect refetches with the current search state
            return
        }
        refetch()
    }

    function toggleSortOrder() {
        const nextOrder = !order
        setOrder(nextOrder)
        setDetailOpen(false)

        if (page !== 1) {
            setPage(1)
            return
        }

        const overrides = { sortOrder: nextOrder ? "desc" : "asc" }
        selected === 0 ? searchBooking(null, overrides) : selected === 1 ? searchDrivers(null, overrides) : searchUsers(null, overrides)
    }

    // Re-runs the active tab's request on the CURRENT page — what the failure
    // state's retry needs, as opposed to runSearch, which resets to page 1.
    function refetch() {
        selected === 0 ? searchBooking() : selected === 1 ? searchDrivers() : searchUsers()
    }

    // Whether the empty result is "there is nothing here" or "nothing matched
    // what you asked for" — the two need different copy and different ways out.
    // Booleans are compared against null: `isOnline === false` (Offline) and
    // `isOutstation === false` are real filters, not absent ones.
    const tabFiltersActive = selected === 0
        ? !!(status || vehicleClass || startDate || endDate || source || cancelledBy) || isOutstation !== null
        : selected === 1
            ? !!(vehicleClass || vehicleNumber || driverPhone || verificationStatus || group || startDate || endDate) || isOnline !== null
            : !!(gender || userPhone || startDate || endDate)
    const filtersActive = !!searchParam || tabFiltersActive

    // Clearing filters is only an escape route when some are set; searching is
    // handled by clearing the box, so that gets its own action below.
    const emptyEscape = tabFiltersActive
        ? { get "label"() { return dc("Clear all filters"); }, onClick: clearFilters }
        : searchParam
            ? { get "label"() { return dc("Clear search"); }, onClick: () => setSearch("") }
            : undefined

    const entity = selected === 0 ? "bookings" : selected === 1 ? "drivers" : "users"

    // Copy follows whichever narrowed the list, so a search-only miss isn't told
    // to "drop a filter" it never set. Defined once — all three tabs share it.
    const emptyCopy = tabFiltersActive
        ? {
            get "title"() { return dc("No {{value0}} match those filters", {value0: (entity)}); },
            get "message"() { return dc("Try widening the date range, or drop a filter and search again."); },
        }
        : {
            get "title"() { return dc("No {{value0}} match your search", {value0: (entity)}); },
            get "message"() { return dc("Check the spelling, or try a phone number or ID instead."); },
        }

    // Debounced search: fire 400ms after typing stops; 1-char input is skipped.
    useEffect(() => {
        if (searchInit.current) {
            searchInit.current = false
            return
        }
        if (search.trim().length === 1) return
        clearTimeout(debounceRef.current)
        debounceRef.current = setTimeout(runSearch, 400)
        return () => clearTimeout(debounceRef.current)
    }, [search])

    // The filter popover edits a draft of every filter as strings; FILTER_ALL and
    // "" both mean "not filtered". Apply writes the state and refetches with only
    // the current tab's fields, so a filter set on another tab never leaks into
    // this tab's request.
    const filterValues: Record<string, string> = {
        status: status ?? FILTER_ALL, vehicleClass: vehicleClass ?? FILTER_ALL, source: source ?? FILTER_ALL, cancelledBy: cancelledBy ?? FILTER_ALL,
        verificationStatus: verificationStatus ?? FILTER_ALL, group: group ?? FILTER_ALL, isOnline: isOnline === null ? FILTER_ALL : String(isOnline),
        gender: gender ?? FILTER_ALL, vehicleNumber: vehicleNumber ?? "", driverPhone: driverPhone ?? "", userPhone: userPhone ?? "",
        startDate: startDate ?? "", endDate: endDate ?? "",
    }
    const filterDefaults: Record<string, string> = Object.fromEntries(Object.entries(filterValues).map(([key, value]) => [key, value === FILTER_ALL || ["status", "vehicleClass", "source", "cancelledBy", "verificationStatus", "group", "isOnline", "gender"].includes(key) ? FILTER_ALL : ""]))
    const tabFilterKeys = selected === 0
        ? ["status", "vehicleClass", "startDate", "endDate", "source", "cancelledBy"]
        : selected === 1
            ? ["vehicleClass", "verificationStatus", "group", "isOnline", "vehicleNumber", "driverPhone", "startDate", "endDate"]
            : ["gender", "userPhone", "startDate", "endDate"]
    const activeFilterCount = (() => {
        const on = (key: string) => filterValues[key] !== FILTER_ALL && filterValues[key] !== ""
        const dates = on("startDate") || on("endDate") ? 1 : 0
        return tabFilterKeys.filter(key => key !== "startDate" && key !== "endDate" && on(key)).length + dates
    })()

    function applyFilterValues(values: Record<string, string>) {
        const pick = (key: string) => {
            const value = (values[key] ?? "").trim()
            return value === FILTER_ALL || value === "" ? null : value
        }
        const next = {
            status: pick("status") as BookingStatus | null, vehicleClass: pick("vehicleClass") as VehicleClass | null,
            source: pick("source") as BookingSource | null, cancelledBy: pick("cancelledBy") as CancelledBy | null,
            verificationStatus: pick("verificationStatus") as VerificationStatus | null, group: pick("group") as DriverGroup | null,
            isOnline: pick("isOnline") === null ? null : pick("isOnline") === "true",
            gender: pick("gender"), vehicleNumber: pick("vehicleNumber"), driverPhone: pick("driverPhone"), userPhone: pick("userPhone"),
            startDate: pick("startDate"), endDate: pick("endDate"),
        }
        if (tabFilterKeys.includes("status")) setStatus(next.status)
        if (tabFilterKeys.includes("vehicleClass")) setVehicleClass(next.vehicleClass)
        if (tabFilterKeys.includes("source")) setSource(next.source)
        if (tabFilterKeys.includes("cancelledBy")) setCancelledBy(next.cancelledBy)
        if (tabFilterKeys.includes("verificationStatus")) setVerificationStatus(next.verificationStatus)
        if (tabFilterKeys.includes("group")) setGroup(next.group)
        if (tabFilterKeys.includes("isOnline")) setIsOnline(next.isOnline)
        if (tabFilterKeys.includes("gender")) setGender(next.gender)
        if (tabFilterKeys.includes("vehicleNumber")) setVehicleNumber(next.vehicleNumber)
        if (tabFilterKeys.includes("driverPhone")) setDriverPhone(next.driverPhone)
        if (tabFilterKeys.includes("userPhone")) setUserPhone(next.userPhone)
        setStartDate(next.startDate); setEndDate(next.endDate)
        setDetailOpen(false)
        if (page !== 1) {
            setPage(1) // the page effect refetches with the new state
            return
        }
        const overrides = Object.fromEntries(tabFilterKeys.map(key => [key, next[key as keyof typeof next]]))
        selected === 0 ? searchBooking(null, overrides) : selected === 1 ? searchDrivers(null, overrides) : searchUsers(null, overrides)
    }

    function clearFilters() {
        setStatus(null); setVehicleClass(null); setStartDate(null); setEndDate(null); setSource(null); setCancelledBy(null)
        setVerificationStatus(null); setIsOnline(null); setVehicleNumber(null); setDriverPhone(null); setGroup(null)
        setGender(null); setUserPhone(null)
        if (page !== 1) {
            setPage(1)
            return
        }
        const cleared = { status: null, vehicleClass: null, startDate: null, endDate: null, source: null, cancelledBy: null, verificationStatus: null, group: null, isOnline: null, vehicleNumber: null, driverPhone: null, gender: null, userPhone: null }
        selected === 0 ? searchBooking(null, cleared) : selected === 1 ? searchDrivers(null, cleared) : searchUsers(null, cleared)
    }

    // Rendered twice: inside the toolbar on sm+, pinned under the list on phones.
    // Hidden entirely while the current tab fits on one page.
    const currentTotal = selected === 0 ? totalBookings : selected === 1 ? totalDrivers : totalUsers
    const pagination = (currentTotal ?? 0) <= limit ? null : (
        <div className="flex gap-3 sm:gap-4 items-center justify-center">
            <button type="button" disabled={page <= 1} onClick={() => setPage(p => p - 1)} className="disabled:opacity-[0.8] disabled:cursor-not-allowed disabled:hover:bg-strong/90 py-2 px-3 flex items-center justify-center gap-1 cursor-pointer text-on-strong bg-strong/90 hover:bg-strong transition-colors duration-300 rounded-xl"><h4>{dc("Prev")}</h4></button>
            <span className="text-ink flex w-fit items-center justify-center gap-2">
                <input
                    type="text"
                    inputMode="numeric"
                    value={pageInput}
                    onChange={(e) => setPageInput(e.target.value.replace(/\D/g, ""))}
                    onKeyDown={(e) => { if (e.key === "Enter") { e.preventDefault(); commitPage() } }}
                    onBlur={commitPage}
                    className={`${fieldClass} w-12! px-0! text-center`}
                />
                <h4>{dc("of")}</h4>
                <h4 className="flex text-center justify-center items-center border box-border rounded-lg h-10 w-10 p-0 m-0 bg-transparent leading-none text-sm sm:text-lg">{totalPages}</h4>
            </span>
            <button type="button" disabled={page >= totalPages} onClick={() => setPage(p => p + 1)} className="disabled:opacity-[0.8] disabled:cursor-not-allowed disabled:hover:bg-strong/90 py-2 px-3 flex items-center justify-center gap-1 cursor-pointer text-on-strong bg-strong/90 hover:bg-strong transition-colors duration-300 rounded-xl"><h4>{dc("Next")}</h4></button>
        </div>
    )

    const activeBooking = detail?.kind === "booking" ? bookings.find((booking) => booking.id === detail.id) ?? null : null
    const activeDriver = detail?.kind === "driver" ? drivers.find((driver) => driver.id === detail.id) ?? null : null
    const activeUser = detail?.kind === "user" ? users.find((user) => user.id === detail.id) ?? null : null

    // Booking status labels read the way the cards print them ("en route").
    const bookingStatusOptions: [string, string][] = bookingStatuses.map(value => [value, value.replace(/_/g, " ").replace(/^./, c => c.toUpperCase())])
    const vehicleFilterOptions: [string, string][] = vehicleOptions.map(option => [option.value, option.label])
    const filterFields = selected === 0 ? [
        { key: "status", label: dc("Status"), type: "select", options: [[FILTER_ALL, dc("All bookings")], ...bookingStatusOptions] },
        { key: "vehicleClass", label: dc("Vehicle type"), type: "select", options: [[FILTER_ALL, dc("Any vehicle")], ...vehicleFilterOptions] },
        { key: ["startDate", "endDate"], label: dc("Dates"), type: "date-range", placeholder: dc("Pick a date range") },
        { key: "source", label: dc("Source"), type: "select", options: [[FILTER_ALL, dc("Any source")], ["website", dc("Website")], ["whatsapp", "WhatsApp"], ["admin", dc("Admin")]] },
        { key: "cancelledBy", label: dc("Cancelled by"), type: "select", options: [[FILTER_ALL, dc("Anyone")], ["user", dc("User")], ["driver", dc("Driver")], ["admin", dc("Admin")]] },
    ] : selected === 1 ? [
        { key: "vehicleClass", label: dc("Vehicle type"), type: "select", options: [[FILTER_ALL, dc("Any vehicle")], ...vehicleFilterOptions] },
        { key: "verificationStatus", label: dc("Verification"), type: "select", options: [[FILTER_ALL, dc("Any status")], ["pending", dc("Pending")], ["approved", dc("Approved")], ["rejected", dc("Rejected")]] },
        // "Owner" is one row and is offered anyway: filtering to it is the quickest
        // way to check the hold has somebody to hold for.
        { key: "group", label: dc("Fleet"), type: "select", options: [[FILTER_ALL, dc("Any fleet")], ["rcs", dc("RCS fleet")], ["partner", dc("Partner")], ["admin", dc("Owner")]] },
        { key: "isOnline", label: dc("Availability"), type: "select", options: [[FILTER_ALL, dc("Online or offline")], ["true", dc("Online")], ["false", dc("Offline")]] },
        { key: "vehicleNumber", label: dc("Vehicle number"), type: "text", placeholder: dc("e.g. UP32 AB 1234") },
        { key: "driverPhone", label: dc("Driver phone"), type: "tel", placeholder: dc("XXXXX XXXXX") },
        { key: ["startDate", "endDate"], label: dc("Joined"), type: "date-range", placeholder: dc("Pick a date range") },
    ] : [
        { key: "gender", label: dc("Gender"), type: "select", options: [[FILTER_ALL, dc("Any gender")], ...genderOptions.map(option => [option.value, option.label])] },
        { key: "userPhone", label: dc("User phone"), type: "tel", placeholder: dc("XXXXX XXXXX") },
        { key: ["startDate", "endDate"], label: dc("Joined"), type: "date-range", placeholder: dc("Pick a date range") },
    ]

    // Sort and Filter are icon-only on every screen; their names live in the
    // aria-label and the hover title. The search form is a sibling of the tools
    // (not their wrapper) so account-pane.css can give it its own row on tablet
    // and phone.
    const headerActions = selected === FARES_TAB ? null : (
        <>
            <ReviewButton type="button" variant="outline" className="account-pane__tool account-pane__icon-tool" onClick={toggleSortOrder} aria-label={order ? dc("Sort oldest first") : dc("Sort newest first")} title={order ? dc("Sort oldest first") : dc("Sort newest first")}>
                <Icon path={order ? mdiSortCalendarDescending : mdiSortCalendarAscending} aria-hidden="true" />
            </ReviewButton>
            <ListFilterPopover
                key={selected}
                idPrefix={`admin-filter-${entity}`}
                triggerLabel={dc("Filter")}
                triggerClassName="account-pane__tool"
                title={selected === 0 ? dc("Filter bookings") : selected === 1 ? dc("Filter drivers") : dc("Filter users")}
                description={selected === 0 ? dc("Choose which bookings to show.") : selected === 1 ? dc("Choose which drivers to show.") : dc("Choose which users to show.")}
                fields={filterFields}
                value={filterValues}
                defaults={filterDefaults}
                count={activeFilterCount}
                resetLabel={dc("Reset")}
                applyLabel={dc("Apply")}
                onApply={applyFilterValues}
            />
            <form
                role="search"
                onSubmit={(e) => { e.preventDefault(); clearTimeout(debounceRef.current); runSearch() }}
                className="account-pane__search-form"
            >
            <label className="account-pane__search">
                <Icon path={mdiMagnify} size={0.85} className="shrink-0 text-ink-muted" aria-hidden="true" />
                <input
                    aria-label={dc("Search")}
                    type="text"
                    name={selected === 0 ? "booking" : selected === 1 ? "driver" : "user"}
                    id={selected === 0 ? "booking" : selected === 1 ? "driver" : "user"}
                    value={search}
                    onChange={(e) => setSearch(e.target.value)}
                    placeholder={dc("Search")}
                    className="w-full min-w-0 border-0 bg-transparent text-ink outline-none"
                />
            </label>
            </form>
        </>
    )

    return (
        <AccountLayout
            items={items}
            selected={selected}
            onSelect={(i : number) => { setSelected(i); setPage(1); setDetailOpen(false) }}
            title={dc("Admin Dashboard")}
            headerActions={<div className="account-pane__toolbar"><ReviewButton variant="outline" className="account-pane__tool account-pane__review-link" asChild><Link to="/dashboard/responsibility" viewTransition>{dc("Responsibility review")}</Link></ReviewButton>{headerActions}</div>}
        >
            <Dialog
                open={detailOpen && Boolean(activeBooking || activeDriver || activeUser)}
                onOpenChange={setDetailOpen}
                onOpenChangeComplete={(open) => {
                    if (!open) {
                        setDetail(null)
                        setDetailOpen(false)
                    }
                }}
            >
            {activeBooking && (
                <DetailSheet title={dc("Ride details")} restoreFocus={restoreDetailFocus} copied={copied}>
                    <div className="sheet-panel min-w-0 overflow-hidden rounded-xl bg-surface-muted">
                        <div className="border-b border-border/50 px-4 py-2 text-center">
                            <span className="record-card__status" data-status={activeBooking.status}>{activeBooking.status.replace(/_/g, " ")}</span>
                        </div>
                        <div className="p-4 sm:p-5">
                            <div className="min-w-0">
                                <h3 className="text-2xl font-semibold tracking-[-0.02em] text-ink">{vehicleLabel(activeBooking.vehicleClass)} {dc("Ride")}</h3>
                                <p className="mt-1 text-sm text-ink-muted">{formatDateTime(activeBooking.scheduledAt ?? activeBooking.createdAt)}</p>
                                <p className="mt-2 text-3xl font-semibold tracking-[-0.03em] text-ink">₹{activeBooking.fare}</p>
                            </div>

                            <div className="my-4 h-px w-full bg-border/50" />

                            <div>
                                <DetailLabel>{dc("Ride ID")}</DetailLabel>
                                <div className="mt-1 flex items-center gap-2 px-1">
                                    <p className="text-sm font-semibold text-ink">{activeBooking.reference}</p>
                                    <CopyBtn value={activeBooking.reference} onCopy={copyId} />
                                </div>
                            </div>

                            <div className="mt-5 flex flex-col gap-4">
                                <div className="flex items-start gap-3">
                                    <span className="mt-1.5 h-3 w-3 shrink-0 rounded-full bg-strong" />
                                    <div className="min-w-0">
                                        <DetailLabel>{dc("Pickup")}</DetailLabel>
                                        <p className="mt-1 break-words px-1 text-base font-medium text-ink">{activeBooking.pickupAddress}</p>
                                    </div>
                                </div>
                                <div className="flex items-start gap-3">
                                    <span className="relative mt-1.5 h-3 w-3 shrink-0 rounded-full bg-primary"><span className="absolute left-1/2 top-1/2 h-1.5 w-1.5 -translate-x-1/2 -translate-y-1/2 rounded-full bg-on-strong" /></span>
                                    <div className="min-w-0">
                                        <DetailLabel>{dc("Drop")}</DetailLabel>
                                        <p className="mt-1 break-words px-1 text-base font-medium text-ink">{activeBooking.dropAddress}</p>
                                    </div>
                                </div>
                            </div>

                            <div className="mt-5 flex flex-wrap gap-2 pl-6">
                                <FactPill>{activeBooking.source.charAt(0).toUpperCase() + activeBooking.source.slice(1)}</FactPill>
                                {activeBooking.isOutstation && <FactPill>{dc("Outstation")}</FactPill>}
                                {activeBooking.sharing && <FactPill>{dc("Sharing")}</FactPill>}
                            </div>
                        </div>
                    </div>

                    <div className="flex flex-col gap-2">
                        <h3 className="text-sm font-medium text-ink">{dc("People")}</h3>
                        <DetailCard className="flex flex-col gap-4">
                            <div className="flex flex-col gap-1 sm:flex-row sm:items-center sm:justify-between sm:gap-4">
                                <div>
                                    <DetailLabel>{dc("Customer")}</DetailLabel>
                                    <p className="mt-1 px-1 font-semibold text-ink">{activeBooking.user?.name ?? "—"}</p>
                                </div>
                                <div className="flex items-center gap-2 px-1 text-sm text-ink-muted">
                                    <PhoneValue value={activeBooking.customerPhone} onCopy={copyId} />
                                </div>
                            </div>

                            {activeBooking.sharing && activeBooking.coRiders?.map((rider, index) => (
                                <div key={`${rider.phone}-${index}`} className="border-t border-border/50 pt-4 sm:flex sm:items-center sm:justify-between sm:gap-4">
                                    <div>
                                        <DetailLabel>{dc("Co-rider")}</DetailLabel>
                                        <p className="mt-1 px-1 font-medium text-ink">{rider.name ?? "—"}</p>
                                    </div>
                                    <div className="mt-1 flex items-center gap-2 px-1 text-sm text-ink-muted sm:mt-0">
                                        <PhoneValue value={rider.phone} onCopy={copyId} />
                                    </div>
                                </div>
                            ))}

                            <div className="border-t border-border/50 pt-4 sm:flex sm:items-center sm:justify-between sm:gap-4">
                                <div>
                                    <DetailLabel>{dc("Driver")}</DetailLabel>
                                    <p className="mt-1 px-1 font-semibold text-ink">
                                        {activeBooking.driver?.name ?? (activeBooking.status === "cancelled" ? "—" : new Date(activeBooking.scheduledAt ?? activeBooking.createdAt) > new Date() ? dc("Yet to be assigned") : dc("Couldn't be assigned"))}
                                    </p>
                                </div>
                                {activeBooking.driver && (
                                    <div className="mt-1 flex items-center gap-2 px-1 text-sm text-ink-muted sm:mt-0">
                                        <PhoneValue value={activeBooking.driver.phone} onCopy={copyId} />
                                    </div>
                                )}
                            </div>
                        </DetailCard>
                    </div>
                </DetailSheet>
            )}

            {activeDriver && (
                <DetailSheet title={dc("Driver details")} restoreFocus={restoreDetailFocus} copied={copied}>
                    <div className="sheet-panel min-w-0 overflow-hidden rounded-xl bg-surface-muted">
                        <div className="border-b border-border/50 px-4 py-2 text-center">
                            <span className="record-card__status" data-status={activeDriver.verificationStatus}>{activeDriver.verificationStatus.replace(/_/g, " ")}</span>
                        </div>
                        <div className="p-4 sm:p-5">
                            <div className="flex items-start justify-between gap-4">
                                <div className="min-w-0">
                                    <div className="flex items-center gap-2">
                                        <h3 className="text-2xl font-semibold tracking-[-0.02em] text-ink wrap-anywhere">{activeDriver.name}</h3>
                                        <span className={`h-2.5 w-2.5 shrink-0 rounded-full ${activeDriver.isOnline ? "bg-green-500" : "bg-border"}`} />
                                    </div>
                                    <div className="mt-1 flex items-center gap-2 text-sm text-ink-muted">
                                        <PhoneValue value={activeDriver.phone} onCopy={copyId} />
                                    </div>
                                </div>
                                {activeDriver.suspendedAt && <span className="record-card__status shrink-0" data-status="suspended">{dc("Suspended")}</span>}
                            </div>

                            <div className="my-4 h-px w-full bg-border/50" />

                            <div className="grid gap-4 sm:grid-cols-2">
                                <div>
                                    <DetailLabel>{dc("Vehicle")}</DetailLabel>
                                    <p className="mt-1 px-1 font-semibold text-ink">{vehicleLabel(activeDriver.vehicleClass)}</p>
                                    <p className="px-1 text-sm text-ink-muted">{activeDriver.vehicleNumber}</p>
                                </div>
                                <div>
                                    <DetailLabel>{dc("Fleet")}</DetailLabel>
                                    <p className="mt-1 px-1 font-semibold text-ink">{driverGroupLabel(activeDriver.group)}</p>
                                    <p className="px-1 text-sm text-ink-muted">{dc("Joined") + " "}{new Date(activeDriver.createdAt).toLocaleDateString("en-GB", { day: "numeric", month: "short", year: "numeric" })}</p>
                                </div>
                            </div>

                            {activeDriver.suspensionReason && (
                                <p className="mt-4 rounded-xl bg-red-500/5 px-3 py-2 text-sm text-red-700">{activeDriver.suspensionReason}</p>
                            )}
                        </div>
                    </div>

                    <div className="flex flex-col gap-2">
                        <h3 className="text-sm font-medium text-ink">{dc("Wallet, payouts and reconciliation")}</h3>
                        <DetailCard>
                            <DriverFinancePanel driverId={activeDriver.id} />
                        </DetailCard>
                    </div>

                    <div className="flex flex-col gap-2">
                        <h3 className="text-sm font-medium text-ink">{dc("Paperwork and captain review")}</h3>
                        <DetailCard>
                            <DriverReview
                                driverId={activeDriver.id}
                                onVerificationChange={(status) => setDrivers((current) => current.map((driver) => driver.id === activeDriver.id ? { ...driver, verificationStatus: status } : driver))}
                                onGroupChange={(group) => setDrivers((current) => current.map((driver) => driver.id === activeDriver.id ? { ...driver, group } : driver))}
                            />
                        </DetailCard>
                    </div>
                </DetailSheet>
            )}

            {activeUser && (
                <DetailSheet title={dc("User details")} restoreFocus={restoreDetailFocus} copied={copied}>
                    <div className="sheet-panel min-w-0 overflow-hidden rounded-xl bg-surface-muted">
                        <div className="flex w-full items-center justify-center gap-2 border-b border-border/50 py-2 text-center text-xs font-semibold uppercase tracking-[0.12em] text-ink-muted">
                            <span>{dc("Booking code")}: {activeUser.bookingCode}</span>
                            <CopyBtn value={activeUser.bookingCode} onCopy={copyId} />
                        </div>
                        <div className="p-4 sm:p-5">
                            <div className="flex items-start justify-between gap-4">
                                <div className="min-w-0">
                                    <h3 className="text-2xl font-semibold tracking-[-0.02em] text-ink wrap-anywhere">{activeUser.name ?? "—"}</h3>
                                    <div className="mt-1 flex items-center gap-2 text-sm text-ink-muted">
                                        <PhoneValue value={activeUser.phone} onCopy={copyId} />
                                    </div>
                                </div>
                                {activeUser.deletedAt && <span className="record-card__status shrink-0" data-status="deleted">{dc("Deleted")}</span>}
                            </div>

                            <div className="my-4 h-px w-full bg-border/50" />

                            <div className="grid gap-4 sm:grid-cols-3">
                                <div>
                                    <DetailLabel>{dc("Gender")}</DetailLabel>
                                    <p className="mt-1 px-1 font-semibold text-ink">{activeUser.gender ?? "—"}</p>
                                </div>
                                <div>
                                    <DetailLabel>{dc("Rides")}</DetailLabel>
                                    <p className="mt-1 px-1 font-semibold text-ink">{activeUser._count.bookings}</p>
                                </div>
                                <div>
                                    <DetailLabel>{dc("Joined")}</DetailLabel>
                                    <p className="mt-1 px-1 font-semibold text-ink">{new Date(activeUser.createdAt).toLocaleDateString("en-GB", { day: "numeric", month: "short", year: "numeric" })}</p>
                                </div>
                            </div>
                        </div>
                    </div>
                </DetailSheet>
            )}
            </Dialog>

            {selected === FARES_TAB ? (
                <Suspense
                    fallback={
                        <div className="w-full flex-1 min-h-0 flex items-center justify-center px-5 max-sm:px-0">
                            <p className="text-sm text-ink-muted">{dc("Map load ho raha hai…")}</p>
                        </div>
                    }
                >
                    <EditFares />
                </Suspense>
            ) : (
            <>
            {pagination && <div className="hidden w-full justify-end px-5 sm:flex">{pagination}</div>}

            <div className="account-pane__list-scroll account-pane__fill @container w-full min-w-0 max-w-full flex-1 min-h-0 overflow-x-hidden overflow-y-auto px-5 max-sm:px-0">
                {loading ? (
                    <AdminDashboardSkeleton variant={selected === 0 ? "bookings" : selected === 1 ? "drivers" : "users"} />
                ) : error ? (
                    <FailureState
                        tone="light"
                        title={dc("Couldn't load {{value0}}", {value0: (entity)})}
                        detail={error}
                        onRetry={refetch}
                    />
                ) : selected === 0 ? (
                    bookings.length === 0 ? (
                        filtersActive ? (
                            <EmptyState
                                tone="light"
                                glyph="search"
                                title={emptyCopy.title}
                                message={emptyCopy.message}
                                secondaryAction={emptyEscape}
                            />
                        ) : (
                            <EmptyState
                                tone="light"
                                title={dc("No bookings yet")}
                                message={dc("Rides booked from the website, over WhatsApp, or by an admin all land here.")}
                            />
                        )
                    ) : (
                        <div className={collapsedListGridClass}>
                        {bookings.map((booking) => {
                            const customerName = booking.user?.name || dc("Unnamed user")
                            return (
                                <RideRecordCard
                                    key={booking.id}
                                    booking={booking}
                                    onClick={(event) => openDetail({ kind: "booking", id: booking.id }, event)}
                                >
                                    <span className="record-card__parties">
                                        <span className="min-w-0 wrap-anywhere">
                                            <span className="block text-[0.6875rem] font-semibold uppercase tracking-[0.06em] text-ink-muted">{dc("Customer")}</span>
                                            <span className="block truncate text-sm font-semibold leading-5" title={customerName}>{customerName}</span>
                                        </span>
                                        <span className="min-w-0 wrap-anywhere">
                                            <span className="block text-[0.6875rem] font-semibold uppercase tracking-[0.06em] text-ink-muted">{dc("Driver")}</span>
                                            <span className="block truncate text-sm font-semibold leading-5" title={booking.driver?.name}>{booking.driver ? booking.driver.name : dc("Unassigned")}</span>
                                        </span>
                                    </span>
                                </RideRecordCard>
                            )
                        })
                        }</div>
                    )
                ) : selected === 1 ? (
                    drivers.length === 0 ? (
                        filtersActive ? (
                            <EmptyState
                                tone="light"
                                glyph="search"
                                title={emptyCopy.title}
                                message={emptyCopy.message}
                                secondaryAction={emptyEscape}
                            />
                        ) : (
                            <EmptyState
                                tone="light"
                                title={dc("No drivers registered yet")}
                                message={dc("Drivers appear here once they sign up and submit their vehicle details for approval.")}
                            />
                        )
                    ) : (
                        <div className={collapsedListGridClass}>
                        {drivers.map((driver) => (
                            <RecordCard
                                key={driver.id}
                                onClick={(event: MouseEvent<HTMLButtonElement>) => openDetail({ kind: "driver", id: driver.id }, event)}
                                data-suspended={Boolean(driver.suspendedAt)}
                                rim={
                                    <>
                                        {driver.suspendedAt
                                            ? <span className="record-card__status" data-status="suspended">{dc("Suspended")}</span>
                                            : <span className="record-card__status" data-status={driver.verificationStatus}>{driver.verificationStatus}</span>}
                                        <span>{joinedDate(driver.createdAt)}</span>
                                    </>
                                }
                            >
                                <span className="record-card__person">
                                    <span className="record-card__avatar bg-strong text-lg font-semibold text-on-strong" data-driver-group={driver.group ?? "partner"} title={driverGroupLabel(driver.group)}>
                                        {driver.photoUrl
                                            ? <img src={driver.photoUrl} alt="" className="size-full rounded-full object-cover" />
                                            : <span aria-hidden="true">{driverInitials(driver.name)}</span>}
                                        <span className="sr-only">{driverGroupLabel(driver.group)}</span>
                                    </span>
                                    <span className="min-w-0 flex-1 wrap-anywhere">
                                        <RecordCardName name={driver.name} />
                                        <PhoneValue className="mt-0.5 block text-sm leading-5 text-ink-muted" value={driver.phone} />
                                    </span>
                                    <span className="max-w-[40%] shrink-0 text-end wrap-anywhere">
                                        <span className="block text-sm font-semibold leading-5">{driver.vehicleNumber}</span>
                                        <span className="mt-0.5 flex items-center justify-end gap-1.5 text-sm leading-5 text-ink-muted">
                                            <span aria-hidden="true" className={`h-2 w-2 shrink-0 rounded-full ${driver.isOnline ? "bg-green-500" : "bg-border"}`} />
                                            <span>{driver.isOnline ? dc("Online") : dc("Offline")}</span>
                                        </span>
                                    </span>
                                </span>
                            </RecordCard>
                        ))}
                        </div>
                    )
                ) : (
                    users.length === 0 ? (
                        filtersActive ? (
                            <EmptyState
                                tone="light"
                                glyph="search"
                                title={emptyCopy.title}
                                message={emptyCopy.message}
                                secondaryAction={emptyEscape}
                            />
                        ) : (
                            <EmptyState
                                tone="light"
                                title={dc("No users yet")}
                                message={dc("Anyone who signs up on the website or books over WhatsApp appears here.")}
                            />
                        )
                    ) : (
                        <div className={collapsedListGridClass}>
                        {users.map((user) => (
                            <RecordCard
                                key={user.id}
                                onClick={(event: MouseEvent<HTMLButtonElement>) => openDetail({ kind: "user", id: user.id }, event)}
                                rim={
                                    <>
                                        {user.deletedAt && <span className="record-card__status" data-status="deleted">{dc("Deleted")}</span>}
                                        <span>{joinedDate(user.createdAt)}</span>
                                        {user.gender && <span>{user.gender}</span>}
                                    </>
                                }
                            >
                                <span className="record-card__person">
                                    <span aria-hidden="true" className="record-card__avatar bg-strong text-lg font-semibold text-on-strong">{(user.name ?? "U").charAt(0).toUpperCase()}</span>
                                    <span className="min-w-0 flex-1 wrap-anywhere">
                                        <RecordCardName name={user.name ?? dc("Unnamed user")} />
                                        <PhoneValue className="mt-0.5 block text-sm leading-5 text-ink-muted" value={user.phone} />
                                    </span>
                                    <span className="max-w-[40%] shrink-0 text-end wrap-anywhere">
                                        <span className="block text-sm font-semibold leading-5">{user._count.bookings}</span>
                                        <span className="mt-0.5 block text-sm leading-5 text-ink-muted">{user._count.bookings === 1 ? dc("Ride") : dc("Rides")}</span>
                                    </span>
                                </span>
                            </RecordCard>
                        ))}
                        </div>
                    )
                )}
            </div>
            {pagination && <div className="sm:hidden w-full flex justify-center pt-3">{pagination}</div>}
            </>
            )}
        </AccountLayout>
    )
}

export default AdminDashboard

