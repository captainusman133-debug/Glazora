import { getScrollContainer } from '@theme/scroll-container';

/**
 * Smooth scrolling
 *
 * Eases mouse-wheel and trackpad scrolling of the page scroll container
 * (`.page-wrapper` on desktop, the document below 990px) for a soft, slightly
 * slower, momentum-like feel. It only changes how fast the scroll position
 * moves; it never transforms or animates page content.
 *
 * Left native on purpose:
 * - touch devices (phones/tablets already have native momentum scrolling)
 * - visitors who prefer reduced motion
 * - pinch zoom, horizontal scrolling, and nested scroll areas (drawers, menus, carousels)
 * - keyboard, scrollbar dragging, anchor links, and scroll restoration (they stay in sync)
 */

/** Share of each wheel step that is scrolled (below 1 = slightly slower, calmer). */
const SPEED = 1;
/** Easing strength. Lower values glide longer; higher values settle faster. */
const SMOOTHNESS = 7;
/** Distance (px) at which the animation snaps to its target and stops. */
const SETTLE_THRESHOLD = 0.5;
const LINE_HEIGHT = 16;

const finePointer = window.matchMedia('(hover: hover) and (pointer: fine)');
const reducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)');

/** @type {Element | null} */
let container = null;
let current = 0;
let target = 0;
let lastWritten = 0;
let rafId = 0;
let lastTime = 0;

function isEnabled() {
  return finePointer.matches && !reducedMotion.matches;
}

function maxScroll(element) {
  return Math.max(0, element.scrollHeight - element.clientHeight);
}

function stop() {
  if (rafId) cancelAnimationFrame(rafId);
  rafId = 0;
  if (container) {
    current = target = lastWritten = container.scrollTop;
  }
}

/**
 * Whether an element between the wheel target and the page container can
 * scroll in the wheel direction itself, in which case it should handle the wheel.
 * @param {WheelEvent} event
 * @param {Element} scroller
 * @param {number} deltaY
 */
function hasNestedScroller(event, scroller, deltaY) {
  for (const node of event.composedPath()) {
    if (node === scroller || node === document.documentElement || node === document.body) break;
    if (!(node instanceof HTMLElement)) continue;
    if (node.hasAttribute('data-native-scroll')) return true;
    if (node.scrollHeight <= node.clientHeight) continue;

    const overflowY = getComputedStyle(node).overflowY;
    if (overflowY !== 'auto' && overflowY !== 'scroll' && overflowY !== 'overlay') continue;

    const canScrollUp = node.scrollTop > 0;
    const canScrollDown = node.scrollTop < maxScroll(node) - 1;
    if ((deltaY < 0 && canScrollUp) || (deltaY > 0 && canScrollDown)) return true;
  }
  return false;
}

/** @param {Element} element */
function isInOverlay(element) {
  if (element.closest('dialog[open]')) return true;
  try {
    return Boolean(element.closest('[popover]:popover-open'));
  } catch (_) {
    return false; // :popover-open unsupported in this browser
  }
}

/** @param {number} time */
function tick(time) {
  if (!container) return;

  // Something else moved the page (scrollbar, keyboard, script): hand control back.
  if (Math.abs(container.scrollTop - lastWritten) > 2) {
    rafId = 0;
    stop();
    return;
  }

  const delta = Math.min((time - lastTime) / 1000, 0.05);
  lastTime = time;

  // Frame-rate independent exponential easing
  current += (target - current) * (1 - Math.exp(-SMOOTHNESS * delta));

  if (Math.abs(target - current) < SETTLE_THRESHOLD) current = target;

  container.scrollTo({ top: current, behavior: 'instant' });
  lastWritten = container.scrollTop;

  if (current === target) {
    rafId = 0;
    return;
  }

  rafId = requestAnimationFrame(tick);
}

/** @param {WheelEvent} event */
function onWheel(event) {
  if (!isEnabled() || event.defaultPrevented || event.ctrlKey) return;
  if (document.documentElement.hasAttribute('scroll-lock')) return;
  if (Math.abs(event.deltaX) > Math.abs(event.deltaY)) return;

  const scroller = getScrollContainer();
  if (!scroller) return;

  // Ignore wheels over fixed layers outside the page (drawers, dialogs, popovers)
  const isDocumentScroller = scroller === document.scrollingElement || scroller === document.documentElement;
  if (!isDocumentScroller && !scroller.contains(/** @type {Node} */ (event.target))) return;
  if (event.target instanceof Element && isInOverlay(event.target)) return;

  let deltaY = event.deltaY;
  if (event.deltaMode === WheelEvent.DOM_DELTA_LINE) deltaY *= LINE_HEIGHT;
  else if (event.deltaMode === WheelEvent.DOM_DELTA_PAGE) deltaY *= scroller.clientHeight;

  if (hasNestedScroller(event, scroller, deltaY)) return;

  // Container changed (crossed the 990px breakpoint) or page is idle: start from the real position
  if (scroller !== container || !rafId) {
    container = scroller;
    current = target = lastWritten = scroller.scrollTop;
  }

  const max = maxScroll(scroller);
  const nextTarget = Math.min(max, Math.max(0, target + deltaY * SPEED));

  // At the very top/bottom: let the browser handle it (overscroll, nothing to animate)
  if (nextTarget === target && !rafId) return;

  event.preventDefault();
  target = nextTarget;

  if (!rafId) {
    lastTime = performance.now();
    rafId = requestAnimationFrame(tick);
  }
}

window.addEventListener('wheel', onWheel, { passive: false });

// Any direct interaction takes over immediately
for (const type of ['pointerdown', 'keydown', 'touchstart']) {
  window.addEventListener(type, () => rafId && stop(), { passive: true, capture: true });
}

// A drawer or modal opened mid-glide: stop so the locked page doesn't keep moving
new MutationObserver(() => {
  if (rafId && document.documentElement.hasAttribute('scroll-lock')) stop();
}).observe(document.documentElement, { attributes: true, attributeFilter: ['scroll-lock'] });

window.addEventListener('pagehide', () => rafId && stop());
