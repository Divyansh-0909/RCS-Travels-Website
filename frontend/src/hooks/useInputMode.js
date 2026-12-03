import { useEffect, useState } from "react";

let listenerCount = 0;
let currentInputMode = "keyboard";
let lastPointerX = null;
let lastPointerY = null;
const subscribers = new Set();

function syncInputMode(mode) {
  if (typeof document !== "undefined") {
    document.documentElement.dataset.inputMode = mode;
  }
  if (currentInputMode === mode) return;
  currentInputMode = mode;
  subscribers.forEach((setMode) => setMode(mode));
}

function handlePointerDown() {
  syncInputMode("pointer");
}

function handlePointerMove(event) {
  if (
    event.pointerType === "mouse"
    && lastPointerX !== null
    && (event.clientX !== lastPointerX || event.clientY !== lastPointerY)
  ) {
    syncInputMode("pointer");
  }
  lastPointerX = event.clientX;
  lastPointerY = event.clientY;
}

function handleKeyDown() {
  syncInputMode("keyboard");
}

/**
 * Returns the latest synchronized input mode ("pointer" | "keyboard") without
 * waiting for a React re-render inside layout effects triggered during the
 * same interaction turn as a pointerdown or keydown event.
 */
export function getInputMode() {
  return currentInputMode;
}

/**
 * Tracks whether the user last interacted via pointer/touch or keyboard and
 * mirrors the mode to `html[data-input-mode]` so both JS WAAPI transitions and
 * CSS view-transitions can skip motion for keyboard-initiated actions.
 */
export function useInputMode() {
  const [inputMode, setInputMode] = useState(currentInputMode);

  useEffect(() => {
    if (listenerCount === 0) {
      document.documentElement.dataset.inputMode = currentInputMode;
      document.addEventListener("pointerdown", handlePointerDown, true);
      document.addEventListener("pointermove", handlePointerMove, true);
      document.addEventListener("keydown", handleKeyDown, true);
    }
    listenerCount += 1;
    subscribers.add(setInputMode);
    setInputMode(currentInputMode);

    return () => {
      subscribers.delete(setInputMode);
      listenerCount -= 1;
      if (listenerCount === 0) {
        document.removeEventListener("pointerdown", handlePointerDown, true);
        document.removeEventListener("pointermove", handlePointerMove, true);
        document.removeEventListener("keydown", handleKeyDown, true);
        currentInputMode = "keyboard";
        lastPointerX = null;
        lastPointerY = null;
      }
    };
  }, []);

  return inputMode;
}
