// Custom scrollbar for the page scroll only.
//
// Each screen has one page scroller: the document, or on app layouts that pin the
// viewport, the main pane that scrolls instead (PAGE_SCROLLERS). Its native
// scrollbar is hidden (index.css, custom-scrollbar.css) and this module draws one
// floating "pill" in its place, always at the window's right edge, vertically
// centred. The frame uses the primary foreground, the groove the secondary
// background, and the handle the main background.
//
// Desktop (fine pointer, >=1024px): the pill is always shown while the page can scroll.
// Mobile, tablet, and touch: it slides in from the right while scrolling or dragging
// and slides back off to the right after IDLE_MS.
//
// Opt out with `data-native-scrollbar` on a scroll area or any ancestor.
import '../components/ui/custom-scrollbar.css';

const FRAME_WIDTH = 32;
const OVERLAY_FRAME_MAX_HEIGHT = 120;
const DESKTOP_FRAME_MAX_HEIGHT = 148;
const OVERLAY_EDGE_GAP = 10;  // from the window's right edge on mobile/tablet
const DESKTOP_EDGE_GAP = 24;  // centered in the 80px desktop content gutter (24px | 32px | 24px)
const FRAME_PADDING = 20;     // groove inset at top and bottom inside the pill
const MIN_AREA_HEIGHT = 96;   // shorter pages get no pill
const MIN_THUMB = 16;
const IDLE_MS = 1200;

// Keep in step with the matching selector list in custom-scrollbar.css.
const PAGE_SCROLLERS = '[data-page-scroll], .account-pane__section-menu, .account-pane__body, .account-pane__body > :is(ul, .account-pane__fill)';
const FLOATING_SURFACES = 'dialog, [role="dialog"], [role="menu"], [role="listbox"], [data-slot="dialog-overlay"], .control-dialog-surface, .control-popover';
const CONTROLS = 'a[href], button, input, select, textarea, [role="button"], [role="option"], [contenteditable="true"]';

let bar = null;
let started = false;
let scanTimer = 0;
let scanAt = 0;
let frame = 0;
let pendingRevealTarget = null;
const overlayMode = window.matchMedia('(max-width: 1023px), (hover: none), (pointer: coarse)');

const isDocument = el => el === document.scrollingElement;
const viewHeight = el => (isDocument(el) ? document.documentElement.clientHeight : el.clientHeight);
const maxScroll = el => el.scrollHeight - viewHeight(el);

function scrolls(el) {
  if (el.closest?.('[data-native-scrollbar]')) return false;
  if (isDocument(el)) {
    if (document.body?.hasAttribute('data-native-scrollbar')) return false;
    const html = getComputedStyle(document.documentElement).overflowY;
    const body = document.body ? getComputedStyle(document.body).overflowY : 'visible';
    return html !== 'hidden' && body !== 'hidden' && maxScroll(el) > 1;
  }
  if (el.scrollHeight <= el.clientHeight + 1 || el.clientHeight < MIN_AREA_HEIGHT) return false;
  const overflow = getComputedStyle(el).overflowY;
  return overflow === 'auto' || overflow === 'scroll' || overflow === 'overlay';
}

function createBar(el) {
  const root = document.createElement('div');
  root.className = 'rcs-scrollbar';
  root.style.width = `${FRAME_WIDTH}px`;
  root.setAttribute('aria-hidden', 'true');
  root.dataset.idle = 'true';
  const pill = document.createElement('div');
  pill.className = 'rcs-scrollbar__pill';
  const track = document.createElement('div');
  track.className = 'rcs-scrollbar__track';
  const thumb = document.createElement('div');
  thumb.className = 'rcs-scrollbar__thumb';
  track.appendChild(thumb);
  pill.appendChild(track);
  root.appendChild(pill);
  document.body.appendChild(root);

  const created = { el, root, pill, track, thumb, idleTimer: 0, dragging: false, travel: 0 };

  thumb.addEventListener('pointerdown', event => {
    event.preventDefault();
    event.stopPropagation();
    thumb.setPointerCapture(event.pointerId);
    created.dragging = true;
    root.dataset.dragging = 'true';
    const target = created.el;
    const startY = event.clientY, startScroll = target.scrollTop;
    const onMove = move => {
      if (created.travel <= 0) return;
      target.scrollTop = startScroll + (move.clientY - startY) * (maxScroll(target) / created.travel);
    };
    const onUp = () => {
      created.dragging = false;
      delete root.dataset.dragging;
      thumb.removeEventListener('pointermove', onMove);
      thumb.removeEventListener('pointerup', onUp);
      thumb.removeEventListener('pointercancel', onUp);
      reveal();
    };
    thumb.addEventListener('pointermove', onMove);
    thumb.addEventListener('pointerup', onUp);
    thumb.addEventListener('pointercancel', onUp);
  });

  // Pressing the groove above or below the handle pages in that direction.
  pill.addEventListener('pointerdown', event => {
    if (event.target === thumb) return;
    event.preventDefault();
    const thumbBox = thumb.getBoundingClientRect();
    const direction = event.clientY < thumbBox.top ? -1 : event.clientY > thumbBox.bottom ? 1 : 0;
    if (direction) created.el.scrollBy({ top: direction * viewHeight(created.el) * 0.9, behavior: 'smooth' });
    reveal();
  });

  return created;
}

function setScroller(el) {
  if (bar?.el === el) return;
  if (bar && bar.el !== document.scrollingElement) bar.el.removeAttribute('data-rcs-page-scroll');
  if (!el) {
    if (bar) { clearTimeout(bar.idleTimer); bar.root.remove(); bar = null; }
    return;
  }
  if (!bar) bar = createBar(el);
  bar.el = el;
  if (!isDocument(el)) el.setAttribute('data-rcs-page-scroll', '');
}

// On mobile, tablet, and touch devices, slide the pill in while scrolling.
function reveal() {
  if (!bar || !overlayMode.matches) return;
  bar.root.dataset.idle = 'false';
  clearTimeout(bar.idleTimer);
  bar.idleTimer = setTimeout(() => { if (bar && !bar.dragging) bar.root.dataset.idle = 'true'; }, IDLE_MS);
}

// Hide the pill where a dialog or menu sits over it, and on desktop where space
// is reserved, yield if an unexpected control overlaps its spot.
function covered(left, top, height) {
  for (const y of [top + 12, top + height / 2, top + height - 12]) {
    for (const x of [left + 2, left + FRAME_WIDTH / 2, left + FRAME_WIDTH - 2]) {
      const hit = document.elementsFromPoint(x, y).find(el => !el.closest('.rcs-scrollbar'));
      if (!hit) continue;
      const surface = hit.closest(FLOATING_SURFACES);
      if (surface && !surface.contains(bar.el)) return true;
      if (!overlayMode.matches && hit.closest(CONTROLS)) return true;
    }
  }
  return false;
}

function place() {
  frame = 0;
  if (!bar) return;
  const { el, root, track, thumb } = bar;
  const { clientWidth: width, clientHeight: height } = document.documentElement;
  const visible = el.isConnected && height >= MIN_AREA_HEIGHT && width > FRAME_WIDTH * 2
    && (isDocument(el) || el.checkVisibility?.({ checkOpacity: true, checkVisibilityCSS: true }) !== false);
  if (!visible) { root.dataset.hidden = 'true'; return; }
  delete root.dataset.hidden;

  const maxHeight = overlayMode.matches ? OVERLAY_FRAME_MAX_HEIGHT : DESKTOP_FRAME_MAX_HEIGHT;
  const frameHeight = Math.min(maxHeight, height - 16);
  const edgeGap = overlayMode.matches ? OVERLAY_EDGE_GAP : DESKTOP_EDGE_GAP;
  const left = width - edgeGap - FRAME_WIDTH;
  const top = (height - frameHeight) / 2;
  if (covered(left, top, frameHeight)) { root.dataset.covered = 'true'; return; }
  delete root.dataset.covered;

  const groove = frameHeight - FRAME_PADDING * 2;
  const scrollable = Math.max(maxScroll(el), 1);
  const thumbHeight = Math.max(MIN_THUMB, Math.round(groove * (viewHeight(el) / (viewHeight(el) + scrollable))));
  bar.travel = groove - thumbHeight;
  const offset = bar.travel * Math.min(Math.max(el.scrollTop / scrollable, 0), 1);

  root.style.transform = `translate3d(${Math.round(left)}px, ${Math.round(top)}px, 0)`;
  root.style.height = `${frameHeight}px`;
  track.style.height = `${groove}px`;
  thumb.style.height = `${thumbHeight}px`;
  thumb.style.transform = `translateY(${Math.round(offset)}px)`;
}

function schedulePlace() {
  if (!frame) frame = requestAnimationFrame(place);
}

// Pick the page scroller: the document when it scrolls, otherwise the page pane
// that scrolls (keeping the current one while it still scrolls, since account
// layouts can have a scrolling body around a more specific list). Any other page
// pane that also scrolls is handed back its native scrollbar.
function scan() {
  scanTimer = 0;
  scanAt = 0;
  const doc = document.scrollingElement;
  const panes = [...document.querySelectorAll(PAGE_SCROLLERS)].filter(scrolls);
  let chosen = null;
  if (doc && scrolls(doc)) chosen = doc;
  else if (bar && panes.includes(bar.el)) chosen = bar.el;
  else chosen = panes.at(-1) ?? null;

  for (const el of document.querySelectorAll('[data-rcs-native]')) {
    if (el === chosen || !panes.includes(el)) el.removeAttribute('data-rcs-native');
  }
  for (const el of panes) if (el !== chosen) el.setAttribute('data-rcs-native', '');

  setScroller(chosen);
  if (chosen) chosen.removeAttribute?.('data-rcs-native');
  const shouldReveal = pendingRevealTarget && chosen === pendingRevealTarget;
  pendingRevealTarget = null;
  schedulePlace();
  if (shouldReveal && overlayMode.matches) {
    requestAnimationFrame(() => requestAnimationFrame(reveal));
  }
}

function scheduleScan(delay = 150) {
  const target = Date.now() + delay;
  // Continuous inline-style animations (such as border sweeps) must not push an
  // already-queued scan out indefinitely.
  if (scanTimer && scanAt <= target) return;
  clearTimeout(scanTimer);
  scanAt = target;
  scanTimer = setTimeout(() => { scanAt = 0; scan(); }, delay);
}

function syncMode() {
  document.documentElement.dataset.customScrollbars = overlayMode.matches ? 'overlay' : 'pointer';
  if (bar && !overlayMode.matches) {
    clearTimeout(bar.idleTimer);
    bar.root.dataset.idle = 'true';
  }
}

export function initCustomScrollbars() {
  if (started || typeof window === 'undefined') return;
  started = true;
  syncMode();
  overlayMode.addEventListener('change', () => {
    syncMode();
    schedulePlace();
  });

  document.addEventListener('scroll', event => {
    const target = event.target === document ? document.scrollingElement : event.target;
    if (bar && target === bar.el) {
      reveal();
      schedulePlace();
    } else if (target === document.scrollingElement || (target instanceof Element && target.matches(PAGE_SCROLLERS))) {
      pendingRevealTarget = target;
      scheduleScan(50);
    }
  }, { capture: true, passive: true });

  window.addEventListener('resize', () => { schedulePlace(); scheduleScan(); }, { passive: true });

  new MutationObserver(records => {
    // Ignore the pill's own style updates, or every frame would trigger another.
    if (records.every(record => record.target instanceof Element && record.target.closest('.rcs-scrollbar'))) return;
    schedulePlace();
    scheduleScan();
  }).observe(document.documentElement, { childList: true, subtree: true, attributes: true, attributeFilter: ['class', 'style', 'hidden', 'open', 'data-state', 'data-native-scrollbar', 'data-page-scroll'] });

  // Content that grows without a DOM change (images, fonts) still resizes something.
  new ResizeObserver(() => { schedulePlace(); scheduleScan(250); }).observe(document.body);

  scan();
}
