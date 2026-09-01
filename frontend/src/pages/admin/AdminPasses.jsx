import { useCallback, useEffect, useState } from "react";

import {
    getPasses,
    getPassDetail,
    getPassProofUrl,
    reviewPass,
    exportPassesCsv,
    exportStaySummaryCsv,
} from "../../lib/adminApi";

import {
    PAYMENT_LABELS,
    ReviewBadge,
    Pager,
    DetailRow,
    useDebounced,
    formatMoney,
} from "./adminShared";

const GENDER_LABELS = {
    MALE: "Male",
    FEMALE: "Female",
    OTHER: "Other",
};

/** "2 male, 3 female, 1 other" - the shape of a group at a glance. */
const describeGroup = (members = []) => {
    const counts = members.reduce((acc, member) => {
        acc[member.gender] = (acc[member.gender] || 0) + 1;
        return acc;
    }, {});

    return (
        ["MALE", "FEMALE", "OTHER"]
            .filter((gender) => counts[gender])
            .map(
                (gender) =>
                    `${counts[gender]} ${GENDER_LABELS[
                        gender
                    ].toLowerCase()}`
            )
            .join(", ") || "—"
    );
};

export default function AdminPasses({ filters, onAuthError }) {
    const [passId, setPassId] = useState("");
    const [family, setFamily] = useState("");
    const [gender, setGender] = useState("");
    const [paymentStatus, setPaymentStatus] = useState("");
    const [search, setSearch] = useState("");
    const [page, setPage] = useState(1);

    const [data, setData] = useState(null);
    const [isLoading, setIsLoading] = useState(true);
    const [error, setError] = useState("");

    const [selected, setSelected] = useState(null);
    const [isSaving, setIsSaving] = useState(false);
    const [note, setNote] = useState("");

    // Proof state is kept separate from `selected` because the URL is
    // fetched on demand, after the row is already on screen.
    const [proof, setProof] = useState(null);
    const [proofError, setProofError] = useState("");
    const [isProofLoading, setIsProofLoading] = useState(false);

    const debouncedSearch = useDebounced(search, 350);

    const load = useCallback(async () => {
        setIsLoading(true);
        setError("");

        try {
            const res = await getPasses({
                passId,
                family,
                gender,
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
    }, [
        passId,
        family,
        gender,
        paymentStatus,
        debouncedSearch,
        page,
        onAuthError,
    ]);

    useEffect(() => {
        load();
    }, [load]);

    // Narrowing the filters usually makes the current page number
    // meaningless, so go back to the first page.
    useEffect(() => {
        setPage(1);
    }, [passId, family, gender, paymentStatus, debouncedSearch]);

    /**
     * Loads the full record for one pass.
     *
     * Needed because the list endpoint deliberately omits the booker's
     * Aadhaar - shipping twenty-five government ID numbers on every filter
     * change would be careless. The detail endpoint is the only read path
     * that returns it.
     */
    const loadDetail = useCallback(
        async (id) => {
            try {
                const res = await getPassDetail(id);
                setSelected(res.data);
                setNote(res.data.verification?.note || "");
            } catch (err) {
                if (err.status === 401) return onAuthError();
                setError(err.message);
            }
        },
        [onAuthError]
    );

    /**
     * Opens a pass. The signed proof URL is requested here rather than
     * being included in the list response: it is short-lived, so minting
     * one per visible row would mostly produce links that expire unused.
     */
    const openPass = async (order) => {
        // Shown from the row immediately so the drawer does not flash
        // empty; the detail fetch then fills in Aadhaar.
        setSelected(order);
        setNote(order.verification?.note || "");
        setProof(null);
        setProofError("");

        loadDetail(order._id);

        if (!order.payment?.proof?.publicId) {
            setProofError("This pass has no payment proof.");
            return;
        }

        setIsProofLoading(true);

        try {
            const res = await getPassProofUrl(order._id);
            setProof(res.data);
        } catch (err) {
            if (err.status === 401) return onAuthError();
            setProofError(err.message);
        } finally {
            setIsProofLoading(false);
        }
    };

    const applyReview = async (body) => {
        setIsSaving(true);
        setError("");

        const id = selected._id;

        try {
            await reviewPass(id, body);

            /* Re-read rather than trusting the PATCH response: the update
               goes through findByIdAndUpdate, which does not return the
               `select: false` Aadhaar, so using its result directly would
               blank that row in the drawer. */
            await loadDetail(id);
            await load();
        } catch (err) {
            if (err.status === 401) return onAuthError();
            setError(err.message);
        } finally {
            setIsSaving(false);
        }
    };

    /* Shared guard for both exports. downloadCsv throws on 401, 5xx or a dropped
       connection, and called bare in onClick that rejection was unhandled - the
       button just looked broken. A 401 routes to the login screen, since a lapsed
       session is the likeliest cause and re-authenticating is the fix. */
    const runExport = async (exportFn) => {
        setError("");

        try {
            await exportFn();
        } catch (err) {
            if (err.status === 401) return onAuthError();
            setError(err.message || "Could not generate the export.");
        }
    };

    return (
        <div className="adm-view">
            <header className="adm-view-head">
                <div>
                    <h1>Passes</h1>
                    <p className="adm-muted">
                        {data
                            ? `${data.total} bookings`
                            : "Loading..."}
                    </p>
                </div>

                <div className="adm-view-actions">
                    <button
                        type="button"
                        className="adm-btn"
                        onClick={() =>
                            runExport(() =>
                                exportPassesCsv({
                                    passId,
                                    family,
                                    gender,
                                    paymentStatus,
                                    search: debouncedSearch,
                                })
                            )
                        }
                    >
                        EXPORT CSV
                    </button>

                    <button
                        type="button"
                        className="adm-btn"
                        onClick={() => runExport(exportStaySummaryCsv)}
                        title="Verified head count by gender, for laying out mattresses"
                    >
                        STAY SHEET
                    </button>
                </div>
            </header>

            <div className="adm-filters">
                <label className="adm-field">
                    <span>Pass</span>
                    <select
                        value={passId}
                        onChange={(e) => setPassId(e.target.value)}
                    >
                        <option value="">All passes</option>
                        {filters?.passes?.map((entry) => (
                            <option key={entry.passId} value={entry.passId}>
                                {entry.label}
                            </option>
                        ))}
                    </select>
                </label>

                <label className="adm-field">
                    <span>Type</span>
                    <select
                        value={family}
                        onChange={(e) => setFamily(e.target.value)}
                    >
                        <option value="">All</option>
                        {filters?.passFamilies?.map((value) => (
                            <option key={value} value={value}>
                                {value === "DAY"
                                    ? "Day-wise"
                                    : "Composite"}
                            </option>
                        ))}
                    </select>
                </label>

                <label className="adm-field">
                    <span>Has member</span>
                    <select
                        value={gender}
                        onChange={(e) => setGender(e.target.value)}
                    >
                        <option value="">Any gender</option>
                        {filters?.genders?.map((value) => (
                            <option key={value} value={value}>
                                {GENDER_LABELS[value] || value}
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
                        placeholder="Pass code, member name, buyer, email or phone"
                    />
                </label>
            </div>

            {error && <p className="adm-error">{error}</p>}

            <div className="adm-table-wrap">
                <table className="adm-table">
                    <thead>
                        <tr>
                            <th>Pass Code</th>
                            <th>Pass</th>
                            <th>Booked By</th>
                            <th>Members</th>
                            <th>Stay</th>
                            <th>Total</th>
                            <th>Payment</th>
                            <th>Status</th>
                        </tr>
                    </thead>
                    <tbody>
                        {isLoading && (
                            <tr>
                                <td colSpan="8" className="adm-empty">
                                    Loading...
                                </td>
                            </tr>
                        )}

                        {!isLoading && data?.items?.length === 0 && (
                            <tr>
                                <td colSpan="8" className="adm-empty">
                                    No passes match these filters.
                                </td>
                            </tr>
                        )}

                        {!isLoading &&
                            data?.items?.map((order) => (
                                <tr
                                    key={order._id}
                                    tabIndex={0}
                                    role="button"
                                    onClick={() => openPass(order)}
                                    onKeyDown={(e) => {
                                        if (e.key === 'Enter' || e.key === ' ') {
                                            e.preventDefault();
                                            openPass(order);
                                        }
                                    }}
                                    className={
                                        selected?._id === order._id
                                            ? "is-selected"
                                            : ""
                                    }
                                    aria-label={`Open pass ${order.passCode}`}
                                >
                                    <td className="adm-mono">
                                        {order.passCode}
                                    </td>
                                    <td>{order.pass?.label}</td>
                                    <td>{order.fullName}</td>
                                    <td>{order.memberCount}</td>
                                    <td>
                                        {order.includesStay
                                            ? `${order.nights}N`
                                            : "—"}
                                    </td>
                                    <td>{formatMoney(order.totalAmount)}</td>
                                    <td>
                                        <ReviewBadge
                                            value={order.paymentStatus}
                                        />
                                    </td>
                                    <td>{order.status}</td>
                                </tr>
                            ))}
                    </tbody>
                </table>
            </div>

            <Pager data={data} page={page} onPage={setPage} />

            {selected && (
                <aside className="adm-detail">
                    <header>
                        <h2>{selected.passCode}</h2>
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
                        <DetailRow
                            label="Pass"
                            value={selected.pass?.label}
                        />
                        <DetailRow
                            label="Type"
                            value={
                                selected.pass?.family === "DAY"
                                    ? "Day-wise"
                                    : "Composite"
                            }
                        />
                        <DetailRow
                            label="Stay"
                            value={
                                selected.includesStay
                                    ? `${selected.nights} night${
                                          selected.nights === 1 ? "" : "s"
                                      } — common hall`
                                    : "Not included"
                            }
                        />

                        {/* Buyer, kept together and labelled so it is never
                            confused with the member list below - the person
                            who paid may not be the one at the gate. */}
                        <DetailRow
                            label="Booked By"
                            value={selected.fullName}
                        />
                        <DetailRow label="Email" value={selected.email} />
                        <DetailRow label="Phone" value={selected.phone} />
                        <DetailRow label="College" value={selected.college} />
                        <DetailRow label="Roll No" value={selected.rollNo} />
                        <DetailRow
                            label="Events Participated"
                            value={selected.eventsParticipated || "—"}
                        />
                        <DetailRow
                            label="Referral Code"
                            value={selected.referralCode || "—"}
                        />
                        <DetailRow
                            label="Aadhaar"
                            value={
                                selected.aadhaarFormatted ? (
                                    <span className="adm-mono">
                                        {selected.aadhaarFormatted}
                                    </span>
                                ) : (
                                    "Loading..."
                                )
                            }
                        />

                        <DetailRow
                            label="Group"
                            value={`${
                                selected.memberCount
                            } — ${describeGroup(selected.members)}`}
                        />
                        {selected.memberBand && (
                            <DetailRow
                                label="Band"
                                value={selected.memberBand}
                            />
                        )}
                        <DetailRow
                            label="Per Person"
                            value={formatMoney(selected.pricePerPerson)}
                        />
                        <DetailRow
                            label="Total"
                            value={formatMoney(selected.totalAmount)}
                        />
                        <DetailRow
                            label="UPI Reference"
                            value={selected.payment?.reference}
                        />
                        <DetailRow
                            label="Payment"
                            value={
                                <ReviewBadge value={selected.paymentStatus} />
                            }
                        />
                        <DetailRow label="Status" value={selected.status} />
                        <DetailRow
                            label="Booked"
                            value={new Date(
                                selected.createdAt
                            ).toLocaleString()}
                        />
                        {selected.verification?.verifiedAt && (
                            <DetailRow
                                label="Reviewed"
                                value={new Date(
                                    selected.verification.verifiedAt
                                ).toLocaleString()}
                            />
                        )}

                        {/* The list gate staff read from before handing out
                            wristbands, so it is numbered to match the
                            buyer's confirmation email. */}
                        <div className="adm-members">
                            <span className="adm-detail-label">
                                Members covered
                            </span>

                            <ol className="adm-member-list">
                                {selected.members?.map((member, index) => (
                                    <li key={`${member.name}-${index}`}>
                                        <span>{member.name}</span>
                                        <span className="adm-muted">
                                            {GENDER_LABELS[member.gender] ||
                                                member.gender}
                                        </span>
                                    </li>
                                ))}
                            </ol>
                        </div>

                        <div className="adm-proof">
                            <span className="adm-detail-label">
                                Payment proof
                            </span>

                            {isProofLoading && (
                                <p className="adm-muted">
                                    Fetching image...
                                </p>
                            )}

                            {proofError && (
                                <p className="adm-error">{proofError}</p>
                            )}

                            {proof?.url && (
                                <>
                                    {/* Links out as well as previewing: the
                                        signed URL is the only way to see the
                                        screenshot full size. */}
                                    <a
                                        href={proof.url}
                                        target="_blank"
                                        rel="noopener noreferrer"
                                    >
                                        <img
                                            src={proof.url}
                                            alt={`Payment proof for ${selected.passCode}`}
                                            className="adm-proof-img"
                                        />
                                    </a>
                                    <p className="adm-muted">
                                        Opens full size in a new tab. This
                                        link expires shortly.
                                    </p>
                                </>
                            )}
                        </div>

                        <label className="adm-field">
                            <span>Note (saved with the decision)</span>
                            <textarea
                                value={note}
                                rows={3}
                                maxLength={600}
                                onChange={(e) => setNote(e.target.value)}
                                placeholder="e.g. UTR 402118893321, amount matches"
                            />
                        </label>

                        <div className="adm-detail-actions">
                            <button
                                type="button"
                                className="adm-btn adm-btn-ok"
                                disabled={isSaving}
                                onClick={() =>
                                    applyReview({
                                        paymentStatus: "verified",
                                        note,
                                    })
                                }
                            >
                                {isSaving ? "SAVING..." : "MARK VERIFIED"}
                            </button>

                            <button
                                type="button"
                                className="adm-btn adm-btn-bad"
                                disabled={isSaving}
                                onClick={() =>
                                    applyReview({
                                        paymentStatus: "rejected",
                                        note,
                                    })
                                }
                            >
                                REJECT
                            </button>

                            {selected.paymentStatus !== "PENDING" && (
                                <button
                                    type="button"
                                    className="adm-btn"
                                    disabled={isSaving}
                                    onClick={() =>
                                        applyReview({
                                            paymentStatus: "unverified",
                                            note,
                                        })
                                    }
                                >
                                    BACK TO UNVERIFIED
                                </button>
                            )}
                        </div>

                        {/* Gate actions, separate from the payment decision:
                            they answer a different question and the server
                            writes them with a different call so this cannot
                            overwrite the payment note. */}
                        <div className="adm-detail-actions">
                            {selected.status !== "ISSUED" && (
                                <button
                                    type="button"
                                    className="adm-btn"
                                    disabled={isSaving}
                                    onClick={() =>
                                        applyReview({ status: "ISSUED" })
                                    }
                                    title="Wristbands handed over at the gate"
                                >
                                    MARK ISSUED
                                </button>
                            )}

                            {selected.status !== "CANCELLED" && (
                                <button
                                    type="button"
                                    className="adm-btn"
                                    disabled={isSaving}
                                    onClick={() =>
                                        applyReview({ status: "CANCELLED" })
                                    }
                                >
                                    CANCEL PASS
                                </button>
                            )}

                            {selected.status !== "PLACED" && (
                                <button
                                    type="button"
                                    className="adm-btn"
                                    disabled={isSaving}
                                    onClick={() =>
                                        applyReview({ status: "PLACED" })
                                    }
                                >
                                    BACK TO PLACED
                                </button>
                            )}
                        </div>

                        <p className="adm-muted adm-detail-note">
                            {selected.paymentStatus === "PAID"
                                ? "The buyer has been emailed that this pass is confirmed."
                                : `Currently ${PAYMENT_LABELS[selected.paymentStatus]}. Marking it verified emails the buyer a confirmation with the member list.`}
                        </p>
                    </div>
                </aside>
            )}
        </div>
    );
}
