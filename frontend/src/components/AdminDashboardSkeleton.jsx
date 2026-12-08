import { RecordCard, RecordCardLine as Line, RideRecordCardSkeleton } from "./ui/RecordCard";

const BookingCardSkeleton = () => (
    <RideRecordCardSkeleton>
        <div className="record-card__parties">
            <div className="min-w-0">
                <Line className="my-0.5 h-3 w-16 rounded" />
                <Line className="mt-1 h-4 w-24 rounded" />
            </div>
            <div className="min-w-0">
                <Line className="my-0.5 h-3 w-14 rounded" />
                <Line className="mt-1 h-4 w-24 rounded" />
            </div>
        </div>
    </RideRecordCardSkeleton>
);

const PersonCardSkeleton = ({ driver }) => (
    <RecordCard rim={
        <>
            {driver && <Line className="h-6 w-20 rounded-lg" />}
            <Line className="h-4 w-28 rounded" />
        </>
    }>
        <div className="record-card__person">
            <Line className="record-card__avatar" />
            <div className="min-w-0 flex-1">
                <Line className="h-5 w-28 rounded" />
                <Line className="mt-0.5 h-5 w-24 rounded" />
            </div>
            <div className="flex record-card__side-meta shrink-0 flex-col items-end">
                <Line className={`h-5 rounded ${driver ? "w-20" : "w-6"}`} />
                <Line className={`mt-0.5 h-5 rounded ${driver ? "w-14" : "w-8"}`} />
            </div>
        </div>
    </RecordCard>
);

const AdminDashboardSkeleton = ({ variant = "bookings" }) => (
    <div className="grid w-full min-w-0 max-w-full grid-cols-1 items-start gap-4 @2xl:grid-cols-2 @min-[68rem]:grid-cols-3">
        {[1, 2, 3, 4, 5, 6].map((item) => (
            variant === "bookings"
                ? <BookingCardSkeleton key={item} />
                : <PersonCardSkeleton key={item} driver={variant === "drivers"} />
        ))}
    </div>
);

export default AdminDashboardSkeleton;
