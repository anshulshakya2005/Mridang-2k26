import { useState } from "react";

import { adminLogin } from "../../lib/adminApi";

/**
 * Admin sign-in.
 *
 * Asks for a USERNAME, not an email: the credentials come from the
 * server's environment variables, not from a User document, so there is
 * no address to validate against.
 */
export default function AdminLogin({ onSignedIn }) {
    const [username, setUsername] = useState("");
    const [password, setPassword] = useState("");
    const [error, setError] = useState("");
    const [isSubmitting, setIsSubmitting] = useState(false);

    const handleSubmit = async (event) => {
        event.preventDefault();

        if (isSubmitting) return;

        setError("");
        setIsSubmitting(true);

        try {
            await adminLogin(username.trim(), password);
            await onSignedIn();
        } catch (err) {
            setError(err.message);
        } finally {
            setIsSubmitting(false);
        }
    };

    return (
        <div className="adm-login">
            <form className="adm-login-card" onSubmit={handleSubmit}>
                <div className="adm-login-brand">MRIDANG 2K26</div>
                <h1>Admin Dashboard</h1>
                <p className="adm-login-sub">
                    Sign in to review registrations and merchandise orders.
                </p>

                <label className="adm-field">
                    <span>Username</span>
                    <input
                        type="text"
                        value={username}
                        onChange={(e) => setUsername(e.target.value)}
                        autoComplete="username"
                        autoFocus
                        required
                    />
                </label>

                <label className="adm-field">
                    <span>Password</span>
                    <input
                        type="password"
                        value={password}
                        onChange={(e) => setPassword(e.target.value)}
                        autoComplete="current-password"
                        required
                    />
                </label>

                {error && <p className="adm-error">{error}</p>}

                <button
                    type="submit"
                    className="adm-btn adm-btn-primary adm-login-submit"
                    disabled={isSubmitting}
                >
                    {isSubmitting ? "SIGNING IN..." : "SIGN IN"}
                </button>
            </form>
        </div>
    );
}
