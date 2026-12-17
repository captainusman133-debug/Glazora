/**
 * Scroll reveal
 *
 * One observer-driven system that fades and lifts content into view as it scrolls in,
 * across every section in the main content and footer, including sections added later.
 * Styles live in `snippets/scroll-reveal-styles.liquid`; loading is gated by the
 * `scroll_reveal_enabled` theme setting in `snippets/scripts.liquid`.
 *
 * Performance and safety rules:
 * - No scroll listeners: one IntersectionObserver, plus one MutationObserver for new content.
 * - Nothing is hidden by markup or CSS alone. An element is hidden only after its first
 *   observer report shows it is fully below the viewport, so content above the fold, the LCP
 *   image, and anything shown while this module loads are never hidden or delayed. If the
 *   module never runs, everything stays visible.
 * - Only `opacity`, `translate`, and `scale` animate. The individual `translate` / `scale`
 *   properties compose with existing `transform` hover effects instead of replacing them.
 * - When an animation finishes, its attributes are removed so the element returns to its own
 *   styles and transitions.
 * - Sliders, marquees, dialogs, product forms, app blocks, and sections with their own reveal
 *   are skipped. Add `data-sr-ignore` to any element to opt it and its contents out.
 */

const ROOT_SELECTOR = '#MainContent, .page-wrapper > footer';
const READY_CLASS = 'sr-ready';
const REVEALED_CLASS = 'sr-in';

/** Candidates, tested in this order. A candidate's descendants are never candidates themselves. */
const TYPES = /** @type {const} */ ([
  [
    'item',
    [
      '.product-grid__item',
      '.resource-list__item',
      '.product-card',
      '.collection-card',
      '[class$="__card"]',
      '[class*="__card "]',
      '[class$="__item"]',
      '[class*="__item "]',
      '[class$="__step"]',
      '[class*="__step "]',
      '[class$="__tile"]',
      '[class*="__tile "]',
    ].join(','),
  ],
  ['media', 'picture, img, video'],
  ['button', '.button:not(.button-unstyled), .button-secondary, .button-custom'],
  ['text', 'h1, h2, h3, h4, h5, h6, .h1, .h2, .h3, .h4, .h5, .h6, .text-block, p, blockquote, .rte > ul, .rte > ol'],
]);

const TARGET_SELECTOR = TYPES.map(([, selector]) => selector).join(',');

/** Regions that animate themselves, move content with their own transforms, or must not shift. */
const EXCLUDE_SELECTOR = [
  '[data-sr-ignore]',
  '.shopify-app-block',
  'header',
  'dialog',
  '[popover]',
  'slideshow-component',
  'layered-slideshow-component',
  'marquee-component',
  'jumbo-text',
  'media-gallery',
  'product-hotspot-component',
  'product-form-component',
  'sticky-add-to-cart',
  'facets-form-component',
  'cart-items-component',
  'quick-order-list-component',
  '.shopify-payment-button',
  '.bsa-reveal',
  '[data-sh-reveal]',
].join(',');

/**
 * A translated ancestor becomes the containing block for fixed-position descendants, so
 * wrappers holding overlays are never moved.
 */
const FIXED_CONTENT_SELECTOR = 'dialog, [popover], sticky-add-to-cart, [data-sr-ignore]';

/** Delay between elements revealed together, and the most elements that get a longer delay. */
const STAGGER_MS = 80;
const STAGGER_MAX = 6;
/** Longest reveal duration in the stylesheet plus a margin, before attributes are cleaned up. */
const CLEANUP_MS = 1400;

/** @type {WeakMap<Element, string>} Candidate type, for elements that are observed or animating. */
const candidates = new WeakMap();
/** @type {WeakSet<Element>} Elements currently hidden and waiting to scroll in. */
const hidden = new WeakSet();
/** @type {Set<Element>} Elements added to the page since the last scan. */
const added = new Set();
let scanScheduled = false;

/** @type {IntersectionObserver} */
let observer;

/**
 * @param {Element} element
 */
function isDescendantOfCandidate(element) {
  for (let parent = element.parentElement; parent; parent = parent.parentElement) {
    if (candidates.has(parent)) return true;
  }
  return false;
}

/**
 * @param {Element} element
 * @param {string} type
 */
function consider(element, type) {
  if (candidates.has(element) || isDescendantOfCandidate(element)) return false;
  if (element.closest(EXCLUDE_SELECTOR)) return false;
  if ((type === 'item' || type === 'section') && element.querySelector(FIXED_CONTENT_SELECTOR)) return false;

  candidates.set(element, type);
  observer.observe(element);
  return true;
}

/**
 * @param {Element} element
 */
function typeOf(element) {
  for (const [type, selector] of TYPES) {
    if (element.matches(selector)) return type;
  }
  return null;
}

/**
 * Finds candidates in a subtree. Sections without any candidate animate as one block.
 * @param {Element} scope
 */
function scan(scope) {
  /** @type {Set<Element>} */
  const sectionsWithContent = new Set();

  const elements = scope.matches(TARGET_SELECTOR) ? [scope] : [];
  elements.push(...scope.querySelectorAll(TARGET_SELECTOR));

  for (const element of elements) {
    const type = typeOf(element);
    if (type && consider(element, type)) {
      const section = element.closest('.shopify-section');
      if (section) sectionsWithContent.add(section);
    }
  }

  const sections = scope.matches('.shopify-section') ? [scope] : [];
  sections.push(...scope.querySelectorAll('.shopify-section'));

  for (const section of sections) {
    if (sectionsWithContent.has(section)) continue;
    // Sections that hold self-animating or excluded content are left as they are.
    const content = section.firstElementChild;
    if (content && !content.querySelector(EXCLUDE_SELECTOR)) consider(content, 'section');
  }
}

/**
 * @param {IntersectionObserverEntry[]} entries
 */
function handleIntersections(entries) {
  /** @type {Element[]} */
  const reveal = [];

  for (const entry of entries) {
    const element = entry.target;

    if (!element.isConnected) {
      release(element);
      continue;
    }

    if (hidden.has(element)) {
      if (entry.isIntersecting) reveal.push(element);
      continue;
    }

    // First report for this element: hide it only when it is fully below the viewport and
    // horizontally on screen. Anything visible, above the viewport, inside a closed or
    // collapsed container, or off to the side in a carousel is left untouched.
    const rect = entry.boundingClientRect;
    const isBelowViewport =
      !entry.isIntersecting &&
      rect.height > 0 &&
      rect.top >= window.innerHeight &&
      rect.right > 0 &&
      rect.left < window.innerWidth;

    if (isBelowViewport) {
      hidden.add(element);
      element.setAttribute('data-sr', candidates.get(element) ?? 'text');
    } else {
      release(element);
    }
  }

  if (reveal.length) revealElements(reveal);
}

/**
 * @param {Element[]} elements
 * @param {boolean} [stagger]
 */
function revealElements(elements, stagger = true) {
  let index = 0;

  for (const element of elements) {
    observer.unobserve(element);
    hidden.delete(element);

    if (stagger && element instanceof HTMLElement) {
      element.style.setProperty('--sr-delay', `${Math.min(index, STAGGER_MAX) * STAGGER_MS}ms`);
    }
    element.classList.add(REVEALED_CLASS);
    index += 1;
  }

  const delay = stagger ? Math.min(index - 1, STAGGER_MAX) * STAGGER_MS : 0;
  setTimeout(() => {
    for (const element of elements) cleanUp(element);
  }, delay + CLEANUP_MS);
}

/**
 * Stops watching an element and leaves it in its natural, visible state.
 * @param {Element} element
 */
function release(element) {
  observer.unobserve(element);
  hidden.delete(element);
  candidates.delete(element);
}

/**
 * @param {Element} element
 */
function cleanUp(element) {
  element.removeAttribute('data-sr');
  element.classList.remove(REVEALED_CLASS);
  if (element instanceof HTMLElement) {
    element.style.removeProperty('--sr-delay');
    if (!element.getAttribute('style')) element.removeAttribute('style');
  }
}

/**
 * Shows every hidden element inside a container at once.
 * @param {Element} container
 */
function revealWithin(container) {
  const elements = [container, ...container.querySelectorAll('[data-sr]')].filter((element) => hidden.has(element));
  if (elements.length) revealElements(elements, false);
}

function scanAdded() {
  scanScheduled = false;
  for (const element of added) {
    if (element.isConnected) scan(element);
  }
  added.clear();
}

/**
 * @param {MutationRecord[]} records
 */
function handleMutations(records) {
  for (const record of records) {
    for (const node of record.addedNodes) {
      if (node instanceof Element) added.add(node);
    }
  }

  if (!added.size || scanScheduled) return;
  scanScheduled = true;

  if ('requestIdleCallback' in window) {
    requestIdleCallback(scanAdded, { timeout: 300 });
  } else {
    setTimeout(scanAdded, 100);
  }
}

function init() {
  const roots = document.querySelectorAll(ROOT_SELECTOR);
  if (!roots.length) return;

  observer = new IntersectionObserver(handleIntersections, {
    // Reveal once an element is a little way into the viewport, not at its very edge.
    rootMargin: '0px 0px -8% 0px',
  });
  document.documentElement.classList.add(READY_CLASS);

  const mutationObserver = new MutationObserver(handleMutations);
  for (const root of roots) {
    scan(root);
    mutationObserver.observe(root, { childList: true, subtree: true });
  }

  // In the theme editor, show a section or block in full as soon as the merchant selects it.
  if (window.Shopify?.designMode) {
    for (const eventName of ['shopify:section:select', 'shopify:block:select']) {
      document.addEventListener(eventName, (event) => {
        if (event.target instanceof Element) revealWithin(event.target);
      });
    }
  }
}

if ('IntersectionObserver' in window && !window.matchMedia('(prefers-reduced-motion: reduce)').matches) {
  init();
}
