import { cn } from "@/components/responsibility/utils";
import { textareaClass } from "../../ui/fieldStyles";

/** @param {import("react").TextareaHTMLAttributes<HTMLTextAreaElement>} props */
function Textarea({ className, ...props }) {
  return (
    <textarea
      data-slot="textarea"
      className={cn(
        textareaClass,
        "field-sizing-content max-h-80 aria-invalid:border-status-danger aria-invalid:focus:border-status-danger",
        className,
      )}
      {...props}
    />
  );
}

export { Textarea };
