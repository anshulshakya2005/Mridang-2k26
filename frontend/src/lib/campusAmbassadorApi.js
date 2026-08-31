import { safeFetch } from "./networkError";

const trimSlash = (value) => value.replace(/\/+$/, "");

function deriveBaseUrl() {
    const preferred = import.meta.env.VITE_CAMPUS_AMBASSADOR_API_URL;
    if (preferred) return trimSlash(preferred);

    const authBase = import.meta.env.VITE_API_BASE_URL;
    if (authBase) {
        const clean = trimSlash(authBase);
        if (/\/api\/auth$/i.test(clean)) {
            return clean.replace(/\/auth$/i, "/campus-ambassador");
        }
        if (/\/api$/i.test(clean)) return `${clean}/campus-ambassador`;
        return `${clean}/api/campus-ambassador`;
    }

    return "http://localhost:5000/api/campus-ambassador";
}

const CAMPUS_AMBASSADOR_BASE_URL = deriveBaseUrl();

/* ── Per-TAB portal session ──────────────────────────────────
   The portal token is held in sessionStorage, not in a cookie and not in
   localStorage. Both of those are shared by every tab of the same browser
   profile, which is what allowed two portal users open side by side to collapse
   into one session: the most recent login won, and the other tab started sending
   that identity. A coordinator login would then make an ambassador's tab render
   the coordinator dashboard.

   sessionStorage is scoped to the tab, so each tab holds its own session and two
   accounts can be signed in at once without seeing each other's data.

   Note this is per tab BY DESIGN: opening the portal in a new tab requires a
   fresh login rather than silently inheriting whoever logged in last. */
const TOKEN_KEY = "campusPortalToken";

const readToken = () => {
    try {
        return sessionStorage.getItem(TOKEN_KEY);
    } catch {
        return null;
    }
};

const storeToken = (token) => {
    try {
        if (token) sessionStorage.setItem(TOKEN_KEY, token);
    } catch {
        /* Private-mode or storage-disabled browsers: the session simply does not
           persist across a reload. Failing here would block login entirely. */
    }
};

export const hasPortalToken = () => Boolean(readToken());

export const clearPortalToken = () => {
    try {
        sessionStorage.removeItem(TOKEN_KEY);
    } catch {
        /* Nothing to clean up if storage is unavailable. */
    }
};

async function request(path, options = {}) {
    const token = readToken();
    const response = await safeFetch(`${CAMPUS_AMBASSADOR_BASE_URL}${path}`, {
        /* credentials are still included because /apply, /application and
           /activate authenticate the SITE user via the normal auth cookie. The
           portal token itself is sent as a bearer header. */
        credentials: "include",
        headers: {
            "Content-Type": "application/json",
            ...(token ? { Authorization: `Bearer ${token}` } : {}),
            ...options.headers,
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
        /* A rejected portal token is dropped immediately, so a stale or revoked
           session cannot keep being replayed on every subsequent request.

           Only reached when the server actually answered — safeFetch throws
           before this on a transport failure, so being offline never clears a
           valid session. */
        if (response.status === 401 && token) clearPortalToken();

        const error = new Error(data?.message || "Something went wrong. Please try again.");
        error.status = response.status;
        error.data = data;
        throw error;
    }
    return data;
}

const json = (method, body) => ({ method, body: JSON.stringify(body) });

export const apply = (body) => request("/apply", json("POST", body));
export const getApplication = () => request("/application", { method: "GET" });
export const activate = (password) => request("/activate", json("POST", { password }));

export const portalLogin = async (username, password) => {
    /* Any token already held by THIS tab is discarded first, so a failed login
       cannot leave the previous account signed in. */
    clearPortalToken();
    const data = await request("/portal/login", json("POST", { username, password }));
    storeToken(data?.data?.token);
    return data;
};

export const portalLogout = async () => {
    try {
        return await request("/portal/logout", { method: "POST" });
    } finally {
        /* Cleared even if the request fails, so the tab never keeps a usable
           session after the user has asked to leave. */
        clearPortalToken();
    }
};

export const portalMe = () => request("/portal/me", { method: "GET" });
export const leaderboard = () => request("/leaderboard", { method: "GET" });

export const getAmbassadorTasks = () => request("/tasks", { method: "GET" });
export const submitTask = (assignmentId, body) =>
    request(`/tasks/${assignmentId}/submit`, json("POST", body));

/* ── Submission attachments ──────────────────────────────────
   The file goes straight from the browser to Cloudinary using a signature minted
   by our API, so it never passes through the backend. That keeps the 1mb JSON
   body limit irrelevant and avoids multipart handling server-side.

   Only the returned identifiers are sent with the submission; the backend
   re-verifies each one against Cloudinary before storing it. */
export const ALLOWED_SUBMISSION_TYPES = ["image/jpeg", "image/png", "image/webp", "image/heic", "application/pdf"];
export const MAX_SUBMISSION_FILES = 5;
export const MAX_SUBMISSION_BYTES = 10 * 1024 * 1024;

export async function uploadSubmissionFile(file) {
    if (!file) throw new Error("No file selected.");
    if (file.size > MAX_SUBMISSION_BYTES) throw new Error(`${file.name} is larger than 10MB.`);

    const { data: signature } = await request("/tasks/upload-signature", { method: "POST" });

    const form = new FormData();
    form.append("file", file);
    form.append("api_key", signature.apiKey);
    form.append("public_id", signature.publicId);
    form.append("timestamp", signature.timestamp);
    form.append("signature", signature.signature);
    form.append("type", signature.type);

    /* Cloudinary's own endpoint: no Authorization header and no credentials, since
       our portal token must not be sent to a third party. */
    const response = await safeFetch(signature.uploadUrl, { method: "POST", body: form });
    const result = await response.json().catch(() => null);
    if (!response.ok) throw new Error(result?.error?.message || `Could not upload ${file.name}.`);

    return {
        publicId: result.public_id,
        format: result.format || "",
        bytes: result.bytes || file.size,
        originalName: file.name,
    };
}

export const listOpenTasks = () => request("/open-tasks", { method: "GET" });
export const claimOpenTask = (taskId) =>
    request(`/open-tasks/${taskId}/claim`, { method: "POST" });

export const listAmbassadors = () =>
    request("/coordinator/ambassadors", { method: "GET" });
export const listAmbassadorProgress = () =>
    request("/coordinator/ambassador-progress", { method: "GET" });
export const listCoordinatorOpenTasks = () =>
    request("/coordinator/open-tasks", { method: "GET" });
export const createTask = (body) =>
    request("/coordinator/tasks", json("POST", body));
export const listCoordinatorTasks = () =>
    request("/coordinator/tasks", { method: "GET" });
export const listSubmissions = (status = "") =>
    request(`/coordinator/submissions${status ? `?status=${encodeURIComponent(status)}` : ""}`, { method: "GET" });
export const reviewSubmission = (assignmentId, body) =>
    request(`/coordinator/submissions/${assignmentId}`, json("PATCH", body));
