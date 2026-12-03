import { Avatar as AvatarPrimitive } from "@base-ui/react/avatar";
import { cn } from "@/components/responsibility/utils";

export function Avatar({ className, ...props }) {
  return (
    <AvatarPrimitive.Root
      data-slot="avatar"
      className={cn("relative flex size-8 shrink-0 select-none rounded-full after:absolute after:inset-0 after:rounded-full after:border after:border-border", className)}
      {...props}
    />
  );
}

export function AvatarFallback({ className, ...props }) {
  return (
    <AvatarPrimitive.Fallback
      data-slot="avatar-fallback"
      className={cn("flex size-full items-center justify-center rounded-full bg-strong text-sm font-semibold text-on-strong", className)}
      {...props}
    />
  );
}
