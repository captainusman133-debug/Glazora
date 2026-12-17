import { Component } from '@theme/component';
import { prefersReducedMotion, requestIdleCallback } from '@theme/utilities';

/** A link must be hovered this long before the cards change, so crossing links on the way to the cards is ignored. */
const HOVER_INTENT_MS = 90;

/** Longest wait for card images before the new cards are shown anyway. */
const IMAGE_WAIT_MS = 700;

const FADE_MS = 320;

/**
 * Section responses by URL, shared by the desktop panels and the drawer.
 * `null` means the collection has no products. Failed requests are not kept.
 * @type {Map<string, Promise<HTMLElement | null>>}
 */
const responses = new Map();

/**
 * Loads the product cards of a collection.
 * Uses its own fetch instead of `sectionRenderer.getSectionHTML` so error pages are never cached.
 * @param {string} sourceUrl
 * @returns {Promise<HTMLElement | null>}
 */
function loadCards(sourceUrl) {
  const existing = responses.get(sourceUrl);
  if (existing) return existing;

  const request = fetchCards(sourceUrl);
  responses.set(sourceUrl, request);
  request.catch(() => responses.delete(sourceUrl));
  return request;
}

/**
 * @param {string} sourceUrl
 * @returns {Promise<HTMLElement | null>}
 */
async function fetchCards(sourceUrl) {
  const section = document.querySelector('.mega-menu-products-section');
  if (!section) return null;

  const url = new URL(sourceUrl, window.location.origin);
  url.searchParams.set('section_id', section.id.replace('shopify-section-', ''));

  const response = await fetch(url);
  // A menu link can outlive its collection. That is an empty result, not a failure to retry.
  if (response.status === 404) return null;
  if (!response.ok) throw new Error(`Mega menu products request failed: ${response.status}`);

  const html = new DOMParser().parseFromString(await response.text(), 'text/html');
  return html.querySelector('[data-mega-menu-products-list]');
}

/**
 * Waits until the main image of each card can be painted.
 * @param {HTMLElement} list
 */
async function imagesReady(list) {
  const images = [...list.children].map((item) => item.querySelector('img')).filter((image) => image !== null);
  const decoded = Promise.allSettled(images.map((image) => image.decode()));
  await Promise.race([decoded, new Promise((resolve) => setTimeout(resolve, IMAGE_WAIT_MS))]);
}

/**
 * The product area. Shows one list of cards at a time and cross-fades between lists.
 *
 * @typedef {object} ProductsRefs
 * @property {HTMLElement} placeholder
 * @property {HTMLElement} empty
 *
 * @extends {Component<ProductsRefs>}
 */
class MegaMenuProducts extends Component {
  requiredRefs = ['placeholder', 'empty'];

  /** @type {Map<string, HTMLElement>} Lists already built for this area, so their images stay decoded. */
  #lists = new Map();

  /** @type {HTMLElement | null} */
  #current = null;

  /** @type {string | null} */
  #requestedUrl = null;

  /** @type {IntersectionObserver | null} */
  #visibilityObserver = null;

  connectedCallback() {
    super.connectedCallback();

    if (!this.hasAttribute('data-load-when-visible') || this.#requestedUrl) return;

    this.#visibilityObserver = new IntersectionObserver((entries) => {
      if (!entries.some((entry) => entry.isIntersecting)) return;
      this.show();
    });
    this.#visibilityObserver.observe(this);
  }

  disconnectedCallback() {
    super.disconnectedCallback();
    this.#visibilityObserver?.disconnect();
    this.#visibilityObserver = null;
  }

  get sourceUrl() {
    return this.dataset.sourceUrl || this.dataset.fallbackUrl || '';
  }

  /**
   * Shows the products of a collection. Only the latest call has an effect.
   * @param {string} [url] - Collection URL. Defaults to the area's own source.
   * @param {string} [label] - Accessible name for the area.
   */
  async show(url = this.sourceUrl, label) {
    if (label) this.setAttribute('aria-label', label);
    if (url === this.#requestedUrl) return;

    this.#requestedUrl = url;
    this.setAttribute('aria-busy', 'true');

    /** @type {HTMLElement | null} */
    let list = null;
    let failed = false;

    try {
      list = await this.#getList(url);
      if (list && !list.isConnected) await imagesReady(list);
    } catch (error) {
      failed = true;
      console.warn('[mega-menu-products]', error);
    }

    // Another link was hovered in the meantime
    if (this.#requestedUrl !== url) return;

    this.removeAttribute('aria-busy');

    if (failed) {
      // Let the next hover try again. Cards that are already visible stay.
      this.#requestedUrl = null;
      if (this.#current) return;
    } else {
      this.#visibilityObserver?.disconnect();
    }

    this.#swap(list);
  }

  /**
   * @param {string} url
   * @returns {Promise<HTMLElement | null>}
   */
  async #getList(url) {
    const { fallbackUrl } = this.dataset;

    for (const candidate of new Set([url, fallbackUrl])) {
      if (!candidate) continue;

      const existing = this.#lists.get(candidate);
      if (existing) return existing;

      const source = await loadCards(candidate);
      if (!source) continue;

      const list = /** @type {HTMLElement} */ (source.cloneNode(true));
      this.#setImageSizes(list);
      const imported = document.importNode(list, true);
      this.#lists.set(candidate, imported);
      return imported;
    }

    return null;
  }

  /**
   * Cards are written for the full-width product grid. Tell the browser how wide they are here.
   * Runs before the list joins the page, so no oversized image is requested.
   * @param {HTMLElement} list
   */
  #setImageSizes(list) {
    const isDrawer = this.hasAttribute('data-load-when-visible');
    const sizes = isDrawer ? '190px' : '(min-width: 990px) min(20vw, 400px), 25vw';

    for (const image of list.querySelectorAll('img[sizes]')) {
      image.setAttribute('sizes', image.getAttribute('loading') === 'lazy' ? `auto, ${sizes}` : sizes);
    }
  }

  /**
   * @param {HTMLElement | null} next - Null shows the empty message.
   */
  #swap(next) {
    const previous = this.#current;
    const { placeholder, empty } = this.refs;

    placeholder.hidden = true;
    empty.hidden = next !== null;
    if (next === previous) return;

    this.#current = next;
    const animate = !prefersReducedMotion();

    if (next) {
      for (const animation of next.getAnimations()) animation.cancel();
      next.inert = false;
      this.append(next);
      next.scrollLeft = 0;
      if (animate) {
        next.animate([{ opacity: 0 }, { opacity: 1 }], { duration: FADE_MS, easing: 'ease-out' });
      }
    }

    if (!previous) return;

    if (!animate) {
      previous.remove();
      return;
    }

    // The old cards stay underneath until the new ones cover them, so the area never goes blank.
    previous.inert = true;
    const fade = previous.animate([{ opacity: 1 }, { opacity: 0 }], {
      duration: FADE_MS,
      easing: 'ease-in',
      fill: 'forwards',
    });
    fade.addEventListener('finish', () => {
      fade.cancel();
      if (this.#current !== previous) previous.remove();
    });
  }
}

if (!customElements.get('mega-menu-products')) {
  customElements.define('mega-menu-products', MegaMenuProducts);
}

/**
 * One desktop mega menu panel. Connects the hovered or focused link with the product area.
 * Opening and closing stay with `header-menu`, which toggles `inert` on the submenu.
 */
class MegaMenuDynamic extends HTMLElement {
  /** @type {AbortController | null} */
  #controller = null;

  /** @type {ReturnType<typeof setTimeout> | undefined} */
  #intentTimer;

  #openObserver = new MutationObserver(() => {
    clearTimeout(this.#intentTimer);
    if (this.#isOpen) this.#showParent();
  });

  connectedCallback() {
    this.#controller = new AbortController();
    const { signal } = this.#controller;

    this.addEventListener('pointerover', this.#onPointerOver, { signal });
    this.addEventListener('focusin', this.#onFocusIn, { signal });

    // Going back to the top-level link shows its own products again
    const trigger = this.closest('.menu-list__list-item')?.querySelector(':scope > .menu-list__trigger');
    trigger?.addEventListener('pointerenter', () => this.#isOpen && this.#showParent(), { signal });

    // Moving towards the menu is enough reason to load the first view
    this.closest('header-component')?.addEventListener('pointerenter', this.#preloadParent, { signal, once: true });

    if (this.#submenu) {
      this.#openObserver.observe(this.#submenu, { attributes: true, attributeFilter: ['inert'] });
      if (this.#isOpen) this.#showParent();
    }
  }

  disconnectedCallback() {
    this.#controller?.abort();
    this.#openObserver.disconnect();
    clearTimeout(this.#intentTimer);
  }

  get #submenu() {
    return /** @type {HTMLElement | null} */ (this.closest('.menu-list__submenu'));
  }

  get #isOpen() {
    return this.#submenu?.inert === false;
  }

  get #products() {
    const products = this.querySelector('mega-menu-products');
    return products instanceof MegaMenuProducts ? products : null;
  }

  /** @type {HTMLAnchorElement[]} */
  get #links() {
    return [...this.querySelectorAll('a[data-products-url]')].filter((link) => link instanceof HTMLAnchorElement);
  }

  #preloadParent = () => {
    const url = this.#products?.sourceUrl;
    if (url) loadCards(url).catch(() => {});
  };

  async #showParent() {
    clearTimeout(this.#intentTimer);
    this.#setActiveLink(null);
    await this.#products?.show(undefined, this.dataset.label);
    this.#preloadLinks();
  }

  /**
   * Loads the remaining collections of an open panel one by one while the browser is idle.
   */
  #preloadLinks() {
    const { connection } = /** @type {Navigator & { connection?: { saveData?: boolean } }} */ (navigator);
    if (connection?.saveData) return;

    const pending = this.#links.map((link) => link.dataset.productsUrl).filter((url) => url && !responses.has(url));
    const next = () => {
      const url = pending.shift();
      if (!url || !this.#isOpen) return;
      requestIdleCallback(() => {
        loadCards(url).then(next, () => {});
      });
    };
    next();
  }

  /** @param {PointerEvent} event */
  #onPointerOver = (event) => {
    clearTimeout(this.#intentTimer);

    const link = this.#findLink(event.target);
    if (!link || link.classList.contains('is-active')) return;

    if (link.dataset.productsUrl) loadCards(link.dataset.productsUrl).catch(() => {});
    this.#intentTimer = setTimeout(() => this.#showLink(link), HOVER_INTENT_MS);
  };

  /** @param {FocusEvent} event */
  #onFocusIn = (event) => {
    const link = this.#findLink(event.target);
    if (link) this.#showLink(link);
  };

  /**
   * @param {EventTarget | null} target
   * @returns {HTMLAnchorElement | null}
   */
  #findLink(target) {
    return target instanceof Element ? target.closest('a[data-products-url]') : null;
  }

  /** @param {HTMLAnchorElement} link */
  #showLink(link) {
    clearTimeout(this.#intentTimer);
    this.#setActiveLink(link);
    this.#products?.show(link.dataset.productsUrl || undefined, link.textContent?.trim());
  }

  /** @param {HTMLAnchorElement | null} active */
  #setActiveLink(active) {
    for (const link of this.#links) link.classList.toggle('is-active', link === active);
  }
}

if (!customElements.get('mega-menu-dynamic')) {
  customElements.define('mega-menu-dynamic', MegaMenuDynamic);
}
