import { forwardRef } from "react";
import { fieldGeometry, fieldBorder, fieldDisabled, fieldWidth } from "./fieldStyles";

// Field dimensions stay literal at every breakpoint, including adornments.
const Input = forwardRef(function Input({ prop = {}, className = "", leading, trailing, ...inputProps }, ref) {
  const hasError = prop.error === true;
  const useForeground = prop.foreground === true;

  return (
    <div className={`${className} relative ${fieldWidth} my-1`}>
      <input
        ref={ref ?? prop.inputRef}
        id={prop.id}
        name={prop.name}
        value={prop.value == null ? "" : String(prop.value)}
        onChange={prop.onChangeFn ? (event) => prop.onChangeFn(event.target.value) : undefined}
        onFocus={prop.onFocusFn}
        onBlur={prop.onBlurFn}
        autoComplete={prop.autoComplete}
        autoFocus={prop.autoFocus}
        type={prop.type}
        placeholder={prop.placeholder}
        readOnly={prop.readOnly}
        disabled={prop.disabled}
        aria-busy={prop.ariaBusy ? "true" : undefined}
        aria-invalid={hasError || prop["aria-invalid"] || undefined}
        required={prop.required}
        maxLength={prop.maxLength}
        minLength={prop.minLength}
        inputMode={prop.inputMode}
        aria-describedby={prop["aria-describedby"]}
        {...inputProps}
        style={{ "--input-bg": prop.bg ?? "var(--input-background)" }}
        className={`
          ${fieldGeometry}
          ${fieldDisabled}
          ${leading ? "pl-9" : ""}
          ${trailing ? "pr-10" : ""}
          ${
            useForeground
              ? "cursor-wait border-surface bg-surface text-ink placeholder:text-ink/70 focus:border-focus legacy:border-[var(--foreground)] legacy:bg-[var(--foreground)] legacy:text-[var(--text-foreground)] legacy:placeholder:text-[var(--text-foreground)]/70"
              : hasError
                ? "border-negative/50 bg-negative/10 text-ink legacy:text-[var(--text)] placeholder:text-[var(--input-placeholder)] focus:border-negative/80"
                : `text-ink legacy:text-[var(--text)] placeholder:text-[var(--input-placeholder)] ${fieldBorder} bg-[var(--input-bg)]`
          }
        `}
      />
      {leading && (
        <div className="absolute left-4 top-1/2 -translate-y-1/2 pointer-events-none">
          {leading}
        </div>
      )}
      {trailing && (
        <div className="absolute right-3 top-1/2 -translate-y-1/2">
          {trailing}
        </div>
      )}
    </div>
  );
});

export default Input;
