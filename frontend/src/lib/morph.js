// "Grows out of its trigger": a popover, menu or suggestion list opens as the control that was
// pressed, stretching from that control's box into its own, and closes back into it.
// The motion is the Liquid Glass kit's morph (engine MORPH), without the glass:
// - the side the surface opens towards leads on a fast spring with no bounce (omega 30, zeta 1);
// - the other side follows on a slower one that lands a little past and comes back (omega 16, zeta 0.58);
// - corners, and the content's focus, follow a calm spring (omega 12, zeta 1): the content fades in
//   out of a 5.5 px blur and is clear by 75% of it; the corners turn from the control's into the
//   surface's after 30% of it;
// - closing plays it back without bounce at 1.7x the pace, content first.
// Only transform, opacity, filter and the surface's own corner radius are animated. The surface keeps
// its own colors, border and shadow. Keyboard input and reduced motion keep the existing CSS motion.
import { useCallback, useRef } from "react";
import { getInputMode } from "../hooks/useInputMode";
import { prefersReducedMotion } from "./motion";

/** The kit's tempo is slow for a working admin tool; every spring runs this many times faster. */
const PACE = 1.6;
const OPEN = {
  lead: { omega: 30 * PACE, zeta: 1 },
  cross: { omega: 16 * PACE, zeta: 0.58 },
  calm: { omega: 12 * PACE, zeta: 1 },
};
const CLOSE_PACE = 1.7;
const CONTENT_CLEAR_AT = 0.75;
const CONTENT_BLUR = 5.5;
const CORNERS_FROM = 0.3;
const FRAME_MS = 1000 / 60;

// The control the user last pressed, and when: a surface that opens just after grows out of it.
let lastPressed = null;
let lastPressedAt = 0;
if (typeof document !== "undefined") {
  document.addEventListener("pointerdown", (event) => {
    const target = event.target instanceof Element ? event.target : null;
    lastPressed = target?.closest("button, [role=button], [role=combobox], input, a") ?? target;
    lastPressedAt = performance.now();
  }, true);
}

/**
 * The control a surface grows out of: the one that names it in aria-controls (popover and menu
 * triggers), else a focused combobox field (suggestions open as you type), else a control
 * pressed within the last second.
 */
function triggerFor(surface) {
  const named = surface.id && document.querySelector(`[aria-controls="${CSS.escape(surface.id)}"]`);
  if (named && !surface.contains(named)) return named;
  const focused = document.activeElement;
  if (focused?.getAttribute("role") === "combobox" && !surface.contains(focused)) return focused;
  if (lastPressed?.isConnected && performance.now() - lastPressedAt < 1000 && !surface.contains(lastPressed)) return lastPressed;
  return null;
}

/** Position (0 to 1) of a spring released from rest at 0 towards 1, at time t (s). */
function springAt({ omega, zeta }, t) {
  if (zeta >= 1) return 1 - Math.exp(-omega * t) * (1 + omega * t);
  const wd = omega * Math.sqrt(1 - zeta * zeta);
  return 1 - Math.exp(-zeta * omega * t) * (Math.cos(wd * t) + ((zeta * omega) / wd) * Math.sin(wd * t));
}

/** Seconds until a spring stays within 0.2% of its target. */
function settleTime({ omega, zeta }) {
  return zeta >= 1 ? 8.6 / omega : Math.log(500) / (zeta * omega);
}

const lerp = (a, b, t) => a + (b - a) * t;
const clamp01 = (v) => Math.max(0, Math.min(1, v));
const radiusOf = (el) => parseFloat(getComputedStyle(el).borderTopLeftRadius) || 0;

/**
 * One frame: the visible box V (viewport px) drawn by transforming the surface S
 * (its laid-out box) with origin at its top-left corner, and the corner radius kept
 * at `radius` px on screen however the surface is scaled.
 */
function frame(S, V, radius) {
  const sx = Math.max(V.w / S.w, 0.001);
  const sy = Math.max(V.h / S.h, 0.001);
  return {
    transform: `translate(${(V.x - S.x).toFixed(2)}px, ${(V.y - S.y).toFixed(2)}px) scale(${sx.toFixed(4)}, ${sy.toFixed(4)})`,
    borderRadius: `${(radius / sx).toFixed(2)}px / ${(radius / sy).toFixed(2)}px`,
  };
}

function boxOf(rect) {
  return { x: rect.left, y: rect.top, w: rect.width, h: rect.height };
}

function contentKeyframes(values) {
  return values.map((v) => ({ opacity: v, filter: `blur(${(CONTENT_BLUR * (1 - v)).toFixed(2)}px)` }));
}

function stopAll(state) {
  state.animations.forEach((a) => a.cancel());
  state.animations = [];
}

function play(surface, state, surfaceFrames, contentValues, durationMs, fill) {
  stopAll(state);
  const timing = { duration: durationMs, easing: "linear", fill };
  state.animations.push(surface.animate(surfaceFrames, timing));
  for (const child of surface.children) {
    state.animations.push(child.animate(contentKeyframes(contentValues), timing));
  }
}

function openFrom(surface, trigger, state) {
  const S = boxOf(surface.getBoundingClientRect());
  const T = boxOf(trigger.getBoundingClientRect());
  if (!S.w || !S.h || !T.w || !T.h) return false;
  const side = surface.getAttribute("data-side") || "bottom";
  const vertical = side === "bottom" || side === "top";
  const xSpring = vertical ? OPEN.cross : OPEN.lead;
  const ySpring = vertical ? OPEN.lead : OPEN.cross;
  const rT = radiusOf(trigger);
  const rS = radiusOf(surface);
  const seconds = Math.max(settleTime(xSpring), settleTime(ySpring), settleTime(OPEN.calm));
  const steps = Math.ceil((seconds * 1000) / FRAME_MS);
  const frames = [];
  const content = [];
  for (let i = 0; i <= steps; i++) {
    const t = (i / steps) * seconds;
    const px = i === steps ? 1 : springAt(xSpring, t);
    const py = i === steps ? 1 : springAt(ySpring, t);
    const calm = i === steps ? 1 : springAt(OPEN.calm, t);
    // Each edge travels from the control's edge to the surface's.
    const x0 = lerp(T.x, S.x, px), x1 = lerp(T.x + T.w, S.x + S.w, px);
    const y0 = lerp(T.y, S.y, py), y1 = lerp(T.y + T.h, S.y + S.h, py);
    const V = { x: x0, y: y0, w: x1 - x0, h: y1 - y0 };
    const corners = clamp01((calm - CORNERS_FROM) / (1 - CORNERS_FROM));
    frames.push(frame(S, V, lerp(rT, rS, corners)));
    content.push(clamp01(calm / CONTENT_CLEAR_AT));
  }
  frames[frames.length - 1] = { transform: "none", borderRadius: `${rS}px` };
  play(surface, state, frames, content, seconds * 1000, "none");
  state.from = T;
  state.radius = { trigger: rT, surface: rS };
  return true;
}

function closeInto(surface, state) {
  const trigger = state.trigger;
  if (!trigger?.isConnected) return;
  // Start from wherever the surface is drawn now, so an interrupted opening reverses smoothly.
  const matrix = new DOMMatrixReadOnly(getComputedStyle(surface).transform === "none" ? undefined : getComputedStyle(surface).transform);
  const contentNow = surface.children[0] ? parseFloat(getComputedStyle(surface.children[0]).opacity) : 1;
  stopAll(state);
  const S = boxOf(surface.getBoundingClientRect());
  // getBoundingClientRect already includes the running transform: undo it to get the laid-out box.
  const layout = {
    x: S.x - matrix.e, y: S.y - matrix.f,
    w: S.w / (matrix.a || 1), h: S.h / (matrix.d || 1),
  };
  const T = boxOf(trigger.getBoundingClientRect());
  const spring = { omega: OPEN.calm.omega * CLOSE_PACE, zeta: 1 };
  const lead = { omega: OPEN.lead.omega * CLOSE_PACE, zeta: 1 };
  const seconds = settleTime(spring);
  const steps = Math.ceil((seconds * 1000) / FRAME_MS);
  const rT = state.radius?.trigger ?? radiusOf(trigger);
  const rS = state.radius?.surface ?? radiusOf(surface);
  const frames = [];
  const content = [];
  for (let i = 0; i <= steps; i++) {
    const t = (i / steps) * seconds;
    const p = i === steps ? 1 : springAt(spring, t);
    // Content leaves first, on the faster spring.
    const gone = i === steps ? 1 : springAt(lead, t);
    const V = {
      x: lerp(S.x, T.x, p), y: lerp(S.y, T.y, p),
      w: lerp(S.w, T.w, p), h: lerp(S.h, T.h, p),
    };
    frames.push(frame(layout, V, lerp(rS, rT, p)));
    content.push(contentNow * (1 - gone));
  }
  play(surface, state, frames, content, seconds * 1000, "forwards");
}

/**
 * Makes a Base UI popup (Popover, Menu or Combobox) grow out of the control that opened it.
 * Call with the popup element once it mounts; returns a cleanup.
 * Options: `trigger` (a function returning the element to grow out of, in place of the
 * control found by triggerFor) and `whileTyping` (also run when the popup was opened by
 * typing, as search suggestions are; keyboard navigation alone still gets no motion).
 */
export function attachMorph(surface, { trigger: resolveTrigger, whileTyping = false } = {}) {
  if (!surface || typeof surface.animate !== "function") return () => {};
  if (prefersReducedMotion()) return () => {};
  if (getInputMode() !== "pointer" && !whileTyping) return () => {};
  const state = { animations: [], trigger: null };
  // This motion replaces the surface's CSS entrance and exit.
  surface.style.transition = "none";
  surface.style.animation = "none";
  surface.style.opacity = "0";
  surface.style.transformOrigin = "0 0";
  surface.dataset.morph = "";

  let raf = requestAnimationFrame(() => {
    // Wait one more frame: the positioner places the surface asynchronously.
    raf = requestAnimationFrame(() => {
      raf = 0;
      state.trigger = resolveTrigger?.() ?? triggerFor(surface);
      surface.style.opacity = "1";
      if (!state.trigger || !openFrom(surface, state.trigger, state)) {
        // Nothing to grow out of: a plain fade in its place.
        stopAll(state);
        state.trigger = null;
        state.animations.push(surface.animate({ opacity: [0, 1] }, { duration: 150, easing: "ease-out" }));
      }
    });
  });

  const observer = new MutationObserver(() => {
    if (surface.hasAttribute("data-ending-style") && !state.closing) {
      state.closing = true;
      if (raf) { cancelAnimationFrame(raf); raf = 0; surface.style.opacity = "0"; return; }
      closeInto(surface, state);
    } else if (!surface.hasAttribute("data-ending-style") && state.closing && surface.hasAttribute("data-open")) {
      // Reopened before it had gone: grow out again.
      state.closing = false;
      stopAll(state);
      if (state.trigger?.isConnected) openFrom(surface, state.trigger, state);
    }
  });
  observer.observe(surface, { attributes: true, attributeFilter: ["data-ending-style", "data-open"] });

  return () => {
    observer.disconnect();
    if (raf) cancelAnimationFrame(raf);
    stopAll(state);
  };
}

/**
 * A ref callback that morphs the popup it is given (React 18: the cleanup is kept here and
 * run when React hands the ref null). Pass `enabled = false` to leave a popup as it is.
 */
export function useMorphRef(enabled = true, options) {
  const cleanup = useRef(null);
  const optionsRef = useRef(options);
  optionsRef.current = options;
  return useCallback((node) => {
    cleanup.current?.();
    cleanup.current = node && enabled ? attachMorph(node, optionsRef.current) : null;
  }, [enabled]);
}
