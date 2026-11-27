import { useEffect, useLayoutEffect, useRef, useState, useSyncExternalStore } from 'react';
import BrandWordmark from './ui/BrandWordmark';
import Progress from './ui/Progress';

// One branded loading overlay serves the whole app. Anything that used to
// render <LoadingScreen /> while it waits (the auth gate, Suspense fallbacks,
// ProtectedRoute) now only places a "hold" on it. While any hold exists the
// overlay shows; when the last one is released the bar runs to 100%, then the
// overlay collapses upwards to reveal the page that has already rendered
// underneath. A single overlay also means the bar never restarts when one
// waiting component hands over to the next.

// The bar shows real progress: every hold is one loading step (the sign-in
// check, a page's code, the account check), and the bar sits at the share of
// steps seen so far that have finished. Steps arrive one after another, so the
// total is never known in advance: while a step is waiting the bar holds still,
// and it moves when that step finishes. With nothing left waiting the bar
// treats one more step as possible until loading really ends (the grace period
// below), then runs to 100%.
const pendingSteps = new Set();
const finishedSteps = new Set();
let pendingCount = 0;
let progressTarget = 0;
const listeners = new Set();
const subscribe = (listener) => {
    listeners.add(listener);
    return () => listeners.delete(listener);
};
const getPending = () => pendingCount;
const getTarget = () => progressTarget;
const publish = () => {
    pendingCount = pendingSteps.size;
    const finished = finishedSteps.size;
    progressTarget = finished === 0 ? 0 : (100 * finished) / (finished + Math.max(pendingSteps.size, 1));
    listeners.forEach((listener) => listener());
};
// Tokens are per <LoadingScreen /> instance, so React's development double-run
// of effects re-opens the same step instead of counting a step that never finished.
const startStep = (token) => {
    finishedSteps.delete(token);
    pendingSteps.add(token);
    publish();
};
const finishStep = (token) => {
    if (pendingSteps.delete(token)) finishedSteps.add(token);
    publish();
};
// A fresh loading session (after the overlay has gone) starts counting from zero.
const forgetFinishedSteps = () => {
    finishedSteps.clear();
    publish();
};

// How quickly the bar glides to a new step's position (time constant).
const STEP_EASE_MS = 120;
// Components hand the hold to each other (auth gate → route chunk → page), so
// wait a moment after the last release before treating loading as finished.
const RELEASE_GRACE_MS = 120;
const FINISH_MS = 380;
const SETTLE_MS = 160;
const COLLAPSE_FALLBACK_MS = 1200;

// Mounted once, near the root. Phases: loading → completing (bar to 100%) →
// leaving (collapse upwards) → hidden. A new hold at any point returns to loading.
export function LoadingOverlay() {
    const busy = useSyncExternalStore(subscribe, getPending, getPending) > 0;
    const [phase, setPhase] = useState('loading');
    const [value, setValue] = useState(0);
    const valueRef = useRef(0);

    useEffect(() => {
        if (busy) {
            if (phase === 'leaving' || phase === 'hidden') {
                forgetFinishedSteps();
                valueRef.current = 0;
                setValue(0);
            }
            if (phase !== 'loading') setPhase('loading');
            return undefined;
        }
        if (phase !== 'loading') return undefined;
        const timer = setTimeout(() => setPhase('completing'), RELEASE_GRACE_MS);
        return () => clearTimeout(timer);
    }, [busy, phase]);

    useEffect(() => {
        if (phase !== 'loading' && phase !== 'completing') return undefined;
        const begunAt = performance.now();
        const from = valueRef.current;
        let last = begunAt;
        let frame;
        let settleTimer;
        // Browsers pause animation frames in hidden or occluded windows, so a
        // background tab would otherwise wait at its last value until shown.
        const finishTimer = phase === 'completing'
            ? setTimeout(() => {
                cancelAnimationFrame(frame);
                valueRef.current = 100;
                setValue(100);
                setPhase('leaving');
            }, FINISH_MS + SETTLE_MS + 100)
            : undefined;
        const tick = (now) => {
            if (phase === 'completing') {
                const t = Math.min(1, (now - begunAt) / FINISH_MS);
                valueRef.current = from + (100 - from) * (1 - (1 - t) ** 3);
                setValue(valueRef.current);
                if (t === 1) {
                    settleTimer = setTimeout(() => setPhase('leaving'), SETTLE_MS);
                    return;
                }
            } else {
                // Glide toward the finished share of steps; never move backwards.
                const step = 1 - Math.exp(-(now - last) / STEP_EASE_MS);
                last = now;
                const next = valueRef.current + (getTarget() - valueRef.current) * step;
                if (next > valueRef.current) {
                    valueRef.current = next;
                    setValue(next);
                }
            }
            frame = requestAnimationFrame(tick);
        };
        frame = requestAnimationFrame(tick);
        return () => {
            cancelAnimationFrame(frame);
            clearTimeout(settleTimer);
            clearTimeout(finishTimer);
        };
    }, [phase]);

    // transitionend is the normal exit; the timer covers a skipped transition.
    useEffect(() => {
        if (phase !== 'leaving') return undefined;
        const timer = setTimeout(() => setPhase('hidden'), COLLAPSE_FALLBACK_MS);
        return () => clearTimeout(timer);
    }, [phase]);

    if (phase === 'hidden') return null;
    const leaving = phase === 'leaving';

    return (
        // The ink variables are pinned to this screen's own light/dark scheme so the
        // bar matches the wordmark even before a route has applied the app theme.
        <div
            aria-busy={!leaving}
            onTransitionEnd={(event) => {
                if (leaving && event.target === event.currentTarget) setPhase('hidden');
            }}
            className={`fixed inset-0 z-[1000] flex flex-col justify-center items-center gap-8 sm:gap-10 bg-white dark:bg-[var(--background-primary)] text-black dark:text-white shadow-[0_1px_0_rgba(11,11,14,0.06),0_28px_56px_-16px_rgba(11,11,14,0.16)] dark:shadow-[0_1px_0_rgba(255,255,255,0.1),0_28px_56px_-16px_rgba(0,0,0,0.7)] [--ink:#000000] [--ink-muted:#737373] dark:[--ink:#FFFFFF] dark:[--ink-muted:#A1A1A1] transition-transform duration-700 ease-[cubic-bezier(0.76,0,0.24,1)] motion-reduce:transition-opacity motion-reduce:duration-200 ${leaving ? '-translate-y-full pointer-events-none motion-reduce:translate-y-0 motion-reduce:opacity-0' : 'translate-y-0'}`}
        >
            <BrandWordmark as="h1" size="text-4xl sm:text-7xl" strongClassName="font-bold" className="tracking-tight" />
            <Progress value={value} aria-label="Loading" className="w-52 sm:w-80" />
        </div>
    );
}

// Rendered wherever the app waits. It draws nothing itself: it holds the
// overlay open for as long as it is mounted. A layout effect registers the hold
// before the browser paints, so a wait that starts later never flashes a blank frame.
const LoadingScreen = () => {
    const token = useRef(null);
    if (token.current === null) token.current = {};
    useLayoutEffect(() => {
        const step = token.current;
        startStep(step);
        return () => finishStep(step);
    }, []);
    return null;
};

export default LoadingScreen
