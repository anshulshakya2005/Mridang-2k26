import { useEffect } from "react";

/* ── Shared scroll lock ──────────────────────────────────
   One reference-counted lock for every overlay that needs to freeze the page:
   the auth modal, the events modal and the mobile nav drawer.

   Why this exists rather than each component setting overflow itself:

   Those components each did `document.body.style.overflow = 'hidden'` on open
   and `= ''` on close, independently. With two overlays open at once — or one
   opening while another closes — whichever cleanup ran LAST won, and it always
   wrote a value based on what that component thought the page state was rather
   than what it actually is. Two concrete failures that produced:

     1. Modal open → drawer opens → drawer closes. The drawer captured
        `previous = "hidden"` from the modal, then restored "hidden" on unmount.
        Nothing ever cleared it, so the page stayed frozen even with everything
        closed. Clicking a button that toggled another overlay would run a
        cleanup that finally set it back to "" — which is exactly the "stuck
        until I click something" behaviour.

     2. Two overlays open, close one: its cleanup unlocked the page while the
        other was still showing, so the background scrolled behind it.

   A counter fixes both. The page locks when the count goes 0 → 1 and unlocks
   only when it returns to 0, so overlays can overlap in any order.

   The original values are captured ONCE, on the first lock, and restored on the
   last release. That matters because index.css sets `overflow-x: hidden` on html
   at mobile widths; writing "" would wipe the inline value but restoring a
   captured "" is a no-op, leaving the stylesheet rule intact. */

let lockCount = 0;
let restore = null;

/** True while at least one overlay owns the shared page scroll lock. */
export function isScrollLocked() {
  return lockCount > 0;
}

/* ── Why overflow alone is not enough on this site ──────────
   `overflow: hidden` on html/body stops the USER from scrolling a normal
   document, but it does not stop a programmatic scroll, and on the home page it
   does not reliably stop the wheel at all: the desktop hero is a 450vh section
   driven by a `position: sticky` child, and index.css deliberately leaves body's
   overflow propagating to the viewport (see the comment there). The result was
   an overlay that visually locked nothing — the page kept moving behind it.

   So the lock also PINS the scroll position: the offset at lock time is recorded
   and any scroll that happens while locked is immediately undone. That covers
   wheel, touch, keyboard, scrollbar drag and window.scrollTo alike, without
   switching the page to `position: fixed` (which would collapse the sticky hero
   and jump the layout). */
let pinnedY = 0;

function onScrollWhileLocked() {
  if (lockCount === 0) return;
  if (window.scrollY === pinnedY) return;
  /* "instant" defeats index.css's `scroll-behavior: smooth`, which would
     otherwise animate the correction and read as a slow drift. */
  window.scrollTo({ top: pinnedY, behavior: "instant" });
}

function lock() {
  lockCount += 1;
  if (lockCount > 1) return;

  const body = document.body;
  const html = document.documentElement;

  restore = {
    bodyOverflow: body.style.overflow,
    htmlOverflow: html.style.overflow,
  };

  body.style.overflow = "hidden";
  html.style.overflow = "hidden";

  pinnedY = window.scrollY;
  window.addEventListener("scroll", onScrollWhileLocked, { passive: true });
}

function release() {
  if (lockCount === 0) return;
  lockCount -= 1;
  if (lockCount > 0) return;

  const body = document.body;
  const html = document.documentElement;

  window.removeEventListener("scroll", onScrollWhileLocked);

  body.style.overflow = restore?.bodyOverflow ?? "";
  html.style.overflow = restore?.htmlOverflow ?? "";
  restore = null;
}

/**
 * Freeze page scrolling while `active` is true.
 *
 * Safe to use from several components at once — the page only unfreezes once
 * every caller has released. The effect cleanup always releases, so a component
 * unmounting while locked (route change, conditional render) can't leak a lock.
 *
 * @param {boolean} active
 */
export function useScrollLock(active) {
  useEffect(() => {
    if (!active) return;
    lock();
    return release;
  }, [active]);
}

export default useScrollLock;
