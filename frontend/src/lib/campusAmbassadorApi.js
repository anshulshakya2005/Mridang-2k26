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

async function request(path, options = {}) {
    const response = await fetch(`${CAMPUS_AMBASSADOR_BASE_URL}${path}`, {
        credentials: "include",
        headers: {
            "Content-Type": "application/json",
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

export const portalLogin = (username, password) =>
    request("/portal/login", json("POST", { username, password }));
export const portalLogout = () => request("/portal/logout", { method: "POST" });
export const portalMe = () => request("/portal/me", { method: "GET" });
export const leaderboard = () => request("/leaderboard", { method: "GET" });

export const getAmbassadorTasks = () => request("/tasks", { method: "GET" });
export const acceptTask = (assignmentId) =>
    request(`/tasks/${assignmentId}/accept`, { method: "PATCH" });
export const submitTask = (assignmentId, body) =>
    request(`/tasks/${assignmentId}/submit`, json("POST", body));

export const listAmbassadors = () =>
    request("/coordinator/ambassadors", { method: "GET" });
export const createTask = (body) =>
    request("/coordinator/tasks", json("POST", body));
export const listCoordinatorTasks = () =>
    request("/coordinator/tasks", { method: "GET" });
export const listSubmissions = (status = "") =>
    request(`/coordinator/submissions${status ? `?status=${encodeURIComponent(status)}` : ""}`, { method: "GET" });
export const reviewSubmission = (assignmentId, body) =>
    request(`/coordinator/submissions/${assignmentId}`, json("PATCH", body));
