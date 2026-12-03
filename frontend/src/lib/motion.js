import { getInputMode } from "../hooks/useInputMode";

/** Exponential ease-out curve for crisp, overshoot-free UI settling. */
export const EASE_OUT = "cubic-bezier(0.23, 1, 0.32, 1)";

export const STAGE_DURATION_MS = 210;
export const REDUCED_FADE_MS = 140;

export function prefersReducedMotion() {
  return typeof window !== "undefined"
    && typeof window.matchMedia === "function"
    && window.matchMedia("(prefers-reduced-motion: reduce)").matches;
}

/**
 * Runs a WAAPI enter/transition animation using transform + opacity only.
 * Skips animation for keyboard-initiated navigation and degrades to an
 * opacity fade under `prefers-reduced-motion: reduce`. Uses `fill: "none"`
 * so resting transforms never create containing blocks over fixed bars.
 */
export function animateStageElement(
  element,
  {
    x = 0,
    y = 8,
    duration = STAGE_DURATION_MS,
    easing = EASE_OUT,
    inputMode = getInputMode(),
  } = {},
) {
  if (!element || typeof element.animate !== "function" || inputMode !== "pointer") {
    return null;
  }

  if (prefersReducedMotion()) {
    return element.animate(
      [{ opacity: 0 }, { opacity: 1 }],
      { duration: REDUCED_FADE_MS, easing: "linear", fill: "none" },
    );
  }

  const parts = [];
  if (x) parts.push(`translateX(${x}px)`);
  if (y) parts.push(`translateY(${y}px)`);
  const fromTransform = parts.length ? parts.join(" ") : "none";

  return element.animate(
    [
      { opacity: 0, transform: fromTransform },
      { opacity: 1, transform: "none" },
    ],
    { duration, easing, fill: "none" },
  );
}
