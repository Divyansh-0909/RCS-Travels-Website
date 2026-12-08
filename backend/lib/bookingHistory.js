const IST_OFFSET_MS = 330 * 60 * 1000
const BOOKING_HISTORY_MONTHS = 3

// The booking lists use the ride's effective history moment: completion when it
// exists, otherwise the scheduled time, otherwise creation time for an immediate
// ride. Keep the three-month boundary on the service's IST calendar and clamp the
// day when the target month is shorter (for example, 31 May -> 28/29 February).
export function bookingHistoryCutoff(now = new Date()) {
    const ist = new Date(now.getTime() + IST_OFFSET_MS)
    const day = ist.getUTCDate()

    ist.setUTCDate(1)
    ist.setUTCMonth(ist.getUTCMonth() - BOOKING_HISTORY_MONTHS)
    const lastDay = new Date(Date.UTC(ist.getUTCFullYear(), ist.getUTCMonth() + 1, 0)).getUTCDate()
    ist.setUTCDate(Math.min(day, lastDay))

    return new Date(ist.getTime() - IST_OFFSET_MS)
}

export function recentBookingHistoryWhere(now = new Date()) {
    const cutoff = bookingHistoryCutoff(now)

    return {
        OR: [
            { completedAt: { gte: cutoff } },
            { completedAt: null, scheduledAt: { gte: cutoff } },
            { completedAt: null, scheduledAt: null, createdAt: { gte: cutoff } },
        ],
    }
}

/**
 * Effective ride date and time shown in Ride History and Admin Bookings.
 * Scheduled rides use scheduledAt; immediate rides fall back to createdAt.
 * @param {{ scheduledAt?: Date | string | null, createdAt: Date | string }} booking
 */
export function effectiveRideTimeMs(booking) {
    return new Date(booking.scheduledAt ?? booking.createdAt).getTime()
}

/**
 * Comparator ordering bookings by effective ride date and time (scheduledAt ?? createdAt),
 * with deterministic tie-breakers on createdAt and id.
 * @param {{ id: string, scheduledAt?: Date | string | null, createdAt: Date | string }} a
 * @param {{ id: string, scheduledAt?: Date | string | null, createdAt: Date | string }} b
 * @param {'asc' | 'desc'} [sortOrder]
 */
export function compareBookingsByRideTime(a, b, sortOrder = 'desc') {
    const dir = sortOrder === 'asc' ? 1 : -1
    const timeDiff = effectiveRideTimeMs(a) - effectiveRideTimeMs(b)
    if (timeDiff !== 0) return timeDiff * dir
    const createdDiff = new Date(a.createdAt).getTime() - new Date(b.createdAt).getTime()
    if (createdDiff !== 0) return createdDiff * dir
    return String(a.id).localeCompare(String(b.id)) * dir
}

/**
 * Fetches one paginated slice of bookings ordered by effective ride date/time.
 * Sorting the lightweight ID+timestamp projection preserves Prisma's complex
 * filter predicates while supporting COALESCE(scheduled_at, created_at).
 * @template {{ id: string }} T
 * @param {{ findMany: Function }} bookingDelegate
 * @param {{ where: Record<string, any>, sortOrder?: 'asc' | 'desc', page?: number, limit?: number, select?: Record<string, any>, include?: Record<string, any> }} options
 * @returns {Promise<{ bookings: T[], total: number }>}
 */
export async function findBookingsOrderedByRideTime(bookingDelegate, { where, sortOrder = 'desc', page = 1, limit = 20, select, include }) {
    const matching = await bookingDelegate.findMany({
        where,
        select: { id: true, scheduledAt: true, createdAt: true },
    })
    matching.sort((a, b) => compareBookingsByRideTime(a, b, sortOrder))

    const total = matching.length
    const pageIds = matching.slice((page - 1) * limit, page * limit).map((row) => row.id)
    if (pageIds.length === 0) return { bookings: [], total }

    const rows = await bookingDelegate.findMany({
        where: { id: { in: pageIds } },
        ...(select ? { select } : {}),
        ...(include ? { include } : {}),
    })
    const byId = new Map(rows.map((row) => [row.id, row]))
    return {
        bookings: pageIds.map((id) => byId.get(id)).filter(Boolean),
        total,
    }
}
