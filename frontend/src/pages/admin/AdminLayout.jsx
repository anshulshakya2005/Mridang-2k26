import { useCallback, useEffect, useState } from "react";

import {
    adminLogout,
    getAdminFilters,
    getAdminSummary,
} from "../../lib/adminApi";

import AdminRegistrations from "./AdminRegistrations";
import AdminMerchOrders from "./AdminMerchOrders";
import AdminPasses from "./AdminPasses";
import AdminCampusAmbassadors from "./AdminCampusAmbassadors";
import { formatMoney } from "./adminShared";

const SECTIONS = [
    { id: "registrations", label: "Event Registrations" },
    { id: "merch", label: "Merchandise" },
    { id: "passes", label: "Passes" },
    { id: "ambassadors", label: "Campus Ambassadors" },
];

/**
 * The signed-in shell: section switcher on the left, active table on
 * the right.
 *
 * Filter options and the headline counts are loaded once here rather
 * than inside each table, so switching sections does not re-request the
 * same dropdown values.
 */
export default function AdminLayout({ admin, onSignedOut }) {
    const [section, setSection] = useState("registrations");
    const [filters, setFilters] = useState(null);
    const [summary, setSummary] = useState(null);
    const [isNavOpen, setIsNavOpen] = useState(false);

    /* Passed down to both tables. A 401 mid-session means the admin
       token expired, so drop straight back to the login screen instead
       of showing "Unauthorized" next to an empty table. */
    const handleAuthError = useCallback(() => {
        onSignedOut();
    }, [onSignedOut]);

    useEffect(() => {
        let isActive = true;

        const loadShell = async () => {
            try {
                const [filtersRes, summaryRes] = await Promise.all([
                    getAdminFilters(),
                    getAdminSummary(),
                ]);

                if (!isActive) return;

                setFilters(filtersRes.data);
                setSummary(summaryRes.data);
            } catch (error) {
                if (error.status === 401) handleAuthError();
                // Anything else is non-fatal: the tables still work
                // with empty dropdowns.
            }
        };

        loadShell();

        return () => {
            isActive = false;
        };
    }, [handleAuthError]);

    const handleLogout = async () => {
        try {
            await adminLogout();
        } catch {
            /* Swallowed on purpose. adminRequest throws on any non-ok response, and
               with only try/finally that rejection escaped this click handler as an
               unhandled promise rejection.

               The intent below is unchanged: sign out locally regardless. Worth
               noting the admin cookie is httpOnly, so if the server call failed the
               cookie may still be live until it expires - onSignedOut clears the
               dashboard, which is the part we control. */
        } finally {
            // Signed out locally either way - a failed logout call
            // should not trap someone in the dashboard.
            onSignedOut();
        }
    };

    const openSection = (id) => {
        setSection(id);
        setIsNavOpen(false);
    };

    return (
        <div className="adm-shell">
            <aside className={`adm-nav ${isNavOpen ? "is-open" : ""}`}>
                <div className="adm-nav-head">
                    <div>
                        <div className="adm-nav-brand">MRIDANG 2K26</div>
                        <div className="adm-nav-sub">Admin</div>
                    </div>

                    <button
                        type="button"
                        className="adm-nav-toggle"
                        onClick={() => setIsNavOpen((open) => !open)}
                        aria-expanded={isNavOpen}
                        aria-label="Toggle navigation"
                    >
                        {isNavOpen ? "×" : "☰"}
                    </button>
                </div>

                <nav className="adm-nav-list">
                    {SECTIONS.map((item) => (
                        <button
                            key={item.id}
                            type="button"
                            className={`adm-nav-item ${
                                section === item.id ? "is-active" : ""
                            }`}
                            onClick={() => openSection(item.id)}
                        >
                            {item.label}
                        </button>
                    ))}
                </nav>

                {summary && (
                    <div className="adm-nav-stats">
                        <div className="adm-stat">
                            <span className="adm-stat-value">
                                {summary.registrations.total}
                            </span>
                            <span className="adm-stat-label">
                                Registrations
                            </span>
                        </div>

                        <div className="adm-stat">
                            <span className="adm-stat-value">
                                {summary.merch.total}
                            </span>
                            <span className="adm-stat-label">
                                Merch orders
                            </span>
                        </div>

                        <div className="adm-stat">
                            <span className="adm-stat-value">
                                {summary.passes.total}
                            </span>
                            <span className="adm-stat-label">
                                Pass bookings
                            </span>
                        </div>

                        {/* Head count, not booking count: one booking can
                            cover ten people, and this is the number that
                            decides wristbands and mattresses. */}
                        <div className="adm-stat">
                            <span className="adm-stat-value">
                                {summary.passes.verifiedMembers}
                            </span>
                            <span className="adm-stat-label">
                                People confirmed
                            </span>
                        </div>

                        <div className="adm-stat">
                            <span className="adm-stat-value">
                                {summary.merch.unverified +
                                    summary.passes.unverified}
                            </span>
                            <span className="adm-stat-label">
                                Awaiting review
                            </span>
                        </div>

                        <div className="adm-stat">
                            <span className="adm-stat-value">
                                {formatMoney(
                                    summary.merch.verifiedRevenue +
                                        summary.passes.verifiedRevenue
                                )}
                            </span>
                            <span className="adm-stat-label">
                                Verified revenue
                            </span>
                        </div>
                    </div>
                )}

                <div className="adm-nav-foot">
                    <span className="adm-muted">
                        {admin?.username || "admin"}
                    </span>
                    <button
                        type="button"
                        className="adm-btn"
                        onClick={handleLogout}
                    >
                        SIGN OUT
                    </button>
                </div>
            </aside>

            <main className="adm-main">
                {section === "registrations" && (
                    <AdminRegistrations
                        filters={filters}
                        onAuthError={handleAuthError}
                    />
                )}

                {section === "merch" && (
                    <AdminMerchOrders
                        filters={filters}
                        onAuthError={handleAuthError}
                    />
                )}

                {section === "passes" && (
                    <AdminPasses
                        filters={filters}
                        onAuthError={handleAuthError}
                    />
                )}

                {section === "ambassadors" && (
                    <AdminCampusAmbassadors onAuthError={handleAuthError} />
                )}
            </main>
        </div>
    );
}
