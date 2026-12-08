import test from 'node:test'
import assert from 'node:assert/strict'
import { compareBookingsByRideTime, effectiveRideTimeMs, findBookingsOrderedByRideTime } from '../lib/bookingHistory.js'

const sampleRows = [
    // Immediate ride requested at 13:25 (displayed as 13:25)
    { id: 'b-instant', createdAt: new Date('2026-09-17T13:25:00Z'), scheduledAt: null },
    // Scheduled ride booked earlier at 13:23, for 14:00 (displayed as 14:00)
    { id: 'b-sched-late', createdAt: new Date('2026-09-17T13:23:00Z'), scheduledAt: new Date('2026-09-17T14:00:00Z') },
    // Scheduled ride booked at 13:07, for 13:45 (displayed as 13:45)
    { id: 'b-sched-mid', createdAt: new Date('2026-09-17T13:07:00Z'), scheduledAt: new Date('2026-09-17T13:45:00Z') },
    // Newer immediate ride on Nov 25
    { id: 'b-nov', createdAt: new Date('2026-11-25T10:18:00Z'), scheduledAt: null },
]

test('effectiveRideTimeMs prefers scheduledAt over createdAt', () => {
    assert.equal(effectiveRideTimeMs(sampleRows[0]), new Date('2026-09-17T13:25:00Z').getTime())
    assert.equal(effectiveRideTimeMs(sampleRows[1]), new Date('2026-09-17T14:00:00Z').getTime())
})

test('compareBookingsByRideTime orders newest to oldest on desc and reverses on asc', () => {
    const descIds = [...sampleRows].sort((a, b) => compareBookingsByRideTime(a, b, 'desc')).map((r) => r.id)
    assert.deepEqual(descIds, ['b-nov', 'b-sched-late', 'b-sched-mid', 'b-instant'])

    const ascIds = [...sampleRows].sort((a, b) => compareBookingsByRideTime(a, b, 'asc')).map((r) => r.id)
    assert.deepEqual(ascIds, ['b-instant', 'b-sched-mid', 'b-sched-late', 'b-nov'])
})

test('compareBookingsByRideTime breaks ties by createdAt then id', () => {
    const tied = [
        { id: 'b-1', createdAt: new Date('2026-10-01T10:00:00Z'), scheduledAt: new Date('2026-10-02T09:00:00Z') },
        { id: 'b-2', createdAt: new Date('2026-10-01T12:00:00Z'), scheduledAt: new Date('2026-10-02T09:00:00Z') },
        { id: 'b-3', createdAt: new Date('2026-10-01T12:00:00Z'), scheduledAt: new Date('2026-10-02T09:00:00Z') },
    ]
    assert.deepEqual(
        [...tied].sort((a, b) => compareBookingsByRideTime(a, b, 'desc')).map((r) => r.id),
        ['b-3', 'b-2', 'b-1'],
    )
    assert.deepEqual(
        [...tied].sort((a, b) => compareBookingsByRideTime(a, b, 'asc')).map((r) => r.id),
        ['b-1', 'b-2', 'b-3'],
    )
})

test('findBookingsOrderedByRideTime paginates sorted IDs and preserves order after hydration', async () => {
    const hydrated = new Map(sampleRows.map((row) => [row.id, { ...row, extra: true }]))
    const delegate = {
        async findMany(args) {
            if (args.where?.id?.in) {
                // Return in reverse input order to verify map re-ordering.
                return [...args.where.id.in].reverse().map((id) => hydrated.get(id))
            }
            return [...sampleRows]
        },
    }

    const page1 = await findBookingsOrderedByRideTime(delegate, { where: {}, sortOrder: 'desc', page: 1, limit: 2, select: { id: true } })
    assert.equal(page1.total, 4)
    assert.deepEqual(page1.bookings.map((b) => b.id), ['b-nov', 'b-sched-late'])

    const page2 = await findBookingsOrderedByRideTime(delegate, { where: {}, sortOrder: 'desc', page: 2, limit: 2, select: { id: true } })
    assert.equal(page2.total, 4)
    assert.deepEqual(page2.bookings.map((b) => b.id), ['b-sched-mid', 'b-instant'])

    const empty = await findBookingsOrderedByRideTime(delegate, { where: {}, sortOrder: 'asc', page: 9, limit: 2, select: { id: true } })
    assert.equal(empty.total, 4)
    assert.deepEqual(empty.bookings, [])
})
