import { RideRecordCardSkeleton } from "./ui/RecordCard";

const RideHistorySkeleton = () => {
    return (
        <div className="grid w-full min-w-0 max-w-full grid-cols-1 items-start gap-3 lg:grid-cols-2 2xl:grid-cols-3">
            {[0, 1, 2, 3, 4, 5].map((i) => (
                <RideRecordCardSkeleton key={i} />
            ))}
        </div>
    );
};

export default RideHistorySkeleton;
