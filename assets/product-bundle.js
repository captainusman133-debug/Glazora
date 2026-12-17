import { Component } from '@theme/component';
import { CartLinesUpdateEvent, CartErrorEvent, StandardEvents } from '@shopify/events';
import { formatMoney } from '@theme/money-formatting';

/**
 * @typedef {object} BundleVariant
 * @property {number} id
 * @property {string[]} options
 * @property {number} price
 * @property {boolean} available
 */

/**
 * @typedef {object} ProductBundleRefs
 * @property {HTMLScriptElement} variantsData - JSON list of the product's variants.
 * @property {HTMLElement[]} [tiers] - One card per bundle quantity.
 * @property {HTMLElement} [status] - The single live region for bundle feedback.
 */

/**
 * "Buy more, save more" bundle picker.
 *
 * While active (product metafield `custom.buy_now_bundle` is true) it takes over the
 * section's product form: Add to cart and the Buy it now / accelerated checkout buttons
 * add one line per bundle item (each with its own chosen variant) instead of the
 * regular single variant.
 *
 * @extends {Component<ProductBundleRefs>}
 */
class ProductBundleComponent extends Component {
  requiredRefs = ['variantsData'];

  /** @type {AbortController | null} */
  #abortController = null;

  /** @type {BundleVariant[]} */
  #variants = [];

  #busy = false;

  /** @type {number | undefined} */
  #statusTimeout;

  /** True while the bundle itself is changing the main variant picker. */
  #updatingMainPicker = false;

  connectedCallback() {
    super.connectedCallback();
    this.#readVariants();
    this.#listen();
    this.#refresh();
  }

  updatedCallback() {
    super.updatedCallback();
    this.#readVariants();
    this.#refresh();
  }

  disconnectedCallback() {
    super.disconnectedCallback();
    this.#abortController?.abort();
    this.#abortController = null;
    clearTimeout(this.#statusTimeout);
  }

  get isActive() {
    return this.dataset.active === 'true';
  }

  get #section() {
    return this.closest('.shopify-section');
  }

  /** @returns {number} */
  get selectedQuantity() {
    const checked = this.querySelector('.bundle__radio:checked');
    return checked instanceof HTMLInputElement ? Number(checked.value) : 1;
  }

  /**
   * Radio change: select a tier.
   * @param {Event} event
   */
  handleTierChange(event) {
    if (!(event.target instanceof HTMLInputElement)) return;
    this.#clearStatus();
    this.#refresh();
  }

  /**
   * Item option change: re-price the tier it belongs to. Item 1 of every tier
   * also drives the main variant picker.
   * @param {Event} event
   */
  handleOptionChange(event) {
    this.#clearStatus();
    this.#refresh();

    const select = event.target;
    if (!(select instanceof HTMLSelectElement)) return;
    const row = select.closest('.bundle__item');
    const tier = row?.closest('.bundle__tier');
    if (!row || tier?.querySelector('.bundle__item') !== row) return;

    this.#setMainPickerOption(select.dataset.optionName || '', select.value);
  }

  /** @returns {HTMLElement | null} */
  #mainVariantPicker() {
    for (const picker of this.#section?.querySelectorAll('variant-picker') ?? []) {
      if (!(picker instanceof HTMLElement)) continue;
      if (picker.closest('dialog, product-card')) continue;
      if (picker.dataset.productId && picker.dataset.productId !== this.dataset.productId) continue;
      return picker;
    }
    return null;
  }

  /**
   * Selects an option value in the main variant picker, through its own change handling.
   * @param {string} optionName
   * @param {string} value
   */
  #setMainPickerOption(optionName, value) {
    const picker = this.#mainVariantPicker();
    if (!picker || !optionName) return;

    /** @type {HTMLInputElement | HTMLSelectElement | null} */
    let control = null;

    for (const input of picker.querySelectorAll('input[type="radio"][data-option-name]')) {
      if (input instanceof HTMLInputElement && input.dataset.optionName === optionName && input.value === value) {
        if (input.checked) return;
        input.checked = true;
        control = input;
        break;
      }
    }

    if (!control) {
      for (const option of picker.querySelectorAll('option[data-option-name]')) {
        if (!(option instanceof HTMLOptionElement)) continue;
        if (option.dataset.optionName !== optionName || option.value !== value) continue;
        const select = option.closest('select');
        if (!select || select.value === value) return;
        select.value = value;
        control = select;
        break;
      }
    }

    if (!control) return;

    this.#updatingMainPicker = true;
    try {
      control.dispatchEvent(new Event('change', { bubbles: true }));
    } finally {
      this.#updatingMainPicker = false;
    }
  }

  #readVariants() {
    try {
      this.#variants = JSON.parse(this.refs.variantsData.textContent || '[]');
    } catch {
      this.#variants = [];
    }
  }

  #listen() {
    this.#abortController?.abort();
    this.#abortController = new AbortController();
    const { signal } = this.#abortController;

    // The theme routes `on:submit` through a document capture listener, so the bundle
    // has to intercept on window (capture) to run before the regular add to cart.
    window.addEventListener('submit', this.#onSubmit, { capture: true, signal });
    window.addEventListener('click', this.#onBuyNowClick, { capture: true, signal });

    this.#section?.addEventListener(StandardEvents.productSelect, this.#onProductSelect, { signal });
  }

  /**
   * Returns the product form of this section that sells the bundle product.
   * @param {EventTarget | null} target
   * @returns {HTMLElement | null}
   */
  #ownProductForm(target) {
    if (!(target instanceof Element)) return null;
    const productForm = target.closest('product-form-component');
    if (!(productForm instanceof HTMLElement)) return null;
    if (productForm.dataset.productId !== this.dataset.productId) return null;
    if (productForm.closest('.shopify-section') !== this.#section) return null;
    if (productForm.closest('dialog')) return null;
    return productForm;
  }

  /** @param {SubmitEvent} event */
  #onSubmit = (event) => {
    if (!this.isActive || !this.isConnected) return;
    const form = event.target;
    if (!(form instanceof HTMLFormElement) || !form.matches('[data-type="add-to-cart-form"]')) return;
    if (!this.#ownProductForm(form)) return;

    event.preventDefault();
    event.stopImmediatePropagation();
    this.addBundle(false);
  };

  /** @param {MouseEvent} event */
  #onBuyNowClick = (event) => {
    if (!this.isActive || !this.isConnected) return;
    const target = event.target;
    if (!(target instanceof Element)) return;
    const container = target.closest('.accelerated-checkout-block, .shopify-payment-button');
    if (!container || !this.#ownProductForm(container)) return;

    event.preventDefault();
    event.stopImmediatePropagation();
    this.addBundle(true);
  };

  /**
   * Keeps the bundle items in step with the main variant picker.
   * @param {import('@shopify/events').ProductSelectEvent} event
   */
  #onProductSelect = async (event) => {
    // A change that came from Item 1 only updates Item 1 elsewhere, so other item choices stay
    const fromBundle = this.#updatingMainPicker;
    try {
      const result = await event.promise;
      const resource = result?.detail?.resource;
      if (!resource?.options || result?.detail?.productId && String(result.detail.productId) !== this.dataset.productId) {
        return;
      }
      // Fallback for options the rows don't show (single-value options)
      if (resource.id) {
        for (const row of this.querySelectorAll('.bundle__item')) row.setAttribute('data-variant-id', String(resource.id));
      }
      const selector = fromBundle
        ? '.bundle__item:first-child .bundle__select'
        : '.bundle__select';
      for (const select of this.querySelectorAll(selector)) {
        if (!(select instanceof HTMLSelectElement)) continue;
        const value = resource.options[Number(select.dataset.optionIndex)];
        if (value !== undefined && [...select.options].some((option) => option.value === value)) {
          select.value = value;
        }
      }
      this.#refresh();
    } catch (error) {
      if (error?.name !== 'AbortError') console.warn('[product-bundle] Variant sync failed:', error);
    }
  };

  /**
   * @param {Element} row
   * @returns {BundleVariant | undefined}
   */
  #variantForRow(row) {
    const fallback = this.#variants.find((variant) => String(variant.id) === row.getAttribute('data-variant-id'));
    const selected = (fallback ?? this.#variants[0])?.options.slice() ?? [];

    for (const select of row.querySelectorAll('.bundle__select')) {
      if (select instanceof HTMLSelectElement) selected[Number(select.dataset.optionIndex)] = select.value;
    }

    return this.#variants.find((variant) => variant.options.every((value, index) => value === selected[index]));
  }

  /**
   * @param {Element} tier
   * @returns {(BundleVariant | undefined)[]}
   */
  #itemsForTier(tier) {
    return [...tier.querySelectorAll('.bundle__item')].map((row) => this.#variantForRow(row));
  }

  /** @param {number} amount */
  #money(amount) {
    return formatMoney(amount, this.dataset.moneyFormat || '{{amount}}', this.dataset.currency || 'USD');
  }

  #refresh() {
    const quantity = this.selectedQuantity;

    for (const tier of this.refs.tiers ?? []) {
      const tierQuantity = Number(tier.dataset.quantity);
      const isSelected = tierQuantity === quantity;
      tier.classList.toggle('is-selected', isSelected);

      const items = this.#itemsForTier(tier);
      for (const [index, row] of [...tier.querySelectorAll('.bundle__item')].entries()) {
        const variant = items[index];
        row.classList.toggle('is-unavailable', !variant || !variant.available);
      }

      const valid = items.filter((variant) => variant != null);
      if (valid.length !== items.length || valid.length === 0) continue;

      const discount = Number(tier.dataset.discount) || 0;
      const original = valid.reduce((total, variant) => total + variant.price, 0);
      // Same rounding as the Liquid render, so prices don't jump on load
      const discounted = original - Math.round((original * discount) / 100);

      const current = tier.querySelector('[data-price-current]');
      const compare = tier.querySelector('[data-price-compare]');
      const savings = tier.querySelector('[data-price-savings]');
      if (current) current.textContent = this.#money(discounted);
      if (compare) compare.textContent = this.#money(original);
      if (savings instanceof HTMLElement) {
        savings.textContent = (savings.dataset.template || '').replace('[amount]', this.#money(original - discounted));
      }
    }
  }

  /** @param {string} message */
  #announce(message) {
    const { status } = this.refs;
    if (!status) return;
    clearTimeout(this.#statusTimeout);
    status.textContent = message;
    this.#statusTimeout = window.setTimeout(() => this.#clearStatus(), 6000);
  }

  #clearStatus() {
    if (this.refs.status) this.refs.status.textContent = '';
  }

  /** @returns {string[]} */
  #cartSectionIds() {
    const ids = [];
    for (const element of document.querySelectorAll('cart-items-component')) {
      if (element instanceof HTMLElement && element.dataset.sectionId) ids.push(element.dataset.sectionId);
    }
    return ids;
  }

  /**
   * Adds the selected tier to the cart, one line per variant.
   * @param {boolean} goToCheckout - Send the shopper straight to checkout (Buy it now).
   */
  async addBundle(goToCheckout) {
    if (this.#busy) return;

    const quantity = this.selectedQuantity;
    const tier = this.refs.tiers?.find((element) => Number(element.dataset.quantity) === quantity);
    if (!tier) return;

    const items = this.#itemsForTier(tier);
    if (items.length !== quantity || items.some((variant) => !variant || !variant.available)) {
      this.#announce(this.dataset.textInvalid || '');
      return;
    }

    /** @type {Map<number, number>} */
    const lines = new Map();
    for (const variant of /** @type {BundleVariant[]} */ (items)) {
      lines.set(variant.id, (lines.get(variant.id) ?? 0) + 1);
    }
    const payloadItems = [...lines].map(([id, qty]) => ({ id, quantity: qty }));

    this.#busy = true;
    this.setAttribute('aria-busy', 'true');
    this.#announce(this.dataset.textAdding || '');

    const sectionIds = this.#cartSectionIds();
    const deferred = goToCheckout ? null : CartLinesUpdateEvent.createPromise();

    if (deferred) {
      this.dispatchEvent(
        new CartLinesUpdateEvent({
          action: 'add',
          context: 'product',
          lines: payloadItems.map((item) => ({ merchandiseId: String(item.id), quantity: item.quantity })),
          promise: deferred.promise,
        })
      );
    }

    try {
      const response = await fetch(Theme.routes.cart_add_url, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', Accept: 'application/json' },
        body: JSON.stringify({ items: payloadItems, sections: sectionIds.join(',') }),
      });
      const data = await response.json();

      if (!response.ok || data.status) {
        const message = data.description || data.message || this.dataset.textError || '';
        this.dispatchEvent(new CartErrorEvent({ error: message, code: 'INVALID', detail: { errors: data.errors } }));
        this.#announce(message);
        if (deferred) {
          const cart = await this.#fetchCart();
          deferred.resolve({
            cart: CartLinesUpdateEvent.createCartFromAjaxResponse(cart),
            detail: { didError: true, items: cart.items, source: 'product-bundle', sourceId: this.id },
          });
        }
        return;
      }

      if (goToCheckout) {
        window.location.assign(`${window.Shopify?.routes?.root ?? '/'}checkout`);
        return;
      }

      const cart = await this.#fetchCart();
      deferred?.resolve({
        cart: CartLinesUpdateEvent.createCartFromAjaxResponse(cart),
        detail: {
          items: cart.items,
          source: 'product-bundle',
          sourceId: this.id,
          itemCount: quantity,
          productId: this.dataset.productId,
          sections: data.sections,
          didError: false,
        },
      });
      this.#announce(this.dataset.textAdded || '');
    } catch (error) {
      console.error(error);
      deferred?.reject(error);
      this.dispatchEvent(
        new CartErrorEvent({ error: error?.message || 'Network error', code: 'SERVICE_UNAVAILABLE' })
      );
      this.#announce(this.dataset.textError || '');
    } finally {
      this.#busy = false;
      this.removeAttribute('aria-busy');
    }
  }

  async #fetchCart() {
    const response = await fetch(`${Theme.routes.cart_url}.js`, {
      headers: { Accept: 'application/json' },
      cache: 'no-store',
    });
    return response.json();
  }
}

if (!customElements.get('product-bundle-component')) {
  customElements.define('product-bundle-component', ProductBundleComponent);
}
