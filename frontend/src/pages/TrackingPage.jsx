import { Icon as BrandIcon } from '@/components/icons/Icon.jsx';
import IconButton from "../components/ui/IconButton";
import { useTranslation as useCopyLanguage } from "react-i18next";
import { websiteCopy as dc } from "../i18nCopy";
import Button from "../components/ui/Button";
import CancelledBookingPanel from "../components/CancelledBookingPanel";
import GoogleMap, { MAP_LAND_COLOR } from "../components/ui/GoogleMap";
import { MAP_CLASSES, showRouteView, clearRouteView, setDriverPosition, setRouteProgress, clearDriverMarker } from "../components/ui/mapOverlays";
import { useIsMobile } from "../hooks/useIsMobile";
import { useData } from "../hooks/useData";
import { useApi } from "../hooks/useApi";
import { useAuth } from "@clerk/clerk-react";
import { bookingReadIsDenied, isVerifiedBookingRead } from "../lib/bookingReadSafety";
import { useState, useEffect, useLayoutEffect, useRef, useCallback } from "react";
import { useLocation, useParams } from "react-router-dom";
import ErrorMark from "../components/illustrations/ErrorMark";
import SuccessCheck from "../components/illustrations/SuccessCheck";
import { useViewNavigate } from "../hooks/useViewNavigate";
import PriceIllustration from "../components/illustrations/RadarScanIllustration";
import SafetyIllustration from "../components/illustrations/DriverEnRouteIllustration";
import WhatsAppIllustration from "../components/illustrations/WhatsAppIllustration";
import Icon from '@/components/icons/Icon.jsx';
import { mdiAccountOutline, mdiClose, mdiKeyboardBackspace, mdiMapMarkerRadius, mdiPhone, mdiShareVariant } from '@mdi/js';
import { openSupportWhatsApp } from "../constants/support";
import ErrorPanel from "../components/ui/ErrorPanel";
import EmptyState from "../components/ui/EmptyState";
import FailureState from "../components/ui/FailureState";
import { useRefreshNotice } from "../hooks/useRefreshNotice";
import BackgroundPanel from "../components/ui/BackgroundPanel";
import NoticePill from "../components/ui/NoticePill";
import pfpPlaceholder from "../assets/pfp-placeholder.webp"

const driverInitials = (name) => {
    const parts = (name || "").trim().split(/\s+/).filter(Boolean);
    return parts.length ? parts.slice(0, 2).map((part) => part[0]).join("").toUpperCase() : "D";
};
import RideDetails from "../components/RideDetails";
import Skeleton from "../components/ui/Skeleton";
import OtpDisplay from "../components/ui/OtpDisplay";
import { SAFE_ROUTE_SURCHARGE, isDistancePriced } from "../constants/fares";
import { labelOf } from "../constants/vehicles";
import { LIVE_STATUSES, minsLabel, formatPlate } from "../lib/trip";
import { nextTrackingPoll } from "../lib/trackingPoll";
import { useExitAnim } from "../hooks/useExitAnim";
import { useStableDriverPhoto } from "../hooks/useStableDriverPhoto";
import { openRazorpayCheckout } from "../services/razorpayCheckout";
import { useWebsiteCopy } from "../hooks/useWebsiteCopy";
import CustomerPaymentPanel from "../components/CustomerPaymentPanel";
import RideSettlementPanel from "../components/RideSettlementPanel";
import {
    PAYMENT_PHASE,
    paymentIsBusy,
    paymentIsSatisfied,
    paymentPhaseForError,
    formatPaymentAmount,
    rideReceiptBreakdown,
} from "../lib/paymentUi";

const DRIVER_CANCELLATION_SEEN_PREFIX = "driverCancellationSeen:";
const DRIVER_CANCELLATION_DISMISS_MS = 10_000;
const DRIVER_DELAY_SEEN_PREFIX = "driverDelaySeen:";

// ---- Shared layout + type scale -------------------------------------------
// The desktop content column is 377px — OnBoarding's effective control width
// (290px base × its 1.3 scale) — reached with a real width instead of a
// transform, so spacing and type sizes stay honest at both breakpoints.
const COL = "w-[min(86vw,100%)] sm:w-[377px]";
const TITLE = "font-bold text-3xl sm:text-5xl leading-tight";
const SUBTITLE = "text-lg sm:text-2xl font-normal leading-snug text-[var(--text-muted)]";
const META = "text-base sm:text-xl";
// Vertical rhythm: 2–4px inside a text pair, 8–12px within a group, and
// 24/32px between bottom-sheet sections.
const STACK = "gap-6 sm:gap-8";
const GROUP = "gap-2 sm:gap-3";
const PAIR = "gap-0.5 sm:gap-1";

const SearchingProgressBar = ({ startedAt }) => {
    useCopyLanguage();
    const searchDuration = 5 * 60_000;
    const elapsed = startedAt ? Math.min(Date.now() - new Date(startedAt).getTime(), searchDuration) : 0;
    const progress = Math.max(0, elapsed / searchDuration);
    const remaining = Math.max(0, searchDuration - elapsed);

    return (
        <div className="relative h-[6px] w-full overflow-hidden rounded-full bg-gray-500">
            <div
                className="absolute inset-0 origin-left bg-primary animate-searching-bar"
                style={{
                    "--search-progress-start": progress,
                    "--search-progress-duration": `${remaining}ms`,
                }}
            />
        </div>
    );
};

const TrackingPage = ({ preview } = {}) => {
    const mock = import.meta.env.DEV ? preview : null;
    useCopyLanguage();
    const tr = useWebsiteCopy();
    const phone = useData(state => state.phone)
    const scheduledTime = useData(state => state.scheduledTime)
    const activeBooking = useData(state => state.activeBooking)
    const dropLocation = useData(state => state.dropLocation)
    const setDrop = useData(state => state.setDrop)
    const pickupLocation = useData(state => state.pickupLocation)
    const setPickup = useData(state => state.setPickup)
    const pickupCoords = useData(state => state.pickupCoords)
    const setPickupCoords = useData(state => state.setPickupCoords)
    const dropCoords = useData(state => state.dropCoords)
    const setDropCoords = useData(state => state.setDropCoords)
    const routePolyline = useData(state => state.routePolyline)
    const setRoutePolyline = useData(state => state.setRoutePolyline)
    // Booked-route metrics, persisted with the rest of the ride form.
    const distanceKm = useData(state => state.distanceKm)
    const setDistanceKm = useData(state => state.setDistanceKm)
    const durationMin = useData(state => state.durationMin)
    const setDurationMin = useData(state => state.setDurationMin)
    const setCancellationCharge = useData(state => state.setCancellationCharge)
    const fareSource = useData(state => state.fareSource)
    const setFareSource = useData(state => state.setFareSource)
    const fare = useData(state => state.fare)
    const setFare = useData(state => state.setFare)
    const safeRoute = useData(state => state.safeRoute)
    const setSafeRoute = useData(state => state.setSafeRoute)
    const vehicleClass = useData(state => state.vehicleClass);
    const setVehicleClass = useData(state => state.setVehicleClass);
    const sharing = useData(state => state.sharing);
    const setSharing = useData(state => state.setSharing);
    const storeBookingId = useData(state => state.bookingId);
    const setBookingId = useData(state => state.setBookingId);
    // /booking/:id. The URL wins: bookingId is not persisted, so a reload or a
    // link opened from ride history arrives with an empty store and the param is
    // the only thing that says which ride this is. The /dev previews render this
    // page without a param and keep driving it from the store.
    const { id: routeBookingId } = useParams();
    const bookingId = routeBookingId ?? storeBookingId;
    const bookingCode = useData(state => state.bookingCode);
    const setBookingCode = useData(state => state.setBookingCode);
    const status = useData(state => state.status);
    const setStatus = useData(state => state.setStatus);
    const setActiveBooking = useData(state => state.setActiveBooking);
    const [error, setError] = useState(null);
    const [loading, setLoading] = useState(false);
    // Only set when the FIRST status fetch fails with nothing already on screen —
    // that's the one case this page genuinely cannot render. Later poll failures
    // leave the previous status up and go to the ambient notice instead.
    const [statusError, setStatusError] = useState(null);
    // Bumped by the retry button to restart the poll effect immediately rather
    // than waiting out the 5s tick.
    const [retryTick, setRetryTick] = useState(0);
    const notifyRefreshFailed = useRefreshNotice(state => state.notifyRefreshFailed);
    const clearRefreshNotice = useRefreshNotice(state => state.clearRefreshNotice);
    // Raise the stale notice once per outage, not once per 5s tick — otherwise
    // an offline rider gets a pill whose dismiss timer restarts forever.
    const staleNotifiedRef = useRef(false);
    const pollNowRef = useRef(null);
    const [panelState] = useState("");
    const [detialsVisibility, setDetialsVisibility] = useState(false)
    const navigate = useViewNavigate();
    const api = useApi();
    const { userId } = useAuth();
    const location = useLocation();
    // Start on the skeleton whenever a status fetch is coming — the fetch effect
    // runs after first paint, so starting false flashes a stale panel.
    //
    // Arriving straight from the booking flow is the exception: VehicleSelect
    // stores the status from the same response it navigates on, so there is
    // nothing stale to guard against and the skeleton only flashes a panel past
    // on the way to the real one. Held in a ref and cleared from history below —
    // the browser keeps history state across a reload, and a reload has no such
    // freshness guarantee.
    const arrivedFresh = useRef(!!location.state?.freshStatus);
    const [bookingLoading, setBookingLoading] = useState(!!bookingId && !arrivedFresh.current);
    // Persisted form data supplies no authority to expose a ride to a new session.
    const [verifiedRead, setVerifiedRead] = useState(null);
    const verifiedReadRef = useRef(null);
    const bookingHydrated = !bookingId || isVerifiedBookingRead(verifiedRead, bookingId, userId);

    useEffect(() => {
        if (arrivedFresh.current) window.history.replaceState({}, "");
    }, []);

    // Copy the URL's id into the store, which is where everything outside this
    // component reads it from — the cancel call in RideDetails, and the navbar's
    // current-trip card. Without this a ride opened by link would poll correctly
    // here and still be uncancellable.
    useEffect(() => {
        if (routeBookingId && routeBookingId !== storeBookingId) setBookingId(routeBookingId);
    }, [routeBookingId, storeBookingId]);

    // React Router keeps this component mounted when only :id changes. Clear
    // local ride-specific state before paint so the previous ride cannot flash
    // while the new status request is in flight.
    useLayoutEffect(() => {
        if (!routeBookingId || activeBooking?.id === routeBookingId) return;
        verifiedReadRef.current = null;
        setVerifiedRead(null);
        setDriver(null);
        setNavigationEtaMinutes(null);
        setNavigationPolyline(null);
        setBookingReference(null);
        setFinancials(null);
        setFareCoupon(null);
        setRidePayment(null);
        setDriverCancellation(null);
        setDriverCancellationOpen(false);
    }, [routeBookingId, activeBooking?.id]);
    const isMobile = useIsMobile();
    const completedBadgeSize = isMobile ? "clamp(64px, 12dvh, 96px)" : 140;
    // { name, phone, vehicleNumber, vehicleModel, photoUrl, latitude, longitude,
    // bearing } from the status endpoint — the whole driver card, plus the coords
    // that drive the map marker. null until the first poll lands, and null for
    // good on a ride nobody has been assigned to.
    //
    // Dev-only seed: the /dev/tracking previews set no bookingId, so nothing polls
    // and every one of them would render a driverless screen. Any preview gets the
    // card's fields; ?driver=1 additionally gives him a position, which is what
    // puts a puck on the map. Real bookings always use the status endpoint.
    const devParams = import.meta.env.DEV && window.location.pathname === "/dev/tracking"
        ? new URLSearchParams(window.location.search) : null;
    const [bookingReference, setBookingReference] = useState(activeBooking?.reference ?? null);
    const [paymentPhase, setPaymentPhase] = useState(() => {
        const preview = devParams?.get("payment");
        return Object.values(PAYMENT_PHASE).includes(preview) ? preview : PAYMENT_PHASE.IDLE;
    });
    const devDriverCancellation = devParams?.get("driverCancelled") === "1"
        ? { id: "dev-driver-cancellation", createdAt: new Date().toISOString() }
        : null;
    const [driverCancellation, setDriverCancellation] = useState(devDriverCancellation);
    const [driverCancellationOpen, setDriverCancellationOpen] = useState(
        Boolean(devDriverCancellation && ["pending", "confirmed"].includes(devParams?.get("status"))),
    );
    const devDriverDelayed = Boolean(mock?.delayed);
    const [driverDelayed, setDriverDelayed] = useState(devDriverDelayed);
    const [driverDelayEligibleAt, setDriverDelayEligibleAt] = useState(
        devDriverDelayed ? new Date().toISOString() : null,
    );
    const [driverDelayOpen, setDriverDelayOpen] = useState(devDriverDelayed && !mock?.reassignment);
    const [reassignmentConfirmOpen, setReassignmentConfirmOpen] = useState(Boolean(mock?.reassignment));
    const [reassignmentBusy, setReassignmentBusy] = useState(false);
    const [reassignmentSearching, setReassignmentSearching] = useState(false);
    const [reassignmentStartedAt, setReassignmentStartedAt] = useState(null);
    const [driver, setDriver] = useState(() => {
        const devStatus = devParams?.get("status");
        if (!devParams?.get("driver") && !["assigned", "en_route", "reached", "started", "completed"].includes(devStatus)) return null;
        return {
            name: "Ramesh Kumar",
            phone: "+919876543210",
            vehicleClass: "sedan",
            vehicleNumber: "UP16AB1234",
            vehicleModel: "Maruti Swift Dzire",
            ...(devParams.get("driver") ? { latitude: 28.6042, longitude: 77.2712, bearing: 90 } : {}),
        };
    });
    const { stabilizeDriverPhoto, markDriverPhotoFailed } = useStableDriverPhoto();
    const [navigationEtaMinutes, setNavigationEtaMinutes] = useState(null);
    const [navigationPolyline, setNavigationPolyline] = useState(null);
    const [fareCoupon, setFareCoupon] = useState(() => devParams?.get("status") === "completed" && !devParams?.get("scheduled") ? 100 : null);
    const [financials, setFinancials] = useState(() => {
        if (!devParams?.get("scheduled")) return null;
        const grossFare = Number.isFinite(fare) ? Math.round(fare * 100) : 30000;
        const coupon = 1000;
        const finalFare = Math.max(0, grossFare - coupon);
        const advance = Math.round(finalFare * 0.1);
        const remaining = finalFare - advance;
        const advancePaid = devParams?.get("status") === "payment_pending" ? 0 : advance;
        const finalPaid = devParams?.get("payment") === "success" ? remaining : 0;
        return {
            fare: grossFare,
            coupon,
            finalFare,
            advance,
            advancePaid,
            remaining,
            finalPaid,
            advanceDisposition: "paid",
            payments: [],
        };
    });
    const [ridePayment, setRidePayment] = useState(() => {
        if (devParams?.get("status") !== "completed") return null;
        const paid = devParams?.get("payment") === "success";
        const amount = devParams?.get("scheduled") ? financials.remaining : Math.max(0, Math.round((fare ?? 300) * 100) - 10000);
        return {
            state: paid ? "paid" : "pending",
            method: paid ? "upi" : null,
            amount,
            paidAmount: paid ? amount : 0,
            paidAt: paid ? new Date().toISOString() : null,
            upiAvailable: devParams?.get("upi") === "1",
        };
    });
    const [bookingScheduledAt, setBookingScheduledAt] = useState(activeBooking?.scheduledAt ?? scheduledTime ?? null);
    const [mapApi, setMapApi] = useState(null);

    // Fetch live status on mount (skeleton until it resolves), then keep
    // polling while the ride is live so the driver marker moves and status
    // transitions land. No bookingId (demo route) → keep the store status.
    useEffect(() => {
        if (!bookingId) return;
        setStatusError(null);
        let cancelled = false;
        let timer = null;
        let controller = null;

        async function poll(isFirst) {
            clearTimeout(timer);
            controller?.abort();
            const pollController = new AbortController();
            controller = pollController;
            if (isFirst && !arrivedFresh.current) setBookingLoading(true);
            // request() only turns HTTP errors into { error } — a network failure
            // rejects, which used to escape this effect entirely.
            let data;
            try {
                const timeout = setTimeout(() => pollController.abort(), 12_000);
                try {
                    data = await api.getBookingStatus(bookingId, pollController.signal);
                } finally {
                    clearTimeout(timeout);
                }
            } catch (err) {
                data = { error: err?.name === "AbortError"
                    ? "The live update took too long"
                    : "Couldn't reach the server" };
            }
            // A tab-focus or online event may have started a fresher request.
            // Never let the aborted older response overwrite it or schedule a
            // competing timer.
            if (cancelled || controller !== pollController) return;
            if (data?.error) {
                // Nothing on screen yet → the page can't render an honest status,
                // so it hands over to FailureState. Otherwise the last known
                // status stays put and is only marked stale.
                if (bookingReadIsDenied(data) || !isVerifiedBookingRead(verifiedReadRef.current, bookingId, userId)) {
                    verifiedReadRef.current = null;
                    setVerifiedRead(null);
                    clearRefreshNotice();
                    setStatusError(data.error);
                } else if (!staleNotifiedRef.current) {
                    staleNotifiedRef.current = true;
                    notifyRefreshFailed(dc("Couldn't refresh your ride. Showing the last update we got."));
                }
            } else {
                staleNotifiedRef.current = false;
                setStatusError(null);
                clearRefreshNotice();
                if (data.status) setStatus(data.status);
                verifiedReadRef.current = { bookingId, userId };
                setVerifiedRead(verifiedReadRef.current);
                if (data.bookingCode) setBookingCode(data.bookingCode);
                if (data.reference) setBookingReference(data.reference);
                if (data.pickupAddress) setPickup(data.pickupAddress);
                if (data.dropAddress) setDrop(data.dropAddress);
                if (data.pickupLat != null && data.pickupLng != null) {
                    setPickupCoords({ lat: data.pickupLat, lng: data.pickupLng });
                }
                if (data.dropLat != null && data.dropLng != null) {
                    setDropCoords({ lat: data.dropLat, lng: data.dropLng });
                }
                setRoutePolyline(data.routePolyline ?? null);
                setDistanceKm(data.distanceKm ?? null);
                setDurationMin(data.durationMin ?? null);
                setFareSource(data.fareSource ?? null);
                setFare(data.fare ?? null);
                if (data.vehicleClass) setVehicleClass(data.vehicleClass);
                if (typeof data.sharing === "boolean") setSharing(data.sharing);
                setSafeRoute(data.preferSafeRoute === true);
                setActiveBooking({
                    id: data.bookingId ?? bookingId,
                    reference: data.reference ?? null,
                    code: data.bookingCode ?? null,
                    status: data.status,
                    pickupAddress: data.pickupAddress,
                    dropAddress: data.dropAddress,
                    pickupLat: data.pickupLat,
                    pickupLng: data.pickupLng,
                    dropLat: data.dropLat,
                    dropLng: data.dropLng,
                    distanceKm: data.distanceKm,
                    durationMin: data.durationMin,
                    fare: data.fare,
                    vehicleClass: data.vehicleClass,
                    scheduledAt: data.scheduledAt,
                });
                setDriver(previous => {
                    const next = stabilizeDriverPhoto(data.driver ?? null);
                    // A captain can remain assigned while one location read is
                    // temporarily absent. Keep that captain's last known puck
                    // instead of making the car vanish between good fixes.
                    if (next && previous && next.phone === previous.phone
                        && next.latitude == null && next.longitude == null
                        && previous.latitude != null && previous.longitude != null) {
                        return { ...next, latitude: previous.latitude, longitude: previous.longitude,
                            bearing: previous.bearing, speedKmh: previous.speedKmh };
                    }
                    return next;
                });
                setNavigationEtaMinutes(data.navigationEtaMinutes ?? null);
                setNavigationPolyline(data.navigationPolyline ?? null);
                setFinancials(data.financials ?? null);
                setFareCoupon(data.coupon ?? null);
                setRidePayment(data.ridePayment ?? null);
                setBookingScheduledAt(data.scheduledAt ?? null);
                setDriverDelayed(data.driverDelayed === true);
                setDriverDelayEligibleAt(data.driverDelayEligibleAt ?? null);
                if (data.driver) setReassignmentSearching(false);
                if (data.driverDelayed && data.driver) {
                    const delayKey = `${DRIVER_DELAY_SEEN_PREFIX}${bookingId}:${data.driverDelayEligibleAt ?? "eligible"}`;
                    let seen = false;
                    try { seen = sessionStorage.getItem(delayKey) === "1"; } catch { /* storage can be unavailable */ }
                    if (!seen && !reassignmentConfirmOpen) setDriverDelayOpen(true);
                } else {
                    setDriverDelayOpen(false);
                    setReassignmentConfirmOpen(false);
                }
                if (data.driverCancellation?.id) {
                    const seenKey = `${DRIVER_CANCELLATION_SEEN_PREFIX}${bookingId}:${data.driverCancellation.id}`;
                    let seen = false;
                    try { seen = sessionStorage.getItem(seenKey) === "1"; } catch { /* storage can be unavailable */ }
                    setDriverCancellation(data.driverCancellation);
                    // Only interrupt while the ride is actually back in a
                    // dispatch lane. An old audit row must not cover a later
                    // reassignment, completed ride, or history-page deep link.
                    if (!seen && ["pending", "confirmed"].includes(data.status) && !data.driver) {
                        setDriverCancellationOpen(true);
                    }
                }
                // Server-computed, so the cancel warning and the actual charge
                // are always the same number.
                setCancellationCharge(data.cancellationCharge);
            }
            if (isFirst) setBookingLoading(false);
            // The freshness only covers the status we arrived with; if bookingId
            // ever changes while mounted, that fetch gets the skeleton.
            arrivedFresh.current = false;
            // schedule the next tick from the response, not an interval, so a
            // slow request can never stack up overlapping polls
            const nextPoll = nextTrackingPoll(data);
            if (!cancelled && nextPoll !== null) {
                timer = setTimeout(() => poll(false), nextPoll);
            }
        }
        pollNowRef.current = () => poll(false);
        poll(true);

        const refreshWhenVisible = () => {
            if (document.visibilityState === "visible") pollNowRef.current?.();
        };
        window.addEventListener("online", refreshWhenVisible);
        window.addEventListener("pageshow", refreshWhenVisible);
        document.addEventListener("visibilitychange", refreshWhenVisible);

        // clearRefreshNotice on the way out: the stale pill belongs to this
        // ride's poll, and shouldn't follow the rider to another page.
        return () => {
            cancelled = true;
            pollNowRef.current = null;
            controller?.abort();
            clearTimeout(timer);
            window.removeEventListener("online", refreshWhenVisible);
            window.removeEventListener("pageshow", refreshWhenVisible);
            document.removeEventListener("visibilitychange", refreshWhenVisible);
            clearRefreshNotice();
        };
    }, [bookingId, userId, retryTick, stabilizeDriverPhoto]);

    // Never flash coordinates left by another booking while a /booking/:id
    // deep link is hydrating its own immutable route from the server.
    const pickupPoint = bookingHydrated ? pickupCoords : null;
    const dropPoint = bookingHydrated ? dropCoords : null;
    const driverPoint = driver?.latitude != null && driver?.longitude != null
        ? { lat: driver.latitude, lng: driver.longitude }
        : null;
    const hasDriverPoint = Boolean(driverPoint);
    const hasRemainingRoute = Boolean(
        driverPoint && navigationPolyline && (status === "en_route" || status === "started")
    );
    const displayedRoutePolyline = hasRemainingRoute ? navigationPolyline : routePolyline;
    const displayedPickupPoint = hasRemainingRoute && status === "started" ? null : pickupPoint;
    const displayedDropPoint = hasRemainingRoute && status === "en_route" ? null : dropPoint;

    // No map on the completed/cancelled screens (the ride is over); everything
    // else maps the booked route. The coords are persisted, so this no longer
    // waits on the status fetch — the map is one more thing that can be on
    // screen while the driver fields are still resolving.
    const mapVisible = status !== "completed" && status !== "cancelled"
        && !!pickupPoint && !!dropPoint;
    // Once a captain has been assigned, keep the customer's code visible for
    // the whole active ride. It starts the trip and may be needed again to
    // confirm an alternate drop, so `started` must not make it disappear.
    const showBookingOtp = LIVE_STATUSES.includes(status);

    const dismissDriverCancellation = useCallback(() => {
        if (bookingId && driverCancellation?.id) {
            try {
                sessionStorage.setItem(
                    `${DRIVER_CANCELLATION_SEEN_PREFIX}${bookingId}:${driverCancellation.id}`,
                    "1",
                );
            } catch { /* the panel can still be dismissed without storage */ }
        }
        setDriverCancellationOpen(false);
    }, [bookingId, driverCancellation?.id]);

    const dismissDriverDelay = useCallback(() => {
        if (bookingId) {
            try {
                sessionStorage.setItem(
                    `${DRIVER_DELAY_SEEN_PREFIX}${bookingId}:${driverDelayEligibleAt ?? "eligible"}`,
                    "1",
                );
            } catch { /* the sheet can still be dismissed without storage */ }
        }
        setDriverDelayOpen(false);
    }, [bookingId, driverDelayEligibleAt]);

    const openReassignmentConfirmation = () => {
        dismissDriverDelay();
        setReassignmentConfirmOpen(true);
    };

    const requestAnotherDriver = async () => {
        if (reassignmentBusy) return;
        if (!bookingId && devDriverDelayed) {
            setReassignmentConfirmOpen(false);
            setDriverDelayed(false);
            setDriver(null);
            setStatus("pending");
            setReassignmentStartedAt(new Date().toISOString());
            setReassignmentSearching(true);
            return;
        }
        if (!bookingId) return;
        setReassignmentBusy(true);
        setError(null);
        try {
            const result = await api.requestReassignment(bookingId);
            if (result?.error) {
                setError(result.error);
                return;
            }
            setReassignmentConfirmOpen(false);
            setDriverDelayed(false);
            setDriver(null);
            setStatus(result.status ?? "pending");
            setReassignmentStartedAt(new Date().toISOString());
            setReassignmentSearching(true);
            pollNowRef.current?.();
        } catch (err) {
            setError(err?.message ?? dc("Couldn't request another driver"));
        } finally {
            setReassignmentBusy(false);
        }
    };

    // This is an interruption, not a decision screen. Leave it long enough to
    // read, then clear it without putting a countdown or progress treatment in
    // the UI. Marking it seen also prevents the next status poll reopening it.
    useEffect(() => {
        if (!driverCancellationOpen) return;
        const timer = setTimeout(dismissDriverCancellation, DRIVER_CANCELLATION_DISMISS_MS);
        return () => clearTimeout(timer);
    }, [driverCancellationOpen, dismissDriverCancellation]);

    // Route overlays live on the shared singleton map, so this owns drawing
    // AND clearing them for this page.
    useEffect(() => {
        if (!mapApi || !mapVisible) return;
        showRouteView(mapApi, {
            pickupPoint: displayedPickupPoint,
            dropPoint: displayedDropPoint,
            routePolyline: displayedRoutePolyline,
            progressPoint: hasRemainingRoute ? driverPoint : null,
            framePoints: driverPoint ? [driverPoint] : [],
            // The phone sheet initially covers 60% of the viewport. Fit the
            // route and assigned captain into the map area that remains above it.
            padding: isMobile
                ? { top: 48, right: 32, bottom: Math.round(window.innerHeight * 0.6) + 32, left: 32 }
                : 60,
        });
        return clearRouteView;
    }, [mapApi, mapVisible, isMobile, displayedRoutePolyline, displayedPickupPoint?.lat, displayedPickupPoint?.lng, displayedDropPoint?.lat, displayedDropPoint?.lng, hasDriverPoint, hasRemainingRoute]);

    // Driver puck follows each poll; separate from the route overlays so
    // position updates don't redraw (or get cleared with) the route.
    //
    // NO CLEANUP HERE, and that is the fix rather than an omission. Returning
    // clearDriverMarker ran it before every re-run, so each poll destroyed the
    // marker and built a new one at the new coordinates — which is why the puck
    // teleported, and why it could not be interpolated: a marker created at its
    // destination has nowhere to glide from. Removal is a separate concern with
    // a separate lifetime, below.
    useEffect(() => {
        if (!mapApi || !mapVisible || !driverPoint) {
            clearDriverMarker();
            return;
        }
        if (hasRemainingRoute) setRouteProgress(driverPoint);
        setDriverPosition(mapApi, driverPoint, {
            navigationPolyline,
            vehicleClass: driver?.vehicleClass,
            bearing: driver?.bearing,
        });
    }, [mapApi, mapVisible, driverPoint?.lat, driverPoint?.lng, navigationPolyline, driver?.vehicleClass, driver?.bearing, hasRemainingRoute]);

    // Leaving the page takes the puck with it. Empty deps, so this is the only
    // thing that ever removes it.
    useEffect(() => clearDriverMarker, []);

    // Supplied by the server from a traffic-aware Google navigation route. It is
    // deliberately not reconstructed from straight-line distance in the browser.
    const pickupTime = minsLabel(navigationEtaMinutes);
    // Same split as Ride details: the stored fare is the total, so the safer-route
    // add-on is backed out of it rather than added to it.
    const completedReceipt = rideReceiptBreakdown({ fare, coupon: fareCoupon, financials, ridePayment });
    const completedBaseFare = completedReceipt.grossFare == null ? null : completedReceipt.grossFare - (safeRoute ? SAFE_ROUTE_SURCHARGE * 100 : 0);

    const dropTime = status === "started" ? minsLabel(navigationEtaMinutes) : minsLabel(durationMin);

    // The time is what a waiting rider actually wants, so the ETA takes the
    // headline and the status/place drops to the line beneath it.
    const liveHeadline = status === "en_route"
        ? { title: <>{tr("Arriving in")} <br />{pickupTime}</>, detail: `${tr("Meet at")} ${pickupLocation?.split(",")[0]}` }
        : status === "reached"
            ? { title: tr("Arrived"), detail: `${tr("Waiting at")} ${pickupLocation?.split(",")[0]}` }
            : status === "assigned"
                ? { title: tr("Assigned"), detail: tr("Heading your way") }
                // "Reaching in", not "Driver arriving in": on the pickup leg the
                // headline is about the driver reaching you, here it is about
                // reaching the destination — which the detail line below names.
                : { title: <>{tr("Reaching in")} <br />{dropTime}</>, detail: `${tr("Driving towards")} ${dropLocation?.split(",")[0]}` };

    // Mobile: floats over the map just above the sheet, mirroring the Share pill
    // on the opposite edge — same -top-12, same muted fill and shadow, and a
    // matching pill shape: h-9 is the height Button's py-2 gives Share around its
    // text-sm row, and my-1 copies the 4px offset Button adds, so the two line up
    // exactly. -top-12 leaves 8px between the pill and the panel: at -top-14 the
    // pair read as floating loose over the map rather than belonging to it. Must be a direct child of BackgroundPanel: the panel
    // is the positioned ancestor, and anchoring to the content column instead
    // would drift with the content. Desktop is unchanged, a bare glyph fixed to
    // the top-left corner.
    const backArrow = (
        <IconButton onClick={() => navigate('/')} aria-label={dc("Back")} compact="mobile" className="max-sm:absolute max-sm:z-20 max-sm:-top-12 max-sm:left-4 max-sm:my-1 flex sm:fixed sm:left-6 sm:top-6"><Icon path={mdiKeyboardBackspace} size={1.2} /></IconButton>
    );

    // The completed screen fills the viewport — there is no map above its sheet
    // for an arrow to float over — so it keeps the in-panel placement.
    const backArrowInPanel = (
        <IconButton onClick={() => navigate('/')} aria-label={dc("Back")} className="absolute left-5 top-0 sm:fixed sm:left-6 sm:top-6 flex"><Icon path={mdiKeyboardBackspace} size={1.2} /></IconButton>
    );

    // Only shown once a driver exists — before that there's nobody to dispute
    // a fare with.
    const extraFareNotice = (
        <NoticePill wrap className="break-words">
            {tr("Driver asking extra?")}{" "}
            <button
                type="button"
                onClick={() => openSupportWhatsApp(`Hi, the driver assigned to my booking${bookingId ? ` (ID: ${bookingId})` : ""} is asking for extra money over the fixed fare of ₹${fare}.`)}
                className="rounded-sm underline underline-offset-2 text-[var(--text)] cursor-pointer transition-opacity duration-300 hover:opacity-70 active:opacity-60 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-focus"
            >
                {tr("Contact support")}
            </button>
        </NoticePill>
    );

    // Per-km (formula) pricing covers the drive only; zone and fixed-table
    // destinations are quoted all-in.
    const tollNotice = isDistancePriced(fareSource) && (
        <NoticePill>{tr("Tolls payable to driver separately")}</NoticePill>
    );

    // Puts the call in the OS dialer rather than dialling anything itself, the
    // same way callSupport does. Guarded because the button stays on screen (and
    // disabled) on a ride with nobody to call, so its layout doesn't move.
    const callDriver = () => {
        if (!mock?.delayed && driver?.phone) window.location.href = `tel:${driver.phone}`;
    };

    // "Follow my ride". Asks the server for the link — the same one every time
    // while it is live, so a rider who shares with two people has one thing to
    // revoke — then hands it to the OS share sheet, which is where a person
    // chooses WhatsApp or a contact.
    //
    // navigator.share needs a user gesture and a secure context, and desktop
    // browsers largely do not have it, so the clipboard is the fallback and the
    // pill says so. Both paths are inside the same click, because Safari
    // invalidates the gesture across an await it did not start with — hence the
    // fetch first and the share immediately after, never in a .then chain.
    const [shareBusy, setShareBusy] = useState(false);
    const [shareNote, setShareNote] = useState("");
    const canShareTrip = Boolean(bookingId || mock?.shareUrl);
    const [shareSheetOpen, setShareSheetOpen] = useState(Boolean(mock?.shareUrl));
    // Same mount-through-exit treatment as the booking flow's Ride options
    // sheet, so the scrim and panel leave as one surface instead of vanishing.
    const { mounted: shareSheetMounted, closing: shareSheetClosing } = useExitAnim(shareSheetOpen, 420);

    const shareDriverDetails = async () => {
        if (!driver || shareBusy) return;
        setShareBusy(true);
        setShareNote("");
        const details = [
            `Driver: ${driver.name}`,
            driver.phone && `Phone: ${driver.phone}`,
            driver.vehicleModel && `Vehicle: ${driver.vehicleModel}`,
            driver.vehicleNumber && `Registration: ${formatPlate(driver.vehicleNumber)}`,
        ].filter(Boolean).join("\n");
        try {
            if (navigator.share) {
                try {
                    await navigator.share({ get "title"() { return dc("My RCS Travels driver"); }, text: details });
                    setShareSheetOpen(false);
                    return;
                } catch (err) {
                    if (err?.name === "AbortError") return;
                }
            }
            await navigator.clipboard.writeText(details);
            setShareNote(dc("Details copied"));
            setShareSheetOpen(false);
        } catch {
            setShareNote(dc("Couldn't share details"));
        } finally {
            setShareBusy(false);
        }
    };

    const shareTrip = async () => {
        if (shareBusy || !canShareTrip) return;
        setShareBusy(true);
        setShareNote("");
        try {
            const data = mock?.shareUrl ? { url: mock.shareUrl } : await api.shareBooking(bookingId);
            if (data?.error) {
                setShareNote(data.error);
                return;
            }
            const text = `Follow my RCS Travels ride: ${data.url}`;
            if (navigator.share) {
                // A cancelled share sheet rejects with AbortError. That is the
                // rider changing their mind, not a failure, so it says nothing.
                try {
                    await navigator.share({ get "title"() { return dc("My RCS Travels ride"); }, text, url: data.url });
                    setShareSheetOpen(false);
                    return;
                } catch (err) {
                    if (err?.name === "AbortError") return;
                }
            }
            await navigator.clipboard.writeText(data.url);
            setShareNote(dc("Link copied"));
            setShareSheetOpen(false);
        } catch {
            setShareNote("Couldn't create a link");
        } finally {
            setShareBusy(false);
        }
    };

    useEffect(() => {
        if (!shareNote) return;
        const t = setTimeout(() => setShareNote(""), 3000);
        return () => clearTimeout(t);
    }, [shareNote]);

    // One driver card for every live state that shows one, so its type scale and
    // padding can't drift between the scheduled and live screens.
    //
    // The driver is the one thing here that only the status fetch can supply, so
    // the card keeps its fill and size throughout and swaps just the photo and
    // the three text lines for placeholders. Sized to the live lines so nothing
    // reflows when they land.
    //
    // Every field is read through `driver?.` even though the callers only render
    // this once a driver exists: the JSX is built on every render regardless of
    // whether it is used, so a bare `driver.name` here throws on the driverless
    // states rather than being skipped by them.
    //
    // The poll still returns a freshly signed photo URL every five seconds, but
    // useStableDriverPhoto holds the currently loaded one until it is close to
    // expiring. A failed URL is marked here so the next poll replaces it; the
    // placeholder covers that short interval and captains with no approved
    // photo (null).
    const driverCard = (
        <div className="flex w-full items-center justify-between gap-3 rounded-2xl bg-[var(--background-muted)] px-4 py-3">
            {bookingLoading ? (
                <Skeleton rounded="rounded-full" className="w-16 h-16 sm:w-20 sm:h-20 shrink-0" />
            ) : (
                driver?.photoUrl ? (
                    <div className="w-16 h-16 sm:w-20 sm:h-20 rounded-full overflow-hidden shrink-0">
                        <img
                            src={driver.photoUrl}
                            onError={(e) => {
                                markDriverPhotoFailed(driver.photoUrl);
                                e.currentTarget.src = pfpPlaceholder;
                            }}
                            alt={driver?.name ? dc("{{value0}}, your driver", {value0: (driver.name)}) : ""}
                            className="w-full h-full object-cover"
                        />
                    </div>
                ) : (
                    <div className="flex w-16 h-16 sm:w-20 sm:h-20 rounded-full shrink-0 items-center justify-center bg-primary text-xl font-semibold text-on-primary">
                        {driverInitials(driver?.name)}
                    </div>
                )
            )}
            {bookingLoading ? (
                <div className="flex flex-col items-end justify-center gap-1">
                    <Skeleton className="h-[17px] sm:h-[20px] w-24" />
                    <Skeleton className="h-[22px] sm:h-[30px] w-32" />
                    <Skeleton className="h-[17px] sm:h-[20px] w-20" />
                </div>
            ) : (
                <div className="flex flex-col text-right justify-center gap-0.5">
                    <h4 className="text-sm sm:text-base text-[var(--text-muted)] leading-tight">{driver?.name}</h4>
                    <h3 className="text-lg sm:text-2xl font-medium leading-tight">{formatPlate(driver?.vehicleNumber)}</h3>
                    <h4 className="text-sm sm:text-base text-[var(--text-muted)] leading-tight">{driver?.vehicleModel ?? labelOf(vehicleClass)}</h4>
                </div>
            )}
        </div>
    );

    // Rendered in two slots on the completed screen — left column on desktop,
    // after the receipt on mobile — so it is defined once here rather than
    // duplicated in both branches. Confirming payment is the only action here;
    // the extra-fare notice below already carries the route to support, so a
    // second support button would compete with the primary one.
    async function payCompletedUpi() {
        if (!bookingId || paymentIsBusy(paymentPhase) || ridePayment?.state === "paid") return;
        try {
            setLoading(true); setError(null); setPaymentPhase(PAYMENT_PHASE.CREATING);
            const checkout = bookingScheduledAt != null
                ? await api.createScheduledFinalOrder(bookingId)
                : await api.createRideNowFinalOrder(bookingId);
            if (checkout?.error) throw new Error(checkout.error);
            setPaymentPhase(PAYMENT_PHASE.OPENING);
            const response = await openRazorpayCheckout(checkout, {
                get "description"() {
                    return bookingScheduledAt != null ? dc("Remaining scheduled ride fare") : dc("Ride fare");
                },
            });
            setPaymentPhase(PAYMENT_PHASE.VERIFYING);
            const verified = await api.verifyPayment(checkout.paymentId, response);
            if (verified?.error) throw new Error(verified.error);
            const latest = await api.getBookingStatus(bookingId);
            if (latest?.error) throw new Error(latest.error);
            setFinancials(latest.financials ?? null);
            setRidePayment(latest.ridePayment ?? null);
            setBookingReference(latest.reference ?? bookingReference);
            if (latest.ridePayment?.state === "paid") setPaymentPhase(PAYMENT_PHASE.IDLE);
        } catch (err) {
            setPaymentPhase(paymentPhaseForError(err));
        } finally { setLoading(false); }
    }

    async function payCompletedCash() {
        if (!bookingId || paymentIsBusy(paymentPhase) || ridePayment?.state === "paid") return;
        try {
            setLoading(true); setError(null); setPaymentPhase(PAYMENT_PHASE.VERIFYING);
            const result = bookingScheduledAt != null
                ? await api.recordScheduledFinalCashPayment(bookingId)
                : await api.recordRideNowCashPayment(bookingId);
            if (result?.error) throw new Error(result.error);
            setRidePayment(result.ridePayment ?? null);
            setPaymentPhase(PAYMENT_PHASE.IDLE);
        } catch (err) {
            setPaymentPhase(paymentPhaseForError(err));
        } finally { setLoading(false); }
    }

    async function payScheduledAdvance() {
        if (!bookingId || paymentIsBusy(paymentPhase) || paymentIsSatisfied("advance", financials)) return;
        try {
            setLoading(true); setError(null); setPaymentPhase(PAYMENT_PHASE.CREATING);
            const checkout = await api.createScheduledAdvanceOrder(bookingId);
            if (checkout?.error) throw new Error(checkout.error);
            setPaymentPhase(PAYMENT_PHASE.OPENING);
            const response = await openRazorpayCheckout(checkout, { get "description"() { return dc("10% scheduled ride advance"); } });
            setPaymentPhase(PAYMENT_PHASE.VERIFYING);
            const verified = await api.verifyPayment(checkout.paymentId, response);
            if (verified?.error) throw new Error(verified.error);
            const latest = await api.getBookingStatus(bookingId);
            if (latest?.error) throw new Error(latest.error);
            setStatus(latest.status); setFinancials(latest.financials ?? null);
            setBookingReference(latest.reference ?? bookingReference);
            if (!paymentIsSatisfied("advance", latest.financials)) setPaymentPhase(PAYMENT_PHASE.VERIFYING);
        } catch (err) {
            setPaymentPhase(paymentPhaseForError(err));
        } finally { setLoading(false); }
    }

    const completedActions = (
        <>
        <RideSettlementPanel
            ridePayment={ridePayment}
            phase={paymentPhase}
            onPayUpi={payCompletedUpi}
            onPayCash={payCompletedCash}
            onRefresh={bookingId ? () => setRetryTick(t => t + 1) : undefined}
            refreshing={bookingLoading}
        />
        {driver && extraFareNotice}
        </>
    );

    // Compact variant for the completed receipt, where the driver sits inside the
    // card rather than beside it: the ride is over, so the plate is a record of who
    // drove rather than something to identify at the kerb. Its darker nested
    // surface separates the identity record without bringing back an outline.
    //
    // Plate and model are BOTH snapshotted onto the booking when a driver claims
    // it, so the pair still names one car however many times the captain swaps
    // his since. Naming a car is required of him now, so on any ride taken from
    // here on both halves are there; the class covers the older rows the model
    // never reached, and unlike a live read it cannot become wrong.
    const driverRow = driver && (
        <div className="flex items-center gap-3 w-full">
            {driver.photoUrl ? (
                <div className="w-10 h-10 rounded-full overflow-hidden shrink-0">
                    <img
                        src={driver.photoUrl}
                        onError={(e) => {
                            markDriverPhotoFailed(driver.photoUrl);
                            e.currentTarget.src = pfpPlaceholder;
                        }}
                        alt=""
                        className="w-full h-full object-cover"
                    />
                </div>
            ) : (
                <div className="flex w-10 h-10 rounded-full shrink-0 items-center justify-center bg-primary text-sm font-semibold text-on-primary">
                    {driverInitials(driver.name)}
                </div>
            )}
            <div className="flex flex-col min-w-0 text-left">
                <h4 className="text-base sm:text-lg font-medium leading-tight">{formatPlate(driver.vehicleNumber)}</h4>
                <p className="text-xs sm:text-sm text-[var(--text-muted)] leading-tight truncate">
                    {[driver.name, driver.vehicleModel ?? (vehicleClass ? labelOf(vehicleClass) : null)]
                        .filter(Boolean).join(" · ")}
                </p>
            </div>
        </div>
    );

    // One pill for every "Ride details" affordance on this page, so the live,
    // scheduled and completed screens can't drift apart. Content-sized with a nowrap
    // label; a fixed width wraps it once the type scales up on desktop.
    const rideDetailsPill = (
        <Button
            onClick={() => setDetialsVisibility(true)}
            prop={{ size: "pill", variant: "input", bg: "var(--background-muted)", rounded: "999px", border: false }}
            className="cursor-pointer px-3 shrink-0"
        >
            <p className="text-sm text-[var(--text)] whitespace-nowrap">{tr("Ride details")}</p>
        </Button>
    );

    // "Drop to:" is a fixed label and stays put — only the address can be
    // missing, and only on a cold load before the store has hydrated.
    const dropSummary = (
        <div className="flex w-full justify-between items-center gap-2.5 sm:gap-3">
            <div className="min-w-0 flex-1 text-left">
                <p className="text-xs sm:text-sm text-[var(--text-muted)] leading-relaxed">{tr("Drop to:")}</p>
                {dropLocation
                    ? <p title={dropLocation} className="truncate text-sm sm:text-lg text-[var(--text)] leading-relaxed">{dropLocation}</p>
                    : <Skeleton className="mt-1 h-[21px] sm:h-[27px] w-28" />}
            </div>
            {rideDetailsPill}
        </div>
    );

    // Both of the states below take the whole page, so they share the shell the
    // main return uses rather than rendering inside the panel chain.
    const SHELL = "relative overflow-hidden bg-transparent text-center flex flex-col justify-center items-center w-[100vw] h-[100dvh]";
    const FULL_PANEL = "py-6 h-[100dvh] rounded-t-none flex justify-center items-center sm:px-[9%] md:px-[5%] xl:px-[13%]";

    // LoginPage's arrow, copied exactly: these two screens fill the viewport with
    // no map behind them, so neither of this page's other arrows fits. `backArrow`
    // is a pill that floats above the sheet over the map, and backArrowInPanel
    // expects the completed screen's inner `relative w-full h-full` wrapper for
    // its offset, which is why it sat flush against the top edge here.
    const stateBackArrow = (
        <IconButton onClick={() => navigate('/')} aria-label={dc("Back")} className="flex absolute left-3 top-3"><Icon path={mdiKeyboardBackspace} size={1.2} /></IconButton>
    );

    // Nothing to track. Reached by a direct link, a reload after the store was
    // cleared, or a ride that ended. Without this the page fell through to the
    // live panel and showed a placeholder driver, an OTP card and a "Call driver"
    // button to someone with no ride at all. `status` is checked too: the dev
    // preview route drives this page from the store with no bookingId.
    if (!bookingId && !status) {
        return (
            <div className={SHELL}>
                <BackgroundPanel className={FULL_PANEL}>
                    {stateBackArrow}
                    <EmptyState
                        tone="dark"
                        title={dc("No ride to track")}
                        message={dc("Once you book, this is where you'll watch your driver arrive and follow the trip.")}
                        action={{ get "label"() { return dc("Book a ride"); }, onClick: () => navigate('/') }}
                    />
                </BackgroundPanel>
            </div>
        );
    }

    if (bookingId && !bookingHydrated && !statusError) {
        return (
            <div className={SHELL}>
                <BackgroundPanel className={FULL_PANEL}>
                    {stateBackArrow}
                    <div className={`flex flex-col gap-4 ${COL}`} role="status" aria-label={dc("Loading ride") }>
                        <Skeleton tone="dark" className="h-12 w-3/4" />
                        <Skeleton tone="dark" className="h-6 w-full" />
                        <Skeleton tone="dark" className="mt-4 h-28 w-full rounded-2xl" />
                        <Skeleton tone="dark" className="h-12 w-full rounded-xl" />
                    </div>
                </BackgroundPanel>
            </div>
        );
    }

    // First status fetch failed with nothing to fall back on. The poll is still
    // running underneath, so this clears itself if the connection returns; the
    // button just skips the wait.
    if (statusError) {
        return (
            <div className={SHELL}>
                <BackgroundPanel className={FULL_PANEL}>
                    {stateBackArrow}
                    <FailureState
                        tone="dark"
                        title={dc("Couldn't load your ride")}
                        detail={statusError}
                        onRetry={() => { setStatusError(null); setRetryTick(t => t + 1); }}
                        retrying={bookingLoading}
                        secondaryAction={{
                            get "label"() { return dc("Message support"); },
                            onClick: () => openSupportWhatsApp(
                                `Hi, I can't open my ride's tracking page${bookingId ? ` (ID: ${bookingId})` : ""}.`
                            ),
                        }}
                    />
                </BackgroundPanel>
            </div>
        );
    }

    if (status === 'cancelled') {
        return <div className={SHELL}><BackgroundPanel className={FULL_PANEL}>
            {stateBackArrow}
            <CancelledBookingPanel financials={financials} reference={bookingReference}
                onRefresh={() => setRetryTick(t => t + 1)} loading={bookingLoading} onHome={() => navigate('/')} />
        </BackgroundPanel></div>;
    }

    if (status === "no_driver") {
        return (
            <div className={SHELL}>
                <BackgroundPanel className={FULL_PANEL}>
                    {stateBackArrow}
                    <div className={`flex min-w-0 flex-col items-center gap-2 ${COL}`}>
                        <ErrorMark className="-my-6" size={isMobile ? 120 : 140} />
                        <div className="flex w-full min-w-0 flex-col items-center gap-1">
                            <h2 className={`w-full min-w-0 [overflow-wrap:anywhere] ${TITLE}`}>{tr("No drivers nearby")}</h2>
                            <p className="w-full text-base leading-snug text-[var(--text-muted)] sm:text-lg">{dc("We couldn't find another driver. You can try booking again.")}</p>
                        </div>
                        <Button onClick={() => navigate("/")} className="mt-2" prop={{ size: "action", width: "100%" }}>
                            <span className="text-base">{tr("Book another ride")}</span>
                        </Button>
                    </div>
                </BackgroundPanel>
            </div>
        );
    }

    // overflow-hidden clips the panels while they sit off-screen at
    // translateX(100%) — without it a viewport-wide panel parked to the right
    // would double the page width and let the whole screen scroll sideways.
    return (
        <div className={SHELL}>
            <ErrorPanel prop={{ error: error, setError: setError }} />

            {driverCancellation && (
                <div className={`fixed inset-0 z-[120] ${driverCancellationOpen ? "pointer-events-auto" : "pointer-events-none"}`}>
                    <button
                        type="button"
                        aria-label={dc("Dismiss driver cancellation notice")}
                        onClick={dismissDriverCancellation}
                        className={`${driverCancellationOpen ? "opacity-100" : "opacity-0"} control-dialog-backdrop absolute inset-0 h-full w-full cursor-default transition-opacity duration-300 motion-reduce:transition-none`}
                    />
                    <BackgroundPanel
                        dialog
                        show={driverCancellationOpen}
                        duration={420}
                        className="z-1 gap-2 py-6 text-center flex flex-col justify-center items-center"
                    >
                        <IconButton type="button" onClick={dismissDriverCancellation} aria-label={dc("Close driver cancellation notice")} className="absolute right-4 top-4 z-20 flex"><Icon path={mdiClose} size={0.85} aria-hidden="true" /></IconButton>
                        <div role="dialog" aria-modal="true" aria-labelledby="driver-cancelled-title" className="flex w-full flex-col items-center gap-2">
                            <ErrorMark className="-mt-2 -mb-2" size={isMobile ? 120 : 140} />
                            <div className={`flex min-w-0 flex-col items-center gap-1 ${COL}`}>
                                <h2 id="driver-cancelled-title" className={`w-full min-w-0 [overflow-wrap:anywhere] ${TITLE}`}>{tr("Driver cancelled")}</h2>
                                <p className="w-full min-w-0 text-base leading-snug text-[var(--text-muted)] sm:text-lg">
                                    {bookingScheduledAt != null
                                        ? dc("We'll assign another driver closer to your pickup time.")
                                        : dc("We're searching for a new driver now.")}
                                </p>
                            </div>
                            <div className={`mt-2 ${COL}`}>
                                <Button onClick={dismissDriverCancellation} className="booking-dialog-action" prop={{ size: "action", width: "100%" }}>
                                    <span className="text-base">
                                        {bookingScheduledAt != null ? dc("View booking") : dc("Continue search")}
                                    </span>
                                </Button>
                            </div>
                        </div>
                    </BackgroundPanel>
                </div>
            )}

            {driverDelayed && (
                <div className={`fixed inset-0 z-[125] ${driverDelayOpen ? "pointer-events-auto" : "pointer-events-none"}`}>
                    <button
                        type="button"
                        aria-label={dc("Keep waiting")}
                        onClick={dismissDriverDelay}
                        className={`${driverDelayOpen ? "opacity-100" : "opacity-0"} control-dialog-backdrop absolute inset-0 h-full w-full cursor-default transition-opacity duration-300 motion-reduce:transition-none`}
                    />
                    <BackgroundPanel
                        sheet
                        dismissible
                        onDismiss={dismissDriverDelay}
                        dialog
                        show={driverDelayOpen}
                        duration={420}
                        className="booking-dialog-inset z-1 flex flex-col gap-5 px-[7vw] pt-6 pb-[calc(1.5rem+env(safe-area-inset-bottom))] text-left sm:!bottom-8 sm:!left-1/2 sm:!-ml-[260px] sm:!h-auto sm:!w-[520px] sm:!rounded-3xl sm:px-8 sm:pb-8"
                    >
                        <div role="dialog" aria-modal="true" aria-labelledby="driver-delayed-title" className="mx-auto flex w-full max-w-md flex-col gap-5">
                            <div className="flex flex-col gap-1.5">
                                <h2 id="driver-delayed-title" className="text-2xl font-semibold leading-tight text-[var(--text)]">{tr("Your driver is delayed.")}</h2>
                                <p className="text-base leading-snug text-[var(--text-muted)]">{tr("Call your driver to check the situation, or ask us to find another one.")}</p>
                            </div>
                            <div className="flex flex-col gap-2">
                                <Button onClick={callDriver} className="control-inset-button" prop={{ size: "action", width: "100%", disabled: !driver?.phone, innerClassName: "flex gap-2 items-center justify-center text-base" }}>
                                    <Icon path={mdiPhone} size={0.8} aria-hidden="true" />{dc("Call driver")}
                                </Button>
                                <Button onClick={openReassignmentConfirmation} className="control-inset-button my-0!" prop={{ size: "action", variant: "input", width: "100%", bg: "var(--background-muted)", border: false }}>
                                    <span className="text-base">{tr("Find another driver")}</span>
                                </Button>
                                <Button onClick={dismissDriverDelay} className="control-inset-button my-0!" prop={{ size: "action", variant: "input", width: "100%", bg: "transparent", border: false }}>
                                    <span className="text-base">{tr("Keep waiting")}</span>
                                </Button>
                            </div>
                        </div>
                    </BackgroundPanel>
                </div>
            )}

            <div className={`fixed inset-0 z-[130] ${reassignmentConfirmOpen ? "pointer-events-auto" : "pointer-events-none"}`}>
                <button
                    type="button"
                    aria-label={dc("Go back")}
                    onClick={() => !reassignmentBusy && setReassignmentConfirmOpen(false)}
                    className={`${reassignmentConfirmOpen ? "opacity-100" : "opacity-0"} control-dialog-backdrop absolute inset-0 h-full w-full cursor-default transition-opacity duration-300 motion-reduce:transition-none`}
                />
                <BackgroundPanel
                    sheet
                    dismissible={!reassignmentBusy}
                    onDismiss={() => !reassignmentBusy && setReassignmentConfirmOpen(false)}
                    dialog
                    show={reassignmentConfirmOpen}
                    duration={420}
                    className="booking-dialog-inset z-1 flex flex-col gap-5 px-[7vw] pt-6 pb-[calc(1.5rem+env(safe-area-inset-bottom))] text-left sm:!bottom-8 sm:!left-1/2 sm:!-ml-[260px] sm:!h-auto sm:!w-[520px] sm:!rounded-3xl sm:px-8 sm:pb-8"
                >
                    <div role="dialog" aria-modal="true" aria-labelledby="reassignment-title" className="mx-auto flex w-full max-w-md flex-col gap-5">
                        <div className="flex flex-col gap-1.5">
                            <h2 id="reassignment-title" className="text-2xl font-semibold leading-tight text-[var(--text)]">{tr("Find another driver?")}</h2>
                            <p className="text-base leading-snug text-[var(--text-muted)]">{tr("We'll release this driver and start searching again. This can take a few minutes.")}</p>
                        </div>
                        <div className="flex flex-col gap-2">
                            <Button onClick={requestAnotherDriver} className="control-inset-button" prop={{ size: "action", width: "100%", disabled: reassignmentBusy }}>
                                <span className="text-base">{reassignmentBusy ? tr("Finding another driver…") : tr("Find another driver")}</span>
                            </Button>
                            <Button onClick={() => setReassignmentConfirmOpen(false)} className="control-inset-button my-0!" prop={{ size: "action", variant: "input", width: "100%", bg: "transparent", border: false, disabled: reassignmentBusy }}>
                                <span className="text-base">{tr("Go back")}</span>
                            </Button>
                        </div>
                    </div>
                </BackgroundPanel>
            </div>

            {/* Mobile: land-coloured backdrop + persistent page-background map,
                with the opaque bottom-sheet panels riding over it. */}
            {isMobile && mapVisible && (
                <>
                    <div className="absolute inset-0 z-0" style={{ background: MAP_LAND_COLOR }} />
                    <GoogleMap center={pickupPoint} zoom={12} onMapReady={setMapApi} className="absolute inset-0 z-0" />
                </>
            )}

            {/* No whole-page skeleton: the panel chrome, the actions and every
                value the store already holds render immediately, and only the
                fields still waiting on the status fetch shimmer in place. With
                no status at all this falls through to the live panel, which is
                the shell those per-field skeletons hang on. */}
            {reassignmentSearching || (bookingScheduledAt == null && status === "pending")
                    ? <BackgroundPanel
                        sheet={mapVisible}
                        fillAvailable
                        duration={420}
                        contentKey={`reassigning-${bookingLoading}`}
                        className="py-6 max-sm:pb-0 sm:overflow-hidden justify-center items-center text-left sm:px-[9%] md:px-[5%] xl:px-[13%] flex flex-col sm:flex-row sm:justify-center lg:justify-between"
                    >
                        {backArrow}
                        {!isMobile && mapVisible && (
                            <GoogleMap center={pickupPoint} zoom={12} onMapReady={setMapApi} className={MAP_CLASSES} />
                        )}
                        <div className="w-full flex-1 min-h-0 flex flex-col items-center sm:contents">
                            <div className={`relative z-10 sm:order-1 flex flex-col justify-center items-center sm:items-start w-full sm:w-auto flex-1 min-h-0 sm:flex-initial sm:h-full ${STACK}`}>
                                <div className={`flex flex-col justify-center items-start ${PAIR} ${COL}`}>
                                    <h2 className={`text-left w-full min-w-0 [overflow-wrap:anywhere] ${TITLE}`}>{tr("Finding a new driver")}</h2>
                                    <p className="text-left text-base sm:text-xl leading-snug text-[var(--text-muted)]">{tr("Your ride is back in the driver search.")}</p>
                                </div>
                                <div className={`flex flex-col items-start gap-4 ${COL}`}>
                                    <SearchingProgressBar startedAt={reassignmentStartedAt ?? driverCancellation?.createdAt} />
                                    {dropSummary}
                                    <Button
                                        onClick={() => openSupportWhatsApp("Hi, I need help while RCS finds a new driver for my ride.")}
                                        className="my-0!"
                                        prop={{ size: "action", variant: "input", width: "100%", bg: "var(--background-muted)", border: false }}
                                    >
                                        <span className="flex items-center justify-center gap-2 text-base">
                                            <BrandIcon name="whatsapp" aria-hidden={false} role="img" aria-label="WhatsApp" className="w-6 h-6" />{dc("Talk to Support")}</span>
                                    </Button>
                                </div>
                            </div>
                        </div>
                    </BackgroundPanel>
                    : bookingScheduledAt != null && (["payment_pending", "confirmed", "assigned"].includes(status))
                    // contentKey: this panel drops the driver card before a driver
                    // exists, so its height changes with the status — and the sheet
                    // is sized to that height. bookingLoading is in the key for the
                    // same reason: the card is skeleton-then-real, and a booking
                    // that loads without a driver loses it entirely.
                    ? <BackgroundPanel
                        sheet={mapVisible}
                        fillAvailable
                        // Primary booking sheets expand to the same full-height
                        // stop; half/collapsed remain available after a drag.
                        duration={420}
                        contentKey={`${status}-${bookingLoading}`}
                        className={"py-6 max-sm:pb-0 sm:overflow-hidden justify-center items-center text-left sm:px-[9%] md:px-[5%] xl:px-[13%] flex flex-col sm:flex-row sm:justify-center lg:justify-between"}
                    >
                        {backArrow}
                        {/* Scheduled ride: zoomed-out full route, no driver yet */}
                        {!isMobile && mapVisible && (
                            <GoogleMap center={pickupPoint} zoom={12} onMapReady={setMapApi} className={MAP_CLASSES} />
                        )}
                        {/* Bounds the column to the sheet's height on phones so the
                            scroll region inside it has something to be flex-1 of;
                            sm:contents removes it from layout entirely from sm up,
                            leaving the desktop side panel exactly as it was. */}
                        <div className="w-full flex-1 min-h-0 flex flex-col items-center sm:contents">
                        {/* no pt-6: that reserved room for the arrow when it sat
                            inside the column, and it now floats above the sheet */}
                        <div className={`relative z-10 sm:order-1 flex flex-col justify-end sm:justify-center items-center sm:items-start w-full sm:w-auto flex-1 min-h-0 sm:flex-initial sm:h-full ${STACK}`}>
                            <div className={`flex flex-col justify-center items-start ${PAIR} ${COL}`}>
                                <h2 className={`text-left w-full min-w-0 [overflow-wrap:anywhere] ${TITLE}`}>{status === "payment_pending" ? dc("Pay advance") : status === "assigned" ? dc("Driver assigned") : dc("Not assigned yet")}</h2>
                                <h3 className={`text-left w-full min-w-0 ${status === "confirmed" ? "text-base sm:text-xl font-normal leading-snug text-[var(--text-muted)]" : SUBTITLE}`}>{status === "payment_pending" ? dc("The 10% advance is part of your fare.") : status === "assigned" ? dc("Give the driver a call to confirm") : dc("Assigned closer to your pickup time")}</h3>
                            </div>

                            {/* The scroll region, phones only: everything below the
                                heading. The heading itself stays put — it is the
                                whole of the collapsed sheet, and it says what the
                                screen is. sm:contents drops this on desktop, where
                                the side panel is short enough not to scroll. */}
                            <div
                                data-sheet-scroll
                                className="w-full min-h-0 flex-1 flex flex-col items-center gap-6 overscroll-contain sm:contents"
                            >
                            <div className={`flex flex-col justify-center items-start gap-6 ${COL}`}>
                                {(status === "payment_pending" || (status === "confirmed" && paymentIsSatisfied("advance", financials))) && (
                                    <CustomerPaymentPanel
                                        compact
                                        purpose="advance"
                                        financials={financials}
                                        phase={paymentPhase}
                                        bookingReference={bookingReference}
                                        bookingId={bookingId}
                                        onPay={payScheduledAdvance}
                                        onViewBooking={() => setDetialsVisibility(true)}
                                    />
                                )}
                                {showBookingOtp && (
                                    <OtpDisplay code={bookingCode} loading={!bookingCode} />
                                )}
                                {/* Driver identity and the destination/details row
                                    are one compact ride-information group. */}
                                <div className="flex w-full flex-col gap-3">
                                {/* bookingLoading, not just driver: the store can
                                    already say "assigned" while the fetch that
                                    carries the driver is still in flight, and the
                                    card's own skeleton is what covers that gap. */}
                                    {status === "assigned" && (bookingLoading || driver) && driverCard}

                                {/* Same row as the live screen: where you're going,
                                    with the details behind the pill. Route, fare
                                    and distance live in that panel — the ride
                                    hasn't started, so none of it is time-critical
                                    enough to sit on the surface. */}
                                    {dropSummary}
                                </div>

                                {(tollNotice || driver) && (
                                    <div className="w-full flex flex-col gap-2">
                                        {tollNotice}
                                        {driver && extraFareNotice}
                                    </div>
                                )}
                            </div>

                            {/* max-sm:pb-6 on the last child, not on the scroller:
                                padding on the scroll box shortens the scroll instead
                                of padding it, which clipped the last button. */}
                            <div className={`flex flex-col justify-center gap-2 items-center max-sm:pb-6 ${COL}`}>
                                <Button
                                    onClick={() => openSupportWhatsApp("Hi, I need help with my ride.")}
                                    className="my-0!"
                                    prop={{ size: "action", variant: "input", width: "100%", bg: "var(--background-muted)", border: false }}
                                >
                                    <span className="flex items-center justify-center gap-2 text-base">
                                        <BrandIcon name="whatsapp" aria-hidden={false} role="img" aria-label="WhatsApp" className="w-6 h-6" />{dc("Talk to Support")}</span>
                                </Button>
                                {/* Shown for the whole of `assigned` and merely
                                    disabled until the phone number lands, so the
                                    column doesn't reflow under the rider's thumb
                                    the moment a poll returns. */}
                                <Button
                                    onClick={callDriver}
                                    className={`${status === 'assigned' ? "block" : "hidden"} my-0! w-full`}
                                    prop={{ size: "action", variant: "", width: "100%", disabled: !driver?.phone, innerClassName: "flex gap-2 items-center justify-center text-base" }}
                                >
                                    <Icon path={mdiPhone} size={0.8} />{dc("Call driver")}</Button>
                            </div>
                            </div>
                        </div>
                        </div>
                    </BackgroundPanel>
                    : status === "completed"
                        ?
                        <BackgroundPanel className={"max-sm:fixed max-sm:inset-0 h-[100dvh] max-sm:rounded-none overflow-y-auto py-4 sm:py-6 flex justify-center items-start sm:px-[9%] md:px-[5%] xl:px-[13%]"}>
                            {/* Desktop: one wide card split down the middle —
                               outcome on the left, receipt and actions on the
                               right. Mobile drops the card and stacks the two
                               halves in reading order. */}
                            <div className="relative w-full min-h-full shrink-0 flex justify-center items-center">
                                {backArrowInPanel}
                                <div className="w-full flex flex-col items-center gap-4 sm:w-[820px] sm:flex-row sm:items-stretch sm:gap-0">
                                <div className="flex min-w-0 flex-col justify-center items-center sm:items-start gap-2 sm:gap-3 max-sm:w-[min(86vw,100%)] sm:w-1/2 sm:px-8 sm:py-10">
                                    {/* Scale the badge with the phone's height and
                                        keep its full bounds inside the scroll area. */}
                                    { panelState === "noDriver"
                                        ? <ErrorMark className="shrink-0" size={completedBadgeSize} />
                                        : <SuccessCheck className="shrink-0" size={completedBadgeSize} /> }
                                    <div className="flex w-full min-w-0 flex-col items-center gap-1 sm:items-start">
                                        <h3 className="w-full min-w-0 text-xl sm:text-2xl font-medium leading-snug text-[var(--text)]">{tr("Ride completed")}</h3>
                                    </div>
                                    {tollNotice}
                                    {/* Desktop keeps the actions with the outcome
                                        they settle; mobile has no left column, so
                                        the copy below renders them after the
                                        receipt instead. */}
                                    <div className="hidden sm:flex w-full flex-col gap-2 mt-2">{completedActions}</div>
                                </div>

                                <div className="flex min-w-0 flex-col justify-center items-start gap-3 max-sm:w-[min(86vw,100%)] sm:w-1/2 sm:px-8 sm:py-10 sm:border-l sm:border-[var(--ink)]/10">
                                    {/* One receipt card: what it cost, broken down
                                        the same way Ride details breaks it down,
                                        and who drove. No route — the ride is over,
                                        and the addresses are still a tap away. */}
                                    <div className="w-full rounded-2xl bg-[var(--background-muted)] p-4 sm:p-5 text-left flex flex-col gap-2 sm:gap-3">
                                        {(distanceKm != null || durationMin != null) && (
                                            <div className="flex items-center gap-2">
                                                {durationMin != null && (
                                                    <span className="rounded-xl bg-[var(--background-primary)] px-2.5 py-1.5 text-sm font-semibold">
                                                        {durationMin}{" " + dc("min")}</span>
                                                )}
                                                {distanceKm != null && (
                                                    <span className="rounded-xl bg-[var(--background-primary)] px-2.5 py-1.5 text-sm font-semibold">
                                                        {Math.round(distanceKm * 10) / 10}{" " + dc("km")}</span>
                                                )}
                                            </div>
                                        )}

                                        <div className="flex items-center justify-between w-full">
                                            <h3 className={`${META} text-[var(--text-muted)]`}>{tr("Base fare")}</h3>
                                            <h3 className={META}>{formatPaymentAmount(completedBaseFare)}</h3>
                                        </div>
                                        {safeRoute && (
                                            <div className="flex items-center justify-between w-full">
                                                <h3 className={`${META} text-[var(--text-muted)]`}>{tr("Safer route")}</h3>
                                                <h3 className={META}>₹{SAFE_ROUTE_SURCHARGE}</h3>
                                            </div>
                                        )}
                                        {completedReceipt.adjustments.map(({ label, amount }) => (
                                            <div key={label} className="flex items-center justify-between w-full">
                                                <h3 className={`${META} text-[var(--text-muted)]`}>{tr(label)}</h3>
                                                <h3 className={META}>{formatPaymentAmount(amount)}</h3>
                                            </div>
                                        ))}
                                        <div className="w-full h-px bg-[var(--ink)]/10 my-1" />
                                        <div className="flex items-center justify-between w-full">
                                            <h3 className="text-xl font-semibold">{tr("Total due")}</h3>
                                            <h3 className="text-xl font-semibold">{formatPaymentAmount(completedReceipt.totalDue)}</h3>
                                        </div>

                                        {driverRow && (
                                            <div className="rounded-xl bg-[var(--background)] p-3">
                                                {driverRow}
                                            </div>
                                        )}
                                        <div className="w-full">
                                            <Button
                                                onClick={() => setDetialsVisibility(true)}
                                                prop={{ size: "action", variant: "input", width: "100%", bg: "var(--background)", border: false, rounded: "12px" }}
                                                className="w-full my-0!"
                                            >
                                                <span className="text-base font-medium text-[var(--text)]">{tr("Ride details")}</span>
                                            </Button>
                                        </div>
                                    </div>

                                    <div className="flex sm:hidden w-full flex-col gap-2">{completedActions}</div>
                                </div>
                                </div>
                            </div>
                        </BackgroundPanel>

                        : <BackgroundPanel
                            sheet={mapVisible}
                            fillAvailable
                            duration={420}
                            // The OTP row appears at en_route and the headline
                            // grows a line with it, so the sheet's own height moves
                            // with the status.
                            contentKey={`${status}-${bookingLoading}`}
                            className={"py-6 max-sm:pb-0 sm:overflow-hidden justify-center items-center flex flex-col sm:flex-row sm:justify-center lg:justify-between text-left sm:px-[9%] md:px-[5%] xl:px-[13%]"}
                        >
                            {/* Live ride: route + the driver's current position */}
                            {!isMobile && mapVisible && (
                                <GoogleMap center={pickupPoint} zoom={12} onMapReady={setMapApi} className={MAP_CLASSES} />
                            )}
                            {/* Floats over the map, a fixed gap above the sheet's
                                top edge. Anchored to the panel, not the content
                                column — the column is vertically centred on
                                mobile, so its top moves with the content. */}
                            {backArrow}
                            <Button
                                onClick={() => setShareSheetOpen(true)}
                                prop={{ size: "pill", variant: "input", bg: "var(--ride-background)", rounded: "999px", disabled: shareBusy || !canShareTrip }}
                                className='absolute z-20 -top-12 right-4 px-3 sm:hidden block shadow-[0_4px_20px_2px_rgba(0,0,0,0.5)]'
                            >
                                <div className="flex gap-1.5 items-center justify-center">
                                    <Icon path={mdiShareVariant} size={0.7} />
                                    {/* The pill carries its own result — "Link
                                        copied" where there is no OS share sheet.
                                        whitespace-nowrap so the wider label grows
                                        the pill instead of wrapping inside it. */}
                                    <h4 className="text-sm whitespace-nowrap">{shareNote || dc("Share")}</h4>
                                </div>
                            </Button>
                            {/* Bounds the column to the sheet's height on phones so
                                the scroll region inside it has something to be
                                flex-1 of; sm:contents removes it from layout from
                                sm up, leaving the desktop side panel untouched. */}
                            <div className="w-full flex-1 min-h-0 flex flex-col items-center sm:contents">
                            <div className={`relative z-10 sm:order-1 flex flex-col justify-end sm:justify-center items-center sm:items-start w-full sm:w-auto flex-1 min-h-0 sm:flex-initial sm:h-auto ${STACK}`}>
                                <div className={`flex flex-col justify-center items-start ${PAIR} ${COL}`}>
                                    {/* The headline reads off status and the driver's
                                        ETA, so it is the one block here that can't be
                                        drawn from the store alone. Two bars for TITLE's
                                        two lines, one for SUBTITLE. */}
                                    {bookingLoading ? (
                                        <>
                                            <Skeleton className="h-[30px] sm:h-[48px] w-[75%]" />
                                            <Skeleton className="h-[30px] sm:h-[48px] w-[45%]" />
                                            <Skeleton className="mt-2 h-[22px] sm:h-[30px] w-[65%]" />
                                        </>
                                    ) : (
                                        <>
                                            <h2 className={`text-left w-full min-w-0 [overflow-wrap:anywhere] ${TITLE}`}>{liveHeadline.title}</h2>
                                            <h3 className={`text-left w-full min-w-0 ${SUBTITLE}`}>{liveHeadline.detail}</h3>
                                        </>
                                    )}
                                    <Button
                                        onClick={() => setShareSheetOpen(true)}
                                        prop={{ size: "pill", variant: "input", bg: "var(--ride-background)", rounded: "999px", disabled: shareBusy || !canShareTrip }}
                                        className="mt-2 px-3 hidden sm:block"
                                    >
                                        <div className="flex gap-1.5 items-center justify-center">
                                            <Icon path={mdiShareVariant} className="text-[var(--text-muted)]" size={0.6} />
                                            <p className="text-sm whitespace-nowrap">{shareNote || dc("Share")}</p>
                                        </div>
                                    </Button>
                                </div>

                                {/* The scroll region, phones only: everything under
                                    the headline. The headline stays put — it is the
                                    ETA, the one thing worth reading at a glance, and
                                    the whole of the collapsed sheet. sm:contents
                                    drops this on desktop, which doesn't scroll.

                                    max-sm:pb-6 on the child, not here: padding on a
                                    scroll box shortens the scroll instead of padding
                                    it, which clipped the call buttons. */}
                                <div
                                    data-sheet-scroll
                                    className="w-full min-h-0 flex-1 flex flex-col items-center overscroll-contain sm:contents"
                                >
                                <div className={`flex flex-col justify-center items-start gap-6 max-sm:pb-6 ${COL}`}>
                                    {/* OTP leads throughout the assigned ride: it is
                                        the thing the rider has to act on, and it
                                        reads out before the plate is checked.

                                        No card around the pair — the digits carry
                                        their own boxes, one each, which is how a
                                        code meant to be read aloud a character at a
                                        time wants to be set. The label sits bare on
                                        the sheet beside them. */}
                                    {showBookingOtp && (
                                        <OtpDisplay code={bookingCode} loading={!bookingCode} />
                                    )}

                                    {/* Driver identity and the destination/details
                                        row are one compact ride-information group. */}
                                    <div className="flex w-full flex-col gap-3">
                                    {/* This branch is the fallthrough for every
                                        status the two above don't claim, which
                                        includes the driverless ones — pending, and
                                        a search that ended in no_driver. Showing
                                        the card there put a driver who does not
                                        exist, with a plate to match a car against,
                                        in front of a rider who has nobody coming. */}
                                        {(bookingLoading || driver) && driverCard}

                                        {/* where you're going sits straight on the sheet */}
                                        {dropSummary}
                                    </div>

                                    {(tollNotice || driver) && (
                                        <div className="w-full flex flex-col gap-2">
                                            {tollNotice}
                                            {driver && extraFareNotice}
                                        </div>
                                    )}

                                    <div className="flex justify-between w-full gap-2 items-center">
                                        <Button
                                            onClick={() => openSupportWhatsApp("Hi, I need help with my ride.")}
                                            prop={{ size: "action", variant: "input", width: "100%", bg: "var(--background-muted)", border: false }}
                                            className="flex-1"
                                        >
                                            <span className="flex items-center justify-center gap-2 text-base">
                                                <BrandIcon name="whatsapp" aria-hidden={false} role="img" aria-label="WhatsApp" className="w-6 h-6" />{dc("Message")}</span>
                                        </Button>
                                        <Button
                                            onClick={callDriver}
                                            className="flex-1"
                                            prop={{ size: "action", variant: "", width: "100%", disabled: !driver?.phone, innerClassName: "flex gap-2 items-center justify-center text-base" }}
                                        >
                                            <Icon path={mdiPhone} size={0.8} />{dc("Call driver")}</Button>
                                    </div>
                                </div>
                                </div>

                            </div>
                            </div>
                        </BackgroundPanel>
            }
            {/* ride details */}
            <BackgroundPanel show={detialsVisibility === true} className={`z-3 sm:z-2 py-6 sm:overflow-hidden text-left flex flex-col sm:flex-row justify-center items-center sm:justify-center lg:justify-between sm:px-[9%] md:px-[5%] xl:px-[13%]`}>
                {!isMobile && detialsVisibility && pickupPoint && dropPoint && (
                    <GoogleMap center={pickupPoint} zoom={12} onMapReady={setMapApi} className={`${MAP_CLASSES} max-lg:hidden`} />
                )}
                <RideDetails prop={{bookingId, setLoading, setError, setDetialsVisibility }} />
            </BackgroundPanel>
            {shareSheetMounted && (
                <>
                    <div
                        onClick={() => setShareSheetOpen(false)}
                        className={`control-dialog-backdrop absolute inset-0 z-40 ${shareSheetClosing ? "animate-panel-fade-out" : "animate-backdrop"} motion-reduce:animate-none`}
                    />
                    <BackgroundPanel
                        sheet
                        dismissible
                        onDismiss={() => setShareSheetOpen(false)}
                        dialog
                        show={shareSheetOpen}
                        duration={420}
                        contentKey={`${!!driver}-${shareBusy}`}
                        className="booking-dialog-inset z-50 sm:!h-auto sm:!rounded-t-4xl flex flex-col gap-4 px-[7vw] sm:px-8 pt-6 pb-[calc(1.5rem+env(safe-area-inset-bottom))] sm:pb-8 text-left"
                    >
                        <IconButton type="button" onClick={() => setShareSheetOpen(false)} aria-label={dc("Close share options")} compact className="absolute z-20 -top-12 right-4 my-1 flex sm:hidden"><Icon path={mdiClose} size={0.8} aria-hidden="true" /></IconButton>
                        <div data-sheet-scroll className="min-h-0 flex-1 flex flex-col gap-4">
                            <div className="flex items-start justify-between gap-4">
                                <div className="flex min-w-0 flex-1 flex-col gap-0.5">
                                    <h3 className="w-full min-w-0 [overflow-wrap:anywhere] text-xl font-medium leading-tight text-[var(--text)]">{tr("Share ride")}</h3>
                                </div>
                                <IconButton type="button" onClick={() => setShareSheetOpen(false)} aria-label={dc("Close share options")} className="hidden sm:flex shrink-0"><Icon path={mdiClose} size={0.9} aria-hidden="true" /></IconButton>
                            </div>
                            <div className="flex flex-col divide-y divide-[var(--ink)]/10">
                                <button
                                    type="button"
                                    onClick={shareDriverDetails}
                                    disabled={shareBusy || !driver}
                                    className="group flex w-full items-center gap-4 control-inset-button py-3.5 text-left outline-none transition-opacity duration-300 cursor-pointer active:opacity-80 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--ink)]/70 disabled:cursor-not-allowed disabled:opacity-45"
                                >
                                    <Icon path={mdiAccountOutline} size={1} className="shrink-0 text-[var(--text-muted)]" aria-hidden="true" />
                                    <span className="flex flex-col">
                                        <span className="text-base sm:text-lg font-medium text-[var(--text)]">{tr("Share driver details")}</span>
                                        <span className="text-sm text-[var(--text-muted)]">{tr("Name, phone number and vehicle details")}</span>
                                    </span>
                                </button>
                                <button
                                    type="button"
                                    onClick={shareTrip}
                                    disabled={shareBusy || !canShareTrip}
                                    className="group flex w-full items-center gap-4 control-inset-button py-3.5 text-left outline-none transition-opacity duration-300 cursor-pointer active:opacity-80 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--ink)]/70 disabled:cursor-not-allowed disabled:opacity-45"
                                >
                                    <Icon path={mdiMapMarkerRadius} size={1} className="shrink-0 text-[var(--text-muted)]" aria-hidden="true" />
                                    <span className="flex flex-col">
                                        <span className="text-base sm:text-lg font-medium text-[var(--text)]">{tr("Share live location")}</span>
                                        <span className="text-sm text-[var(--text-muted)]">{tr("Send a link to follow this ride")}</span>
                                    </span>
                                </button>
                            </div>
                        </div>
                    </BackgroundPanel>
                </>
            )}
        </div>
    )
}

export default TrackingPage
