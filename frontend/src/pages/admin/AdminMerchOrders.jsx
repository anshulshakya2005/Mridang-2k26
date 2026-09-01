import { useCallback, useEffect, useState } from "react";

import {
    getMerchOrders,
    getMerchProofUrl,
    reviewMerchOrder,
    exportMerchOrdersCsv,
    exportVendorSummaryCsv,
} from "../../lib/adminApi";

import {
    PAYMENT_LABELS,
    ReviewBadge,
    Pager,
    DetailRow,
    useDebounced,
    formatMoney,
} from "./adminShared";

export default function AdminMerchOrders({ filters, onAuthError }) {
    const [itemId, setItemId] = useState("");
    const [size, setSize] = useState("");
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
            const res = await getMerchOrders({
                itemId,
                size,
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
    }, [itemId, size, paymentStatus, debouncedSearch, page, onAuthError]);

    useEffect(() => {
        load();
    }, [load]);

    // Narrowing the filters usually makes the current page number
    // meaningless, so go back to the first page.
    useEffect(() => {
        setPage(1);
    }, [itemId, size, paymentStatus, debouncedSearch]);

    /* Both exports go through this. Called bare in onClick, downloadCsv's
       rejection had nowhere to land: a 401 or a 5xx left the button looking
       simply broken, with no message anywhere. A 401 means the session lapsed, so
       it routes to the login screen rather than showing an error beside a table
       that is about to be replaced anyway.

       Takes the export function so the two buttons share one guard instead of
       duplicating it. */
    const runExport = async (exportFn) => {
        setError("");

        try {
            await exportFn();
        } catch (err) {
            if (err.status === 401) return onAuthError();
            setError(err.message || "Could not generate the export.");
        }
    };

    /**
     * Opens an order. The signed proof URL is requested here rather
     * than being included in the list response: it is short-lived, so
     * minting one per visible row would mostly produce links that
     * expire unused.
     */
    const openOrder = async (order) => {
        setSelected(order);
        setNote(order.verification?.note || "");
        setProof(null);
        setProofError("");

        if (!order.payment?.proof?.publicId) {
            setProofError("This order has no payment proof.");
            return;
        }

        setIsProofLoading(true);

        try {
            const res = await getMerchProofUrl(order._id);
            setProof(res.data);
        } catch (err) {
            if (err.status === 401) return onAuthError();
            setProofError(err.message);
        } finally {
            setIsProofLoading(false);
        }
    };

    const applyReview = async (nextStatus) => {
        setIsSaving(true);
        setError("");

        try {
            const res = await reviewMerchOrder(selected._id, {
                paymentStatus: nextStatus,
                note,
            });

            setSelected(res.data);
            await load();
        } catch (err) {
            if (err.status === 401) return onAuthError();
            setError(err.message);
        } finally {
            setIsSaving(false);
        }
    };

    return (
        <div className="adm-view">
            <header className="adm-view-head">
                <div>
                    <h1>Merchandise Orders</h1>
                    <p className="adm-muted">
                        {data ? `${data.total} total` : "Loading..."}
                    </p>
                </div>

                <div className="adm-view-actions">
                    <button
                        type="button"
                        className="adm-btn"
                        onClick={() =>
                            runExport(() =>
                                exportMerchOrdersCsv({
                                    itemId,
                                    size,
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
                        onClick={() => runExport(exportVendorSummaryCsv)}
                        title="Quantities per item and size, for the vendor call"
                    >
                        VENDOR SHEET
                    </button>
                </div>
            </header>

            <div className="adm-filters">
                <label className="adm-field">
                    <span>Item</span>
                    <select
                        value={itemId}
                        onChange={(e) => setItemId(e.target.value)}
                    >
                        <option value="">All items</option>
                        {filters?.merchItems?.map((item) => (
                            <option key={item.itemId} value={item.itemId}>
                                {item.label}
                            </option>
                        ))}
                    </select>
                </label>

                <label className="adm-field">
                    <span>Size</span>
                    <select
                        value={size}
                        onChange={(e) => setSize(e.target.value)}
                    >
                        <option value="">All sizes</option>
                        {filters?.sizes?.map((value) => (
                            <option key={value} value={value}>
                                {value}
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
                        placeholder="Order code, name, email, phone or roll no"
                    />
                </label>
            </div>

            {error && <p className="adm-error">{error}</p>}

            <div className="adm-table-wrap">
                <table className="adm-table">
                    <thead>
                        <tr>
                            <th>Order</th>
                            <th>Name</th>
                            <th>Item</th>
                            <th>Size</th>
                            <th>Qty</th>
                            <th>Total</th>
                            <th>Payment</th>
                        </tr>
                    </thead>
                    <tbody>
                        {isLoading && (
                            <tr>
                                <td colSpan="7" className="adm-empty">
                                    Loading...
                                </td>
                            </tr>
                        )}

                        {!isLoading && data?.items?.length === 0 && (
                            <tr>
                                <td colSpan="7" className="adm-empty">
                                    No orders match these filters.
                                </td>
                            </tr>
                        )}

                        {!isLoading &&
                            data?.items?.map((order) => (
                                <tr
                                    key={order._id}
                                    tabIndex={0}
                                    role="button"
                                    onClick={() => openOrder(order)}
                                    onKeyDown={(e) => {
                                        if (e.key === 'Enter' || e.key === ' ') {
                                            e.preventDefault();
                                            openOrder(order);
                                        }
                                    }}
                                    className={
                                        selected?._id === order._id
                                            ? "is-selected"
                                            : ""
                                    }
                                    aria-label={`Open order ${order.orderCode}`}
                                >
                                    <td className="adm-mono">
                                        {order.orderCode}
                                    </td>
                                    <td>{order.fullName}</td>
                                    <td>{order.item?.label}</td>
                                    <td>{order.size}</td>
                                    <td>{order.quantity}</td>
                                    <td>{formatMoney(order.totalAmount)}</td>
                                    <td>
                                        <ReviewBadge
                                            value={order.paymentStatus}
                                        />
                                    </td>
                                </tr>
                            ))}
                    </tbody>
                </table>
            </div>

            <Pager data={data} page={page} onPage={setPage} />

            {selected && (
                <aside className="adm-detail">
                    <header>
                        <h2>{selected.orderCode}</h2>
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
                        <DetailRow label="Name" value={selected.fullName} />
                        <DetailRow label="Email" value={selected.email} />
                        <DetailRow label="Phone" value={selected.phone} />
                        <DetailRow label="College" value={selected.college} />
                        <DetailRow label="Roll No" value={selected.rollNo} />
                        <DetailRow
                            label="Item"
                            value={selected.item?.label}
                        />
                        <DetailRow label="Size" value={selected.size} />
                        <DetailRow label="Quantity" value={selected.quantity} />
                        <DetailRow
                            label="Unit Price"
                            value={formatMoney(selected.unitPrice)}
                        />
                        <DetailRow
                            label="Total"
                            value={formatMoney(selected.totalAmount)}
                        />
                        <DetailRow
                            label="Paid Via"
                            value={selected.payment?.provider}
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
                            label="Ordered"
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
                                    {/* Links out as well as previewing:
                                        the signed URL is the only way to
                                        see the screenshot full size. */}
                                    <a
                                        href={proof.url}
                                        target="_blank"
                                        rel="noopener noreferrer"
                                    >
                                        <img
                                            src={proof.url}
                                            alt={`Payment proof for ${selected.orderCode}`}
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
                                onClick={() => applyReview("verified")}
                            >
                                {isSaving ? "SAVING..." : "MARK VERIFIED"}
                            </button>

                            <button
                                type="button"
                                className="adm-btn adm-btn-bad"
                                disabled={isSaving}
                                onClick={() => applyReview("rejected")}
                            >
                                REJECT
                            </button>

                            {selected.paymentStatus !== "PENDING" && (
                                <button
                                    type="button"
                                    className="adm-btn"
                                    disabled={isSaving}
                                    onClick={() => applyReview("unverified")}
                                >
                                    BACK TO UNVERIFIED
                                </button>
                            )}
                        </div>

                        <p className="adm-muted adm-detail-note">
                            {selected.paymentStatus === "PAID"
                                ? "The buyer has been emailed that this payment is verified."
                                : `Currently ${PAYMENT_LABELS[selected.paymentStatus]}. Marking it verified emails the buyer a confirmation.`}
                        </p>
                    </div>
                </aside>
            )}
        </div>
    );
}
