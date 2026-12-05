import { createRequest } from "./request";
const BASE_URL = import.meta.env.VITE_API_BASE_URL || "http://localhost:5000";

const request = createRequest(BASE_URL);

export const getMe             = (getToken)              => request("/api/users/me", { getToken });
export const getResponsibilityCase = (caseId, getToken, signal) => request(`/api/admin/responsibility/cases/${encodeURIComponent(caseId)}`, { getToken, signal });
export const getResponsibilityCases = (filters, getToken, signal) => request(`/api/admin/responsibility/cases${toQuery(filters)}`, { getToken, signal });
export const reviewResponsibility = (caseId, action, body, getToken) => {
    if (!['review', 'appeal-review'].includes(action)) throw new Error('Unknown review action');
    return request(`/api/admin/responsibility/cases/${encodeURIComponent(caseId)}/${action}`, { method: 'POST', body, getToken });
};
export const createMe          = (name, getToken)        => request("/api/users/me", { method: "POST", body: { name }, getToken });
export const getPreferences    = (getToken)              => request("/api/users/me/preferences", { getToken });
export const updatePreferences = (body, getToken)        => request("/api/users/me/preferences", { method: "PUT", body, getToken });
export const estimateFare      = (pickupAddress, dropAddress, vehicleClass, pickupCoords, dropCoords, preferSafeRoute, needsCarrier, getToken, couponId) => request("/api/fare/estimate", { method: "POST", body: { pickupAddress, dropAddress, vehicleClass, pickupCoords, dropCoords, preferSafeRoute, needsCarrier, couponId }, getToken });
export const getOffers = (getToken) => request("/api/users/me/offers", { getToken });
export const createBooking     = (data, getToken)        => request("/api/bookings", { method: "POST", body: data, getToken });
export const getNearbyDrivers  = (pickupCoords, vehicleClass, getToken) => request(`/api/bookings/nearby-drivers?lat=${encodeURIComponent(pickupCoords.lat)}&lng=${encodeURIComponent(pickupCoords.lng)}${vehicleClass ? `&vehicleClass=${encodeURIComponent(vehicleClass)}` : ''}`, { getToken });
export const cancelBooking     = (bookingId, expectedCancellationCharge, cancellationReason, getToken) => request("/api/bookings/cancel", { method: "POST", body: { bookingId, expectedCancellationCharge, cancellationReason }, getToken});
export const submitRideComplaint = (bookingId, reasons, getToken) => request(`/api/bookings/${encodeURIComponent(bookingId)}/complaint`, { method: "POST", body: { reasons }, getToken });
export const createScheduledAdvanceOrder = (bookingId, getToken) => request(`/api/bookings/${bookingId}/scheduled-advance/order`, { method: "POST", getToken });
export const createScheduledFinalOrder = (bookingId, getToken) => request(`/api/bookings/${bookingId}/scheduled-final/order`, { method: "POST", getToken });
export const recordScheduledFinalCashPayment = (bookingId, getToken) => request(`/api/bookings/${bookingId}/scheduled-final/cash`, { method: "POST", getToken });
export const createRideNowFinalOrder = (bookingId, getToken) => request(`/api/bookings/${bookingId}/ride-now-final/order`, { method: "POST", getToken });
export const recordRideNowCashPayment = (bookingId, getToken) => request(`/api/bookings/${bookingId}/ride-now-final/cash`, { method: "POST", getToken });
export const verifyPayment = (paymentId, response, getToken) => request(`/api/payments/${paymentId}/verify`, { method: "POST", body: response, getToken });
export const getBookingStatus  = (id, getToken, signal)  => request(`/api/bookings/${id}/status`, { getToken, signal });
export const requestReassignment = (id, getToken)        => request(`/api/bookings/${encodeURIComponent(id)}/request-reassignment`, { method: "POST", getToken });
export const shareBooking      = (id, getToken)          => request(`/api/bookings/${id}/share`, { method: "POST", getToken });
export const unshareBooking    = (id, getToken)          => request(`/api/bookings/${id}/share`, { method: "DELETE", getToken });
// No getToken, and that is the feature: the person following a shared ride has no
// account. The token in the path is the whole of the authorisation.
export const getSharedTrip     = (token)                 => request(`/api/share/${encodeURIComponent(token)}`);
export const getMyRideSummary  = (getToken)              => request("/api/bookings/my-rides-summary", { getToken });
export const getMyBookings     = (filters, getToken)     => request(`/api/bookings/my-bookings${toQuery(filters)}`, { getToken });
export const sendOtp           = (phone, intent)         => request("/api/auth/send-otp", { method: "POST", body: { phone, intent } });
export const verifyOtp         = (phone, otp, intent)    => request("/api/auth/verify-otp", { method: "POST", body: { phone, otp, intent } });
export const checkName         = (name)                  => request("/api/auth/check-name", { method: "POST", body: { name } });
export const updateGender      = (gender, getToken)      => request("/api/users/me/updateGender", { method: "POST", body: { gender }, getToken });
export const updateEmergencyContact = (emergencyContact, getToken) => request("/api/users/me/updateEmergencyContact", { method: "POST", body: { emergencyContact }, getToken });
export const updateDOB         = (dob, getToken)         => request("/api/users/me/updateDOB", { method: "POST", body: { dob }, getToken });
export const deleteMe          = (getToken)              => request("/api/users/me", { method: "DELETE", getToken });
export const placesAutoComplete = (input)                => request(`/api/googleAPI/autocomplete?input=${encodeURIComponent(input)}`);
export const placeDetails      = (placeId)               => request(`/api/googleAPI/details/${encodeURIComponent(placeId)}`);
export const reverseGeocode    = (lat, lng)              => request(`/api/googleAPI/reverse-geocode?lat=${lat}&lng=${lng}`);
export const getRecentPlaces   = (getToken)              => request("/api/users/me/recent-places", { getToken });
export const getSavedPlaces    = (getToken)              => request("/api/users/me/saved-places", { getToken });
// Upserts: pass an id to update that row, omit it to create.
export const saveSavedPlace    = (place, getToken)       => request("/api/users/me/saved-places", { method: "PUT", body: place, getToken });
export const deleteSavedPlace  = (id, getToken)          => request(`/api/users/me/saved-places/${encodeURIComponent(id)}`, { method: "DELETE", getToken });
// filters: query-param object; empty values are dropped before serializing.
const toQuery = (filters = {}) => {
    const params = new URLSearchParams();
    for (const [key, value] of Object.entries(filters)) {
        if (value !== undefined && value !== null && value !== "") params.set(key, value);
    }
    const qs = params.toString();
    return qs ? `?${qs}` : "";
};
export const getBookings       = (filters, getToken)     => request(`/api/admin/booking${toQuery(filters)}`, { getToken });
export const getDrivers        = (filters, getToken)     => request(`/api/admin/driver${toQuery(filters)}`, { getToken });
export const getUsers          = (filters, getToken)     => request(`/api/admin/user${toQuery(filters)}`, { getToken });
export const getFareZones      = (getToken)              => request("/api/admin/zones", { getToken });
export const saveFareZones     = (zones, getToken)       => request("/api/admin/zones", { method: "PUT", body: zones, getToken });

// A captain's paperwork, for review. Each document comes back with a `url` that
// is null for anything the file check has not cleared — the server fails closed
// and this client does not second-guess it, so "no link" means "not viewable",
// never "fetch it another way".
export const getDriverDocuments = (driverId, getToken)   => request(`/api/admin/drivers/${driverId}/documents`, { getToken });

// `status` is 'approved' or 'rejected'. A rejection needs a reason: the captain
// is shown it verbatim, and one without a reason is a document he re-uploads
// unchanged. The server refuses the review outright if the file check has not
// cleared, so the caller must not offer the buttons for those.
export const reviewDocument     = (documentId, body, getToken) =>
    request(`/api/admin/documents/${documentId}`, { method: "PATCH", body, getToken });

// `{ suspended: true, reason }` to stop a captain driving, `{ suspended: false }`
// to let him back on. Separate from verification, which is derived from his
// documents and is still "approved" while he is suspended — see routes/admin.ts.
export const setDriverSuspension = (driverId, body, getToken) =>
    request(`/api/admin/drivers/${driverId}/suspension`, { method: "PATCH", body, getToken });

// `{ group: 'rcs' }` to move a captain into the fleet, `{ group: 'partner' }` to
// move him back out. Dispatch order only — it changes who is offered a ride first,
// not whether he may be offered one at all. 'admin' is not a value this accepts:
// the owner's row is what the owner-first hold resolves to, and the server refuses
// it with a 409. See routes/admin.ts.
export const setDriverGroup      = (driverId, body, getToken) =>
    request(`/api/admin/drivers/${driverId}/group`, { method: "PATCH", body, getToken });

export const getDriverFinance = (driverId, getToken) =>
    request(`/api/admin/drivers/${encodeURIComponent(driverId)}/finance`, { getToken });
export const setPayoutVerification = (driverId, verified, getToken) =>
    request(`/api/admin/drivers/${encodeURIComponent(driverId)}/payout-account/verification`, { method: "PUT", body: { verified }, getToken });
export const postDriverFinanceAdjustment = (driverId, body, getToken) =>
    request(`/api/admin/drivers/${encodeURIComponent(driverId)}/finance/adjustment`, { method: "POST", body, getToken });
export const getFinanceReconciliation = (getToken) =>
    request('/api/admin/finance/reconciliation', { getToken });
export const repairDriverFinance = (driverId, body, getToken) =>
    request(`/api/admin/drivers/${encodeURIComponent(driverId)}/finance/repair`, { method: "POST", body, getToken });
export const getPayoutBatches = (getToken) =>
    request('/api/admin/finance/payout-batches', { getToken });
export const createPayoutBatch = (body, getToken) =>
    request('/api/admin/finance/payout-batches', { method: "POST", body, getToken });
export const executePayoutBatch = (batchId, getToken) =>
    request(`/api/admin/finance/payout-batches/${encodeURIComponent(batchId)}/execute`, { method: "POST", getToken });
export const refreshPayout = (payoutId, getToken) =>
    request(`/api/admin/finance/payouts/${encodeURIComponent(payoutId)}/refresh`, { method: "POST", getToken });

// Streams a PDF, so it can't use request() (which parses JSON); fetch a Blob.
export const downloadMyData = async (getToken) => {
    const token = await getToken();
    const res = await fetch(`${BASE_URL}/api/users/me/download`, {
        headers: { Authorization: `Bearer ${token}` },
    });
    if (!res.ok) {
        const data = await res.json().catch(() => ({}));
        return { error: data.error || `Server error (${res.status})` };
    }
    return { blob: await res.blob() };
};
