/* ── Safe network failures ────────────────────────────────────
   When a request cannot reach the server at all — offline, DNS failure, the API
   not running, a CORS rejection — fetch() rejects with a raw TypeError. Letting
   that reach the UI is a problem for two reasons:

     1. It leaks internals. The browser's message embeds the full request URL, so
        users saw things like
        "Failed to fetch http://localhost:5000/api/campus-ambassador/portal/me",
        exposing the backend host, port and route layout.
     2. It is meaningless to the user. "Failed to fetch" or "NetworkError when
        attempting to fetch resource" gives no idea that the problem is their
        connection.

   Every API client routes its fetch through safeFetch so a transport failure
   surfaces as one plain, human sentence instead.

   Note this only covers failures where NO response arrived. A response the server
   did send is still handled by each client's own !response.ok branch, which uses
   the API's own message. */

const OFFLINE_MESSAGE = "You appear to be offline. Check your internet connection and try again.";
const UNREACHABLE_MESSAGE = "Could not reach the server. Please check your connection and try again.";

/**
 * Wraps fetch so transport-level failures become a friendly Error.
 *
 * The thrown error carries `isNetworkError: true` so callers can treat a
 * connectivity problem differently from a rejection by the API — for example, not
 * clearing a stored session just because the network dropped.
 */
export async function safeFetch(input, init) {
    try {
        return await fetch(input, init);
    } catch {
        /* navigator.onLine is only trustworthy in the negative: false reliably
           means no connectivity, while true only means an interface is up. So it
           is used to pick the WORDING, never to decide whether to attempt the
           request. */
        const offline = typeof navigator !== "undefined" && navigator.onLine === false;
        const error = new Error(offline ? OFFLINE_MESSAGE : UNREACHABLE_MESSAGE);
        error.isNetworkError = true;
        /* No status: nothing was received. Callers checking for 401 or 5xx must not
           mistake a dropped connection for a server verdict. */
        error.status = 0;
        throw error;
    }
}

export { OFFLINE_MESSAGE, UNREACHABLE_MESSAGE };
