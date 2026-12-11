import { forwardRef } from "react";
import { cva } from "class-variance-authority";
import { cn } from "@/components/responsibility/utils";
import { Slot } from "radix-ui";

export const buttonColors = {
  default: "bg-primary text-on-primary hover:bg-primary/90",
  negative: "bg-negative text-on-primary hover:bg-negative/90 dark:bg-negative/60",
};

const buttonVariants = cva(
  "inline-flex shrink-0 items-center justify-center gap-2 rounded-xl text-base font-medium whitespace-normal break-words transition-colors motion-reduce:transition-none outline-none focus-visible:outline-solid focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-focus disabled:pointer-events-none disabled:opacity-50 aria-invalid:border-negative aria-invalid:ring-negative/20 dark:aria-invalid:ring-negative/40 [&_svg]:pointer-events-none [&_svg]:shrink-0 [&_svg:not([class*='size-'])]:size-4",
  {
    variants: {
      variant: {
        ...buttonColors,
        negative: buttonColors.negative,
        outline:
          "control-focus-border border border-border bg-surface shadow-xs hover:bg-surface-muted hover:text-ink dark:border-border dark:bg-surface-muted/30 dark:hover:bg-surface-muted/50",
        secondary: "bg-surface-muted text-ink hover:bg-surface-muted/80",
        ghost:
          "hover:bg-surface-muted hover:text-ink dark:hover:bg-surface-muted/50",
        link: "text-primary underline-offset-4 hover:underline",
      },
      size: {
        // Every text button shares the Responsibility Review face: 36px high, 12px
        // inline padding, 14px medium label. control-surfaces.css keeps a 44px tap area.
        default: "min-h-(--control-compact-size) gap-2 px-3 py-0 text-sm",
        xs: "h-6 gap-1 rounded-md px-2 text-xs has-[>svg]:px-1.5 [&_svg:not([class*='size-'])]:size-3",
        sm: "min-h-(--control-compact-size) gap-2 px-3 py-0 text-sm",
        lg: "min-h-(--control-compact-size) gap-2 px-3 py-0 text-sm",
        icon: "size-(--control-compact-size)",
        "icon-xs": "size-6 rounded-md [&_svg:not([class*='size-'])]:size-3",
        "icon-sm": "size-8",
        "icon-lg": "size-(--control-compact-size)",
      },
    },
    defaultVariants: {
      variant: "default",
      size: "default",
    },
  },
);

/** @typedef {import("react").ButtonHTMLAttributes<HTMLButtonElement> & { variant?: keyof typeof buttonColors | "outline" | "secondary" | "ghost" | "link", size?: "default" | "xs" | "sm" | "lg" | "icon" | "icon-xs" | "icon-sm" | "icon-lg", asChild?: boolean }} ButtonProps */
const Button = forwardRef(
/** @param {ButtonProps} props @param {import("react").ForwardedRef<HTMLButtonElement>} ref */
function Button({
  className,
  variant = "default",
  size = "default",
  asChild = false,
  type,
  ...props
}, ref) {
  const Comp = asChild ? Slot.Root : "button";

  return (
    <Comp
      ref={ref}
      type={asChild ? undefined : type ?? "button"}
      data-slot="button"
      data-variant={variant}
      data-size={size}
      className={cn(buttonVariants({ variant, size, className }))}
      {...props}
    />
  );
});

export { Button, buttonVariants };
