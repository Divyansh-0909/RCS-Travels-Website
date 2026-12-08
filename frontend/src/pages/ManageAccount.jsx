import { fieldClass, fieldGeometry, fieldSurface, fieldBorder } from "../components/ui/fieldStyles";
import { MANAGE_ACCOUNT_RIDE_TAB, MANAGE_ACCOUNT_SECTIONS } from "../constants/accountSections";
import IconButton from "../components/ui/IconButton";
import PillControl from "../components/ui/PillControl";
import { useTranslation as useCopyLanguage } from "react-i18next";
import { websiteCopy as dc } from "../i18nCopy";
import { useState, useEffect, useRef } from "react"
import { useLocation } from "react-router-dom";
import Icon from '@/components/icons/Icon.jsx';
import { mdiPlus, mdiClose, mdiLock, mdiTrayArrowDown, mdiCheck, mdiMagnify, mdiSortCalendarDescending, mdiSortCalendarAscending } from '@mdi/js';
import { useViewNavigate } from "../hooks/useViewNavigate";
import { useData } from "../hooks/useData";
import { useApi } from "../hooks/useApi";
import { useExitAnim } from "../hooks/useExitAnim";
import Button, { ActionControl } from "../components/ui/Button";
import AccountLayout from "../components/ui/AccountLayout";
import SettingRow from "../components/ui/SettingRow";
import CircleIconButton from "../components/ui/CircleIconButton";
import ErrorMark from "../components/illustrations/ErrorMark";
import EmptyState from "../components/ui/EmptyState";
import FailureState from "../components/ui/FailureState";
import RideHistorySkeleton from "../components/RideHistorySkeleton";
import { useRefreshNotice } from "../hooks/useRefreshNotice";
import { vehicleLabel, formatDateTime, CopyBtn, PhoneValue } from "../components/ui/bookingDisplay";
import { RideRecordCard } from "../components/ui/RecordCard";
import RecordDetailSheet from "../components/ui/RecordDetailSheet";
import { VEHICLE_CLASS_NAMES } from "../constants/vehicles";
import ListFilterPopover, { ALL } from "../components/ui/ListFilterPopover";
import { Button as AdminButton } from "../components/responsibility/ui/button";
import { Select, SelectTrigger, SelectValue, SelectContent, SelectItem } from "../components/responsibility/ui/select";
import { Dialog, DialogContent } from "../components/responsibility/story/ui/motion-dialog";
import { COMPLAINT_OPTIONS } from "../constants/complaints";
import { CUSTOMER_CANCELLATION_REASONS, OTHER_CANCELLATION_REASON, cancellationChargeForChoice, cancellationReasonForApi } from "../constants/cancellation";
import { useWebsiteCopy } from "../hooks/useWebsiteCopy";

const genderOptions = ["Male", "Female", "Others", "Rather not say"]

const RIDE_TAB = MANAGE_ACCOUNT_RIDE_TAB
const items = MANAGE_ACCOUNT_SECTIONS

const rideStatuses = ["pending", "confirmed", "assigned", "en_route", "reached", "started", "completed", "cancelled"]
const customerCancellableStatuses = new Set(["pending", "payment_pending", "confirmed", "assigned", "en_route", "reached"])
const defaultRideFilters = { status: ALL, vehicleClass: ALL, startDate: "", endDate: "" }

const DetailCard = ({ children, className = "" }) => (
    <div className={`sheet-panel w-full rounded-2xl bg-surface-muted p-4 sm:p-5 ${className}`}>{children}</div>
)

const DetailLabel = ({ children }) => (
    <p className="px-1 text-xs font-semibold uppercase tracking-[0.12em] text-ink-muted">{children}</p>
)

const FactPill = ({ children }) => (
    <span className="rounded-full bg-surface-muted px-2.5 py-1 text-xs font-semibold text-ink-muted">{children}</span>
)

const fieldDescriptions = {
    "Gender": "Helps us tailor your ride experience. Only shared when it's relevant to your safety.",
    "Emergency Contact": "We'll reach this number if something goes wrong during a ride. Add a 10-digit mobile number.",
    "DOB": "Used to verify your identity and keep your account secure. Enter it as DD/MM/YYYY.",
}

const ManageAccount = () => {
    useCopyLanguage();
    const tr = useWebsiteCopy()
    const username = useData(state => state.username)
    const setUsername = useData(state => state.setUsername)
    const phone = useData(state => state.phone)
    const gender = useData(state => state.gender)
    const setGender = useData(state => state.setGender)
    const emergencyContact = useData(state => state.emergencyContact)
    const setEmergencyContact = useData(state => state.setEmergencyContact)
    const dob = useData(state => state.dob)
    const setDOB = useData(state => state.setDOB)
    const location = useLocation();
    // A tab can be requested via router state (NavBar) or sessionStorage (post-cancel reload).
    // Kept in state so it survives the sessionStorage cleanup below — on phones it
    // decides whether the layout opens on the section list or straight on the tab.
    const [requestedTab] = useState(() => sessionStorage.getItem("manageAccountTab") ?? location.state?.tab)
    const [selected, setSelected] = useState(Math.max(0, items.indexOf(requestedTab)))
    const navigate = useViewNavigate();
    const [expanded, setExpanded] = useState(null)
    const [genderSelected, setGenderSelected] = useState("Not Selected")
    const [fieldValue, setFieldValue] = useState("")
    const [confirmText, setConfirmText] = useState("")
    const [loading, setLoading] = useState(false)
    const [error, setError] = useState(null)
    const [downloading, setDownloading] = useState(false)
    const [downloadError, setDownloadError] = useState(null)
    const [bookings, setBookings] = useState(null)
    const [rideError, setRideError] = useState(null)
    const [detailRideId, setDetailRideId] = useState(null)
    const [detailOpen, setDetailOpen] = useState(false)
    const detailTriggerRef = useRef(null)
    const [copied, setCopied] = useState(false)
    const [rideSearch, setRideSearch] = useState("")
    const [rideOrder, setRideOrder] = useState(true) // true = as returned (newest first)
    const [rideFilters, setRideFilters] = useState(defaultRideFilters)
    const [rideLoading, setRideLoading] = useState(false)
    const [cancelConfirmation, setCancelConfirmation] = useState(null)
    const [complaintRide, setComplaintRide] = useState(null)
    const [complaintReasons, setComplaintReasons] = useState([])
    const [complaintBusy, setComplaintBusy] = useState(false)
    const [complaintError, setComplaintError] = useState(null)
    // Whether the ride list is scrolled off its top — drives the top fade,
    // which must stay invisible while the first card is still in place.
    const [rideScrolled, setRideScrolled] = useState(false)
    const [ridePage, setRidePage] = useState(1)
    const [ridePageInput, setRidePageInput] = useState("1")
    const [rideTotal, setRideTotal] = useState(null)
    const rideSearchInit = useRef(true)
    const rideDebounceRef = useRef(undefined)
    const rideReqRef = useRef(0)
    const notifyRefreshFailed = useRefreshNotice(state => state.notifyRefreshFailed)
    const clearRefreshNotice = useRefreshNotice(state => state.clearRefreshNotice)
    // Guards the profile refresh (and its retry) against landing after unmount.
    const mountedRef = useRef(true)
    const { getMe, updateGender: updateGenderApi, updateEmergencyContact: updateEmergencyContactApi, updateDOB: updateDOBApi, deleteMe, logout, downloadMyData, getMyBookings, cancelBooking, submitRideComplaint } = useApi()

    const openComplaint = (booking) => {
        setComplaintRide(booking.id)
        setComplaintReasons(booking.complaint?.reasons ?? [])
        setComplaintError(null)
    }

    const toggleComplaintReason = (reason) => {
        setComplaintReasons((current) => current.includes(reason)
            ? current.filter((item) => item !== reason)
            : [...current, reason])
    }

    const saveComplaint = async (bookingId) => {
        if (!complaintReasons.length || complaintBusy) return
        setComplaintBusy(true)
        setComplaintError(null)
        const result = await submitRideComplaint(bookingId, complaintReasons)
        setComplaintBusy(false)
        if (result?.error) { setComplaintError(result.error); return }
        setBookings((current) => current?.map((booking) => booking.id === bookingId
            ? { ...booking, complaint: { reasons: complaintReasons } }
            : booking))
        setComplaintRide(null)
    }

    // Clear any tab restore left over from the post-cancel reload.
    useEffect(() => { sessionStorage.removeItem("manageAccountTab") }, [])

    // Refresh the profile from the server. The store already holds a persisted
    // copy, so the fields below stay filled and usable when this fails — which
    // is why it raises the ambient notice rather than a FailureState. Silently
    // swallowing it, as this used to, left the account page showing stale values
    // with no hint that the server was ever unreachable.
    async function hydrateProfile({ isRetry = false } = {}) {
        try {
            const me = await getMe()
            if (!mountedRef.current) return
            if (!me || me.error) throw new Error(me?.error || "Request failed")
            if (me.name) setUsername(me.name)
            if (me.gender) setGender(me.gender)
            if (me.dob) setDOB(me.dob)
            if (me.emergencyContact) setEmergencyContact(me.emergencyContact)
            if (isRetry) clearRefreshNotice()
        } catch {
            if (!mountedRef.current) return
            notifyRefreshFailed(
                dc("Couldn't refresh your profile. Showing your last saved details."),
                () => hydrateProfile({ isRetry: true }),
            )
        }
    }

    useEffect(() => {
        mountedRef.current = true
        hydrateProfile()
        // The notice holds a closure over this page, so it must not outlive it.
        return () => { mountedRef.current = false; clearRefreshNotice() }
    }, [])

    const rideLimit = 10
    const totalRidePages = Math.max(1, Math.ceil((rideTotal ?? 0) / rideLimit))

    // Backend rejects 1-char searches (min 2), so send null below that
    const rideSearchParam = rideSearch.trim().length >= 2 ? rideSearch.trim() : null
    const rideFilterCount = Object.keys(defaultRideFilters).filter(key => rideFilters[key] !== defaultRideFilters[key]).length
    const rideFiltersActive = Boolean(rideSearchParam || rideFilterCount)
    const rideFilterFields = [
        { key: "status", label: tr("Status"), type: "select", options: [[ALL, tr("Any status")], ...rideStatuses.map(status => [status, tr(status.replaceAll("_", " "))])] },
        { key: "vehicleClass", label: tr("Vehicle type"), type: "select", options: [[ALL, tr("Any vehicle")], ...VEHICLE_CLASS_NAMES.map(vehicle => [vehicle, vehicleLabel(vehicle)])] },
        { key: "startDate", label: tr("Start date"), type: "date", placeholder: tr("Pick a date") },
        { key: "endDate", label: tr("End date"), type: "date", placeholder: tr("Pick a date") },
    ]

    // Clearing filters is no help when the only thing narrowing the list is the
    // search box, so the escape route matches whichever is actually set.
    const rideEmptyEscape = rideFilterCount
        ? { get "label"() { return dc("Clear filters"); }, onClick: () => applyRideFilters(defaultRideFilters) }
        : rideSearchParam
            ? { get "label"() { return dc("Clear search"); }, onClick: () => setRideSearch("") }
            : undefined

    async function searchRides(overrides = {}, filters = rideFilters) {
        const id = ++rideReqRef.current
        setRideError(null)
        setRideLoading(true)
        try {
            const { status, vehicleClass, startDate, endDate } = filters
            const data = await getMyBookings({
                search: rideSearchParam,
                status: status === ALL ? null : status,
                vehicleClass: vehicleClass === ALL ? null : vehicleClass,
                startDate: startDate || null,
                endDate: endDate || null,
                sortOrder: rideOrder ? "desc" : "asc",
                page: ridePage,
                limit: rideLimit,
                ...overrides,
            })
            if (id !== rideReqRef.current) return // a newer request superseded this one
            if (data?.error) {
                setRideError(data.error)
                return
            }
            setRideTotal(data.total)
            setBookings(data.bookings)
        } catch (err) {
            if (id === rideReqRef.current) {
                console.error(err)
                setRideError("Something went wrong")
            }
        } finally {
            if (id === rideReqRef.current) setRideLoading(false)
        }
    }

    // Fetch whenever the ride tab is open and the page changes (covers first open too).
    useEffect(() => {
        if (items[selected] !== RIDE_TAB) return
        searchRides()
    }, [ridePage, selected])

    useEffect(() => {
        setRidePageInput(String(ridePage))
    }, [ridePage])

    function commitRidePage() {
        const n = parseInt(ridePageInput, 10)
        if (Number.isNaN(n)) {
            setRidePageInput(String(ridePage))
            return
        }
        const clamped = Math.min(Math.max(1, n), totalRidePages)
        setRidePageInput(String(clamped))
        setRidePage(clamped)
    }

    function runRideSearch() {
        if (ridePage !== 1) {
            setRidePage(1) // page effect refetches with the current search state
            return
        }
        searchRides()
    }

    function toggleRideSortOrder() {
        const nextOrder = !rideOrder
        setRideOrder(nextOrder)
        closeRideDetails()

        if (ridePage !== 1) {
            setRidePage(1)
            return
        }

        searchRides({ sortOrder: nextOrder ? "desc" : "asc" })
    }

    // Debounced search: fire 400ms after typing stops; 1-char input is skipped.
    useEffect(() => {
        if (rideSearchInit.current) {
            rideSearchInit.current = false
            return
        }
        if (rideSearch.trim().length === 1) return
        clearTimeout(rideDebounceRef.current)
        rideDebounceRef.current = setTimeout(runRideSearch, 400)
        return () => clearTimeout(rideDebounceRef.current)
    }, [rideSearch])

    function applyRideFilters(filters) {
        setRideFilters(filters)
        if (ridePage !== 1) {
            setRidePage(1)
            return
        }
        searchRides({}, filters)
    }

    const copyRideId = (id) => {
        if (!id) return;
        navigator.clipboard.writeText(id);
        setCopied(true);
        setTimeout(() => setCopied(false), 2000);
    };

    const quotedCancellationCharge = (booking) => {
        return Number(booking?.cancellationChargeQuote) || 0
    }

    async function handleCancel(booking) {
        const id = booking?.id
        if (!id) return;

        const quotedCharge = quotedCancellationCharge(booking)
        if (cancelConfirmation?.id !== id || cancelConfirmation.charge !== quotedCharge) {
            setCancelConfirmation({ id, charge: quotedCharge, reasonChoice: "" })
            setRideError(null)
            return
        }

        if (!cancelConfirmation.reasonChoice) {
            setRideError(tr("Choose a cancellation reason"))
            return
        }

        const expectedCharge = cancellationChargeForChoice(quotedCharge, cancelConfirmation.reasonChoice)
        const cancellationReason = cancellationReasonForApi(cancelConfirmation.reasonChoice)

        try {
            setRideError(null);

            const data = await cancelBooking(id, expectedCharge, cancellationReason);

            if (data?.error) {
                if (data.code === "CANCELLATION_AMOUNT_CHANGED") {
                    setCancelConfirmation(current => ({ id, charge: data.cancellationCharge ?? 0, reasonChoice: current?.id === id ? current.reasonChoice : "" }))
                    setRideError(data.error)
                    return
                }
                setRideError("Can't cancel ride");
                return;
            }
            if (data.ok) {
                const rideState = useData.getState();
                if (rideState.bookingId === id || rideState.activeBooking?.id === id) {
                    rideState.clearActiveBooking();
                }
                sessionStorage.setItem("rideCancelled", JSON.stringify({
                    cancellationCharge: data.cancellationCharge ?? 0,
                    advanceDisposition: data.advanceDisposition ?? null,
                    refundStatus: data.refund?.status ?? null,
                }));
                // Come back to this tab after the reload the toast relies on.
                sessionStorage.setItem("manageAccountTab", RIDE_TAB);
                window.location.reload();
            }
        } catch (err) {
            console.error(err);
            setRideError("Something went wrong");
        }
    }

    // Sort still flips the current page client-side, same as the admin dashboard.
    const orderedBookings = bookings ?? []

    const lockedFields = ["Name", "Phone number"]
    // Locked rows carry [label, value, popup heading, popup description].
    const AccountInfo_items = [
        ["Name", username, "Your name can't be edited", "It's linked to your verified identity, so it stays as it was when you signed up."],
        ["Phone number", phone, "Your phone number can't be changed", "It's how you sign in, and your account and rides are tied to it."],
        ["Gender", gender],
        ["Emergency Contact", emergencyContact],
        ["DOB", dob]
    ]

    // Keep the previous editor content in place through the dialog's exit.
    const fieldPanel = useExitAnim(!!expanded, 300)
    const lastExpanded = useRef(null)
    if (expanded) lastExpanded.current = expanded
    const panel = expanded ?? lastExpanded.current
    const field = panel && panel[0]
    const isLocked = lockedFields.includes(field)
    const editorTitle = isLocked ? panel[2] : panel === "deactivate" ? dc("Before you deactivate") : panel === "drivers" ? dc("What your driver sees") : field ? dc(field) : ""
    const editorDescription = isLocked ? panel[3] : panel === "deactivate" ? dc("This can't be undone.") : panel === "drivers" ? dc("The details shared with a driver when they accept your ride.") : fieldDescriptions[field] ? dc(fieldDescriptions[field]) : undefined

    // Keyed on `expanded` rather than `field`, since `field` now survives the
    // close: this has to run on every open, so reopening the same row clears
    // what was typed into it last time.
    useEffect(() => {
        if (!expanded) return
        setError(null)
        setConfirmText("")
        if (field === "Gender") setGenderSelected(gender || "Not Selected")
        else if (field === "Emergency Contact") setFieldValue(emergencyContact || "")
        else if (field === "DOB") setFieldValue(dob || "")
    }, [expanded, gender, emergencyContact, dob])

    // The account-deletion panel only unlocks once the person types the exact word.
    const deactivateReady = confirmText.trim().toLowerCase() === "deactivate"

    const isValidDOB = (value) => {
        const m = /^(\d{2})\/(\d{2})\/(\d{4})$/.exec(value)
        if (!m) return false
        const day = Number(m[1]), month = Number(m[2]), year = Number(m[3])
        if (month < 1 || month > 12 || year < 1900) return false
        if (day < 1 || day > new Date(year, month, 0).getDate()) return false
        return new Date(year, month - 1, day) <= new Date()
    }

    const handleContactChange = (e) => {
        setFieldValue(e.target.value.replace(/\D/g, "").slice(0, 10))
    }

    const handleDobChange = (e) => {
        const d = e.target.value.replace(/\D/g, "").slice(0, 8)
        const out = d.length > 4 ? `${d.slice(0, 2)}/${d.slice(2, 4)}/${d.slice(4)}`
            : d.length > 2 ? `${d.slice(0, 2)}/${d.slice(2)}`
                : d
        setFieldValue(out)
    }

    const dobValid = isValidDOB(fieldValue)

    let updateDisabled = false
    if (field === "Gender") updateDisabled = genderSelected === "Not Selected" || genderSelected === gender
    else if (field === "Emergency Contact") updateDisabled = fieldValue.length !== 10 || fieldValue === emergencyContact
    else if (field === "DOB") updateDisabled = !dobValid || fieldValue === dob

    const handleUpdate = async () => {
        if (field === "Gender" && genderSelected === "Not Selected") return

        setLoading(true)
        setError(null)
        try {
            let res
            if (field === "Gender") res = await updateGenderApi(genderSelected)
            else if (field === "Emergency Contact") res = await updateEmergencyContactApi(fieldValue)
            else if (field === "DOB") res = await updateDOBApi(fieldValue)

            if (res?.error) {
                setError(res.error)
                return
            }

            if (field === "Gender") setGender(genderSelected)
            else if (field === "Emergency Contact") setEmergencyContact(fieldValue)
            else if (field === "DOB") setDOB(fieldValue)
            setExpanded(null)
        } catch {
            setError(dc("Something went wrong. Please try again."))
        } finally {
            setLoading(false)
        }
    }

    const handleDownload = async () => {
        if (downloading) return
        setDownloading(true)
        setDownloadError(null)
        try {
            const res = await downloadMyData()
            if (res?.error) {
                setDownloadError(res.error)
                return
            }
            const url = URL.createObjectURL(res.blob)
            const a = document.createElement("a")
            a.href = url
            a.download = "Account-Information.pdf"
            document.body.appendChild(a)
            a.click()
            a.remove()
            URL.revokeObjectURL(url)
        } catch (e) {
            console.error(e)
            setDownloadError(dc("Couldn't download your data. Please try again."))
        } finally {
            setDownloading(false)
        }
    }

    const handleDeactivate = async () => {
        if (!deactivateReady) return

        setLoading(true)
        setError(null)
        try {
            const data = await deleteMe()
            if (data?.error) {
                setError(data.error)   
                return
            }
            await logout()                
            navigate('/')
        }
        catch (e) {
            console.error(e)
            setError(dc("Something went wrong. Please try again."))
        }
        finally {
            setLoading(false)
        }
    }

    // Rendered twice: inside the toolbar on sm+, pinned under the list on phones.
    // Hidden entirely while everything fits on one page.
    const ridePagination = (rideTotal ?? 0) <= rideLimit ? null : (
        <div className="flex gap-3 sm:gap-4 items-center justify-center">
            <button type="button" disabled={ridePage <= 1} onClick={() => setRidePage(p => p - 1)} className="disabled:opacity-[0.8] disabled:cursor-not-allowed disabled:hover:bg-[var(--background)]/90 py-2 px-3 flex items-center justify-center gap-1 cursor-pointer text-[var(--text)] bg-[var(--background)]/90 hover:bg-[var(--background)] transition-color duration-300 rounded-xl"><h4>{tr("Prev")}</h4></button>
            <span className="text-[var(--text-foreground)] flex w-fit items-center justify-center gap-2">
                <input
                    type="text"
                    inputMode="numeric"
                    value={ridePageInput}
                    onChange={(e) => setRidePageInput(e.target.value.replace(/\D/g, ""))}
                    onKeyDown={(e) => { if (e.key === "Enter") { e.preventDefault(); commitRidePage() } }}
                    onBlur={commitRidePage}
                    className={`${fieldClass} w-12! px-0! text-center`}
                />
                <h4>{tr("of")}</h4>
                <h4 className="flex text-center justify-center items-center border box-border rounded-lg h-10 w-10 p-0 m-0 bg-transparent leading-none text-sm sm:text-lg">{totalRidePages}</h4>
            </span>
            <button type="button" disabled={ridePage >= totalRidePages} onClick={() => setRidePage(p => p + 1)} className="disabled:opacity-[0.8] disabled:cursor-not-allowed disabled:hover:bg-[var(--background)]/90 py-2 px-3 flex items-center justify-center gap-1 cursor-pointer text-[var(--text)] bg-[var(--background)]/90 hover:bg-[var(--background)] transition-color duration-300 rounded-xl"><h4>{tr("Next")}</h4></button>
        </div>
    )

    const activeRide = detailRideId
        ? bookings?.find((booking) => booking.id === detailRideId) ?? null
        : null
    const activeRideUpcoming = activeRide ? new Date(activeRide.scheduledAt) > new Date() : false
    const closeRideDetails = () => {
        setDetailOpen(false)
    }
    const finishClosingRideDetails = () => {
        setDetailRideId(null)
        setCopied(false)
        setCancelConfirmation(null)
        setComplaintRide(null)
        setComplaintError(null)
    }

    return (
        <AccountLayout
            items={items.map(tr)}
            selected={selected}
            onSelect={(i) => { setSelected(i); setRideScrolled(false); closeRideDetails() }}
            title={tr("Manage Account")}
            startOnContent={items.includes(requestedTab)}
        >
                    <Dialog open={detailOpen && Boolean(activeRide)} onOpenChange={setDetailOpen} onOpenChangeComplete={open => { if (!open) finishClosingRideDetails() }}>
                    {activeRide && (
                    <RecordDetailSheet title={tr("Ride details")} copied={copied} restoreFocus={() => detailTriggerRef.current?.isConnected ? detailTriggerRef.current : null}>
                        <div className="sheet-panel w-full overflow-hidden rounded-2xl bg-surface-muted">
                            <div className="border-b border-border/50 px-4 py-2 text-center">
                                <span className="record-card__status" data-status={activeRide.status}>{activeRide.status.replaceAll("_", " ")}</span>
                            </div>
                            <div className="p-4 sm:p-5">
                                <div className="min-w-0">
                                    <h3 className="text-2xl font-semibold tracking-[-0.02em] text-ink">{vehicleLabel(activeRide.vehicleClass)} {tr("Ride")}</h3>
                                    <p className="mt-1 text-sm text-ink-muted">{formatDateTime(activeRide.scheduledAt ?? activeRide.createdAt)}</p>
                                    <p className="mt-2 text-3xl font-semibold tracking-[-0.03em] text-ink">₹{activeRide.fare}</p>
                                </div>

                                <div className="my-4 h-px w-full bg-border/50" />

                                <div>
                                    <DetailLabel>{tr("Ride ID")}</DetailLabel>
                                    <div className="mt-1 flex items-center gap-2 px-1">
                                        <p className="break-all text-sm font-semibold text-ink">{activeRide.reference}</p>
                                        <CopyBtn value={activeRide.reference} onCopy={copyRideId} />
                                    </div>
                                </div>

                                <div className="mt-5 flex flex-col gap-4">
                                    <div className="flex items-start gap-3">
                                        <span className="mt-1.5 h-3 w-3 shrink-0 rounded-full bg-strong" />
                                        <div className="min-w-0">
                                            <DetailLabel>{tr("Pickup")}</DetailLabel>
                                            <p className="mt-1 break-words px-1 text-base font-medium text-ink">{activeRide.pickupAddress}</p>
                                        </div>
                                    </div>
                                    <div className="flex items-start gap-3">
                                        <span className="relative mt-1.5 h-3 w-3 shrink-0 rounded-full bg-primary"><span className="absolute left-1/2 top-1/2 h-1.5 w-1.5 -translate-x-1/2 -translate-y-1/2 rounded-full bg-on-strong" /></span>
                                        <div className="min-w-0">
                                            <DetailLabel>{tr("Drop")}</DetailLabel>
                                            <p className="mt-1 break-words px-1 text-base font-medium text-ink">{activeRide.dropAddress}</p>
                                        </div>
                                    </div>
                                </div>

                                <div className="mt-5 flex flex-wrap gap-2 pl-6">
                                    <FactPill>{vehicleLabel(activeRide.vehicleClass)}</FactPill>
                                    {activeRide.sharing && <FactPill>{tr("Sharing")}</FactPill>}
                                </div>
                            </div>
                        </div>

                        <div className="flex flex-col gap-2">
                            <DetailLabel>{tr("Trip details")}</DetailLabel>
                            <DetailCard className="flex flex-col gap-4">
                                <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                                    <div>
                                        <DetailLabel>{tr("Driver")}</DetailLabel>
                                        {activeRide.driver
                                            ? <div className="mt-1 flex flex-wrap items-center gap-2 px-1">
                                                <p className="font-semibold text-ink">{activeRide.driver.name}</p>
                                                <PhoneValue className="text-sm text-ink-muted" value={activeRide.driver.phone} onCopy={copyRideId} />
                                            </div>
                                            : <p className="mt-1 px-1 font-semibold text-ink-muted">{activeRide.status === "cancelled" ? "—" : activeRideUpcoming ? tr("Yet to be assigned") : tr("Couldn't be assigned")}</p>}
                                    </div>
                                    <div>
                                        <DetailLabel>{tr("Trip")}</DetailLabel>
                                        <p className="mt-1 px-1 font-semibold text-ink">
                                            {activeRide.distanceKm ?? "—"}{" " + tr("KM")}
                                            {activeRide.status === "completed" && activeRide.completedAt && activeRide.confirmedAt
                                                ? tr(" • {{value0}} min", { value0: Math.floor((Date.parse(activeRide.completedAt) - Date.parse(activeRide.confirmedAt)) / 60000) })
                                                : ""}
                                        </p>
                                    </div>
                                </div>

                                {activeRide.sharing && activeRide.soloFare != null && (
                                    <div className="border-t border-border/50 pt-4">
                                        <DetailLabel>{tr("Sharing")}</DetailLabel>
                                        {activeRide.shareGroupId
                                            ? <p className="mt-1 px-1 font-semibold text-ink">{tr("Saved ₹")}{Math.round(activeRide.soloFare - activeRide.fare)} <span className="font-normal text-ink-muted">{tr("• someone shared this ride")}</span></p>
                                            : activeRide.status === "completed"
                                                ? <p className="mt-1 px-1 font-semibold text-ink">{tr("Solo fare")} <span className="font-normal text-ink-muted">{tr("• no one shared this ride")}</span></p>
                                                : <p className="mt-1 px-1 text-sm text-ink-muted">₹{activeRide.fare}{" " + tr("if someone shares · ₹")}{activeRide.soloFare}{" " + tr("if not")}</p>}
                                    </div>
                                )}
                            </DetailCard>
                        </div>

                        <DetailCard className="flex flex-col gap-3">
                            <div className="flex flex-col items-start gap-3 sm:flex-row sm:items-center">
                                {activeRide.status === "completed" && (
                                    <Button
                                        onClick={() => navigate(`/booking/${activeRide.id}`)}
                                        prop={{ size: "action", width: "240px" }}
                                    >
                                        {tr("View receipt & payment")}
                                    </Button>
                                )}
                                {activeRideUpcoming && customerCancellableStatuses.has(activeRide.status) && (
                                    <Button
                                        onClick={() => handleCancel(activeRide)}
                                        prop={{ size: "action",
                                            variant: "negative",
                                            width: "200px",
                                            disabled: cancelConfirmation?.id === activeRide.id && !cancelConfirmation.reasonChoice,
                                        }}
                                    >
                                        {cancelConfirmation?.id === activeRide.id
                                            ? cancelConfirmation.reasonChoice
                                                ? cancellationChargeForChoice(cancelConfirmation.charge, cancelConfirmation.reasonChoice) > 0
                                                    ? dc("Yes, cancel and pay ₹{{amount}}", { amount: cancellationChargeForChoice(cancelConfirmation.charge, cancelConfirmation.reasonChoice) })
                                                    : tr("Yes, cancel this ride")
                                                : tr("Choose a cancellation reason")
                                            : tr("Cancel ride")}
                                    </Button>
                                )}
                                {["completed", "cancelled"].includes(activeRide.status) && activeRide.driver && (
                                    <PillControl type="button" onClick={() => complaintRide === activeRide.id ? setComplaintRide(null) : openComplaint(activeRide)} faceClassName="ring-1 ring-border text-ink hover:bg-surface-muted ">
                                        {activeRide.complaint ? tr("Update complaint") : tr("Report driver")}
                                    </PillControl>
                                )}
                                <p className="text-sm text-ink-muted">{tr("Need help?") + " "}<u className="cursor-pointer text-ink transition-colors duration-300 hover:text-ink-muted">{tr("Talk to us")}</u></p>
                            </div>

                            {activeRideUpcoming && cancelConfirmation?.id === activeRide.id && (
                                <div className="rounded-2xl border border-border/50 bg-surface-muted p-4">
                                    <div className="flex items-start justify-between gap-3">
                                        <div>
                                            <h4 className="font-semibold text-ink">{tr("Why are you cancelling?")}</h4>
                                            <p className="mt-0.5 text-sm text-ink-muted">{tr("Listed valid reasons waive the cancellation fee. Choose Other / none of these if none applies.")}</p>
                                        </div>
                                        <IconButton type="button" onClick={() => { setCancelConfirmation(null); setRideError(null); }} aria-label={tr("Keep ride")} className=""><Icon path={mdiClose} size={0.9} /></IconButton>
                                    </div>
                                    <div className="mt-3 grid gap-2 sm:grid-cols-2">
                                        {CUSTOMER_CANCELLATION_REASONS.map((reason) => (
                                            <button
                                                key={reason.value}
                                                type="button"
                                                onClick={() => setCancelConfirmation(current => ({ ...current, reasonChoice: reason.value }))}
                                                className={`rounded-xl border px-3 py-2.5 text-left text-sm font-medium transition-colors ${cancelConfirmation.reasonChoice === reason.value ? "border-ink bg-ink text-surface" : "border-border bg-surface text-ink hover:border-ink/40"}`}
                                            >
                                                {tr(reason.label)}
                                            </button>
                                        ))}
                                        <button
                                            type="button"
                                            onClick={() => setCancelConfirmation(current => ({ ...current, reasonChoice: OTHER_CANCELLATION_REASON }))}
                                            className={`rounded-xl border px-3 py-2.5 text-left text-sm font-medium transition-colors ${cancelConfirmation.reasonChoice === OTHER_CANCELLATION_REASON ? "border-ink bg-ink text-surface" : "border-border bg-surface text-ink hover:border-ink/40"}`}
                                        >
                                            {tr("Other / none of these")}
                                        </button>
                                    </div>
                                    <p className="mt-3 text-sm text-ink-muted">
                                        {cancelConfirmation.reasonChoice && cancelConfirmation.reasonChoice !== OTHER_CANCELLATION_REASON
                                            ? tr("Cancellation charge: ₹0. Any paid scheduled advance will be refunded.")
                                            : cancelConfirmation.reasonChoice === OTHER_CANCELLATION_REASON
                                                ? dc("Cancellation charge: ₹{{amount}}. If charged, only this amount is retained from the advance; the balance is refunded.", { amount: cancellationChargeForChoice(cancelConfirmation.charge, cancelConfirmation.reasonChoice) })
                                                : tr("Select the reason that best matches what happened.")}
                                    </p>
                                </div>
                            )}

                            {complaintRide === activeRide.id && (
                                <div className="rounded-2xl border border-border/50 bg-surface-muted p-4">
                                    <h4 className="font-semibold text-ink">{tr("What happened?")}</h4>
                                    <p className="mt-0.5 text-sm text-ink-muted">{tr("Choose every option that applies. No written feedback is needed.")}</p>
                                    <div className="mt-3 flex flex-wrap gap-2">
                                        {COMPLAINT_OPTIONS.map((option) => {
                                            const selectedReason = complaintReasons.includes(option.value)
                                            return (
                                                <PillControl type="button" key={option.value} aria-pressed={selectedReason} onClick={() => toggleComplaintReason(option.value)} faceClassName={`${selectedReason ? "bg-primary text-on-primary ring-primary" : "bg-surface text-ink ring-border hover:bg-surface-muted"} ring-1 `}>
                                                    {option.label}
                                                </PillControl>
                                            )
                                        })}
                                    </div>
                                    {complaintError && <p className="mt-2 text-sm text-red-600">{complaintError}</p>}
                                    <div className="mt-4 flex gap-2">
                                        <ActionControl
                                            type="button"
                                            disabled={!complaintReasons.length || complaintBusy}
                                            onClick={() => saveComplaint(activeRide.id)}
                                            className="rounded-full bg-primary font-semibold text-on-primary transition-opacity duration-300 hover:opacity-[0.9] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-focus disabled:cursor-not-allowed disabled:opacity-50"
                                        >
                                            {complaintBusy ? tr("Saving…") : tr("Submit complaint")}
                                        </ActionControl>
                                        <PillControl type="button" onClick={() => setComplaintRide(null)} faceClassName="text-ink-muted hover:bg-surface-muted hover:text-ink ">
                                            {tr("Cancel")}
                                        </PillControl>
                                    </div>
                                </div>
                            )}
                        </DetailCard>
                    </RecordDetailSheet>
                    )}
                    </Dialog>

                    <Dialog open={Boolean(expanded)} onOpenChange={open => { if (!open) setExpanded(null) }}>
                    {fieldPanel.mounted && <DialogContent title={editorTitle} description={editorDescription} icon={null} className="max-w-sm">
                        {isLocked
                            ? <div className="flex flex-col justify-center px-3 w-full items-center text-center">
                                <ErrorMark className="mb-2" size={140} />
                            </div>
                            : <div className="flex flex-col gap-3 w-full justify-center px-3 pt-3 items-center text-center">

                                {panel === "drivers" && (
                                    <div className="w-full flex flex-col gap-4 mb-1 text-left">
                                        <div className="flex flex-col gap-2">
                                            <p className="text-xs uppercase tracking-wide text-[var(--foreground-muted)]/50">{tr("Shared with your driver")}</p>
                                            <ul className="flex flex-col gap-2 text-sm text-[var(--text)]">
                                                {["Your name", "Your phone number", "Your pickup & drop location", "Ride details needed to complete the trip"].map(item => (
                                                    <li key={item} className="flex items-center gap-2"><Icon path={mdiCheck} size={0.7} /> {tr(item)}</li>
                                                ))}
                                            </ul>
                                        </div>
                                        <div className="flex flex-col gap-2">
                                            <p className="text-xs uppercase tracking-wide text-[var(--foreground-muted)]/50">{tr("Never shared")}</p>
                                            <ul className="flex flex-col gap-2 text-sm text-[var(--foreground-muted)]/70">
                                                {["Gender", "Date of birth", "Emergency contact"].map(item => (
                                                    <li key={item} className="flex items-center gap-2"><Icon path={mdiClose} size={0.7} /> {tr(item)}</li>
                                                ))}
                                            </ul>
                                        </div>
                                    </div>
                                )}
                                {panel === "deactivate" && (
                                    <div className="w-full flex flex-col gap-4 mb-1">
                                        <ul className="list-disc pl-5 flex flex-col gap-2 text-left text-sm text-[var(--foreground-muted)]/70 marker:text-[var(--foreground-muted)]/40">
                                            <li>{tr("Your personal details are erased: name, gender, DOB, emergency contact, and saved places.")}</li>
                                            <li>{tr("Your past rides are kept anonymously for our records.")}</li>
                                            <li>{tr("You're signed out on all your devices.")}</li>
                                            <li>{tr("You can sign up again with this number, but your history won't return.")}</li>
                                        </ul>
                                        <input
                                            type="text"
                                            value={confirmText}
                                            onChange={(e) => setConfirmText(e.target.value)}
                                            placeholder={dc("Type \"Deactivate\"", {})}
                                            className={`${fieldClass} text-center`}
                                        />
                                    </div>
                                )}

                                {field === "Gender" && (
                                    <Select value={genderSelected === "Not Selected" ? "" : genderSelected} onValueChange={setGenderSelected}>
                                        <SelectTrigger aria-label={tr("Gender")} className={fieldClass}>
                                            <SelectValue placeholder={tr("Not Selected")} />
                                        </SelectTrigger>
                                        <SelectContent position="popper" className="z-[210]!">
                                            {genderOptions.map(option => <SelectItem key={option} value={option}>{tr(option)}</SelectItem>)}
                                        </SelectContent>
                                    </Select>
                                )}

                                {(field === "Emergency Contact" || field === "DOB") && (
                                    <input
                                        type={field === "DOB" ? "text" : "tel"}
                                        inputMode="numeric"
                                        value={fieldValue}
                                        onChange={field === "DOB" ? handleDobChange : handleContactChange}
                                        placeholder={field === "DOB" ? dc("DD/MM/YYYY") : dc("XXXXX XXXXX")}
                                        className={`${fieldGeometry} ${fieldSurface} text-center ${(field === "DOB" && fieldValue && !dobValid) || (field === "Emergency Contact" && fieldValue && fieldValue.length !== 10) ? "border-negative/50" : fieldBorder}`}
                                    />
                                )}

                                {/* DOB format error */}
                                {field === "DOB" && fieldValue && !dobValid && (
                                    <p className="-mt-1 text-sm text-negative">{tr("Enter a valid date as DD/MM/YYYY")}</p>
                                )}

                                {/* Emergency contact format error */}
                                {field === "Emergency Contact" && fieldValue && fieldValue.length !== 10 && (
                                    <p className="-mt-1 text-sm text-negative">{tr("Enter a 10-digit phone number")}</p>
                                )}

                                {/* Save error from the backend */}
                                {error && (
                                    <p className="-mt-1 text-sm text-negative">{error}</p>
                                )}

                                <Button className={`${panel === 'deactivate' || panel === 'drivers' ? "hidden" : "block"}`} onClick={handleUpdate}
                                    prop={{ size: "action",
                                        variant: "",
                                        width: "240px",
                                        disabled: updateDisabled || loading,
                                    }}
                                >
                                    {loading ? dc("Saving…") : dc("Update")}
                                </Button>
                                <Button className={`${panel === 'deactivate' ? "block" : "hidden"}`} onClick={handleDeactivate}
                                    prop={{ size: "action",
                                        variant: "negative",
                                        width: "240px",
                                        disabled: !deactivateReady || loading,
                                    }}
                                >
                                    {loading ? dc("Deactivating…") : dc("Deactivate")}
                                </Button>
                            </div>}
                    </DialogContent>}
                    </Dialog>
            {items[selected] === RIDE_TAB
                ? <>
                     <div className="account-pane__toolbar px-4 max-sm:px-0">
                         <form role="search" onSubmit={(event) => { event.preventDefault(); clearTimeout(rideDebounceRef.current); runRideSearch() }} className="account-pane__search-form lg:max-w-xs">
                             <label className="account-pane__search">
                                 <Icon path={mdiMagnify} size={0.85} className="shrink-0 text-ink-muted" aria-hidden="true" />
                                 <input
                                     aria-label={tr("Search")}
                                     type="text"
                                     name="ride-search"
                                     value={rideSearch}
                                     onChange={(event) => setRideSearch(event.target.value)}
                                     placeholder={tr("Search")}
                                     className="w-full min-w-0 border-0 bg-transparent text-ink outline-none"
                                 />
                             </label>
                         </form>
                         <AdminButton type="button" variant="outline" className="account-pane__tool account-pane__icon-tool" onClick={toggleRideSortOrder} aria-label={rideOrder ? tr("Sort oldest first") : tr("Sort newest first")} title={rideOrder ? tr("Sort oldest first") : tr("Sort newest first")}>
                             <Icon path={rideOrder ? mdiSortCalendarDescending : mdiSortCalendarAscending} aria-hidden="true" />
                         </AdminButton>
                         <ListFilterPopover
                             idPrefix="ride-history-filter"
                             triggerLabel={tr("Filter")}
                             triggerClassName="account-pane__tool"
                             title={tr("Filter rides")}
                             fields={rideFilterFields}
                             value={rideFilters}
                             defaults={defaultRideFilters}
                             count={rideFilterCount}
                             resetLabel={tr("Reset")}
                             applyLabel={tr("Apply")}
                             onApply={applyRideFilters}
                         />
                         {ridePagination && <div className="ml-auto max-sm:hidden">{ridePagination}</div>}
                     </div>
                    <div data-page-scroll onScroll={(e) => setRideScrolled(e.currentTarget.scrollTop > 4)} className="w-full min-w-0 max-w-full flex-1 min-h-0 overflow-x-hidden overflow-y-auto mt-4 px-4 max-sm:px-0">
                    {/* Top fade — sticky so it hugs the scroll edge; hidden until the list is actually scrolled. */}
                    <div aria-hidden="true" className={`${rideScrolled ? "opacity-100" : "opacity-0"} pointer-events-none sticky top-0 z-10 h-14 -mb-14 w-full bg-gradient-to-b from-[var(--foreground)] to-transparent transition-opacity duration-300`} />
                    {rideError
                        ?
                        <FailureState
                            tone="light"
                            title={tr("Couldn't load your rides")}
                            detail={rideError}
                            onRetry={() => searchRides()}
                        />
                        : rideLoading || bookings === null
                        ?
                        <RideHistorySkeleton />
                        : (bookings?.length ?? 0) === 0
                        ? (rideFiltersActive
                            ?
                            <EmptyState
                                tone="light"
                                glyph="search"
                                title={tr("No rides match your search")}
                                message={tr("Try a wider date range, or clear what's set to see every ride.")}
                                secondaryAction={rideEmptyEscape}
                            />
                            :
                            // No ErrorMark here any more: a red error badge over
                            // "you haven't booked yet" read as a fault the rider
                            // had caused. The action carries this screen instead.
                            <EmptyState
                                tone="light"
                                title={tr("No rides yet")}
                                message={tr("Your trips show up here once you book one, with the driver's details and what you paid.")}
                                action={{ label: tr("Book a ride"), onClick: () => navigate('/') }}
                            />)
                        :
                        <div className="grid w-full min-w-0 max-w-full grid-cols-1 items-start gap-3 lg:grid-cols-2 2xl:grid-cols-3">
                        {orderedBookings.map((booking) => (
                            <RideRecordCard
                                key={booking.id}
                                booking={booking}
                                onClick={event => {
                                    detailTriggerRef.current = event.currentTarget
                                    setDetailRideId(booking.id)
                                    setDetailOpen(true)
                                }}
                            />
                        ))}
                        </div>
                    }
                    </div>
                    {ridePagination && <div className="sm:hidden w-full flex justify-center pt-3">{ridePagination}</div>}
                </>
                : <ul className="flex flex-col items-start gap-4 justify-center w-full">
                {selected === 0
                    ? AccountInfo_items.map((item, i) => (
                        <SettingRow key={i} tone="bg-surface-muted" trailing={<CircleIconButton icon={mdiPlus} onClick={() => setExpanded(item)} />}>
                            <p className="flex items-center justify-start gap-1 text-base text-ink-muted">{item[0]} <Icon className={`${lockedFields.includes(item[0]) ? "block" : "hidden"} -mt-0.5 opacity-[0.9]`} path={mdiLock} size={0.6} /> </p>
                            <h4 className="text-lg font-medium">{item[1] ? dc("{{value0}}", {value0: (item[1])}) : dc("Not added yet")}</h4>
                        </SettingRow>
                    ))
                    : <>
                        <SettingRow tone="bg-surface-muted" trailing={<CircleIconButton icon={mdiPlus} onClick={() => setExpanded('drivers')} />}>
                            <h4 className="text-lg font-medium">{tr("What drivers see")}</h4>
                            <p className="flex items-center justify-start gap-1 text-base text-ink-muted">{tr("The details a driver can see about you.")}</p>
                        </SettingRow>
                        <SettingRow tone="bg-surface-muted" trailing={<CircleIconButton icon={mdiTrayArrowDown} size={0.85} disabled={downloading} onClick={handleDownload} />}>
                            <h4 className="text-lg font-medium">{tr("Download my data")}</h4>
                            <p className={`flex items-center justify-start gap-1 text-base ${downloadError ? "text-negative" : "text-ink-muted"}`}>{downloadError || (downloading ? dc("Preparing your download…") : dc("Get a copy of your profile and ride history."))}</p>
                        </SettingRow>
                        <SettingRow tone="bg-surface-muted" trailing={<CircleIconButton icon={mdiPlus} onClick={() => setExpanded('deactivate')} />}>
                            <h4 className="text-lg font-medium">{tr("Deactivate your account")}</h4>
                            <p className="flex items-center justify-start gap-1 text-base text-ink-muted">{tr("Find out how to deactivate your account")}</p>
                        </SettingRow>
                    </>
                }
                </ul>
            }
        </AccountLayout>
    )
}

export default ManageAccount
