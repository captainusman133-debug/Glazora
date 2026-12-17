import { CartLinesUpdateEvent, CartErrorEvent } from '@shopify/events';

/**
 * "Trending styles" list in the empty cart drawer.
 * Also used by the complementary products block on the product page.
 * - Colour swatches and option chips (e.g. size) switch the variant (label, price, image, variant id).
 * - "Add +" adds the variant using the same cart events the product form uses,
 *   so the drawer, cart count and cart page update without a reload.
 */
class CartDrawerTrending extends HTMLElement {
  connectedCallback() {
    this.addEventListener('click', this.#onClick);
    this.querySelectorAll('[data-trend]').forEach((row) => {
      if (row instanceof HTMLElement) this.#markAvailability(row);
    });
  }

  disconnectedCallback() {
    this.removeEventListener('click', this.#onClick);
  }

  /** @param {MouseEvent} event */
  #onClick = (event) => {
    const target = /** @type {HTMLElement} */ (event.target);
    const option = target.closest('.bs-trend__swatch, .bs-trend__chip');
    if (option instanceof HTMLElement) {
      this.#selectOption(option);
      return;
    }

    const add = target.closest('[data-trend-add]');
    if (add instanceof HTMLButtonElement && !add.disabled) {
      this.#add(add);
    }
  };

  /** @param {HTMLElement} row */
  #variants(row) {
    const json = row.querySelector('[data-trend-variants]');
    try {
      return json ? JSON.parse(json.textContent || '[]') : [];
    } catch {
      return [];
    }
  }

  /** Option buttons (swatches + chips) of a row, keyed by option index */
  /** @param {HTMLElement} row */
  #optionButtons(row) {
    /** @type {Map<number, HTMLElement[]>} */
    const groups = new Map();
    row.querySelectorAll('[data-option-index]').forEach((el) => {
      if (!(el instanceof HTMLElement)) return;
      const index = Number(el.dataset.optionIndex);
      if (!groups.has(index)) groups.set(index, []);
      groups.get(index)?.push(el);
    });
    return groups;
  }

  /** Currently selected value per option index */
  /** @param {HTMLElement} row */
  #selected(row) {
    /** @type {Map<number, string>} */
    const selected = new Map();
    this.#optionButtons(row).forEach((buttons, index) => {
      const checked = buttons.find((el) => el.getAttribute('aria-checked') === 'true');
      if (checked) selected.set(index, checked.dataset.value || '');
    });
    return selected;
  }

  /**
   * @param {any} variant
   * @param {Map<number, string>} selected
   */
  #matches(variant, selected) {
    for (const [index, value] of selected) {
      if (variant.options?.[index] !== value) return false;
    }
    return true;
  }

  /** @param {HTMLElement} optionButton */
  #selectOption(optionButton) {
    const row = optionButton.closest('[data-trend]');
    if (!(row instanceof HTMLElement)) return;

    const index = Number(optionButton.dataset.optionIndex);
    const value = optionButton.dataset.value || '';
    const variants = this.#variants(row);
    const selected = this.#selected(row);
    selected.set(index, value);

    // Exact combination first; otherwise keep the clicked value and pick the best other options
    const withValue = variants.filter((v) => v.options?.[index] === value);
    const variant =
      variants.find((v) => this.#matches(v, selected) && v.available) ||
      variants.find((v) => this.#matches(v, selected)) ||
      withValue.find((v) => v.available) ||
      withValue[0];
    if (!variant) return;

    this.#applyVariant(row, variant);
  }

  /**
   * @param {HTMLElement} row
   * @param {any} variant
   */
  #applyVariant(row, variant) {
    this.#optionButtons(row).forEach((buttons, index) => {
      buttons.forEach((el) => {
        el.setAttribute('aria-checked', el.dataset.value === variant.options?.[index] ? 'true' : 'false');
      });
    });

    const label = row.querySelector('[data-trend-label]');
    if (label && variant.color) label.textContent = variant.color;

    const price = row.querySelector('[data-trend-price]');
    const compare = row.querySelector('[data-trend-compare]');
    if (price) {
      price.textContent = variant.price;
      price.classList.toggle('price--sale', variant.sale);
    }
    if (compare instanceof HTMLElement) {
      compare.textContent = variant.compare;
      compare.hidden = !variant.sale;
    }

    const img = row.querySelector('.bs-trend__media img');
    if (img instanceof HTMLImageElement && variant.image) {
      img.removeAttribute('srcset');
      img.src = variant.image;
    }

    const add = row.querySelector('[data-trend-add]');
    if (add instanceof HTMLButtonElement) {
      add.dataset.variantId = String(variant.id);
      add.disabled = !variant.available;
      const text = add.querySelector('[data-trend-add-text]');
      if (text) text.textContent = variant.available ? 'Add +' : 'Sold out';
      add.title = variant.available ? 'Add to cart' : 'Sold out';
    }

    this.#markAvailability(row);
  }

  /** Dim option values that have no available variant with the other current selections */
  /** @param {HTMLElement} row */
  #markAvailability(row) {
    const variants = this.#variants(row);
    if (!variants.length || !variants[0].options) return;
    const selected = this.#selected(row);

    this.#optionButtons(row).forEach((buttons, index) => {
      buttons.forEach((el) => {
        const test = new Map(selected);
        test.set(index, el.dataset.value || '');
        const available = variants.some((v) => v.available && this.#matches(v, test));
        el.classList.toggle('is-unavailable', !available);
      });
    });
  }

  /** @param {HTMLButtonElement} button */
  async #add(button) {
    const variantId = button.dataset.variantId;
    if (!variantId) return;

    const text = button.querySelector('[data-trend-add-text]');
    const original = text?.textContent || 'Add +';
    button.disabled = true;
    button.classList.add('is-loading');
    if (text) text.textContent = 'Adding…';

    const sectionIds = [...document.querySelectorAll('cart-items-component')]
      .map((el) => (el instanceof HTMLElement ? el.dataset.sectionId : null))
      .filter(Boolean);

    const deferred = CartLinesUpdateEvent.createPromise();
    this.dispatchEvent(
      new CartLinesUpdateEvent({
        action: 'add',
        context: 'product',
        lines: [{ merchandiseId: variantId, quantity: 1 }],
        promise: deferred.promise,
      })
    );

    try {
      const response = await fetch(Theme.routes.cart_add_url, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', Accept: 'application/json' },
        body: JSON.stringify({
          items: [{ id: Number(variantId), quantity: 1 }],
          sections: sectionIds.join(','),
        }),
      }).then((r) => r.json());

      const cart = await fetch(`${Theme.routes.cart_url}.js`, {
        headers: { Accept: 'application/json' },
      }).then((r) => r.json());

      if (response.status) {
        this.dispatchEvent(
          new CartErrorEvent({
            error: response.message || 'Add to cart failed',
            code: 'INVALID',
            detail: { description: response.description, errors: response.errors },
          })
        );
        deferred.resolve({
          cart: CartLinesUpdateEvent.createCartFromAjaxResponse(cart),
          detail: { didError: true, items: cart.items, source: 'cart-drawer-trending', itemCount: 1 },
        });
        if (text) text.textContent = response.description || 'Unavailable';
        button.classList.remove('is-loading');
        setTimeout(() => {
          if (text) text.textContent = original;
          button.disabled = false;
        }, 2500);
        return;
      }

      deferred.resolve({
        cart: CartLinesUpdateEvent.createCartFromAjaxResponse(cart),
        detail: {
          items: cart.items,
          source: 'cart-drawer-trending',
          sourceId: variantId,
          itemCount: 1,
          sections: response.sections,
          didError: false,
        },
      });

      // Reset the button: the empty-cart drawer re-renders anyway, but on the product page
      // (complementary products) the card stays, so it must be usable again.
      button.classList.remove('is-loading');
      if (text) text.textContent = original;
      button.disabled = false;
    } catch (error) {
      deferred.reject(error);
      this.dispatchEvent(
        new CartErrorEvent({
          error: error instanceof Error ? error.message : 'Network error during add to cart',
          code: 'SERVICE_UNAVAILABLE',
        })
      );
      if (text) text.textContent = original;
      button.classList.remove('is-loading');
      button.disabled = false;
    }
  }
}

if (!customElements.get('cart-drawer-trending')) {
  customElements.define('cart-drawer-trending', CartDrawerTrending);
}
