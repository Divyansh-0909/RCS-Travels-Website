// Site-wide custom scrollbar.
//
// Native scrollbars are hidden everywhere (index.css). This module finds every
// element that scrolls vertically (plus the document itself) and draws one
// floating "pill" beside it: a frame in the primary foreground colour, a groove
// in the secondary background, and a handle in the main background. It works the
// same on every device, because nothing here depends on the browser's own
// scrollbar styling (phones and Firefox ignore that).
//
// Desktop (fine pointer): the pill is always shown while the area can scroll.
// Touch: it appears while scrolling or dragging and fades after IDLE_MS.
//
// Opt out with `data-native-scrollbar` on a scroll area or any ancestor. Areas
// that already draw their own scrollbar (a sibling whose class contains
// "scrollbar", e.g. Base UI ScrollArea) are skipped automatically.
import '../components/ui/custom-scrollbar.css';

const FRAME_WIDTH = 28;
const FRAME_MAX_HEIGHT = 200;
const FRAME_EDGE_GAP = 6;     // from the scroll area's right edge
const FRAME_PADDING = 12;     // groove inset at top and bottom
const MIN_AREA_HEIGHT = 96;   // smaller areas get no pill
const MIN_THUMB = 20;
const IDLE_MS = 1200;

const bars = new Map();
let started = false;
let scanTimer = 0;
let frame = 0;
const touch = window.matchMedia('(hover: none), (pointer: coarse)');

const isDocument = el => el === document.scrollingElement;
const maxScroll = el => (isDocument(el) ? el.scrollHeight - window.innerHeight : el.scrollHeight - el.clientHeight);
const viewHeight = el => (isDocument(el) ? window.innerHeight : el.clientHeight);

function areaRect(el) {
  if (isDocument(el)) return { top: 0, left: 0, right: window.innerWidth, bottom: window.innerHeight };
  const r = el.getBoundingClientRect();
  // Only the part of the area that is inside the viewport.
  return { top: Math.max(r.top, 0), left: Math.max(r.left, 0), right: Math.min(r.right, window.innerWidth), bottom: Math.min(r.bottom, window.innerHeight) };
}

function optedOut(el) {
  if (el.closest('[data-native-scrollbar], .rcs-scrollbar')) return true;
  // Base UI ScrollArea viewports draw their own scrollbar, which can mount a
  // frame after the viewport does.
  if (el.matches('[data-id^="base-ui-"][data-id$="-viewport"]')) return true;
  const parent = el.parentElement;
  if (!parent) return false;
  for (const sibling of parent.children) {
    if (sibling !== el && typeof sibling.className === 'string' && sibling.className.includes('scrollbar')) return true;
  }
  return false;
}

function scrollsVertically(el) {
  if (isDocument(el)) {
    const html = getComputedStyle(document.documentElement).overflowY;
    const body = document.body ? getComputedStyle(document.body).overflowY : 'visible';
    return html !== 'hidden' && body !== 'hidden' && el.scrollHeight > window.innerHeight + 1;
  }
  if (el.scrollHeight <= el.clientHeight + 1 || el.clientHeight < MIN_AREA_HEIGHT) return false;
  const overflow = getComputedStyle(el).overflowY;
  return (overflow === 'auto' || overflow === 'scroll' || overflow === 'overlay') && !optedOut(el);
}

function createBar(el) {
  const root = document.createElement('div');
  root.className = 'rcs-scrollbar';
  root.setAttribute('aria-hidden', 'true');
  root.dataset.idle = 'true';
  const track = document.createElement('div');
  track.className = 'rcs-scrollbar__track';
  const thumb = document.createElement('div');
  thumb.className = 'rcs-scrollbar__thumb';
  track.appendChild(thumb);
  root.appendChild(track);
  document.body.appendChild(root);

  const bar = { el, root, track, thumb, idleTimer: 0, dragging: false, thumbHeight: 0, travel: 0 };

  thumb.addEventListener('pointerdown', event => {
    event.preventDefault();
    event.stopPropagation();
    thumb.setPointerCapture(event.pointerId);
    bar.dragging = true;
    root.dataset.dragging = 'true';
    const startY = event.clientY, startScroll = el.scrollTop;
    const onMove = move => {
      if (bar.travel <= 0) return;
      el.scrollTop = startScroll + (move.clientY - startY) * (maxScroll(el) / bar.travel);
    };
    const onUp = () => {
      bar.dragging = false;
      delete root.dataset.dragging;
      thumb.removeEventListener('pointermove', onMove);
      thumb.removeEventListener('pointerup', onUp);
      thumb.removeEventListener('pointercancel', onUp);
      reveal(bar);
    };
    thumb.addEventListener('pointermove', onMove);
    thumb.addEventListener('pointerup', onUp);
    thumb.addEventListener('pointercancel', onUp);
  });

  // Pressing the groove above or below the handle pages in that direction.
  root.addEventListener('pointerdown', event => {
    if (event.target === thumb) return;
    event.preventDefault();
    const thumbBox = thumb.getBoundingClientRect();
    const direction = event.clientY < thumbBox.top ? -1 : event.clientY > thumbBox.bottom ? 1 : 0;
    if (direction) el.scrollBy({ top: direction * viewHeight(el) * 0.9, behavior: 'smooth' });
    reveal(bar);
  });

  bars.set(el, bar);
  return bar;
}

function removeBar(el) {
  const bar = bars.get(el);
  if (!bar) return;
  clearTimeout(bar.idleTimer);
  bar.root.remove();
  bars.delete(el);
}

// On touch devices, show the pill for a moment after any scroll.
function reveal(bar) {
  if (!touch.matches) return;
  bar.root.dataset.idle = 'false';
  clearTimeout(bar.idleTimer);
  bar.idleTimer = setTimeout(() => { if (!bar.dragging) bar.root.dataset.idle = 'true'; }, IDLE_MS);
}

// True when something else (a dialog, popover or sheet) covers the pill's spot.
function covered(bar, x, y) {
  const stack = document.elementsFromPoint(x, y);
  for (const hit of stack) {
    if (bar.root.contains(hit)) continue;
    if (isDocument(bar.el)) return false;
    return !(hit === bar.el || bar.el.contains(hit));
  }
  return false;
}

function place(bar) {
  const { el, root, track, thumb } = bar;
  const rect = areaRect(el);
  const height = rect.bottom - rect.top;
  const visible = el.isConnected && height >= MIN_AREA_HEIGHT && rect.right - rect.left > FRAME_WIDTH * 2
    && (isDocument(el) || el.checkVisibility?.({ checkOpacity: true, checkVisibilityCSS: true }) !== false);
  if (!visible) { root.dataset.hidden = 'true'; return; }

  const frameHeight = Math.min(FRAME_MAX_HEIGHT, height - 16);
  const left = rect.right - FRAME_EDGE_GAP - FRAME_WIDTH;
  const top = rect.top + (height - frameHeight) / 2;
  if (covered(bar, left + FRAME_WIDTH / 2, top + frameHeight / 2)) { root.dataset.hidden = 'true'; return; }
  delete root.dataset.hidden;

  const groove = frameHeight - FRAME_PADDING * 2;
  const scrollable = Math.max(maxScroll(el), 1);
  const thumbHeight = Math.max(MIN_THUMB, Math.round(groove * (viewHeight(el) / (viewHeight(el) + scrollable))));
  bar.thumbHeight = thumbHeight;
  bar.travel = groove - thumbHeight;
  const offset = bar.travel * Math.min(Math.max(el.scrollTop / scrollable, 0), 1);

  root.style.transform = `translate(${Math.round(left)}px, ${Math.round(top)}px)`;
  root.style.height = `${frameHeight}px`;
  track.style.height = `${groove}px`;
  thumb.style.height = `${thumbHeight}px`;
  thumb.style.transform = `translateY(${Math.round(offset)}px)`;
}

function placeAll() {
  frame = 0;
  for (const bar of bars.values()) place(bar);
}

function schedulePlace() {
  if (!frame) frame = requestAnimationFrame(placeAll);
}

function scan() {
  scanTimer = 0;
  const found = new Set();
  const doc = document.scrollingElement;
  if (doc && scrollsVertically(doc)) found.add(doc);
  for (const el of document.body.querySelectorAll('*')) {
    if (el.scrollHeight > el.clientHeight + 1 && el.clientHeight >= MIN_AREA_HEIGHT && scrollsVertically(el)) found.add(el);
  }
  for (const el of [...bars.keys()]) if (!found.has(el)) removeBar(el);
  for (const el of found) if (!bars.has(el)) createBar(el);
  placeAll();
}

function scheduleScan(delay = 150) {
  clearTimeout(scanTimer);
  scanTimer = setTimeout(scan, delay);
}

export function initCustomScrollbars() {
  if (started || typeof window === 'undefined') return;
  started = true;
  document.documentElement.dataset.customScrollbars = touch.matches ? 'touch' : 'pointer';
  touch.addEventListener('change', event => {
    document.documentElement.dataset.customScrollbars = event.matches ? 'touch' : 'pointer';
  });

  document.addEventListener('scroll', event => {
    const target = event.target === document ? document.scrollingElement : event.target;
    const bar = bars.get(target);
    if (bar) reveal(bar);
    else if (target instanceof Element) scheduleScan(50);
    schedulePlace();
  }, { capture: true, passive: true });

  window.addEventListener('resize', () => { schedulePlace(); scheduleScan(); }, { passive: true });

  new MutationObserver(records => {
    // Ignore the pills' own style updates, or every frame would trigger another.
    if (records.every(record => record.target instanceof Element && record.target.closest('.rcs-scrollbar'))) return;
    schedulePlace();
    scheduleScan();
  }).observe(document.body, { childList: true, subtree: true, attributes: true, attributeFilter: ['class', 'style', 'hidden', 'open', 'data-state'] });

  // Content that grows without a DOM change (images, fonts) still resizes something.
  new ResizeObserver(() => { schedulePlace(); scheduleScan(250); }).observe(document.body);

  scan();
}
