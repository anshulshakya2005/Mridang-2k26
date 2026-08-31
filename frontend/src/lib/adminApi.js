/*
 * Admin dashboard API client.
 *
 * Deliberately separate from authApi.js: the admin session is a
 * different cookie backed by a different secret, so mixing them in one
 * module would invite a buyer-session helper being used on an admin
 * route (or vice versa) by accident.
 */

import { safeFetch } from "./networkError";

const ADMIN_BASE_URL =
    import.meta.env.VITE_ADMIN_API_URL ||
    "http://localhost:5000/api/admin";

async function adminRequest(path, options = {}) {
    const response = await safeFetch(`${ADMIN_BASE_URL}${path}`, {
        credentials: "include",
        headers: {
            "Content-Type": "application/json",
            ...(options.headers || {}),
        },
        ...options,
    });

    let data = null;

    try {
        data = await response.json();
    } catch {
        data = null;
    }

    if (!response.ok) {
        const error = new Error(
            data?.message || "Something went wrong. Please try again."
        );

        // Surfaced so the dashboard can drop back to the login screen on
        // 401 instead of showing a generic error next to an empty table.
        error.status = response.status;

        throw error;
    }

    return data;
}

/**
 * Turns a filter object into a query string, dropping empty values so
 * the server never receives `?size=` and tries to match on it.
 */
function toQuery(params = {}) {
    const search = new URLSearchParams();

    Object.entries(params).forEach(([key, value]) => {
        if (value !== undefined && value !== null && value !== "") {
            search.set(key, value);
        }
    });

    const query = search.toString();

    return query ? `?${query}` : "";
}

/* ── session ── */

export function adminLogin(username, password) {
    return adminRequest("/login", {
        method: "POST",
        body: JSON.stringify({ username, password }),
    });
}

export function adminLogout() {
    return adminRequest("/logout", { method: "POST" });
}

export function getAdminSession() {
    return adminRequest("/me", { method: "GET" });
}

/* ── dashboard ── */

export function getAdminSummary() {
    return adminRequest("/summary", { method: "GET" });
}

export function getAdminFilters() {
    return adminRequest("/filters", { method: "GET" });
}

/* ── registrations ── */

export function getRegistrations(filters) {
    return adminRequest(`/registrations${toQuery(filters)}`, {
        method: "GET",
    });
}

export function reviewRegistration(id, body) {
    return adminRequest(`/registrations/${id}`, {
        method: "PATCH",
        body: JSON.stringify(body),
    });
}

/* ── merch orders ── */

export function getMerchOrders(filters) {
    return adminRequest(`/merch-orders${toQuery(filters)}`, {
        method: "GET",
    });
}

export function getMerchProofUrl(id) {
    return adminRequest(`/merch-orders/${id}/proof-url`, {
        method: "GET",
    });
}

export function reviewMerchOrder(id, body) {
    return adminRequest(`/merch-orders/${id}`, {
        method: "PATCH",
        body: JSON.stringify(body),
    });
}

/* ── passes ── */

export function getPasses(filters) {
    return adminRequest(`/passes${toQuery(filters)}`, {
        method: "GET",
    });
}

/**
 * Full record for one pass, including the booker's Aadhaar.
 *
 * Fetched only when a row is opened. The list endpoint deliberately leaves
 * Aadhaar out, so twenty-five government ID numbers are not shipped to the
 * browser every time the table is filtered.
 */
export function getPassDetail(id) {
    return adminRequest(`/passes/${id}`, {
        method: "GET",
    });
}

export function getPassProofUrl(id) {
    return adminRequest(`/passes/${id}/proof-url`, {
        method: "GET",
    });
}

export function reviewPass(id, body) {
    return adminRequest(`/passes/${id}`, {
        method: "PATCH",
        body: JSON.stringify(body),
    });
}

/* ── campus ambassadors ── */

export function getCampusAmbassadorApplications(status = "") {
    return adminRequest(`/campus-ambassador/applications${toQuery({ status })}`, {
        method: "GET",
    });
}

export function reviewCampusAmbassadorApplication(id, body) {
    return adminRequest(`/campus-ambassador/applications/${id}`, {
        method: "PATCH",
        body: JSON.stringify(body),
    });
}

export function createCampusAmbassadorCoordinator(body) {
    return adminRequest("/campus-ambassador/coordinators", {
        method: "POST",
        body: JSON.stringify(body),
    });
}

export function getCampusAmbassadorCoordinators() {
    return adminRequest("/campus-ambassador/coordinators", { method: "GET" });
}

export function getCampusAmbassadorAccounts() {
    return adminRequest("/campus-ambassador/ambassadors", { method: "GET" });
}

/* Irreversible. `cascade` is required to remove a coordinator that still owns
   tasks, so the caller has to acknowledge the task tree going with them. */
export function deleteCampusAmbassadorAccount(id, { cascade = false } = {}) {
    return adminRequest(
        `/campus-ambassador/accounts/${id}${cascade ? "?cascade=true" : ""}`,
        { method: "DELETE" }
    );
}

/* ── CSV downloads ── */

/**
 * Downloads a CSV.
 *
 * Uses fetch + a blob rather than pointing a link at the URL: the admin
 * cookie is SameSite=none in production (dashboard on Vercel, API on
 * Render), and a plain top-level navigation to another origin is not a
 * reliable way to send it. Fetching with credentials always is.
 */
async function downloadCsv(path, fallbackName) {
    const response = await safeFetch(`${ADMIN_BASE_URL}${path}`, {
        credentials: "include",
    });

    if (!response.ok) {
        const error = new Error("Could not generate the export.");
        error.status = response.status;
        throw error;
    }

    // The server exposes Content-Disposition via CORS so the real
    // filename (which carries a timestamp) survives.
    const disposition = response.headers.get("content-disposition") || "";
    const match = disposition.match(/filename="?([^";]+)"?/i);
    const filename = match ? match[1] : fallbackName;

    const blob = await response.blob();
    const url = URL.createObjectURL(blob);

    const link = document.createElement("a");
    link.href = url;
    link.download = filename;
    document.body.appendChild(link);
    link.click();
    link.remove();

    // Released on the next tick; revoking immediately can cancel the
    // download in some browsers.
    setTimeout(() => URL.revokeObjectURL(url), 1000);
}

export function exportRegistrationsCsv(filters) {
    return downloadCsv(
        `/registrations/export${toQuery(filters)}`,
        "registrations.csv"
    );
}

export function exportMerchOrdersCsv(filters) {
    return downloadCsv(
        `/merch-orders/export${toQuery(filters)}`,
        "merch-orders.csv"
    );
}

export function exportVendorSummaryCsv() {
    return downloadCsv(
        "/merch-orders/export/vendor",
        "vendor-summary.csv"
    );
}

export function exportPassesCsv(filters) {
    return downloadCsv(`/passes/export${toQuery(filters)}`, "passes.csv");
}

/**
 * Head count by gender for every pass that includes stay - the sheet used
 * to decide how many mattresses go in which hall. Verified payments only,
 * so it is never filtered by the table's current view.
 */
export function exportStaySummaryCsv() {
    return downloadCsv("/passes/export/stay", "stay-summary.csv");
}
