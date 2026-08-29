/*
 * Small pieces shared by the two dashboard tables.
 *
 * Kept in one file rather than a components/ folder because none of it
 * is useful outside /admin - the public site has its own visual
 * language and its own button component.
 */

import { useEffect, useState } from "react";

/*
 * The database stores the same enum the public checkout writes
 * (PENDING / PAID / FAILED). The organisers asked to see
 * "verified / unverified", so the translation lives here in the display
 * layer instead of being migrated into the schema - that way the buyer
 * flow and the admin flow can never drift into two vocabularies for one
 * field.
 */
export const PAYMENT_LABELS = {
    PENDING: "Unverified",
    PAID: "Verified",
    FAILED: "Rejected",
};

const PAYMENT_TONES = {
    PENDING: "is-pending",
    PAID: "is-ok",
    FAILED: "is-bad",
};

export function ReviewBadge({ value }) {
    return (
        <span
            className={`adm-badge ${PAYMENT_TONES[value] || "is-pending"}`}
        >
            {PAYMENT_LABELS[value] || value || "—"}
        </span>
    );
}

/**
 * Prev/next pagination.
 *
 * Renders nothing when there is only one page, so a short list is not
 * followed by dead controls.
 */
export function Pager({ data, page, onPage }) {
    if (!data || data.pages <= 1) {
        return null;
    }

    return (
        <div className="adm-pager">
            <button
                type="button"
                className="adm-btn"
                disabled={page <= 1}
                onClick={() => onPage(page - 1)}
            >
                PREV
            </button>

            <span className="adm-muted">
                Page {data.page} of {data.pages} &middot; {data.total} total
            </span>

            <button
                type="button"
                className="adm-btn"
                disabled={page >= data.pages}
                onClick={() => onPage(page + 1)}
            >
                NEXT
            </button>
        </div>
    );
}

/**
 * One label/value line in a detail panel. Accepts a node as the value
 * so callers can pass a link or a badge, not just text.
 */
export function DetailRow({ label, value }) {
    return (
        <div className="adm-detail-row">
            <span className="adm-detail-label">{label}</span>
            <span className="adm-detail-value">
                {value === null || value === undefined || value === ""
                    ? "—"
                    : value}
            </span>
        </div>
    );
}

/**
 * Delays a value so the search box does not fire a request per
 * keystroke. The timer is cleared on every change, so only the last
 * keystroke in a burst reaches the server.
 */
export function useDebounced(value, delay = 350) {
    const [debounced, setDebounced] = useState(value);

    useEffect(() => {
        const timer = setTimeout(() => setDebounced(value), delay);

        return () => clearTimeout(timer);
    }, [value, delay]);

    return debounced;
}

/** ₹ with thousands separators, for amounts that are whole rupees. */
export function formatMoney(amount) {
    if (typeof amount !== "number") {
        return "—";
    }

    return `₹${amount.toLocaleString("en-IN")}`;
}
