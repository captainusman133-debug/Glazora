import { Component } from '@theme/component';

/**
 * @typedef {object} AboutGalleryRefs
 * @property {HTMLButtonElement[]} [openers] - One button per gallery image.
 * @property {HTMLDialogElement} dialog - The lightbox.
 * @property {HTMLImageElement} image - Lightbox image.
 * @property {HTMLElement} [caption] - Lightbox caption.
 * @property {HTMLAnchorElement} [link] - Lightbox link (shown when the image has one).
 * @property {HTMLElement} [counter] - "1 / 3" counter.
 */

const SWIPE_DISTANCE = 50;

/**
 * About page gallery: opens the images in a full-screen lightbox with
 * previous / next, arrow keys, swipe and Escape (native dialog).
 *
 * @extends {Component<AboutGalleryRefs>}
 */
class AboutGalleryComponent extends Component {
  requiredRefs = ['dialog', 'image'];

  #index = 0;

  /** @type {number | null} */
  #pointerX = null;

  /** @type {AbortController | null} */
  #abortController = null;

  connectedCallback() {
    super.connectedCallback();
    this.#abortController?.abort();
    this.#abortController = new AbortController();
    const { signal } = this.#abortController;
    const { dialog } = this.refs;

    dialog.addEventListener('close', () => document.documentElement.removeAttribute('scroll-lock'), { signal });
    dialog.addEventListener('click', (event) => {
      if (event.target === dialog) dialog.close();
    }, { signal });
    dialog.addEventListener('keydown', this.#onKeydown, { signal });
    dialog.addEventListener('pointerdown', (event) => {
      this.#pointerX = event.clientX;
    }, { signal });
    dialog.addEventListener('pointerup', this.#onPointerUp, { signal });
  }

  disconnectedCallback() {
    super.disconnectedCallback();
    this.#abortController?.abort();
    this.#abortController = null;
    if (this.refs.dialog?.open) this.refs.dialog.close();
    document.documentElement.removeAttribute('scroll-lock');
  }

  /**
   * Opens the lightbox at the clicked image.
   * @param {MouseEvent} event
   */
  open(event) {
    const opener = event.target;
    if (!(opener instanceof HTMLElement)) return;
    const index = (this.refs.openers ?? []).indexOf(/** @type {HTMLButtonElement} */ (opener));
    this.#show(Math.max(index, 0));
    if (!this.refs.dialog.open) {
      document.documentElement.setAttribute('scroll-lock', '');
      this.refs.dialog.showModal();
    }
  }

  close() {
    this.refs.dialog.close();
  }

  next() {
    this.#show(this.#index + 1);
  }

  previous() {
    this.#show(this.#index - 1);
  }

  /** @param {number} index */
  #show(index) {
    const openers = this.refs.openers ?? [];
    if (openers.length === 0) return;
    this.#index = (index + openers.length) % openers.length;

    const { dataset } = openers[this.#index];
    const { image, caption, link, counter, dialog } = this.refs;

    dialog.classList.remove('is-loaded');
    image.onload = () => dialog.classList.add('is-loaded');
    image.alt = dataset.alt || '';
    if (dataset.width) image.width = Number(dataset.width);
    if (dataset.height) image.height = Number(dataset.height);
    if (dataset.srcset) image.srcset = dataset.srcset;
    image.src = dataset.src || '';
    if (image.complete) dialog.classList.add('is-loaded');

    if (caption) {
      caption.textContent = dataset.caption || '';
      caption.hidden = !dataset.caption;
    }
    if (link) {
      link.hidden = !dataset.link;
      if (dataset.link) link.href = dataset.link;
    }
    if (counter) counter.textContent = `${this.#index + 1} / ${openers.length}`;
  }

  /** @param {KeyboardEvent} event */
  #onKeydown = (event) => {
    const rtl = document.documentElement.dir === 'rtl';
    if (event.key === 'ArrowRight') {
      event.preventDefault();
      rtl ? this.previous() : this.next();
    } else if (event.key === 'ArrowLeft') {
      event.preventDefault();
      rtl ? this.next() : this.previous();
    }
  };

  /** @param {PointerEvent} event */
  #onPointerUp = (event) => {
    if (this.#pointerX === null || event.pointerType === 'mouse') {
      this.#pointerX = null;
      return;
    }
    const distance = event.clientX - this.#pointerX;
    this.#pointerX = null;
    if (Math.abs(distance) < SWIPE_DISTANCE) return;
    const rtl = document.documentElement.dir === 'rtl';
    const forward = rtl ? distance > 0 : distance < 0;
    forward ? this.next() : this.previous();
  };
}

if (!customElements.get('about-gallery-component')) {
  customElements.define('about-gallery-component', AboutGalleryComponent);
}
