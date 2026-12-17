import { Component } from '@theme/component';

const MINUTE = 60_000;
const MIN_INTERVAL = MINUTE;
const MAX_INTERVAL = 10 * MINUTE;
const MIN_VISIBLE = 5_000;
const MAX_VISIBLE = 7_000;
/** Breathing room after a page load or tab switch when a notification is already due. */
const GRACE = 5_000;
const STORAGE_KEY = 'store-notification';
const PREVIEW_DELAY = 1_500;

/**
 * @typedef {{ nextAt: number, recent: string[] }} NotificationState
 */

/**
 * Shows one server-rendered notification at a time, at random intervals.
 * The schedule lives in localStorage so it carries across pages and tabs.
 *
 * @typedef {Object} StoreNotificationRefs
 * @property {HTMLElement} content
 *
 * @extends {Component<StoreNotificationRefs>}
 */
class StoreNotification extends Component {
  requiredRefs = ['content'];

  /** @type {AbortController | undefined} */
  #controller;
  /** @type {ReturnType<typeof setTimeout> | undefined} */
  #showTimer;
  /** @type {ReturnType<typeof setTimeout> | undefined} */
  #hideTimer;
  /** @type {Element | null} */
  #previousFocus = null;
  #hideAt = 0;
  #remaining = 0;
  #hovered = false;
  #showing = false;
  /** Fallback when storage is unavailable. @type {NotificationState} */
  #memory = { nextAt: 0, recent: [] };

  connectedCallback() {
    super.connectedCallback();

    this.#controller?.abort();
    this.#controller = new AbortController();
    const { signal } = this.#controller;

    this.addEventListener('pointerenter', this.#onPointerEnter, { signal });
    this.addEventListener('pointerleave', this.#onPointerLeave, { signal });
    this.addEventListener('focusin', this.#onFocusIn, { signal });
    this.addEventListener('focusout', this.#resumeHide, { signal });
    this.addEventListener('keydown', this.#onKeyDown, { signal });
    document.addEventListener('visibilitychange', this.#onVisibilityChange, { signal });

    if (this.#isPreview) {
      this.#schedule(PREVIEW_DELAY);
      return;
    }

    this.#startVisit();
    this.#scheduleNext(GRACE);
  }

  disconnectedCallback() {
    super.disconnectedCallback();
    this.#controller?.abort();
    clearTimeout(this.#showTimer);
    clearTimeout(this.#hideTimer);
    this.#showing = false;
    this.hidden = true;
    delete this.dataset.visible;
    delete this.dataset.paused;
  }

  /** Closes the notification and stays quiet for the longest interval. */
  dismiss = () => {
    const { recent } = this.#read();
    this.#write({ nextAt: Date.now() + MAX_INTERVAL, recent });

    if (this.contains(document.activeElement) && this.#previousFocus instanceof HTMLElement) {
      this.#previousFocus.focus({ preventScroll: true });
    }

    this.#hide();
  };

  /** The theme editor shows one notification right away and leaves the schedule untouched. */
  get #isPreview() {
    return 'preview' in this.dataset;
  }

  /** A new visit (or tab) always waits at least one minute, whatever an older visit stored. */
  #startVisit() {
    try {
      if (sessionStorage.getItem(STORAGE_KEY)) return;
      sessionStorage.setItem(STORAGE_KEY, '1');
    } catch {
      // Storage is blocked: treat each page as a new visit.
    }

    const { nextAt, recent } = this.#read();
    this.#write({ nextAt: Math.max(nextAt, Date.now() + MIN_INTERVAL), recent });
  }

  /** @returns {number} Random wait in ms, never below one minute. */
  #randomInterval() {
    const minutes = [Number(this.dataset.minMinutes) || 1, Number(this.dataset.maxMinutes) || 10];
    const min = Math.max(Math.min(...minutes) * MINUTE, MIN_INTERVAL);
    const max = Math.min(Math.max(...minutes) * MINUTE, MAX_INTERVAL);
    return min + Math.random() * Math.max(max - min, 0);
  }

  /** @param {number} delay */
  #schedule(delay) {
    clearTimeout(this.#showTimer);
    this.#showTimer = setTimeout(this.#tick, delay);
  }

  /** @param {number} [minimum] */
  #scheduleNext(minimum = 0) {
    this.#schedule(Math.max(this.#read().nextAt - Date.now(), minimum));
  }

  #tick = async () => {
    // visibilitychange reschedules once the tab is visible again.
    if (document.hidden || this.#showing) return;

    // Another tab may have shown one while this timer was running.
    if (!this.#isPreview && this.#read().nextAt > Date.now()) {
      this.#scheduleNext();
      return;
    }

    if (this.#isPageBusy()) {
      this.#schedule(GRACE);
      return;
    }

    await this.#show();
  };

  /** Never compete with dialogs, drawers, menus or typing. */
  #isPageBusy() {
    if (document.documentElement.hasAttribute('scroll-lock')) return true;
    if (document.querySelector('dialog[open]:not(.chat-drawer), details.menu-open')) return true;
    return Boolean(document.activeElement?.matches('input, textarea, select, [contenteditable="true"]'));
  }

  async #show() {
    const { recent } = this.#read();
    const template = this.#pick(recent);
    const id = template?.dataset.notificationId;
    // The desktop-only variant stays hidden on small screens.
    if (!template || !id || !this.#isEnabledForViewport()) return;

    this.#showing = true;
    const { signal } = /** @type {AbortController} */ (this.#controller);
    const duration = MIN_VISIBLE + Math.random() * (MAX_VISIBLE - MIN_VISIBLE);

    // Claim the slot before showing so other tabs and page loads keep their distance.
    if (!this.#isPreview) {
      this.#write({ nextAt: Date.now() + duration + this.#randomInterval(), recent: [id, ...recent].slice(0, 3) });
    }

    this.refs.content.replaceChildren(document.importNode(template.content, true));
    this.#renderRelativeTime();

    try {
      await this.refs.content.querySelector('img')?.decode();
    } catch {
      // Show the card anyway; the thumbnail keeps its placeholder background.
    }

    if (signal.aborted) return;

    this.hidden = false;
    // Commit the hidden styles first so the opacity transition runs.
    void this.offsetWidth;
    this.style.setProperty('--store-notification-duration', `${duration}ms`);
    this.dataset.visible = '';
    this.#startHideTimer(duration);
  }

  #isEnabledForViewport() {
    return !this.classList.contains('store-notification--desktop-only') || matchMedia('(min-width: 750px)').matches;
  }

  /**
   * Random notification, skipping the most recently shown ones.
   * @param {string[]} recent
   */
  #pick(recent) {
    const templates = [...this.querySelectorAll('template')];
    const skip = recent.slice(0, Math.max(templates.length - 1, 0));
    const pool = templates.filter(({ dataset }) => !skip.includes(dataset.notificationId ?? ''));
    return pool[Math.floor(Math.random() * pool.length)];
  }

  /** @param {number} duration */
  #startHideTimer(duration) {
    clearTimeout(this.#hideTimer);
    this.#hideAt = Date.now() + duration;
    this.#hideTimer = setTimeout(this.#hide, duration);
  }

  /** Freezes the countdown and its progress bar. */
  #pauseHide() {
    if (!('visible' in this.dataset) || 'paused' in this.dataset) return;
    clearTimeout(this.#hideTimer);
    this.#remaining = Math.max(this.#hideAt - Date.now(), 0);
    this.dataset.paused = '';
  }

  /** Fills in the real age of the order, e.g. "2 hours ago". */
  #renderRelativeTime() {
    const time = this.refs.content.querySelector('time[data-relative-time]');
    if (!(time instanceof HTMLTimeElement)) return;

    const elapsed = Date.now() - Date.parse(time.dateTime);
    if (!Number.isFinite(elapsed)) return;

    const minutes = Math.max(Math.floor(elapsed / MINUTE), 1);
    const format = new Intl.RelativeTimeFormat(document.documentElement.lang || 'en');
    if (minutes < 60) time.textContent = format.format(-minutes, 'minute');
    else if (minutes < 1440) time.textContent = format.format(-Math.floor(minutes / 60), 'hour');
    else time.textContent = format.format(-Math.floor(minutes / 1440), 'day');
  }

  #hide = async () => {
    clearTimeout(this.#hideTimer);
    if (!this.#showing || !('visible' in this.dataset)) return;

    delete this.dataset.visible;
    delete this.dataset.paused;
    await Promise.allSettled(this.getAnimations().map((animation) => animation.finished));

    if (!this.isConnected) return;

    this.hidden = true;
    this.#showing = false;
    this.#hovered = false;
    this.#previousFocus = null;

    if (this.#isPreview) return;

    // Hovering can keep a card open past its slot, so measure the gap from here too.
    const { nextAt, recent } = this.#read();
    this.#write({ nextAt: Math.max(nextAt, Date.now() + MIN_INTERVAL), recent });
    this.#scheduleNext();
  };

  #onPointerEnter = () => {
    this.#hovered = true;
    this.#pauseHide();
  };

  #onPointerLeave = () => {
    this.#hovered = false;
    this.#resumeHide();
  };

  /** @param {FocusEvent} event */
  #onFocusIn = ({ relatedTarget }) => {
    if (relatedTarget instanceof Element && !this.contains(relatedTarget)) this.#previousFocus = relatedTarget;
    this.#pauseHide();
  };

  #resumeHide = () => {
    // Wait for focus to settle, then continue the countdown where it stopped.
    setTimeout(() => {
      if (!('paused' in this.dataset) || this.#hovered || this.querySelector(':focus-visible')) return;
      delete this.dataset.paused;
      this.#startHideTimer(this.#remaining);
    }, 0);
  };

  /** @param {KeyboardEvent} event */
  #onKeyDown = (event) => {
    if (event.key === 'Escape') this.dismiss();
  };

  #onVisibilityChange = () => {
    if (document.hidden) {
      this.#pauseHide();
      clearTimeout(this.#showTimer);
    } else if (this.#showing) {
      this.#resumeHide();
    } else if (!this.#isPreview) {
      this.#scheduleNext(GRACE);
    }
  };

  /** @returns {NotificationState} */
  #read() {
    try {
      const { nextAt, recent } = JSON.parse(localStorage.getItem(STORAGE_KEY) ?? '{}');
      // Ignore values too far ahead, e.g. after a device clock change.
      const isValid = Number.isFinite(nextAt) && nextAt <= Date.now() + MAX_INTERVAL + MINUTE;
      return {
        nextAt: Math.max(isValid ? nextAt : 0, this.#memory.nextAt),
        recent: Array.isArray(recent) ? recent : this.#memory.recent,
      };
    } catch {
      return this.#memory;
    }
  }

  /** @param {NotificationState} state */
  #write(state) {
    this.#memory = state;
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
    } catch {
      // In-memory state still enforces the interval on this page.
    }
  }
}

if (!customElements.get('store-notification-component')) {
  customElements.define('store-notification-component', StoreNotification);
}
