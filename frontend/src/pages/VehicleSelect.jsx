import IconButton from "../components/ui/IconButton";
import { useTranslation as useCopyLanguage } from "react-i18next";
import { websiteCopy as dc } from "../i18nCopy";
import Button from "../components/ui/Button";
import GoogleMap, { MAP_LAND_COLOR } from "../components/ui/GoogleMap";
import { MAP_CLASSES, CenterPin, showRouteView, clearRouteView, setNearbyVehiclePositions, clearNearbyVehicleMarkers } from "../components/ui/mapOverlays";
import { useIsMobile } from "../hooks/useIsMobile";
import { INITIAL_SHEET_SNAP } from "../hooks/useBottomSheet";
import { useData } from "../hooks/useData";
import { useApi } from "../hooks/useApi";
import { useState, useEffect, useRef } from "react";
import { createRequestSequence } from "../lib/requestSequence";
import { scheduledBookingNeedsTime } from "../lib/bookingTiming";
import { useLocation } from "react-router-dom";
import ErrorMark from "../components/illustrations/ErrorMark";
import { useViewNavigate } from "../hooks/useViewNavigate";
import PriceIllustration from "../components/illustrations/RadarScanIllustration";
import SafetyIllustration from "../components/illustrations/DriverEnRouteIllustration";
import WhatsAppIllustration from "../components/illustrations/WhatsAppIllustration";
import Icon from '@/components/icons/Icon.jsx';
import { mdiKeyboardBackspace, mdiAccount } from '@mdi/js';
import ErrorPanel from "../components/ui/ErrorPanel";
import BackgroundPanel from "../components/ui/BackgroundPanel";
import NoticePill from "../components/ui/NoticePill";
import { openSupportWhatsApp } from "../constants/support";
import RideDetails from "../components/RideDetails";
import { RideOptionsTrigger, RideOptionsPopover, RideOptionsSheet } from "../components/RideOptions";
import { CARRIER_CHARGE, SAFE_ROUTE_SURCHARGE, isDistancePriced } from "../constants/fares";
import Skeleton from "../components/ui/Skeleton";
import EmptyState from "../components/ui/EmptyState";
import FailureState from "../components/ui/FailureState";
import { VEHICLE_CATEGORIES, VEHICLE_CLASS_NAMES, labelOf, seatsOf, imageOf } from "../constants/vehicles";
import { openRazorpayCheckout } from "../services/razorpayCheckout";
import { useWebsiteCopy } from "../hooks/useWebsiteCopy";
import CustomerPaymentPanel from "../components/CustomerPaymentPanel";
import {
    PAYMENT_PHASE,
    paymentIsBusy,
    paymentIsSatisfied,
    paymentPhaseForError,
} from "../lib/paymentUi";


// Every price on this screen comes from /api/fare/estimate, which resolves each
// seat type through zones -> the fixed fare table -> the per-km formula. There is
// deliberately no local fallback table: a placeholder here would silently charge
// the wrong fare for any destination the rate card actually prices.
const NO_PRICE = "₹—";
// Keep the visual runway aligned with the server's five-minute assignment
// deadline. The previous one-minute bar reached 100% while searching continued.
const SEARCH_DURATION = 5 * 60_000;
// "See prices" already obtains this estimate for the outstation decision. Reuse
// it only for the immediate matching navigation; old history state must never
// become a stale fare quote after a later reload.
const ESTIMATE_PREFETCH_MAX_AGE_MS = 60_000;

// CSS owns every frame. Deriving width from Date.now() in VehicleSelect made
// the bar move only when unrelated state re-rendered the page. Freeze the
// starting point per mount, then let a transform run continuously on the
// compositor. Returning from Ride details resumes from elapsed wall time.
const SearchingProgressBar = ({ startedAt }) => {
    useCopyLanguage();
    const [{ progress, remaining }] = useState(() => {
        const elapsed = startedAt ? Math.min(Date.now() - startedAt, SEARCH_DURATION) : 0;
        return {
            progress: elapsed / SEARCH_DURATION,
            remaining: Math.max(0, SEARCH_DURATION - elapsed),
        };
    });

    return (
        <div className="relative w-full rounded-full h-[6px] overflow-hidden bg-gray-500">
            <div
                className="absolute inset-0 bg-primary origin-left animate-searching-bar"
                style={{
                    "--search-progress-start": progress,
                    "--search-progress-duration": `${remaining}ms`,
                }}
            />
        </div>
    );
};

// Dev-only stand-in for the estimate's `safeRoute` block (/dev/vehicle?safe=1).
// Whether the option exists at all is the SERVER's verdict — Google's
// alternatives decided it — so unlike every other preview state this one cannot
// be reached by seeding the store. The preview has to answer the question
// itself. The fee is the real constant so the copy can't quote a price the
// backend wouldn't charge.
const DEV_SAFE_ROUTE = {
    available: true,
    applied: false,
    fee: SAFE_ROUTE_SURCHARGE,
    waypoint: null,
};

// A driver exists from here on — the searching panel's exit condition.
const LIVE_STATUSES = ["assigned", "en_route", "reached", "started"];

// On phones the Book button is pinned below the sheet rather than nested in the
// form, so it submits by id instead of by DOM position.
const BOOK_FORM_ID = "vehicle-book-form";

// The Book bar tracks the sheet's stop and has to start out agreeing with the
// shared full-content entry position.
const SHEET_INITIAL_SNAP = INITIAL_SHEET_SNAP;

// Dev fallbacks (seed anchors) for hand-typed addresses with no Places coords.
const PICKUP_FALLBACK = { lat: 28.6315, lng: 77.2167 };
const DROP_FALLBACK = { lat: 28.4951, lng: 77.0890 };

// ---- Shared layout + type scale -------------------------------------------
// The desktop content column is 377px — OnBoarding's effective control width
// (290px base × its 1.3 scale) — reached with a real width instead of a
// transform, so spacing and type sizes stay honest at both breakpoints.
const COL = "w-[min(86vw,100%)] sm:w-[377px]";
const TITLE = "font-bold text-3xl sm:text-5xl leading-tight";
const SUBTITLE = "text-lg sm:text-2xl font-normal leading-snug text-[var(--text-muted)]";
// Vertical rhythm: 8px inside a pair, 12–16px within a group, 32/48 between.
const STACK = "gap-6 sm:gap-8";
const GROUP = "gap-2 sm:gap-3";
const PAIR = "gap-0.5 sm:gap-1";

// The three searching illustrations are a fixed 290×200 canvas whose internals
// are positioned in px, so they can't reflow. Centre the canvas in a full-width
// stage and let wider phones use the last few percent of available card space.
const Illustration = ({ children }) => (
    <div className="flex h-[200px] w-full justify-center min-[380px]:h-[208px] sm:h-[220px] sm:w-[319px]">
        <div className="w-[290px] shrink-0 origin-top scale-100 min-[380px]:scale-[1.04] sm:scale-110">{children}</div>
    </div>
);

const VehicleSelect = ({ previewCoupons } = {}) => {
    const couponPreview = import.meta.env.DEV ? previewCoupons : null;
    useCopyLanguage();
    const tr = useWebsiteCopy();
    const phone = useData(state => state.phone)
    const scheduledTime = useData(state => state.scheduledTime)
    const timing = useData(state => state.timing);
    const dropLocation = useData(state => state.dropLocation)
    const setDrop = useData(state => state.setDrop)
    const pickupLocation = useData(state => state.pickupLocation)
    const setPickup = useData(state => state.setPickup)
    const pickupCoords = useData(state => state.pickupCoords)
    const setPickupCoords = useData(state => state.setPickupCoords)
    const dropCoords = useData(state => state.dropCoords)
    const setDropCoords = useData(state => state.setDropCoords)
    const distanceKm = useData(state => state.distanceKm);
    const setDistanceKm = useData(state => state.setDistanceKm);
    const durationMin = useData(state => state.durationMin);
    const setDurationMin = useData(state => state.setDurationMin);
    const routePolyline = useData(state => state.routePolyline);
    const setRoutePolyline = useData(state => state.setRoutePolyline);
    const fareSource = useData(state => state.fareSource);
    const setFareSource = useData(state => state.setFareSource);
    const setFare = useData(state => state.setFare);
    const vehicleClass = useData(state => state.vehicleClass);
    const setVehicleClass = useData(state => state.setVehicleClass);
    const sharing = useData(state => state.sharing);
    const setSharing = useData(state => state.setSharing);
    const safeRoute = useData(state => state.safeRoute);
    const setSafeRoute = useData(state => state.setSafeRoute);
    const needsCarrier = useData(state => state.needsCarrier);
    const setNeedsCarrier = useData(state => state.setNeedsCarrier);
    const setFareToll = useData(state => state.setFareToll);
    const setFareCarrier = useData(state => state.setFareCarrier);
    const setFareAirport = useData(state => state.setFareAirport);
    const bookingId = useData(state => state.bookingId);
    const setBookingId = useData(state => state.setBookingId);
    const bookingCode = useData(state => state.bookingCode);
    const setBookingCode = useData(state => state.setBookingCode);
    const status = useData(state => state.status);
    const setStatus = useData(state => state.setStatus);
    const activeBooking = useData(state => state.activeBooking);
    const setActiveBooking = useData(state => state.setActiveBooking);
    const location = useLocation();
    const initialEstimateRef = useRef((() => {
        if (couponPreview) return couponPreview.estimate(null);
        const prefetch = location.state?.fareEstimate;
        const matchesRoute = prefetch?.pickupLocation === pickupLocation
            && prefetch?.dropLocation === dropLocation
            && prefetch?.pickupCoords?.lat === pickupCoords?.lat
            && prefetch?.pickupCoords?.lng === pickupCoords?.lng
            && prefetch?.dropCoords?.lat === dropCoords?.lat
            && prefetch?.dropCoords?.lng === dropCoords?.lng;
        const ageMs = Date.now() - prefetch?.createdAt;
        const isFresh = Number.isFinite(ageMs)
            && ageMs >= 0
            && ageMs <= ESTIMATE_PREFETCH_MAX_AGE_MS;
        return matchesRoute && isFresh && prefetch?.data?.fares && prefetch?.data?.quote
            ? prefetch.data
            : null;
    })());
    const [error, setError] = useState(null);
    const [loading, setLoading] = useState(false);
    const searchStartedAt = useData(state => state.searchStartedAt);
    const setSearchStartedAt = useData(state => state.setSearchStartedAt);
    // { hatchback:{solo,sharing,source}, sedan:{...}, ... } from /api/fare/estimate.
    // Route-scoped and transient, so it stays local rather than going in the
    // store; the booked fare is what gets persisted.
    const [serverFares, setServerFares] = useState(() => initialEstimateRef.current?.fares ?? null);
    // The signed form of those same fares. The server prices the booking from
    // this and ignores any amount we send, so it travels with serverFares
    // everywhere — a card shown from one estimate and booked against another
    // would be rejected as a stale price.
    const [fareQuote, setFareQuote] = useState(() => initialEstimateRef.current?.quote ?? null);
    const fareRequests = useRef(createRequestSequence());
    useEffect(() => () => fareRequests.current.invalidate(), []);
    // serverFares === null covers three different situations — estimate in
    // flight, estimate failed, and route not priceable — and only the first
    // should show skeletons. Seeded from the same guard fetchEstimate uses, so
    // the cards don't paint a "₹—" frame before the mount fetch starts.
    const [pricing, setPricing] = useState(() => (
        !initialEstimateRef.current && Boolean(pickupLocation?.trim() && dropLocation?.trim())
    ));
    // The estimate's own failure, kept separate from `error` (the ErrorPanel):
    // this one has to persist on the panel with a retry, where ErrorPanel's only
    // action is "Okay", which dismissed straight back onto unpriced cards.
    const [estimateError, setEstimateError] = useState(null);
    const [scheduledCheckout, setScheduledCheckout] = useState(null);
    const [scheduledFinancials, setScheduledFinancials] = useState(null);
    const [offers, setOffers] = useState(() => couponPreview?.offers ?? null);
    const [selectedCouponId, setSelectedCouponId] = useState(null);

    // Dev-only: /dev/vehicle?step=|?panel=|?safe= force internal states for previews.
    const devParams = import.meta.env.DEV ? new URLSearchParams(window.location.search) : null;
    const isDevPreview = import.meta.env.DEV && window.location.pathname.startsWith('/dev/');
    const [bookingReference, setBookingReference] = useState(activeBooking?.reference ?? null);
    const [paymentPhase, setPaymentPhase] = useState(() => {
        const preview = devParams?.get("payment");
        return Object.values(PAYMENT_PHASE).includes(preview) ? preview : PAYMENT_PHASE.IDLE;
    });
    // ?safe=1 pins the verdict on for the life of the preview, so the toggle and
    // the three-column pinned bar can be seen without a backend and without a
    // destination whose default route happens to cross a shady zone. It has to
    // survive the estimate failing, which in a preview it always does — hence
    // every setSafeRouteInfo below falls back to this rather than to null.
    // devParams is null in prod, so this is null there and nothing changes.
    const devSafeRoute = devParams?.get("safe") === "1" ? DEV_SAFE_ROUTE : null;

    // The server's verdict on whether THIS trip has a safer route at all:
    // { available, applied, fee, waypoint }, or null before
    // the first estimate lands. Google's alternatives decide it, so it changes
    // with the route rather than with anything the rider set.
    const [safeRouteInfo, setSafeRouteInfo] = useState(
        devSafeRoute ?? initialEstimateRef.current?.safeRoute ?? null
    );
    const restoredScheduledTime = scheduledTime ?? activeBooking?.scheduledAt ?? null;
    const needsScheduledTime = scheduledBookingNeedsTime(timing, scheduledTime, Boolean(activeBooking?.id));
    const [panelState, setPanelState] = useState(
        devParams?.get("panel") ?? (bookingId && restoredScheduledTime
            ? status === "confirmed" ? "confirmed" : status === "payment_pending" ? "payment" : ""
            : "")
    );  // "confirm" | "error"
    const [step, setStep] = useState(() => {
        const devStep = devParams?.get("step");
        if (devStep === "searching" || devStep === "confirmLocation") return devStep;
        // Assignment continues on the server across a reload. If this tab owns
        // one, reopen its searching panel and let the poll below resume it.
        return bookingId && searchStartedAt ? "searching" : "vehicleType";
    }); // "vehicleType" | "confirmLocation" | "searching"
    // Which endpoint the confirm-location screen is adjusting, and whether
    // confirming should create the booking (Book ride path) or just return
    // to vehicle select (marker-click adjust path).
    const [confirmTarget, setConfirmTarget] = useState("pickup"); // "pickup" | "drop"
    const [bookAfterConfirm, setBookAfterConfirm] = useState(false);
    const [detialsVisibility, setDetialsVisibility] = useState(false)
    // The three fare-changing settings, now behind one line above the CTA
    // rather than laid out permanently across it — see RideOptions.
    // Dev-only: ?options=1 opens it on mount. The panel is a click away in the
    // app, and a screenshot can't click. null in prod, so this is false there.
    const [optionsOpen, setOptionsOpen] = useState(devParams?.get("options") === "1");
    // Anchors the desktop popover: it opens out of this control, and a click on
    // it must not count as a click outside the panel.
    const optionsTriggerRef = useRef(null);
    const [msgIndex, setMsgIndex] = useState(0);
    const [illusIndex, setIllusIndex] = useState(0);
    const navigate = useViewNavigate();
    useEffect(() => {
        if (!isDevPreview && needsScheduledTime) navigate('/book', { replace: true, state: { stage: 'timing' } });
    }, [isDevPreview, needsScheduledTime, navigate]);
    const api = useApi();
    const isMobile = useIsMobile();
    // The raw Map instance of the mobile page-background map, for reframing on
    // step changes (desktop mounts a fresh <GoogleMap> per panel instead).
    const [mapApi, setMapApi] = useState(null);
    const [nearbyVehicles, setNearbyVehicles] = useState([]);
    const [nearbyFramePoints, setNearbyFramePoints] = useState([]);
    const [nearbyEta, setNearbyEta] = useState(null);

    useEffect(() => {
        if (couponPreview) return;
        api.getOffers().then((data) => setOffers(data)).catch(() => setOffers(null));
    }, []);

    // A scheduled payment survives the page that opened Checkout. Reconcile this
    // sheet from the backend on refresh/re-entry, and keep watching while a
    // capture is still pending so a webhook can finish what the browser could not.
    useEffect(() => {
        if (!bookingId || !restoredScheduledTime || !["payment", "confirmed"].includes(panelState)) return;
        let cancelled = false;
        let timer = null;

        async function refreshPayment() {
            let latest;
            try { latest = await api.getBookingStatus(bookingId); }
            catch { latest = null; }
            if (cancelled) return;
            if (latest && !latest.error) {
                setScheduledFinancials(latest.financials ?? null);
                setBookingReference(latest.reference ?? null);
                if (latest.status) setStatus(latest.status);
                const paid = paymentIsSatisfied("advance", latest.financials);
                setPanelState(paid || latest.status === "confirmed" ? "confirmed" : "payment");
                if (paid) return;
            }
            timer = setTimeout(refreshPayment, 5000);
        }

        refreshPayment();
        return () => { cancelled = true; clearTimeout(timer); };
    }, [bookingId, restoredScheduledTime, panelState]);

    // Payment previews use the same component and real layout as production,
    // while staying entirely inside the dev-only route.
    useEffect(() => {
        if (!devParams || !restoredScheduledTime || !["payment", "confirmed"].includes(devParams.get("panel"))) return;
        const paid = devParams.get("payment") === "success";
        setBookingReference("RCS-DEV-4829");
        setScheduledFinancials({
            fare: 20000,
            coupon: 1000,
            finalFare: 19000,
            advance: 2900,
            advancePaid: paid ? 2900 : 0,
            remaining: 16100,
            finalPaid: 0,
            advanceDisposition: paid ? "paid" : "awaiting_payment",
        });
        if (paid) setPanelState("confirmed");
    }, []);

    const searchMessages = [
        "Finding drivers near you...",
        "Notifying nearby drivers...",
        "Connecting you with a driver...",
        "Checking driver availability...",
        "Looking a little further...",
        "Reaching out to more drivers...",
        "Almost there...",
        "Hang tight...",
    ].map(tr);

    // Route metrics (distance/time/polyline) for display + booking payload,
    // preferring pin-adjusted coords over the typed addresses. Vehicle type
    // only affects the fare, so any valid type works. Returns the fresh data
    // so callers that can't wait for a re-render (confirmBooking) can use it.
    async function fetchEstimate(couponId = selectedCouponId) {
        if (!pickupLocation?.trim() || !dropLocation?.trim()) return null;
        const current = fareRequests.current.begin();
        setPricing(true);
        setEstimateError(null);
        // finally, not a clear on each exit: the error path returns early and
        // estimateFare can throw, and either leaving `pricing` stuck true would
        // strand the cards on skeletons forever.
        try {
            const data = couponPreview
                ? couponPreview.estimate(couponId)
                : await api.estimateFare(pickupLocation, dropLocation, vehicleClass ?? "hatchback", pickupCoords, dropCoords, safeRoute, needsCarrier, couponId);
            if (!current()) return null;
            if (data?.error) {
                // These prices are what the booking is created with, so a failed
                // estimate has to surface — say so and leave the cards unpriced.
                setServerFares(null);
                setFareQuote(null);
                setSafeRouteInfo(devSafeRoute);
                setEstimateError(data.error);
                return null;
            }
            setServerFares(data.fares ?? null);
            setFareQuote(data.quote ?? null);
            setDistanceKm(data.distanceKm ?? null);
            setDurationMin(data.durationMin ?? null);
            setRoutePolyline(data.polyline ?? null);
            // ?safe= wins over the server's answer, same as ?fare= below: the
            // preview is forcing an offer this route wouldn't produce.
            const safeRouteVerdict = devSafeRoute ?? data.safeRoute ?? null;
            setSafeRouteInfo(safeRouteVerdict);
            // The store carries the last trip's answer, and this trip may have
            // no safer route to carry it to. Left alone, `safeRoute: true` went
            // on being sent with the estimate and into createBooking for a
            // destination the server never offered one on. Cleared here, where
            // the verdict is: the fare just returned already priced the trip
            // without a surcharge, so nothing needs re-pricing — which is why
            // the ref moves with it, or the effect below would fire a second
            // estimate for a decision the server has already made.
            if (!safeRouteVerdict?.available && safeRoute) {
                setSafeRoute(false);
                rideOptionsRef.current = { ...rideOptionsRef.current, safeRoute: false };
            }
            // ?fare= wins over the server's answer — previews force a pricing
            // source the real route wouldn't produce. null in prod.
            setFareSource(devParams?.get("fare") ?? data.fareSource ?? null);
            return data;
        } catch (err) {
            if (!current()) return null;
            // request() only converts HTTP errors into { error } — a network
            // failure rejects, and both call sites used to let it escape
            // unhandled, leaving the cards on "₹—" with nothing said.
            console.error(err);
            setServerFares(null);
            setFareQuote(null);
            setSafeRouteInfo(devSafeRoute);
            setEstimateError(dc("Couldn't reach the server to price this route."));
            return null;
        } finally {
            if (current()) setPricing(false);
        }
    }

    useEffect(() => {
        // A restored search already owns a created booking. Repricing cannot
        // change it and would wipe the route metrics used by Ride details.
        if (bookingId && (searchStartedAt || restoredScheduledTime)) return;
        const initialEstimate = initialEstimateRef.current;
        if (initialEstimate) {
            setDistanceKm(initialEstimate.distanceKm ?? null);
            setDurationMin(initialEstimate.durationMin ?? null);
            setRoutePolyline(initialEstimate.polyline ?? null);
            setFareSource(devParams?.get("fare") ?? initialEstimate.fareSource ?? null);
            setFareToll(initialEstimate.toll ?? 0);
            setFareCarrier(initialEstimate.carrier ?? 0);
            setFareAirport(initialEstimate.airport ?? 0);
            return;
        }
        // wipe the previous route's metrics first — the map draws from the
        // store immediately, and a stale polyline would show the old booking's
        // path until the new estimate lands
        setDistanceKm(null);
        setDurationMin(null);
        setRoutePolyline(null);
        setServerFares(null);
        setFareQuote(null);
        // Whether a safer route exists is a property of the route, so it goes
        // with the metrics — otherwise the toggle lingers from the last trip.
        // ?safe= survives the wipe for the same reason ?fare= does.
        setSafeRouteInfo(devSafeRoute);
        // the add-ons are part of the previous booking's total, so they go with
        // its metrics — otherwise ride details would itemise a toll this trip
        // never crosses
        setFareToll(0);
        setFareCarrier(0);
        setFareAirport(0);
        // ?fare= survives the wipe so previews can force a pricing source
        // without the backend; null in prod, where devParams is null.
        setFareSource(devParams?.get("fare") ?? null);
        fetchEstimate();
    }, []);

    // The safer route runs through a forced waypoint, so the road path, distance
    // and duration all change with it — the map would otherwise keep drawing the
    // shortcut. The carrier moves only the price, but that price is the server's
    // to decide (it is waived on the expensive routes), so it needs the same
    // round trip. Compares values rather than using a one-shot flag, so
    // StrictMode's throwaway run can't consume it (same pattern as OnBoarding's
    // address hook).
    const rideOptionsRef = useRef({ safeRoute, needsCarrier });
    useEffect(() => {
        const prev = rideOptionsRef.current;
        if (prev.safeRoute === safeRoute && prev.needsCarrier === needsCarrier) return;
        rideOptionsRef.current = { safeRoute, needsCarrier };
        fetchEstimate();
    }, [safeRoute, needsCarrier]);

    useEffect(() => {
        if (step !== "searching") return;
        const t = setInterval(() => setIllusIndex(i => (i + 1) % 3), 5000);
        return () => clearInterval(t);
    }, [step]);

    useEffect(() => {
        if (step !== "searching") return;

        const durations = [30000, 30000, 30000, 30000, 30000, 30000, 210000, 210000];

        const updateMessage = () => {
            if (!searchStartedAt) return;

            const elapsed = Date.now() - searchStartedAt;

            let accumulated = 0;
            let index = 0;

            for (let i = 0; i < durations.length - 1; i++) {
                accumulated += durations[i];

                if (elapsed < accumulated) {
                    index = i;
                    break;
                }

                index = i + 1;
            }

            setMsgIndex(index);
        };

        updateMessage();

        const timer = setInterval(updateMessage, 1000);

        return () => clearInterval(timer);
    }, [step, searchStartedAt]);

    // Driver assignment runs detached on the server, so this panel is driven by
    // polling: a driver landing moves us to tracking, an exhausted search to the
    // no-drivers panel. Same self-scheduling shape as TrackingPage — the next
    // tick is set from the response, so a slow request can't stack polls.
    useEffect(() => {
        if (step !== "searching" || !bookingId) return;
        let cancelled = false;
        let timer = null;

        async function poll() {
            const data = await api.getBookingStatus(bookingId);
            if (cancelled) return;
            if (!data?.error && data.status) {
                setStatus(data.status);
                if (data.status === "no_driver") {
                    // the ride never happened — drop the optimistic trip card so
                    // OnBoarding doesn't offer a dead booking
                    setActiveBooking(null);
                    setSearchStartedAt(null);
                    setBookingId(null);
                    setPanelState("noDriver");
                    return;
                }
                if (LIVE_STATUSES.includes(data.status)) {
                    // freshStatus: the store status was set a line ago from this same
                    // response, so TrackingPage can render it without a skeleton.
                    setSearchStartedAt(null);
                    navigate(`/booking/${bookingId}`, { state: { freshStatus: true } });
                    return;
                }
            }
            timer = setTimeout(poll, 5000);
        }

        // the create response is fresh, so wait a tick before the first check
        timer = setTimeout(poll, 5000);
        return () => { cancelled = true; clearTimeout(timer); };
    }, [step, bookingId]);


    const pickupPoint = pickupCoords ?? PICKUP_FALLBACK;
    const dropPoint = dropCoords ?? DROP_FALLBACK;

    // Declared up here, not with the other pricing flags below, because the map
    // overlay effect reads it — a const declared after that useEffect would be
    // in its TDZ when the dep array is evaluated during render.
    const hasRoute = Boolean(pickupLocation?.trim() && dropLocation?.trim());

    // Old persisted sessions may still carry the pre-default `null`. Repair
    // those once without overriding a class the rider deliberately selected.
    useEffect(() => {
        if (!vehicleClass) setVehicleClass("hatchback");
    }, [vehicleClass, setVehicleClass]);

    // Only immediate rides expose current fleet positions. Refresh quietly:
    // availability is useful map context, but a failed preview must never stop
    // a rider from seeing prices or requesting the ride.
    useEffect(() => {
        let cancelled = false;
        let timer = null;
        let needsInitialFrame = true;

        if (couponPreview || scheduledTime || step !== "vehicleType" || !vehicleClass) {
            setNearbyVehicles([]);
            setNearbyFramePoints([]);
            setNearbyEta(null);
            return undefined;
        }

        // Do not show the previous class while its replacement request is in
        // flight, and frame the map only once per class/pickup change. The 30 s
        // refresh may move markers, but it must not repeatedly undo a user's pan.
        setNearbyVehicles([]);
        setNearbyFramePoints([]);
        setNearbyEta(null);

        async function refreshNearby() {
            try {
                const data = await api.getNearbyDrivers(pickupPoint, vehicleClass);
                if (!cancelled) {
                    const points = data?.error ? [] : (data.vehicles ?? []);
                    setNearbyVehicles(points);
                    setNearbyEta(
                            !data?.error && data.etaMinutes != null
                            ? { vehicleClass: null, minutes: data.etaMinutes }
                            : null
                    );
                    if (!data?.error && needsInitialFrame) {
                        setNearbyFramePoints(points);
                        needsInitialFrame = false;
                    }
                }
            } catch (err) {
                console.error(err);
                if (!cancelled) {
                    setNearbyVehicles([]);
                    setNearbyEta(null);
                }
            } finally {
                if (!cancelled) timer = setTimeout(refreshNearby, 30_000);
            }
        }

        refreshNearby();
        return () => {
            cancelled = true;
            clearTimeout(timer);
        };
    }, [scheduledTime, step, vehicleClass, pickupPoint.lat, pickupPoint.lng, hasRoute]);

    // What the endpoint was before the confirm screen started writing to it.
    // Every map settle commits straight to the store (handleMapSettled below),
    // so backing out has nothing else to restore from.
    const preAdjustRef = useRef(null);

    // Marker click on the full-route view, or "Book ride" → zoom into that
    // endpoint and let the user drag the map under the fixed pin to move it.
    // Both entries snapshot here so neither can forget to.
    function enterLocationAdjust(target, book) {
        preAdjustRef.current = {
            target,
            coords: target === "pickup" ? pickupCoords : dropCoords,
            address: target === "pickup" ? pickupLocation : dropLocation,
        };
        setConfirmTarget(target);
        setBookAfterConfirm(book);
        setStep("confirmLocation");
    }

    // Back = discard the drag. Without this the pin stays where it was dragged
    // while the polyline still shows the route the old coords priced, so the
    // marker sits off its own route.
    function cancelLocationAdjust() {
        const snap = preAdjustRef.current;
        // a reverse geocode still in flight would land after the restore and
        // rewrite the address we just put back
        geocodeSeqRef.current++;
        if (snap) {
            // coords may legitimately be null (endpoint never pinned) — restoring
            // that is right, the marker falls back to the seed anchor as before
            if (snap.target === "pickup") { setPickupCoords(snap.coords); setPickup(snap.address); }
            else { setDropCoords(snap.coords); setDrop(snap.address); }
            preAdjustRef.current = null;
        }
        // no fetchEstimate: the coords are back to the ones that priced the
        // current polyline, so the estimate on screen is already correct
        setStep("vehicleType");
    }

    // Map settled on the confirm screen → its center IS the adjusted point,
    // and the address text follows it via reverse geocode. The mount/re-center
    // settle (center ≈ stored coords, or no stored coords yet) keeps the
    // user's own address text — only a real pan rewrites it. The seq counter
    // drops responses that arrive after a newer settle.
    const geocodeSeqRef = useRef(0);
    async function handleMapSettled(center) {
        const target = confirmTarget;
        const prev = target === "pickup" ? pickupCoords : dropCoords;
        if (target === "pickup") setPickupCoords(center);
        else setDropCoords(center);

        const moved = prev && (Math.abs(prev.lat - center.lat) > 1e-4 || Math.abs(prev.lng - center.lng) > 1e-4);
        if (!moved) return;

        const seq = ++geocodeSeqRef.current;
        const data = await api.reverseGeocode(center.lat, center.lng);
        if (seq !== geocodeSeqRef.current || data?.error || !data?.formattedAddress) return;
        if (target === "pickup") setPickup(data.formattedAddress);
        else setDrop(data.formattedAddress);
    }

    async function handleConfirmLocation() {
        if (bookAfterConfirm) {
            // Only refresh pricing when the rider actually moved the pin. The
            // normal Book ride path opens the confirmation pin without changing
            // coordinates, so doing another estimate here added an avoidable
            // network round trip before every booking.
            setLoading(true);
            const snap = preAdjustRef.current;
            const currentCoords = confirmTarget === "pickup" ? pickupCoords : dropCoords;
            const moved = snap?.coords && currentCoords
                ? Math.abs(snap.coords.lat - currentCoords.lat) > 1e-4
                    || Math.abs(snap.coords.lng - currentCoords.lng) > 1e-4
                : false;
            const fresh = moved ? await fetchEstimate() : null;
            await confirmBooking(fresh);
        } else {
            preAdjustRef.current = null; // confirmed — the drag stands
            setStep("vehicleType");
            fetchEstimate(); // background refresh; the map redraws when it lands
        }
    }

    // Single owner of the map's framing + overlays, re-run on step change,
    // breakpoint hand-off, and — crucially — when the road polyline arrives
    // from the fare estimate (it resolves after the first draw, which would
    // otherwise leave the straight-line fallback on screen).
    // This effect also reacts to late route/nearby-data updates. Remember the
    // actual confirmation view so those updates cannot undo a rider's zoom.
    const confirmViewRef = useRef(null);
    useEffect(() => {
        if (!mapApi) return;
        if (step !== "confirmLocation") confirmViewRef.current = null;
        // With no addresses the endpoints are only the seed anchors, so drawing
        // them put a confident pickup→drop line on the map beside a panel
        // reading "No route set". The map stays (it is just context); the claim
        // about a route the rider has not set does not.
        if (!hasRoute) {
            clearRouteView();
            return;
        }
        if (step === "confirmLocation") {
            clearRouteView();
            const previousView = confirmViewRef.current;
            const isNewConfirmView = previousView?.map !== mapApi
                || previousView?.target !== confirmTarget
                || previousView?.isMobile !== isMobile;
            if (isNewConfirmView) {
                mapApi.setCenter(confirmTarget === "pickup" ? pickupPoint : dropPoint);
                // Individual Google building footprints are exposed at the closer
                // street-level zooms. 17 mostly shows blocks, which is not precise
                // enough when the rider is confirming a doorway/building.
                mapApi.setZoom(19);
                confirmViewRef.current = { map: mapApi, target: confirmTarget, isMobile };
            }
        } else {
            showRouteView(mapApi, {
                pickupPoint, dropPoint, routePolyline,
                onPickupClick: () => enterLocationAdjust("pickup", false),
                onDropClick: () => enterLocationAdjust("drop", false),
                framePoints: !scheduledTime && step === "vehicleType" ? nearbyFramePoints : [],
            });
        }
        // leaving /book (or a StrictMode remount) must not strand overlays on
        // the shared map
        return clearRouteView;
    }, [mapApi, isMobile, step, confirmTarget, routePolyline, hasRoute, scheduledTime, nearbyFramePoints]);

    useEffect(() => {
        if (!mapApi || scheduledTime || step !== "vehicleType" || !vehicleClass) {
            clearNearbyVehicleMarkers();
            return undefined;
        }
        setNearbyVehiclePositions(mapApi, nearbyVehicles);
        return clearNearbyVehicleMarkers;
    }, [mapApi, scheduledTime, step, nearbyVehicles, vehicleClass]);

    useEffect(() => clearNearbyVehicleMarkers, []);

    // "Book ride" leads to the pickup pin-confirm; the booking is only
    // created from there (confirmBooking).
    function handleSubmit(e) {
        e.preventDefault();

        if (!vehicleClass) {
            setError(dc("Select a vehicle"));
            return;
        }

        if (fareFor(vehicleClass) == null) {
            setError(dc("Still pricing this route. One moment."));
            return;
        }

        enterLocationAdjust("pickup", true);
    }

    // The cards quote the base fare; the safer route is an add-on called out
    // under its toggle, so it lands here rather than in the card prices.
    // Server fares already include the safer-route surcharge, so nothing is added
    // on top here. null means the estimate hasn't landed or the route can't be
    // priced for that class — every caller must treat that as "cannot book".
    // Dev-only: the pinned offer is not one the server made, so the surcharge it
    // would have folded into `fares` is not in those numbers — the mock route
    // crosses no shady zone, so the estimate comes back applied:false and prices
    // the trip at zero add-on however the toggle sits. Added here instead, or the
    // preview shows a fee it never charges. Zero in prod (devSafeRoute is null),
    // where the server's own fares already carry it.
    const devSurcharge = devSafeRoute && safeRoute ? devSafeRoute.fee : 0;
    const fareOf = (cls, mode) => {
        const v = serverFares?.[cls]?.[mode];
        return v == null ? null : v + devSurcharge;
    };
    const fareFor = (cls) => fareOf(cls, sharing ? "sharing" : "solo");

    // Cards show both modes at once, so labels take the mode explicitly rather
    // than following the toggle.
    const label = (cls, mode) => {
        const v = fareOf(cls, mode);
        return v == null ? NO_PRICE : `₹${v}`;
    };
    // Whether this screen has anything bookable to offer, and if not, why —
    // three outcomes that all used to look identical: cards reading "₹—" with a
    // disabled button and no explanation.
    //   !hasRoute      → /book opened with no addresses (direct link, cleared store)
    //                    — declared above, next to the map points that consume it
    //   estimateError  → the estimate request itself failed
    //   routeUnpriced  → the estimate succeeded but priced nothing for this route
    const anyFare = VEHICLE_CLASS_NAMES.map(c => fareOf(c, "solo") ?? fareOf(c, "sharing")).find(v => v != null) ?? null;
    const routeUnpriced = hasRoute && !pricing && !estimateError && anyFare == null;

    async function confirmBooking(freshMetrics) {
        if (couponPreview) return;
        if (!isDevPreview && needsScheduledTime) {
            navigate('/book', { replace: true, state: { stage: 'timing' } });
            return;
        }
        // freshMetrics carries the estimate that was just re-fetched for the
        // adjusted pin — its fares are newer than serverFares, which can't have
        // re-rendered yet. Falling back to state covers the unchanged-pin path.
        const fares = freshMetrics?.fares ?? serverFares;
        const rideFare = fares?.[vehicleClass]?.[sharing ? "sharing" : "solo"] ?? null;
        // The signed copy of `fares`, taken from the SAME estimate — the server
        // prices the booking from it and rejects a fare that disagrees, so the
        // two must never be sourced apart.
        const quote = freshMetrics?.quote ?? fareQuote;

        // Refuse rather than invent a number. Before the server priced this
        // screen a hardcoded table stood in here, which quietly charged ₹400 for
        // destinations the rate card prices at ₹1800.
        if (rideFare == null || !quote) {
            setError(dc("Couldn't price this route. Check the addresses and try again."));
            setLoading(false);
            return;
        }

        try {
            setError(null);
            setLoading(true);
            setFare(rideFare);
            // Persist the source of the type actually booked, so tracking shows
            // the tolls notice for the right ride rather than for whichever type
            // the last estimate happened to ask about.
            setFareSource(devParams?.get("fare") ?? fares[vehicleClass].source ?? null);
            // Same reason, and from the same row: ride details itemises the
            // total, and the carrier it shows must be the amount actually
            // charged — 0 on the routes where the provider waives it.
            setFareToll(fares[vehicleClass].toll ?? 0);
            setFareCarrier(fares[vehicleClass].carrier ?? 0);
            setFareAirport(fares[vehicleClass].airport ?? 0);

            // Coords come from the Places selection; seed anchors remain as a
            // dev fallback so hand-typed bookings still find seeded drivers.
            //
            // Everything the ride COSTS is inside `fareQuote` and is no longer
            // sent as its own field: the toll and carrier the commission comes
            // off, the distance, the safer-route decision and the waypoint it
            // routes through. The server reads them out of the signature, so a
            // number sent here could only ever disagree with the one that counts.
            // `fare` stays as a cross-check — it is what the rider was looking
            // at, and the server rejects the booking if the two have drifted.
            const data = await api.createBooking({
                pickupAddress: pickupLocation,
                pickupLat: pickupCoords?.lat ?? PICKUP_FALLBACK.lat,
                pickupLng: pickupCoords?.lng ?? PICKUP_FALLBACK.lng,
                dropAddress: dropLocation,
                dropLat: dropCoords?.lat ?? DROP_FALLBACK.lat,
                dropLng: dropCoords?.lng ?? DROP_FALLBACK.lng,
                vehicleClass: vehicleClass,   // hatchback | sedan | suv | suv_premium
                fareQuote: quote,
                fare: rideFare,
                sharing: sharing,
                scheduledAt: scheduledTime,
                isOutstation: false,
            });

            if (data?.error) {
                if (data.error === "No drivers available. Please try again shortly.") {
                    setPanelState("noDriver")
                    return
                }
                // Surface the server's conflict message as-is.
                if (data.error.startsWith("You already have")) {
                    setError(data.error);
                    return;
                }
                // The signed price this booking was made against no longer
                // stands — expired, or for a route that has since changed. Say
                // so in the server's own words and re-price behind the message,
                // so the cards the rider comes back to are the live ones.
                if (data.code === "FARE_QUOTE") {
                    setError(data.error);
                    fetchEstimate();
                    return;
                }
                setError(dc("Can't create booking, try again"));
                return;
            }
            if (data.bookingId) setBookingId(data.bookingId)
            if (data.bookingCode) setBookingCode(data.bookingCode)
            if (data.reference) setBookingReference(data.reference)
            if (data.status) setStatus(data.status)

            // Optimistic: OnBoarding's cards show immediately; its next mount
            // reconciles with the server.
            setActiveBooking({
                id: data.bookingId,
                reference: data.reference,
                code: data.bookingCode,
                status: data.status,
                pickupAddress: pickupLocation,
                dropAddress: dropLocation,
                fare: rideFare,
                scheduledAt: scheduledTime,
            });

            if (scheduledTime) {
                setScheduledCheckout(data.payment ?? null);
                setScheduledFinancials(data.financials ?? null);
                setPaymentPhase(data.paymentError ? PAYMENT_PHASE.FAILED : PAYMENT_PHASE.IDLE);
                setPanelState(data.status === "confirmed" ? "confirmed" : "payment");
            }
            else if (data.status === "assigned") {
                // freshStatus: the store status was set a line ago from this same
                // response, so TrackingPage can render it without a skeleton.
                navigate(`/booking/${data.bookingId}`, { state: { freshStatus: true } })
                return
            }
            else {
                setSearchStartedAt(Date.now());
                setStep("searching");
            }
        } catch (err) {
            console.error(err);

            setError(dc("Something went wrong"));
        } finally {
            setLoading(false);
        }
    }

    async function payScheduledAdvance() {
        if (!bookingId || paymentIsBusy(paymentPhase) || paymentIsSatisfied("advance", scheduledFinancials)) return;
        try {
            setLoading(true); setError(null); setPaymentPhase(PAYMENT_PHASE.CREATING);
            const checkout = scheduledCheckout ?? await api.createScheduledAdvanceOrder(bookingId);
            if (checkout?.error) throw new Error(checkout.error);
            setScheduledCheckout(checkout);
            setPaymentPhase(PAYMENT_PHASE.OPENING);
            const response = await openRazorpayCheckout(checkout, { get "description"() { return dc("10% scheduled ride advance"); } });
            setPaymentPhase(PAYMENT_PHASE.VERIFYING);
            const verified = await api.verifyPayment(checkout.paymentId, response);
            if (verified?.error) throw new Error(verified.error);
            const latest = await api.getBookingStatus(bookingId);
            if (latest?.error) throw new Error(latest.error);
            setStatus(latest.status);
            setScheduledFinancials(latest.financials ?? null);
            setBookingReference(latest.reference ?? bookingReference);
            setActiveBooking({ ...(activeBooking ?? {}), id: bookingId, status: latest.status,
                reference: latest.reference ?? bookingReference,
                scheduledAt: restoredScheduledTime, fare: (latest.financials?.finalFare ?? 0) / 100 });
            const paid = paymentIsSatisfied("advance", latest.financials);
            setPanelState(paid ? "confirmed" : "payment");
            // `authorized` is intentionally left in the confirming state. Only
            // the backend-paid amount above can turn this into success.
            if (!paid) setPaymentPhase(PAYMENT_PHASE.VERIFYING);
        } catch (err) {
            setPaymentPhase(paymentPhaseForError(err));
        } finally { setLoading(false); }
    }

    // Selected pricing mode carries the emphasis; the other drops to fine print.
    //
    // Only the FINE-PRINT line is labelled — whichever price is large is the one
    // being bought and needs no naming. Each label therefore renders in exactly
    // one state, which is why the two read asymmetrically down in the card:
    //
    //   sharing off → "Sharing: ₹300"    the price you could switch to
    //   sharing on  → "Not shared: ₹400" the price you pay if nobody joins
    //
    // The second is deliberately not "Solo:". Solo names a mode the rider did not
    // pick, so it read as a comparison; with an unmatched shared ride now
    // re-priced to it on completion (routes/driver.ts), this number is not a
    // comparison at all — it is the other half of what they are agreeing to.
    let solo = sharing ? "text-xs sm:text-sm text-[var(--text-muted)]" : "font-semibold text-lg sm:text-2xl text-[var(--text)]"
    let share = sharing ? "font-semibold text-lg sm:text-2xl text-[var(--text)]" : "text-xs sm:text-sm text-[var(--text-muted)]"
    let soloVisiblity = sharing ? "block" : "hidden"
    let shareVisiblity = sharing ? "hidden" : "block"

    // Any panel state (noDriver / confirmed) supersedes the search.
    const searchingVisible = step === "searching" && !panelState

    // Everything the quoted number does or doesn't cover, read off the card the
    // rider actually selected. Per seat type, not per request: a destination the
    // rate card prices for hatchbacks but not SUVs is 'zone' for Cab Economy and
    // 'formula' for Cab XL, so the tolls warning has to follow the selection. The
    // store's fareSource is only a fallback for the ?fare= dev override, which
    // has no serverFares behind it.
    //
    // Rate-card destinations are quoted all-in, and where the provider charges a
    // toll on top it is now inside the price — said out loud, because "₹1600 to
    // the airport" is worth more than ₹1600 with a surprise attached. The per-km
    // formula still prices the drive alone and leaves tolls with the driver.
    //
    // The safer route earns a line of its own once it's switched on: it is the
    // only option that changes what the quoted number covers, and "Adds ₹150"
    // under its own switch doesn't say whether the longer road is inside that
    // ₹150 or on top of it. Which promise it can make depends on how the trip
    // is priced — a rate-card fare is fixed and all-in, so the detour and
    // whatever it crosses cost the fee and nothing more; a per-km fare is
    // computed from the safer route's own distance, so the longer drive is
    // charged beside the fee and must never be described as covered by it.
    //
    // The detour's length stays out of it on purpose: the estimate only knows
    // it when it actually fetched the detour, and verified routes answer from a
    // cached verdict instead — see the note beside `note` below.
    const selectedFare = serverFares?.[vehicleClass];
    const selectedSource = selectedFare?.source ?? fareSource;
    const safeRouteAvailable = !!safeRouteInfo?.available;
    const fareNotices = [
        safeRoute && safeRouteAvailable && (isDistancePriced(selectedSource)
            ? dc("₹{{fee}} safer route, plus the longer drive", { fee: safeRouteInfo.fee })
            : dc("₹{{fee}} safer route, detour and tolls included", { fee: safeRouteInfo.fee })),
        isDistancePriced(selectedSource) && tr("Tolls payable to driver separately"),
        selectedFare?.toll > 0 && dc("Includes the ₹{{amount}} highway toll", { amount: selectedFare.toll }),
        selectedFare?.airport > 0 && dc("Includes the ₹{{amount}} airport pickup charge", { amount: selectedFare.airport }),
        selectedFare?.carrierWaived && tr("Roof carrier included free on this route"),
    ].filter(Boolean);

    // The form only renders in the happy path; the three states before it are
    // an EmptyState or a FailureState with their own actions. The pinned CTA bar
    // belongs to the form, so it has to agree with that same condition.
    const showsBookForm = hasRoute && !estimateError && !routeUnpriced;

    // Phones only, and only on the step that has a form to submit.
    const pinBookBar = isMobile && step === "vehicleType" && showsBookForm;

    // Height of that bar, handed back to the sheet as its bottomInset so the
    // sheet rests on top of the bar rather than behind it. Measured rather than
    // hardcoded: it's one button and a line of text today, but that line wraps at
    // a large text size, and a stale number would put the sheet's bottom edge in
    // the wrong place. Declared after pinBookBar because the effect's dep array
    // is evaluated during render — a const declared later would be in its TDZ.
    const bookBarRef = useRef(null);
    const [bookBarHeight, setBookBarHeight] = useState(0);
    useEffect(() => {
        const el = bookBarRef.current;
        if (!el) {
            setBookBarHeight(0);
            return;
        }
        setBookBarHeight(el.offsetHeight);
        const observer = new ResizeObserver(([entry]) => {
            // borderBox, not contentRect: the bar draws its background over its
            // own padding, and the sheet has to clear all of it.
            setBookBarHeight(entry.borderBoxSize?.[0]?.blockSize ?? entry.contentRect.height);
        });
        observer.observe(el);
        return () => observer.disconnect();
    }, [pinBookBar]);

    // Where the sheet is resting, reported by the panel on settle. Seeded with
    // the sheet's own initialSnap: the hook sets its starting stop without
    // announcing it, and on desktop nothing ever fires this.
    const [sheetSnap, setSheetSnap] = useState(SHEET_INITIAL_SNAP);

    // Leaving this step unmounts the panel, and coming back re-runs its
    // entrance at initialSnap — silently, since only a settle reports a stop.
    // Without this the bar would come back collapsed under a half-open sheet.
    useEffect(() => {
        if (step !== "vehicleType") {
            setSheetSnap(SHEET_INITIAL_SNAP);
            // The options belong to this step's cards. Leaving it — Book ride,
            // or a marker tap into the confirm screen — takes them with it.
            setOptionsOpen(false);
        }
    }, [step]);

    // Collapsed means the rider is looking at the map, not at the fare list —
    // so the bar keeps the CTA (being reachable at every stop is the only
    // reason it is pinned) and drops what is only meaningful beside the prices:
    // the three re-pricing toggles and the cancellation terms. That is ~90px of
    // map back, and the sheet follows it down on its own — the bar's height is
    // measured, not assumed, so bottomInset shrinks with it.
    //
    // Gated on pinBookBar, so the desktop copy of `bookAction` — which lives
    // inside the form, under the cards it qualifies — is never affected.
    const barCollapsed = pinBookBar && sheetSnap === "collapsed";

    // The three settings the rider can change about this ride, in the order
    // they matter to the fare. `short` is the lowercase name the trigger line
    // lists them by; `note` is what each one does to the price. Availability is
    // resolved up with the fare notices, which need it first.
    // BOTH PRICES, NOT A PROMISE OF ONE. Sharing only discounts the ride if
    // somebody actually joins it; a ride nobody joins is re-priced to the solo
    // fare when it completes (routes/driver.ts). "Reduces your fare." said one
    // half of that and left the rider to discover the other half on the receipt.
    //
    // A price pair rather than a warning sentence, because the two numbers ARE
    // the explanation — a caveat underneath a single price is read as fine print,
    // where two prices side by side is just what the option costs. Falls back to
    // a plain conditional when the route has not been priced yet, which is still
    // true where the old copy was not.
    const sharePrice = fareOf(vehicleClass, "sharing");
    const soloPrice = fareOf(vehicleClass, "solo");
    const sharingNote = sharePrice != null && soloPrice != null
        ? dc("₹{{sharePrice}} if someone shares your ride · ₹{{soloPrice}} if not", { sharePrice, soloPrice })
        : tr("Cheaper if someone shares your ride.");

    const rideOptions = [
        {
            key: "sharing",
            label: tr("Share ride"),
            short: tr("sharing"),
            note: sharingNote,
            on: sharing,
            onToggle: () => setSharing(!sharing),
        },
        {
            key: "carrier",
            label: tr("Roof carrier"),
            short: tr("roof carrier"),
            // Never promise a charge that isn't made: the provider throws the
            // carrier in above a threshold, and the estimate is what knows
            // whether this route is over it.
            note: selectedFare?.carrierWaived ? tr("Free on this route.") : dc("Adds ₹{{amount}}.", { amount: CARRIER_CHARGE }),
            on: needsCarrier,
            onToggle: () => setNeedsCarrier(!needsCarrier),
        },
        {
            key: "safeRoute",
            label: tr("Safer route"),
            short: tr("safer route"),
            // The fee is the server's, not a constant here: it's priced per
            // route from the detour it actually needs.
            //
            // The detour's own length is deliberately NOT quoted. It is only
            // known on the estimate that actually fetched the detour, and since
            // verified routes are answered from a cached verdict instead, most
            // riders would see the fee alone while the first rider to a given
            // destination saw "9.2 km, 4 min longer" — the same option described
            // two different ways depending on who got there first.
            note: safeRouteAvailable
                ? dc("Adds ₹{{amount}}.", { amount: safeRouteInfo.fee })
                : tr("This route has no safer alternative."),
            // Whether one exists at all is Google's answer, not the rider's:
            // most destinations never cross a shady zone. Shown either way and
            // switched off where there is nothing to switch on, so the option
            // reads as considered-and-unavailable rather than as missing.
            disabled: !safeRouteAvailable,
            // Guarded, not just `safeRoute`: the store keeps the last trip's
            // answer, so an unavailable route must not paint the switch on.
            on: safeRoute && safeRouteAvailable,
            onToggle: () => setSafeRoute(!safeRoute),
        },
    ];

    // Closing returns the keyboard to the line that opened the panel, so a
    // dismissal doesn't drop focus back at the top of the screen.
    function closeRideOptions() {
        setOptionsOpen(false);
        optionsTriggerRef.current?.focus();
    }

    // Rendered inside the form on desktop and in the pinned bar on phones, so
    // there is one definition of the CTA rather than two that can drift. The
    // `form` attribute is what lets the phone copy submit a form it isn't nested
    // in — see Button's pass-through.
    const bookAction = (
        <div className="w-full flex flex-col gap-4 sm:mt-3">
            {/* The way into every option that changes the fare, immediately
                above the button that commits to it. One line rather than the
                two or three columns this used to be: at 377px those columns had
                to drop a type step and stack each switch under its own label,
                and the three settings still couldn't say what they cost.

                The line carries the state, so what is already on is readable
                without opening anything.

                Hidden with the sheet collapsed, for the same reason the
                columns were: these re-price the cards, and at that stop there
                are no cards on screen to re-price. */}
            {!barCollapsed && (
                <div className="relative w-full">
                    <RideOptionsTrigger
                        options={rideOptions}
                        open={optionsOpen}
                        buttonRef={optionsTriggerRef}
                        onClick={() => (optionsOpen ? closeRideOptions() : setOptionsOpen(true))}
                    />
                    {/* Desktop only — the popover opens out of the line above,
                        over the cards it re-prices. Phones get a sheet of their
                        own at page level, which can't be nested here: this
                        renders inside the pinned Book bar, and a sheet
                        positioned against that bar would sit inside it. */}
                    {!isMobile && (
                        <RideOptionsPopover
                            options={rideOptions}
                            open={optionsOpen}
                            anchorRef={optionsTriggerRef}
                            onClose={closeRideOptions}
                        />
                    )}
                </div>
            )}

            {offers?.coupons?.length > 0 && (
                <div className="rounded-xl border p-3 text-sm">
                    <div className="font-medium">Offers</div>
                    {offers.coupons.map((coupon) => (
                        <button
                            key={coupon.id}
                            type="button"
                            className="control-inset-button block w-full text-left py-1"
                            aria-pressed={selectedCouponId === coupon.id}
                            onClick={() => {
                                const nextCouponId = selectedCouponId === coupon.id ? null : coupon.id;
                                setSelectedCouponId(nextCouponId);
                                fetchEstimate(nextCouponId);
                            }}
                        >
                            ₹{coupon.amount} coupon {selectedCouponId === coupon.id ? "✓" : ""}
                        </button>
                    ))}
                </div>
            )}

            <div className="flex w-full flex-col gap-4 sm:gap-6">
            <Button
                prop={{
                    type: "submit",
                    form: BOOK_FORM_ID,
                    size: "action",
                    loading,
                    width: "100%",
                    // no price yet = nothing legitimate to charge
                    disabled: Boolean(couponPreview) || !vehicleClass || fareFor(vehicleClass) == null,
                }}
                className="my-0!"
            >
                <span>{loading ? tr("Booking...") : tr("Book ride")}</span>
            </Button>
            {/* Names the exact point the fee starts — "until the driver arrives"
                was ambiguous about en_route, which is still free.

                Also dropped while collapsed, and nothing is lost by it: the
                same sentence is repeated verbatim on the confirm-pickup screen,
                which is the last thing between this button and a real booking. */}
            {!barCollapsed && (
                <p className="text-xs sm:text-sm leading-snug text-center sm:text-left text-[var(--text-muted)]">
                    {scheduledTime
                        ? tr("Scheduled rides take a 10% advance. If a cancellation fee applies near pickup, it is 10% of fare up to ₹100; listed valid reasons are free and the remaining advance is refunded.")
                        : tr("Ride Now cancellation is free before the trip starts.")}
                </p>
            )}
            </div>
        </div>
    );

    // One card per vehicle — same block for every class, so the type scale and
    // internal spacing can't drift between them.
    const vehicleCard = (cls, name, seats, priceSolo, priceSharing,image) => (
        <Button
            key={cls}
            onClick={() => setVehicleClass(cls)}
            prop={{
                variant: "input",
                width: "100%",
                bg: "var(--background-muted)",
                "aria-pressed": vehicleClass === cls,
            }}
            className={`${vehicleClass === cls ? "outline-2" : "outline-0"} px-3 sm:px-4 outline-primary focus:outline-2`}
        >
            {/* tighter inset at 290px so the longest name ("Premium SUV") keeps
                its name and price on one line each, like every other card */}
            <div className="flex justify-between items-center w-full gap-2 sm:gap-3">
                <div className="flex justify-start items-center w-full gap-2 sm:gap-3">
                    <img src={image} alt="car-icon" className="w-18 -scale-x-100" />
                    <div className="text-left flex flex-col justify-center items-start gap-1.5">
                        {/* Name alone on the first line; seats and ETA share the
                            muted second line. The seat count is a person glyph and a
                            number rather than the word "Seater" — it reads at a
                            glance and costs less width than the label it replaces. */}
                        <h4 className="text-lg sm:text-xl font-medium text-[var(--text)] leading-tight">{name}</h4>
                        <p className="flex items-center gap-1 text-sm sm:text-base text-[var(--text-muted)] leading-tight">
                            {seats && (
                                <span className="flex items-center gap-0.5">
                                    {/* sized in CSS, not the size prop, so the glyph
                                        tracks the two type steps of this line */}
                                    <Icon path={mdiAccount} className="w-[16px] h-[16px] sm:w-[18px] sm:h-[18px]" />
                                    {seats}
                                </span>
                            )}
                            {!scheduledTime && nearbyEta?.vehicleClass === cls && (
                                <>
                                    {seats && <span aria-hidden="true">·</span>}
                                    <span>{nearbyEta.minutes}{" " + dc("min away")}</span>
                                </>
                            )}
                        </p>
                    </div>
                </div>
                {/* Only the price is skeletoned here. Driver availability has
                    its own quiet loading state: the ETA is simply absent until
                    an actual nearby vehicle and road route are known. Gated on
                    !serverFares so a background re-price doesn't flash over
                    prices already on screen; the bar heights mirror the two
                    type sizes, and which line is emphasised follows sharing. */}
                {pricing && !serverFares ? (
                    <div className="flex flex-col justify-center items-end gap-1.5 shrink-0">
                        <Skeleton className={sharing ? "h-[15px] sm:h-[17.5px] w-14 sm:w-16" : "h-[22.5px] sm:h-[30px] w-16 sm:w-20"} />
                        <Skeleton className={sharing ? "h-[22.5px] sm:h-[30px] w-16 sm:w-20" : "h-[15px] sm:h-[17.5px] w-14 sm:w-16"} />
                    </div>
                ) : (
                    <div key={sharing ? "share" : "solo"} className="animate-fade-swap text-right flex flex-col justify-center items-end gap-1.5">
                        <span className={`flex gap-1 leading-tight ${solo}`}> <span className={`${soloVisiblity}`}>{tr("Solo:")} </span>{priceSolo}</span>
                        <span className={`flex gap-1 leading-tight ${share}`}> <span className={`${shareVisiblity}`}>{tr("Sharing:")} </span>{priceSharing}</span>
                    </div>
                )}
            </div>
        </Button>
    );

    // overflow-hidden clips the panels while they sit off-screen at
    // translateX(100%) — without it a viewport-wide panel parked to the right
    // would double the page width and let the whole screen scroll sideways.
    return (
        <div className="relative overflow-hidden bg-immersive text-center flex flex-col justify-center items-center w-[100vw] h-[100dvh]">
            <>
                <ErrorPanel prop={{ error: error, setError: setError }} />

                {/* Mobile: land-colored backdrop behind the map so seams
                        (e.g. the confirm step's shortened map) and tile-load
                        flashes read as more map instead of page background */}
                {isMobile && (
                    <div className="absolute inset-0 z-0" style={{ background: MAP_LAND_COLOR }} />
                )}

                {/* Mobile: persistent page-background map — the opaque
                        bottom-sheet panels sit over it (OnBoarding layering) */}
                {isMobile && (
                    <GoogleMap
                        center={pickupPoint}
                        zoom={12}
                        onMapReady={setMapApi}
                        onIdle={step === "confirmLocation" ? handleMapSettled : undefined}
                        // on the confirm step the map ends above the bottom
                        // sheet, so its center (pin + getCenter) is the
                        // center of the VISIBLE area, not the viewport
                        className={`absolute inset-x-0 top-0 z-0 ${step === "confirmLocation" ? "bottom-[270px]" : "bottom-0"}`}
                    >
                        {step === "confirmLocation" && <CenterPin target={confirmTarget} />}
                    </GoogleMap>
                )}
                <BackgroundPanel
                    show={["payment", "confirmed"].includes(panelState) && Boolean(restoredScheduledTime)}
                    contentKey={`${panelState}-${paymentPhase}-${scheduledFinancials?.advancePaid ?? "loading"}`}
                    className="z-4 sm:z-3 bottom-0 gap-4 py-6 text-left flex flex-col justify-center items-center"
                >
                    <div className={COL}>
                        <CustomerPaymentPanel
                            purpose="advance"
                            financials={scheduledFinancials}
                            phase={paymentPhase}
                            bookingReference={bookingReference}
                            bookingId={bookingId}
                            onPay={payScheduledAdvance}
                            onViewBooking={() => navigate(`/booking/${bookingId}`, { state: { freshStatus: true } })}
                        />
                    </div>
                </BackgroundPanel>
                <BackgroundPanel show={panelState === "noDriver"} className={`z-4 sm:z-3 bottom-0 gap-1.5 sm:gap-2 py-6 text-center flex flex-col justify-center items-center`}>
                    <ErrorMark className="-mt-2" size={isMobile ? 120 : 140} />
                    <div className="flex w-[min(86vw,520px)] min-w-0 flex-col items-center">
                        <h2 className={`w-full min-w-0 [overflow-wrap:anywhere] ${TITLE}`}>{dc("No drivers nearby")}</h2>
                        {/* leading-snug, not -relaxed: at 1.625 the line box added
                                5.6px of dead space above and below, which read as
                                gap and swamped the container's own spacing */}
                        <p className="w-full min-w-0 text-base sm:text-lg leading-snug">{dc("Try again in a few minutes.")}</p>
                    </div>
                    {/* COL goes on a wrapper, not on the Button: prop.width
                            is an inline style and would beat the class at every
                            breakpoint, stretching the button to the full sheet */}
                    <div className={`mt-1 ${COL}`}>
                        <Button
                            onClick={() => navigate('/')}
                            prop={{
                                type: "submit",
                                size: "action",
                                width: "100%",
                            }}
                        >
                            <span>{loading ? dc("Loading...") : dc("Go back")}</span>
                        </Button>
                    </div>
                </BackgroundPanel>

                {/* Searching panel — illustrations */}
                <BackgroundPanel show={searchingVisible && detialsVisibility === false} className={`z-3 sm:z-2 sm:overflow-hidden py-6 text-left sm:px-[9%] md:px-[5%] xl:px-[13%] flex flex-col sm:flex-row sm:justify-center lg:justify-between items-center`}>
                    {/* Back to the zoomed-out full-route view while searching */}
                    {!isMobile && searchingVisible && detialsVisibility === false && (
                        <GoogleMap center={pickupPoint} zoom={12} onMapReady={setMapApi} className={MAP_CLASSES} />
                    )}

                    <div className={`relative z-10 sm:order-1 flex flex-col justify-end sm:justify-center items-center sm:items-start ${STACK} w-full sm:w-auto h-full sm:h-auto`}>
                        <h2 className={`min-w-0 text-left [overflow-wrap:anywhere] ${TITLE} ${COL}`}>{tr("Finding a driver")}</h2>

                        <div className={`flex flex-col items-center sm:items-start justify-center gap-4 ${COL}`}>
                            {/* progress reads as one status block: bar, then
                                    the rotating message, then the way out */}
                            <SearchingProgressBar key={searchStartedAt ?? "new-search"} startedAt={searchStartedAt} />

                            <div className="w-full flex justify-between items-center gap-3">
                                <p className="text-left text-base sm:text-lg text-[var(--text-muted)]">{tr(searchMessages[msgIndex])}</p>
                                {/* same pill as TrackingPage's — content-sized
                                        and fully rounded, not a fixed 110px box */}
                                <Button onClick={() => setDetialsVisibility(true)} prop={{ size: "pill", variant: "input", bg: "var(--background-muted)", rounded: "999px" }} className="cursor-pointer px-3 shrink-0" >
                                    <p className="text-sm text-[var(--text)] whitespace-nowrap">{tr("Ride details")}</p>
                                </Button>
                            </div>
                        </div>

                        {/* no w-full — it beats COL's w-[290px] at the base
                                breakpoint and the card goes full-bleed on mobile */}
                        {/* artwork and its caption stay centred at both
                                breakpoints — this card is a promo, not a control */}
                        <div key={illusIndex} className={`animate-illus-fade rounded-2xl bg-[var(--background-muted)] px-4 py-3 sm:p-5 flex flex-col items-center justify-center gap-2 sm:gap-3 ${COL}`}>
                            {illusIndex === 0 && (
                                <>
                                    <Illustration><PriceIllustration /></Illustration>
                                    <div className="w-full text-center flex flex-col gap-1 px-1 pb-1">
                                        <h3 className="text-lg sm:text-xl font-medium text-[var(--text)] leading-tight">{tr("Lowest fares on campus.")}</h3>
                                        <p className="text-sm sm:text-base leading-relaxed text-[var(--text-muted)]">{tr("Save up to 40% over cabs, every ride.")}</p>
                                    </div>
                                </>
                            )}
                            {illusIndex === 1 && (
                                <>
                                    <Illustration><SafetyIllustration /></Illustration>
                                    <div className="w-full text-center flex flex-col gap-1 px-1 pb-1">
                                        <h3 className="text-lg sm:text-xl font-medium text-[var(--text)] leading-tight">{tr("Every ride, verified safe.")}</h3>
                                        <p className="text-sm sm:text-base leading-relaxed text-[var(--text-muted)]">{tr("Background-checked drivers. Real-time GPS.")}</p>
                                    </div>
                                </>
                            )}
                            {illusIndex === 2 && (
                                <>
                                    <Illustration><WhatsAppIllustration /></Illustration>
                                    <div className="w-full text-center flex flex-col gap-1 px-1 pb-1">
                                        <h3 className="text-lg sm:text-xl font-medium text-[var(--text)] leading-tight">{tr("Same WhatsApp. Zero effort.")}</h3>
                                        <p className="text-sm sm:text-base leading-relaxed text-[var(--text-muted)]">{tr("Book like you always have. We handle the rest.")}</p>
                                    </div>
                                </>
                            )}
                        </div>
                    </div>
                </BackgroundPanel>

                {/* Searching panel — ride details */}
                <BackgroundPanel show={searchingVisible && detialsVisibility === true} className={`z-3 sm:z-2 py-6 sm:overflow-hidden text-left flex flex-col sm:flex-row justify-center items-center sm:justify-center lg:justify-between sm:px-[9%] md:px-[5%] xl:px-[13%]`}>
                    {/* same split as every other desktop panel: content
                            left, the booked route on the right */}
                    {!isMobile && detialsVisibility && (
                        <GoogleMap center={pickupPoint} zoom={12} onMapReady={setMapApi} className={`${MAP_CLASSES} max-lg:hidden`} />
                    )}
                    <RideDetails prop={{ bookingId, setLoading, setError, setDetialsVisibility }} />
                </BackgroundPanel>

                <div className={`${panelState === "noDriver" || (panelState === "confirmed" && restoredScheduledTime) || step === "searching" ? "block" : "hidden"} absolute z-2 sm:z-1 bottom-0 bg-black/40 w-[100vw] h-[100dvh]`} />

                {/* Confirm-location panel — zoomed into the target endpoint;
                        the map drags under a fixed pin, and each settle
                        reverse-geocodes the center into the address card. */}
                <BackgroundPanel show={step === "confirmLocation"} className={`z-1 sm:z-0 sm:overflow-hidden py-6 text-left flex flex-col sm:flex-row sm:px-[9%] md:px-[5%] xl:px-[13%] sm:justify-center lg:justify-between items-center`}>
                    {!isMobile && step === "confirmLocation" && (
                        <GoogleMap
                            center={confirmTarget === "pickup" ? pickupPoint : dropPoint}
                            zoom={19}
                            onMapReady={setMapApi}
                            onIdle={handleMapSettled}
                            className={MAP_CLASSES}
                        >
                            <CenterPin target={confirmTarget} />
                        </GoogleMap>
                    )}

                    <IconButton onClick={cancelLocationAdjust} aria-label={dc("Back")} compact="mobile" className="max-sm:-top-12 max-sm:left-4 max-sm:my-1 flex absolute z-20 sm:left-5 sm:top-6"><Icon path={mdiKeyboardBackspace} size={1.2} /></IconButton>

                    <div className={`relative z-10 sm:order-1 flex flex-col justify-end sm:justify-center items-center sm:items-start ${STACK} w-full sm:w-auto h-full sm:h-auto py-2 sm:py-0`}>
                        <div className={`flex flex-col justify-center items-center sm:items-start ${PAIR} ${COL}`}>
                            <h2 className={`w-full min-w-0 text-left [overflow-wrap:anywhere] ${TITLE}`}>{tr("Confirm")} {confirmTarget === "pickup" ? tr("pickup") : tr("drop")}</h2>
                            <h3 className={`hidden sm:block w-full min-w-0 text-center sm:text-left ${SUBTITLE}`}>{confirmTarget === "pickup" ? tr("Place the pin where you'll wait") : tr("Place the pin where you're headed")}</h3>
                        </div>

                        <div className={`flex flex-col justify-center items-center sm:items-start gap-3 ${COL}`}>
                            {/* address + the ride it belongs to sit in one
                                    card, split by a hairline */}
                            <div className="w-full rounded-2xl bg-[var(--background-muted)] px-5 text-left">
                                <div className="flex flex-col gap-0.5 py-3">
                                    <p className="text-xs sm:text-sm text-[var(--text-muted)]">{confirmTarget === "pickup" ? tr("Pickup") : tr("Drop")}</p>
                                    <h4 className="w-full break-words text-base sm:text-xl font-medium text-[var(--text)]">{confirmTarget === "pickup" ? pickupLocation : dropLocation}</h4>
                                </div>
                                {/* Only when a ride is actually selected. This
                                        screen is also reached by clicking a map
                                        marker from "Choose a ride" (see
                                        enterLocationAdjust), where nothing has been
                                        picked yet — the row then had no fare to
                                        show and its "Cab Economy" fallback named a
                                        vehicle the rider had not chosen. */}
                                {vehicleClass && (
                                    <>
                                        <div className="w-full h-px bg-[var(--ink)]/10" />
                                        <div className="flex items-center justify-between w-full py-3 gap-3">
                                            {/* The car, not the category: at the
                                                    point of paying, "Sedan" is what
                                                    was chosen and priced, and the
                                                    category alone couldn't say which
                                                    of its two cars is coming. */}
                                            <h4 className="text-sm sm:text-base text-[var(--text-muted)]">{tr(labelOf(vehicleClass))}{sharing ? dc("· {{value0}}", {value0: (tr("Sharing"))}) : dc("· {{value0}}", {value0: (tr("Solo"))})}{safeRoute && safeRouteInfo?.available ? dc("· {{value0}}", {value0: (tr("Safer route"))}) : ""}{needsCarrier ? dc("· {{value0}}", {value0: (tr("Carrier"))}) : ""}</h4>
                                            {/* re-priced on every pin adjust, so it
                                                    skeletons rather than flashing ₹— */}
                                            {pricing && fareFor(vehicleClass) == null
                                                ? <Skeleton className="h-5 sm:h-6 w-16 sm:w-20" />
                                                : <h4 className="text-base sm:text-xl font-semibold">{label(vehicleClass, sharing ? "sharing" : "solo")}</h4>}
                                        </div>
                                    </>
                                )}
                            </div>
                            <Button
                                onClick={handleConfirmLocation}
                                prop={{ type: "button", size: "action", width: "100%", loading }}
                                className="w-full"
                            >
                                <span>{loading ? tr("Booking...") : bookAfterConfirm ? tr("Confirm pickup") : `${tr("Confirm")} ${confirmTarget === "pickup" ? tr("pickup") : tr("drop")} ${tr("location")}`}</span>
                            </Button>
                            {/* Same wording as the booking step — this is the
                                    last screen before the ride is created, so it
                                    must not state softer terms than the one before. */}
                            <p className="text-xs sm:text-sm leading-snug text-[var(--text-muted)]">
                                {scheduledTime
                                    ? tr("Scheduled rides take a 10% advance. If a cancellation fee applies near pickup, it is 10% of fare up to ₹100; listed valid reasons are free and the remaining advance is refunded.")
                                    : tr("Ride Now cancellation is free before the trip starts.")}
                            </p>
                        </div>
                    </div>
                </BackgroundPanel>

                {/* The one panel that becomes a draggable sheet on phones:
                        it sits over a full-bleed map and its content is taller
                        than a phone, so collapsed/half/expanded is a real
                        choice. `duration` covers the exit spring, which takes
                        longer to settle than the 250ms wipe it replaces.

                        Opens at the shared full-content stop — see
                        SHEET_INITIAL_SNAP, which the Book bar mirrors below.

                        Deliberately NOT applied to the confirmLocation panel
                        below-  its map is clipped to `bottom-[270px]` so the
                        map's centre is the centre of the VISIBLE area, and that
                        centre is the coordinate the pin confirms. A sheet
                        floating over a full-bleed map there would move the
                        pin.

                        max-sm:pb-0: as a sheet, this panel's bottom edge is
                        already the Book bar's top edge, and the scroll region is
                        flex-1 of the padding box — 24px there doesn't pad the
                        scroll, it shortens it, so the last card was clipped with
                        a dead band beneath it. Desktop keeps py-6; it isn't a
                        scroller. */}
                <BackgroundPanel
                    sheet
                    fillAvailable
                    duration={420}
                    bottomInset={pinBookBar ? bookBarHeight : 0}
                    expandedTopGap={0}
                    // Keep the contentKey because the fare body still changes
                    // after mount and its scroll range has to be refreshed when
                    // pricing/notices arrive, even though expanded now fills the
                    // available viewport like the other primary booking sheets.
                    contentKey={`${showsBookForm}-${pricing}-${fareNotices.length}`}
                    // Fired on settle, not per frame — the Book bar below
                    // sheds its toggles and fine print at `collapsed`, and
                    // the bar shrinking feeds straight back in as a smaller
                    // bottomInset (measured above), so the sheet springs
                    // down into the space the bar just gave up.
                    onSnapChange={setSheetSnap}
                    show={step === "vehicleType"}
                    className="z-1 sm:z-0 sm:overflow-hidden py-6 max-sm:pb-0 text-left sm:px-[9%] md:px-[5%] xl:px-[13%] flex flex-col sm:flex-row sm:justify-center lg:justify-between items-center"
                >
                    {/* Zoomed-out full-route view; markers are clickable to
                            adjust either endpoint. Guarded on `step` so the
                            singleton map moves out promptly on step change. */}
                    {!isMobile && step === "vehicleType" && (
                        <GoogleMap center={pickupPoint} zoom={12} onMapReady={setMapApi} className={MAP_CLASSES} />
                    )}

                    {(!isMobile || sheetSnap !== "expanded") && (
                    <IconButton onClick={() => navigate('/')} aria-label={dc("Back")} compact="mobile" className="max-sm:-top-12 max-sm:left-4 max-sm:my-1 flex absolute z-20 sm:left-5 sm:top-6"><Icon path={mdiKeyboardBackspace} size={1.2} /></IconButton>
                    )}
                    {/* Bounds the column to the sheet's height on phones, so the
                            scroll area inside it has something to be `flex-1` of.
                            sm:contents removes it from layout entirely from the sm
                            breakpoint up, so the desktop side panel is laid out
                            exactly as it was before the sheet existed. */}
                    <div className="w-full flex-1 min-h-0 flex flex-col items-center sm:contents">
                        {/* flex-1, not h-full: the grabber is a sibling above this,
                            so a percentage height would overflow the panel by the
                            grabber's own height and push the last of the content
                            below the sheet's bottom edge. Claiming the remaining
                            space instead leaves the title block its size and gives
                            everything else to the scroll area. */}
                        {/* gap-2 on phones rather than STACK's gap-6: the title and
                            the chip are a header, and 24px under them pushed the
                            first fare card most of the way down the collapsed
                            sheet. Desktop keeps the full rhythm.

                            8px here against 12px inside the header block below is
                            the whole grouping on phones: the chip is closer to what
                            it qualifies (the tolls pill, then the prices) than to
                            the title it hangs under. */}
                        <div className={`relative z-10 sm:order-1 flex flex-col justify-end sm:justify-center items-center sm:items-start gap-2 sm:gap-8 w-full sm:w-auto flex-1 min-h-0 sm:flex-initial sm:h-auto`}>
                            <div className={`flex flex-col justify-center items-center sm:items-start gap-3 sm:gap-2 ${COL}`}>
                                <h2 className={`w-full min-w-0 text-left [overflow-wrap:anywhere] ${TITLE}`}>{tr("Choose a ride")}</h2>
                                {/* Route metrics land with the estimate, so the chip
                                    holds its place while that is in flight rather
                                    than popping in and pushing the cards down.
                                    Only while pricing — a route that resolves
                                    without metrics shows nothing, as before.

                                    Desktop hangs the fare notices off the same
                                    row: the chip and the pills are the only two
                                    things on this screen that describe the trip
                                    rather than sell it, and both are content-sized
                                    chips already. flex-wrap, because two notices
                                    plus the chip don't fit the column's 377px —
                                    they drop to a second line rather than
                                    squeezing the metrics. Phones keep theirs at
                                    the top of the scroll area: the header there is
                                    pinned above the fare cards, and a wrapped
                                    second row of it eats the collapsed sheet.

                                    The whole row is guarded, not just its
                                    contents — an empty flex box here would still
                                    be paid for by the parent's gap. */}
                                {(pricing || distanceKm != null || (!isMobile && showsBookForm && fareNotices.length > 0)) && (
                                    <div className="w-full flex flex-wrap justify-start items-center gap-2">
                                        {(pricing && distanceKm == null) ? (
                                            /* sized to the real chip (py-1 + hairline
                                               + line box) so nothing shifts when the
                                               metrics land */
                                            <Skeleton rounded="rounded-full" className="h-[30px] sm:h-[34px] w-[130px] sm:w-[145px]" />
                                        ) : distanceKm != null && (
                                            <div className="rounded-full bg-[var(--background-muted)] px-3 py-1.5 text-xs whitespace-nowrap text-[var(--text-muted)]">
                                                Drop by 12:46PM
                                            </div>
                                        )}
                                        {/* Only alongside a form: on the unpriced and
                                            failed routes there is no fare for them to
                                            qualify, and `fareSource` can still be the
                                            last route's. */}
                                        {!isMobile && showsBookForm && fareNotices.map(text => (
                                            <NoticePill key={text} dense>{text}</NoticePill>
                                        ))}
                                    </div>
                                )}
                            </div>

                            {/* The scroll region, phones only: everything from the
                                vehicle groups down. The title and the distance chip
                                sit above it and stay put — they say what the screen
                                is and what it's pricing, which is exactly what you
                                don't want scrolling away while you compare fares.

                                sm:contents drops this element on desktop, where the
                                side panel is short enough not to need it. */}
                            <div
                                data-page-scroll="booking-vehicles"
                                data-sheet-scroll
                                className="w-full min-h-0 flex-1 flex flex-col items-center overscroll-contain sm:contents"
                            >
                                {!hasRoute ? (
                                    <div className={COL}>
                                        <EmptyState
                                            tone="dark"
                                            align="sm-left"
                                            title={tr("No route set")}
                                            message={tr("Tell us where you're starting from and where you're headed, and we'll price it.")}
                                            action={{ label: tr("Set your route"), onClick: () => navigate('/') }}
                                        />
                                    </div>
                                ) : estimateError ? (
                                    <div className={COL}>
                                        <FailureState
                                            tone="dark"
                                            align="sm-left"
                                            title={tr("Couldn't price this route")}
                                            detail={estimateError}
                                            onRetry={() => fetchEstimate()}
                                            retrying={pricing}
                                            secondaryAction={{ label: tr("Change your route"), onClick: () => navigate('/') }}
                                        />
                                    </div>
                                ) : routeUnpriced ? (
                                    <div className={COL}>
                                        {/* Deliberately not a fallback price. A placeholder
                                        here is what once charged ₹400 for a trip the
                                        rate card prices at ₹1800 — so an unpriced
                                        route asks a human instead of guessing. */}
                                        <EmptyState
                                            tone="dark"
                                            align="sm-left"
                                            title={tr("We don't price this route yet")}
                                            message={tr("This drop-off isn't on our rate card. Message us and we'll quote it by hand.")}
                                            action={{
                                                label: tr("Ask us for a fare"),
                                                onClick: () => openSupportWhatsApp(
                                                    `Hi, I'd like a fare for ${pickupLocation} to ${dropLocation}.`
                                                ),
                                            }}
                                            secondaryAction={{ label: tr("Change your route"), onClick: () => navigate('/') }}
                                        />
                                    </div>
                                ) : (
                                    <form id={BOOK_FORM_ID} className={`flex flex-col justify-center items-stretch gap-2 ${COL}`} noValidate onSubmit={handleSubmit}>
                                        {/* Two cars per category, under a heading that
                                    names it. The category is what the rider
                                    recognises ("Cab XL"); the class under it is
                                    the actual car and the thing that gets priced,
                                    matched to a driver and stored on the booking.
                                    The list comes from constants/vehicles.js, so
                                    a new car appears here by editing that map. */}
                                        {/* Phones show what the fare already covers at the
                                    top of the scroll area, so it's read before the
                                    prices it explains rather than after them.
                                    Desktop keeps them beside the distance chip in
                                    the header, where the whole form is visible at
                                    once. */}
                                        {isMobile && fareNotices.length > 0 && (
                                            // Set off underneath, on top of the form's own
                                            // gap-2: the pill is a note about the whole list,
                                            // so it needs more air than the list's own
                                            // headings have — tight there and it reads as a
                                            // label for Cab Economy. Nothing above it: the
                                            // 8px the header's own gap gives is deliberate,
                                            // and a margin here would undo it.
                                            // Centred, like the chip it hangs under: the two
                                            // are one block describing the trip, and a
                                            // left-aligned pill under a centred chip reads as
                                            // a stray heading for the list below it.
                                            <div className="w-full mb-3 flex flex-col items-start gap-1.5">
                                                {fareNotices.map(text => <NoticePill key={text}>{text}</NoticePill>)}
                                            </div>
                                        )}

                                        {/* max-sm:pb-6 gives the last card the 24px the panel
                                    gave up with max-sm:pb-0. Padding on the panel
                                    shortened the scroller instead of padding it (see
                                    there); on a child of the scroller it is scrollable
                                    space, so SUV Premium clears the Book bar's top
                                    edge and doesn't sit flush against it. Phones only
                                    — desktop has the options row underneath and
                                    doesn't scroll.

                                    sm:gap-2 collapses the gap BETWEEN groups to the
                                    gap inside one: with the headings gone on desktop
                                    the seam had nothing left to separate, and 16px
                                    between cards 2 and 3 of an unlabelled list reads
                                    as an accident. */}
                                        <div className="flex flex-col items-stretch gap-4 sm:gap-2 max-sm:pb-6">
                                            {VEHICLE_CATEGORIES.map(group => (
                                                <div key={group.category} className="flex flex-col items-stretch gap-2">
                                                    {/* Phones only. The heading is what makes
                                                a scrolled list navigable — you land
                                                mid-list and it says where you are.
                                                Desktop shows all four cards at once,
                                                so it's a label for something already
                                                in view. */}
                                                    {isMobile && (
                                                        <h3 className="px-1 text-xs font-semibold uppercase tracking-[0.08em] text-[var(--text-muted)]">
                                                            {tr(group.category)}
                                                        </h3>
                                                    )}
                                                    {group.classes.map(cls => vehicleCard(
                                                        cls, labelOf(cls), seatsOf(cls),
                                                        label(cls, "solo"), label(cls, "sharing"), imageOf(cls),
                                                    ))}
                                                </div>
                                            ))}
                                        </div>

                                        {/* The three ride preferences used to be a card of
                                    rows here on desktop and columns in the phone
                                    bar. They are the columns at both breakpoints
                                    now — see bookAction, which renders them
                                    directly above the button they re-price. */}

                                        {/* The fare notices used to sit here on desktop,
                                    under the preferences card. They're beside the
                                    distance chip in the header now — see there.
                                    Phones keep theirs at the top of this scroll
                                    area, above the prices they explain. */}

                                        {/* On phones the CTA is rendered outside this form,
                                    pinned below the sheet — see bookAction. */}
                                        {!isMobile && bookAction}
                                    </form>
                                )}
                            </div>
                        </div>
                    </div>
                </BackgroundPanel>

                {/* The Book bar, phones only. Pinned to the bottom of the
                        viewport with the sheet resting on top of it, so the CTA
                        is reachable at every snap point instead of only once the
                        rider has dragged the sheet up far enough to find it.

                        Same background as the panel and no top rounding, so the
                        two read as one surface with a fixed footer rather than as
                        a bar floating under a card. Its height is measured and
                        handed back as the sheet's bottomInset — nothing here
                        assumes a number. */}
                {pinBookBar && (
                    <div
                        ref={bookBarRef}
                        className="absolute inset-x-0 bottom-0 z-2 flex justify-center border-t border-[var(--ink)]/10 bg-immersive px-[7vw] pt-3 pb-[calc(1.25rem+env(safe-area-inset-bottom))]"
                    >
                        <div className={COL}>{bookAction}</div>
                    </div>
                )}

                {/* The options sheet, phones only — a page-level surface
                        over the fare sheet and the Book bar both, which is why
                        it is mounted here rather than beside the line that
                        opens it. Kept mounted with the bar so its exit spring
                        can play; `open` is what shows it. */}
                {pinBookBar && (
                    <RideOptionsSheet
                        options={rideOptions}
                        open={optionsOpen}
                        onClose={closeRideOptions}
                    />
                )}
            </>
        </div>
    );
};

export default VehicleSelect
