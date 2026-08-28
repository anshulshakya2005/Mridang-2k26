import { useEffect, useState } from "react";

/*
 * Mridang 2k26 starts 30 September 2026, 00:00 IST.
 *
 * The offset is written explicitly (+05:30) rather than relying on
 * "2026-09-30T00:00". A bare local datetime string is parsed in the
 * visitor's OWN timezone, so the same page would count down to a
 * different instant in Delhi, London and New York. Pinning the offset
 * makes this one absolute moment for everyone.
 */
export const FEST_START = new Date("2026-09-30T00:00:00+05:30");

const pad = (n) => String(n).padStart(2, "0");

function timeLeft(target) {
    // Clamped at zero so the display settles on 00:00:00:00 after the
    // fest starts rather than counting upward into negatives.
    const diff = Math.max(0, target.getTime() - Date.now());

    const totalSeconds = Math.floor(diff / 1000);

    return [
        { value: pad(Math.floor(totalSeconds / 86400)), label: "days" },
        { value: pad(Math.floor(totalSeconds / 3600) % 24), label: "hours" },
        { value: pad(Math.floor(totalSeconds / 60) % 60), label: "min" },
        { value: pad(totalSeconds % 60), label: "sec" },
    ];
}

/**
 * Live countdown to `target`, returned in the same
 * [{ value, label }] shape the hero and footer markup already expects,
 * with values zero-padded to two digits.
 */
export function useCountdown(target = FEST_START) {
    const [units, setUnits] = useState(() => timeLeft(target));

    useEffect(() => {
        /* Every tick recomputes from Date.now() instead of decrementing a
           stored value. setInterval drifts and gets throttled hard in
           background tabs, so a decrementing counter would fall behind
           and stay behind; recomputing self-corrects on the next tick. */
        const id = setInterval(() => setUnits(timeLeft(target)), 1000);

        return () => clearInterval(id);
    }, [target]);

    return units;
}
