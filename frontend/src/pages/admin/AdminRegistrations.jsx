import { useCallback, useEffect, useState } from "react";

import {
    getRegistrations,
    reviewRegistration,
    exportRegistrationsCsv,
} from "../../lib/adminApi";

import {
    PAYMENT_LABELS,
    ReviewBadge,
    Pager,
    DetailRow,
    useDebounced,
} from "./adminShared";

export default function AdminRegistrations({ filters, onAuthError }) {
    const [event, setEvent] = useState("");
    const [paymentStatus, setPaymentStatus] = useState("");
    const [search, setSearch] = useState("");
    const [page, setPage] = useState(1);

    const [data, setData] = useState(null);
    const [isLoading, setIsLoading] = useState(true);
    const [error, setError] = useState("");
    const [selected, setSelected] = useState(null);
    const [isSaving, setIsSaving] = useState(false);

    const debouncedSearch = useDebounced(search, 350);

    const load = useCallback(async () => {
        setIsLoading(true);
        setError("");

        try {
            const res = await getRegistrations({
                event,
                paymentStatus,
                search: debouncedSearch,
                page,
                limit: 25,
            });

            setData(res.data);
        } catch (err) {
            if (err.status === 401) return onAuthError();
            setError(err.message);
        } finally {
            setIsLoading(false);
        }
    }, [event, paymentStatus, debouncedSearch, page, onAuthError]);

    useEffect(() => {
        load();
    }, [load]);

    // Any filter change invalidates the current page number - staying on
    // page 4 of a newly-filtered set usually shows nothing.
    useEffect(() => {
        setPage(1);
    }, [event, paymentStatus, debouncedSearch]);

    const applyReview = async (id, body) => {
        setIsSaving(true);

        try {
            const res = await reviewRegistration(id, body);
            setSelected(res.data);
            await load();
        } catch (err) {
            if (err.status === 401) return onAuthError();
            setError(err.message);
        } finally {
            setIsSaving(false);
        }
    };

    /* downloadCsv is async and throws - on a 401, on a 5xx, or on a dropped
       connection. Called bare in onClick the rejection went nowhere: the button
       simply appeared dead, with no message and nothing in the console, which is
       indistinguishable from a broken button. An expired session was the most
       likely cause and the one most worth handling, since the fix is to sign in
       again. */
    const runExport = async () => {
        setError("");

        try {
            await exportRegistrationsCsv({
                event,
                paymentStatus,
                search: debouncedSearch,
            });
        } catch (err) {
            if (err.status === 401) return onAuthError();
            setError(err.message || "Could not generate the export.");
        }
    };

    const fullName = (r) => {
        // If team name exists, use it; otherwise construct full name from individual fields
        if (r.teamName) {
            return r.teamName;
        }
        return [r.firstName, r.middleName, r.lastName].filter(Boolean).join(" ");
    };

    return (
        <div className="adm-view">
            <header className="adm-view-head">
                <div>
                    <h1>Event Registrations</h1>
                    <p className="adm-muted">
                        {data ? `${data.total} total` : "Loading..."}
                    </p>
                </div>

                <button
                    type="button"
                    className="adm-btn"
                    onClick={runExport}
                >
                    EXPORT CSV
                </button>
            </header>

            <div className="adm-filters">
                <label className="adm-field">
                    <span>Event</span>
                    <select
                        value={event}
                        onChange={(e) => setEvent(e.target.value)}
                    >
                        <option value="">All events</option>
                        {filters?.events?.map((title) => (
                            <option key={title} value={title}>
                                {title}
                            </option>
                        ))}
                    </select>
                </label>

                <label className="adm-field">
                    <span>Payment</span>
                    <select
                        value={paymentStatus}
                        onChange={(e) => setPaymentStatus(e.target.value)}
                    >
                        <option value="">All</option>
                        <option value="unverified">Unverified</option>
                        <option value="verified">Verified</option>
                        <option value="rejected">Rejected</option>
                    </select>
                </label>

                <label className="adm-field adm-field-grow">
                    <span>Search</span>
                    <input
                        type="search"
                        value={search}
                        onChange={(e) => setSearch(e.target.value)}
                        placeholder="Name, email, phone, roll no or college"
                    />
                </label>
            </div>

            {error && <p className="adm-error">{error}</p>}

            <div className="adm-table-wrap">
                <table className="adm-table">
                    <thead>
                        <tr>
                            <th>Event</th>
                            <th>Name</th>
                            <th>Roll No</th>
                            <th>Members</th>
                            <th>Payment</th>
                            <th>Status</th>
                        </tr>
                    </thead>
                    <tbody>
                        {isLoading && (
                            <tr>
                                <td colSpan="6" className="adm-empty">
                                    Loading...
                                </td>
                            </tr>
                        )}

                        {!isLoading && data?.items?.length === 0 && (
                            <tr>
                                <td colSpan="6" className="adm-empty">
                                    No registrations match these filters.
                                </td>
                            </tr>
                        )}

                        {!isLoading &&
                            data?.items?.map((r) => (
                                <tr
                                    key={r._id}
                                    onClick={() => setSelected(r)}
                                    className={
                                        selected?._id === r._id
                                            ? "is-selected"
                                            : ""
                                    }
                                >
                                    <td>{r.eventTitle}</td>
                                    <td>{fullName(r)}</td>
                                    <td>{r.rollNo}</td>
                                    <td>{r.numberOfMembers}</td>
                                    <td>
                                        <ReviewBadge
                                            value={r.paymentStatus}
                                        />
                                    </td>
                                    <td>{r.status}</td>
                                </tr>
                            ))}
                    </tbody>
                </table>
            </div>

            <Pager data={data} page={page} onPage={setPage} />

            {selected && (
                <aside className="adm-detail">
                    <header>
                        <h2>{fullName(selected)}</h2>
                        <button
                            type="button"
                            className="adm-detail-close"
                            onClick={() => setSelected(null)}
                            aria-label="Close details"
                        >
                            ×
                        </button>
                    </header>

                    <div className="adm-detail-body">
                        <DetailRow label="Event" value={selected.eventTitle} />
                        {selected.teamName ? (
                            <DetailRow label="Team Name" value={selected.teamName} />
                        ) : (
                            <>
                                <DetailRow label="First Name" value={selected.firstName} />
                                {selected.middleName && (
                                    <DetailRow label="Middle Name" value={selected.middleName} />
                                )}
                                <DetailRow label="Last Name" value={selected.lastName} />
                            </>
                        )}
                        <DetailRow label="Email" value={selected.email} />
                        <DetailRow label="Phone" value={selected.phone} />
                        <DetailRow label="College" value={selected.college} />
                        <DetailRow label="Roll No" value={selected.rollNo} />
                        <DetailRow
                            label="Members"
                            value={selected.numberOfMembers}
                        />
                        <DetailRow
                            label="Performance"
                            value={
                                selected.performanceLink ? (
                                    <a
                                        href={selected.performanceLink}
                                        target="_blank"
                                        rel="noopener noreferrer"
                                    >
                                        Open link
                                    </a>
                                ) : (
                                    "—"
                                )
                            }
                        />
                        <DetailRow
                            label="Message"
                            value={selected.message || "—"}
                        />
                        <DetailRow
                            label="Referral Code"
                            value={selected.referralCode || "—"}
                        />
                        <DetailRow
                            label="Payment"
                            value={
                                <ReviewBadge value={selected.paymentStatus} />
                            }
                        />
                        <DetailRow label="Status" value={selected.status} />
                        <DetailRow
                            label="Registered"
                            value={new Date(
                                selected.createdAt
                            ).toLocaleString()}
                        />

                        <div className="adm-detail-actions">
                            <button
                                type="button"
                                className="adm-btn adm-btn-ok"
                                disabled={
                                    isSaving ||
                                    selected.paymentStatus === "PAID"
                                }
                                onClick={() =>
                                    applyReview(selected._id, {
                                        paymentStatus: "verified",
                                    })
                                }
                            >
                                MARK VERIFIED
                            </button>

                            <button
                                type="button"
                                className="adm-btn adm-btn-bad"
                                disabled={
                                    isSaving ||
                                    selected.paymentStatus === "FAILED"
                                }
                                onClick={() =>
                                    applyReview(selected._id, {
                                        paymentStatus: "rejected",
                                    })
                                }
                            >
                                REJECT
                            </button>

                            {selected.status !== "CANCELLED" && (
                                <button
                                    type="button"
                                    className="adm-btn"
                                    disabled={isSaving}
                                    onClick={() =>
                                        applyReview(selected._id, {
                                            status: "CANCELLED",
                                        })
                                    }
                                >
                                    CANCEL REGISTRATION
                                </button>
                            )}
                        </div>

                        <p className="adm-muted adm-detail-note">
                            Payment shows as{" "}
                            {PAYMENT_LABELS[selected.paymentStatus]}. Event
                            payments are settled manually over WhatsApp, so
                            this is a record for the organisers.
                        </p>
                    </div>
                </aside>
            )}
        </div>
    );
}
