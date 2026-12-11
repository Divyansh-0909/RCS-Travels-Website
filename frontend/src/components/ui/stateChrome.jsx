import { Button as ReviewButton } from "../responsibility/ui/button";
export const STATE_TONE = {
    dark: {
        title: "text-ink legacy:text-[var(--text)]",
        body: "text-ink-muted legacy:text-[var(--text-muted)]",
        glyph: "text-ink-muted/60 legacy:text-[var(--text-muted)]/60",
        ring: "border-border legacy:border-[var(--foreground)]/15",
        secondary: "legacy:border-[var(--foreground)]/30 legacy:text-[var(--text)] legacy:bg-transparent legacy:hover:bg-[var(--foreground)]/10",
    },
    light: {
        title: "text-ink",
        body: "text-ink-muted",
        glyph: "text-ink-muted/60",
        ring: "border-border",
    },
};

export const toneOf = (tone) => STATE_TONE[tone] ?? STATE_TONE.dark;

// Where the block sits inside its container.
//   "center"  — centred at every width. For states that own a whole panel or a
//               wide account-page column, with nothing beside them to line up to.
//   "sm-left" — centred on phones, left-aligned from sm up. Matches the booking
//               flow, whose 290/377px column stacks left-aligned cards, notices
//               and toggles that a centred block would not share an edge with.
// The horizontal padding belongs here, not on the component: in "sm-left" it has
// to drop to zero from sm up, or the block sits 16px inside the column while the
// panel heading above it starts at the column edge, and the two don't line up.
// Phones keep the padding, since the block is centred there and needs the gutter.
export const ALIGN = {
    center: { box: "items-center text-center px-4", actions: "items-center" },
    "sm-left": { box: "items-center text-center px-4 sm:items-start sm:text-left sm:px-0", actions: "items-center sm:items-start" },
};

export const alignOf = (align) => ALIGN[align] ?? ALIGN.center;


export function StateAction({ tone, variant = "default", ...props }) {
    return <ReviewButton variant={variant} className={`state-action max-w-full ${variant === "outline" ? toneOf(tone).secondary ?? "" : ""}`} {...props} />;
}
