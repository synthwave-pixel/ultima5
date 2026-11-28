/**
 * padNotice.ts
 *
 * A word on the page when the controller played is lost, and when one is back (gamepad.ts, #40): a small banner at
 * the top, over the game but not in its way - nothing to close, no key taken, the game going on (the keyboard still
 * works). Lost, it stays until a pad is played again; back, it says so a moment and goes. Said to a screen reader too.
 */

const STYLE = `
.u5-pad-notice { position: fixed; top: max(8px, env(safe-area-inset-top)); left: 50%; transform: translateX(-50%);
  max-width: calc(100% - 32px); box-sizing: border-box; z-index: 15; pointer-events: none;
  background: #000; color: #fff; border: 2px solid #55f; padding: 6px 14px;
  font: 14px/1.4 ui-monospace, Menlo, Consolas, monospace; text-align: center; }
.u5-pad-notice[hidden] { display: none; }
`;

/** How long "Controller connected" stays. */
const BACK_MS = 2500;

/** The banner's element, made when first needed; its timer. */
let banner: HTMLDivElement | null = null;
let timer: ReturnType<typeof setTimeout> | null = null;

function bannerEl(): HTMLDivElement {
  if (banner) return banner;
  const style = document.createElement('style');
  style.textContent = STYLE;
  document.head.appendChild(style);
  banner = document.createElement('div');
  banner.className = 'u5-pad-notice';
  banner.setAttribute('role', 'status');
  banner.setAttribute('aria-live', 'polite');
  banner.hidden = true;
  document.body.appendChild(banner);
  return banner;
}

/** The text said when the pad is lost, and when one is back. */
export const PAD_LOST = 'Controller lost: reconnect it, or switch it off and on. The keyboard still works.';
export const PAD_BACK = 'Controller connected.';

/** Say the controller is lost (`lost`), or back. */
export function padNotice(lost: boolean): void {
  if (typeof document === 'undefined') return;
  const el = bannerEl();
  if (timer) clearTimeout(timer);
  timer = null;
  el.textContent = lost ? PAD_LOST : PAD_BACK;
  el.hidden = false;
  if (!lost)
    timer = setTimeout(() => {
      el.hidden = true;
      timer = null;
    }, BACK_MS);
}
