import { useCallback, useEffect, useState } from "react";

import { getAdminSession } from "../../lib/adminApi";

import AdminLogin from "./AdminLogin";
import AdminLayout from "./AdminLayout";

import "./admin.css";

/**
 * Everything under /admin.
 *
 * The session is decided by asking the server, not by reading a flag
 * from localStorage: the admin cookie is httpOnly, so the server's
 * answer is the only honest one. A 401 here is the normal
 * not-signed-in case, not an error worth showing.
 */
export default function AdminApp() {
    const [admin, setAdmin] = useState(null);
    const [isChecking, setIsChecking] = useState(true);

    const checkSession = useCallback(async () => {
        try {
            const res = await getAdminSession();
            setAdmin(res.data.admin);
        } catch {
            setAdmin(null);
        } finally {
            setIsChecking(false);
        }
    }, []);

    useEffect(() => {
        checkSession();
    }, [checkSession]);

    /* The dashboard replaces the public site's dark-festival styling
       wholesale, so the theme is scoped to the body while /admin is
       mounted and removed on the way out. */
    useEffect(() => {
        document.body.classList.add("adm-body");

        return () => document.body.classList.remove("adm-body");
    }, []);

    if (isChecking) {
        return (
            <div className="adm-boot">
                <span className="adm-muted">Checking session...</span>
            </div>
        );
    }

    if (!admin) {
        return <AdminLogin onSignedIn={checkSession} />;
    }

    return (
        <AdminLayout admin={admin} onSignedOut={() => setAdmin(null)} />
    );
}
