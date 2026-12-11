import { forwardRef } from "react";
import { cn } from "@/components/responsibility/utils";
import { fieldClass } from "../../ui/fieldStyles";

// Shared shadcn field chrome for native inputs, choice fields and textareas.
// The single focus border follows the owner's existing focus preference.
const inputFieldStyles = "w-full min-w-0 rounded-lg border border-border bg-transparent px-2.5 text-base text-ink shadow-none transition-colors motion-reduce:transition-none outline-none placeholder:text-ink-muted focus:border-focus focus-visible:border-focus focus-visible:ring-0 disabled:cursor-not-allowed disabled:bg-surface-muted/50 disabled:opacity-50 aria-invalid:border-negative aria-invalid:focus:border-negative aria-invalid:ring-0 dark:bg-surface-muted/30 dark:disabled:bg-surface-muted/80 md:text-sm";
const compactInputStyles = cn(inputFieldStyles, "h-(--control-compact-size) py-0 leading-5");

const Input = forwardRef(
/** @param {import("react").InputHTMLAttributes<HTMLInputElement> & { appearance?: "default" | "compact" | "bare" }} props @param {import("react").ForwardedRef<HTMLInputElement>} ref */
function Input({ className, type, appearance = "default", ...props }, ref) {
  return (
    <input
      ref={ref}
      type={type}
      data-slot="input"
      className={cn(
        appearance === "bare" ? "w-full min-w-0 border-0 bg-transparent text-ink outline-none placeholder:text-ink-muted" : appearance === "compact" ? compactInputStyles : [
          fieldClass,
          "selection:bg-primary selection:text-on-primary file:inline-flex file:border-0 file:bg-transparent file:text-sm file:font-medium file:text-ink",
          "aria-invalid:border-status-danger aria-invalid:focus:border-status-danger",
        ],
        className,
      )}
      {...props}
    />
  );
});

export { Input, inputFieldStyles, compactInputStyles };
