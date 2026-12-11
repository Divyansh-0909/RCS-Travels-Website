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

/** The Liquid Glass kit's label swap curve: a gentle start that still lands softly. */
export const SWAP_EASE = "cubic-bezier(0.2, 0.8, 0.2, 1)";

/**
 * A label or block arriving after a change: it comes in from `y` px away,
 * and optionally out of a `blur` px blur, after `delay` ms. `fill: "backwards"`
 * holds the start state through the delay; nothing is held once it ends.
 * Same input-mode and reduced-motion rules as animateStageElement.
 */
export function animateSwapElement(
  element,
  {
    y = 8,
    blur = 0,
    duration = 300,
    delay = 0,
    easing = SWAP_EASE,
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

  const from = { opacity: 0, transform: y ? `translateY(${y}px)` : "none" };
  const to = { opacity: 1, transform: "none" };
  if (blur) {
    from.filter = `blur(${blur}px)`;
    to.filter = "blur(0px)";
  }

  return element.animate([from, to], { duration, delay, easing, fill: "backwards" });
}
