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
}

function release() {
  if (lockCount === 0) return;
  lockCount -= 1;
  if (lockCount > 0) return;

  const body = document.body;
  const html = document.documentElement;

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
