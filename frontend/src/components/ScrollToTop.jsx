import { useEffect } from "react";
import { useLocation } from "react-router-dom";

/*
 * React Router keeps the window's scroll position across
 * navigations, so moving from a scrolled-down /events to / used to
 * land mid-page. This resets the scroll on every route change.
 *
 * Hash targets are honoured rather than overridden: Navbar's
 * scrollTo() navigates to "/#about" when you're on another page,
 * and blindly jumping to the top would break those links.
 */
export default function ScrollToTop() {
    const { pathname, hash } = useLocation();

    // Stop the browser from restoring the previous scroll offset on
    // reload, so refreshing a page also starts at the top.
    useEffect(() => {
        if ("scrollRestoration" in window.history) {
            const previous = window.history.scrollRestoration;
            window.history.scrollRestoration = "manual";

            return () => {
                window.history.scrollRestoration = previous;
            };
        }
    }, []);

    useEffect(() => {
        if (hash) {
            const id = decodeURIComponent(hash.slice(1));

            // Deferred a frame: on a cross-page hash link the target
            // section has only just mounted, so it may not be
            // measurable yet in this effect.
            const frame = requestAnimationFrame(() => {
                document
                    .getElementById(id)
                    ?.scrollIntoView({ behavior: "smooth" });
            });

            return () => cancelAnimationFrame(frame);
        }

        window.scrollTo(0, 0);
    }, [pathname, hash]);

    return null;
}
