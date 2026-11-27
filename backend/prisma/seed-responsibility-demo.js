import './use-development-database.js' // must load before db/prisma.js
import { prisma } from '../db/prisma.js'
import { createResponsibilityEvidence } from '../services/responsibilityEvidence.js'
import { responsibilityEvidenceHash } from '../services/responsibilityAnalyst.js'

// Dummy responsibility cases for looking at the admin review pages locally.
//
//   node --import tsx prisma/seed-responsibility-demo.js            add (or refresh) the demo cases
//   node --import tsx prisma/seed-responsibility-demo.js --remove   delete them again
//
// It only ever writes to the DEVELOPMENT database (see use-development-database.js;
// --production is not accepted). Every case id starts with
// "demo-review:" and every booking id with "demo-bk-", so they are easy to
// find and remove. No shadow analysis is queued, so no AI provider is called.
//
// The evidence is invented but shaped exactly like what the real detectors
// record (see driverCancellations.js and lifecycleIncidentEvidence.js).

const PREFIX = 'demo-review:'
const remove = process.argv.includes('--remove')

const HOUR = 3_600_000
const DAY = 24 * HOUR
// Whole minutes, so every time on the page reads like a real one.
const now = Math.floor(Date.now() / 60_000) * 60_000
const at = ms => new Date(now - ms)

// Bengaluru pickups, so maps and distances read sensibly.
const places = {
  indiranagar: { latitude: 12.9719, longitude: 77.6412 },
  koramangala: { latitude: 12.9352, longitude: 77.6245 },
  whitefield: { latitude: 12.9698, longitude: 77.7500 },
  hebbal: { latitude: 13.0358, longitude: 77.5970 },
  jayanagar: { latitude: 12.9250, longitude: 77.5938 },
  airport: { latitude: 13.1986, longitude: 77.7066 },
}

function buildCase(spec) {
  const occurred = at(spec.ago)
  const scheduled = spec.scheduledIn == null ? null : new Date(occurred.getTime() + spec.scheduledIn)
  const caseId = `${PREFIX}${spec.slug}`
  const evidence = createResponsibilityEvidence({ caseId, caseType: spec.caseType, bookingId: spec.bookingId,
    scheduledAt: scheduled, occurredAt: occurred, clock: { now: () => occurred } })
  const record = (entry) => evidence.record({ observedAt: occurred, receivedAt: occurred, ...entry })
  const minutes = m => new Date(occurred.getTime() - m * 60_000).toISOString()

  record({ category: 'booking', kind: spec.bookingKind ?? 'booking_state_at_incident', source: `booking:${spec.bookingId}`,
    value: { bookingId: spec.bookingId, userId: 'demo-rider-001', status: spec.bookingStatus ?? 'assigned',
      scheduledAt: scheduled?.toISOString() ?? null, confirmedAt: minutes(42), authoritativeFarePaise: spec.farePaise ?? 48_500,
      fareBasis: 'BOOKING_FARE_AT_INCIDENT', pickup: spec.pickup, drop: spec.drop } })
  if (spec.driverId) {
    record({ category: 'assignment', kind: 'assigned_driver_at_incident', source: `booking:${spec.bookingId}`,
      value: { driverId: spec.driverId, fromStatus: spec.bookingStatus ?? 'assigned', confirmedAt: minutes(42),
        driverAssignedAt: minutes(35), expectedPickupAt: minutes(spec.lateBy ? -0 : -8), reachedAt: spec.reached ? minutes(4) : null,
        reachedLocationObservedAt: spec.reached ? minutes(4) : null } })
  } else {
    record({ category: 'assignment', kind: 'assignment_attempts_exhausted', source: `dispatch:${spec.bookingId}`,
      value: { attempts: 4, candidatesNotified: 9, lastAttemptAt: minutes(2), driverId: null } })
  }
  for (const extra of spec.extra ?? []) record({ ...extra, value: extra.value(minutes) })
  if (spec.location !== false && spec.driverId) {
    const loc = spec.location ?? places.koramangala
    record({ category: 'location', kind: 'location_snapshot_at_incident', source: `driver_location:${spec.driverId}`,
      observedAt: new Date(occurred.getTime() - (spec.locationAgeMs ?? 40_000)),
      value: { driverId: spec.driverId, ...loc, accuracyMeters: spec.accuracy ?? 12, heading: 210, speedKph: 18,
        observedAt: new Date(occurred.getTime() - (spec.locationAgeMs ?? 40_000)).toISOString(), receivedAt: occurred.toISOString() },
      quality: { invalid: false, provenance: 'present', observationTimeKnown: true, ageMs: spec.locationAgeMs ?? 40_000,
        stale: (spec.locationAgeMs ?? 40_000) > 120_000 } })
  }
  if (spec.driverId) {
    record({ category: 'connectivity', kind: 'account_online_flag_at_incident', source: `driver:${spec.driverId}`,
      value: { isOnline: spec.online ?? true }, quality: { reachability: 'UNKNOWN', historicalConnectivity: 'UNAVAILABLE' } })
  }
  if (spec.route) {
    record({ category: 'routing', kind: 'persisted_route_observation', source: `route_observation:${spec.slug}-1`,
      observedAt: new Date(occurred.getTime() - 20 * 60_000),
      value: { provider: 'google_routes', etaSeconds: spec.route.eta, distanceMeters: spec.route.distance,
        calculatedAt: minutes(20), trafficModel: 'BEST_GUESS' } })
  } else {
    record({ category: 'routing', kind: 'route_history_unavailable', source: `booking:${spec.bookingId}`, availability: 'unknown' })
  }
  record({ category: 'notification', kind: 'persisted_notification_delivery', source: `notification_delivery:${spec.slug}-1`,
    observedAt: new Date(occurred.getTime() - 30 * 60_000),
    value: { channel: 'whatsapp', template: 'ride_driver_assigned', recipient: 'rider', status: 'delivered',
      attemptedAt: minutes(31), providerStatusAt: minutes(30) } })
  record({ category: 'feasibility', kind: 'observed_driver_commitments', source: `driver_commitments:${spec.driverId ?? 'unassigned'}`,
    value: { driverId: spec.driverId ?? null, commitments: spec.commitments ?? [], assessment: 'UNASSESSED' } })

  const snapshot = evidence.snapshot()
  return {
    id: caseId, sourceKey: caseId, bookingId: spec.bookingId, caseType: spec.caseType, state: spec.state,
    evidenceVersion: snapshot.evidenceVersion, evidenceHash: responsibilityEvidenceHash(snapshot),
    evidenceSnapshot: snapshot, scheduledAt: scheduled, occurredAt: occurred, createdAt: occurred,
  }
}

const cases = [
  { slug: 'driver-cancelled-airport', caseType: 'DRIVER_CANCELLATION', state: 'NEEDS_ADMIN_REVIEW', ago: 2 * HOUR,
    bookingId: 'demo-bk-1001', driverId: 'demo-driver-ravi', pickup: 'Indiranagar 100 Ft Rd', drop: 'Kempegowda Airport T1',
    farePaise: 112_000, scheduledIn: 50 * 60_000, location: places.indiranagar, route: { eta: 1_080, distance: 6_400 },
    bookingKind: 'booking_state_at_driver_cancellation',
    extra: [{ category: 'cancellation', kind: 'driver_cancellation_recorded', source: 'driver_cancellation:demo-1001',
      value: m => ({ cancellationId: 'demo-1001', initiator: 'driver', reason: 'VEHICLE_ISSUE', otherReason: 'Flat tyre near Domlur', createdAt: m(0) }) }] },
  { slug: 'rider-cancelled-after-arrival', caseType: 'RIDER_CANCELLATION', state: 'NEEDS_ADMIN_REVIEW', ago: 2 * DAY + 3 * HOUR,
    bookingId: 'demo-bk-1002', driverId: 'demo-driver-meena', pickup: 'Koramangala 5th Block', drop: 'MG Road Metro',
    farePaise: 31_500, reached: true, bookingStatus: 'reached', route: { eta: 0, distance: 40 },
    bookingKind: 'booking_state_at_customer_transition',
    extra: [{ category: 'cancellation', kind: 'committed_customer_transition', source: 'rider-cancellation:demo-bk-1002',
      value: m => ({ initiator: 'rider', fromStatus: 'reached', toStatus: 'cancelled', reason: 'Plans changed', at: m(0), waitedSeconds: 540 }) }] },
  { slug: 'driver-late-whitefield', caseType: 'DRIVER_LATE', state: 'AI_REVIEW', ago: 5 * DAY,
    bookingId: 'demo-bk-1003', driverId: 'demo-driver-arjun', pickup: 'ITPL Main Rd, Whitefield', drop: 'Bellandur',
    farePaise: 39_800, lateBy: true, location: places.whitefield, route: { eta: 1_500, distance: 9_200 },
    extra: [{ category: 'progress', kind: 'committed_customer_transition', source: 'driver-late:demo-bk-1003',
      value: m => ({ initiator: 'rider', kind: 'LATE_ARRIVAL_REPORTED', expectedPickupAt: m(25), reportedAt: m(0), minutesLate: 25 }) }] },
  { slug: 'failed-pickup-hebbal', caseType: 'FAILED_PICKUP', state: 'EVIDENCE_COLLECTING', ago: 5 * HOUR,
    bookingId: 'demo-bk-1004', driverId: 'demo-driver-salim', pickup: 'Hebbal Flyover service road', drop: 'Yelahanka New Town',
    farePaise: 42_000, reached: true, bookingStatus: 'reached', location: places.hebbal, locationAgeMs: 260_000, accuracy: 85,
    extra: [{ category: 'progress', kind: 'pickup_not_completed', source: 'trip:demo-bk-1004',
      value: m => ({ initiator: 'driver', reachedAt: m(14), noShowMarkedAt: m(0), callsAttempted: 3 }) }] },
  { slug: 'driver-offline-jayanagar', caseType: 'DRIVER_OFFLINE', state: 'POLICY_EVALUATION', ago: 12 * DAY,
    bookingId: 'demo-bk-1005', driverId: 'demo-driver-kiran', pickup: 'Jayanagar 4th Block', drop: 'Banashankari',
    farePaise: 22_500, online: false, location: places.jayanagar, locationAgeMs: 900_000,
    commitments: [{ id: 'demo-bk-0998', status: 'started', scheduledAt: null, startedAt: new Date(now - 12 * DAY - 20 * 60_000).toISOString() }] },
  { slug: 'no-driver-found-airport', caseType: 'PLATFORM_ASSIGNMENT_FAILURE', state: 'NEEDS_ADMIN_REVIEW', ago: 20 * DAY,
    bookingId: 'demo-bk-1006', driverId: null, pickup: 'Kempegowda Airport T2', drop: 'Whitefield', farePaise: 138_000,
    scheduledIn: 30 * 60_000, location: false, bookingStatus: 'confirmed' },
]

try {
  if (remove) {
    const { count } = await prisma.responsibilityCase.deleteMany({ where: { id: { startsWith: PREFIX } } })
    console.log(`Removed ${count} demo responsibility case(s).`)
  } else {
    for (const spec of cases) {
      const data = buildCase(spec)
      await prisma.responsibilityCase.upsert({ where: { id: data.id }, update: data, create: data })
      console.log(`${data.state.padEnd(20)} ${data.caseType.padEnd(28)} ${data.id}`)
    }
    console.log(`\n${cases.length} demo cases are in the development database. Remove them with --remove.`)
  }
} finally {
  await prisma.$disconnect()
}
