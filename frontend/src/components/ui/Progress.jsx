import { Progress as ProgressPrimitive } from "@base-ui/react/progress";

// shadcn/ui "Progress" (Base UI flavour). The indicator moves with transform
// rather than width so the bar only animates a compositor-friendly property.
// Colours default to the theme's foreground on a muted-foreground track; pass
// trackClassName / indicatorClassName to override.
export function Progress({ value = 0, className = "", trackClassName = "", indicatorClassName = "", ...props }) {
    const clamped = Math.min(100, Math.max(0, value ?? 0));
    return (
        <ProgressPrimitive.Root value={clamped} data-slot="progress" className={className} {...props}>
            <ProgressPrimitive.Track
                data-slot="progress-track"
                className={`relative h-1.5 w-full overflow-hidden rounded-full bg-ink-muted/30 ${trackClassName}`}
            >
                <ProgressPrimitive.Indicator
                    data-slot="progress-indicator"
                    className={`absolute inset-y-0 left-0 rounded-full bg-ink ${indicatorClassName}`}
                    style={{ width: "100%", transform: `translateX(-${100 - clamped}%)` }}
                />
            </ProgressPrimitive.Track>
        </ProgressPrimitive.Root>
    );
}

export default Progress;
