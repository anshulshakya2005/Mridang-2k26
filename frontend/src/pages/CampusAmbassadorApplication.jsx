import { useEffect, useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import { ArrowLeft, Award, CheckCircle2, Clock3, ExternalLink, ShieldCheck } from "lucide-react";
import Navbar from "../components/Navbar";
import { useAuth } from "../context/AuthContext";
import { activate, apply, getApplication } from "../lib/campusAmbassadorApi";
import "./campusAmbassador.css";

const EMPTY_FORM = { motivation: "", experience: "", socialLink: "", availability: "" };

function Notice({ error, message }) {
    if (!error && !message) return null;
    return <p className={`ca-notice ${error ? "ca-error" : "ca-success"}`} role="status">{error || message}</p>;
}

export default function CampusAmbassadorApplication() {
    const { user, isLoading, refreshUser } = useAuth();
    const navigate = useNavigate();
    const [application, setApplication] = useState(null);
    const [checked, setChecked] = useState(false);
    const [form, setForm] = useState(EMPTY_FORM);
    const [passwords, setPasswords] = useState({ password: "", confirm: "" });
    const [busy, setBusy] = useState(false);
    const [error, setError] = useState("");
    const [message, setMessage] = useState("");
    const [portalReady, setPortalReady] = useState(Boolean(user?.ambassadorPortalActive));

    useEffect(() => {
        setPortalReady(Boolean(user?.ambassadorPortalActive));
    }, [user?.ambassadorPortalActive]);

    useEffect(() => {
        if (!user) {
            setChecked(true);
            return;
        }
        let active = true;
        getApplication().then((res) => {
            if (active) setApplication(res?.data?.application || null);
        }).catch((err) => active && setError(err.message)).finally(() => active && setChecked(true));
        return () => { active = false; };
    }, [user]);

    const submitApplication = async (event) => {
        event.preventDefault();
        setError(""); setMessage(""); setBusy(true);
        try {
            const res = await apply(form);
            setApplication(res?.data?.application || null);
            await refreshUser();
            setMessage("Your application has been submitted for review.");
        } catch (err) { setError(err.message); }
        finally { setBusy(false); }
    };

    const activateAccount = async (event) => {
        event.preventDefault();
        setError(""); setMessage("");
        if (passwords.password !== passwords.confirm) return setError("Passwords do not match.");
        setBusy(true);
        try {
            await activate(passwords.password);
            await refreshUser();
            setPortalReady(true);
            setMessage("Portal account activated. You can now sign in.");
        } catch (err) {
            if (err.status === 409) {
                setPortalReady(true);
                setMessage("Your portal account is already active. Continue to the portal.");
            } else setError(err.message);
        } finally { setBusy(false); }
    };

    const status = application?.status || user?.ambassadorStatus || "NONE";

    return <div className="ca-page ca-application-page">
        <Navbar />
        <main className="ca-application-main">
            <section className="ca-festival-card" aria-labelledby="ca-application-title">
                {/* history.back() when there is somewhere to return to, so arriving
                    from the hero popup or the profile menu goes back to that exact
                    spot. Falls back to home on a cold load, where back would leave
                    the site entirely. */}
                <button
                    type="button"
                    className="ca-back"
                    onClick={() => (window.history.length > 1 ? navigate(-1) : navigate("/"))}
                >
                    <ArrowLeft size={16} /> Back
                </button>
                <div className="ca-eyebrow"><Award size={17} /> MRIDANG 2K26</div>
                <h1 id="ca-application-title">Campus Ambassador</h1>
                <p className="ca-lead">Represent Mridang at your campus, build a community, complete outreach challenges and earn recognition.</p>
                <Notice error={error} message={message} />

                {isLoading || !checked ? <div className="ca-loading">Checking your application…</div> : !user ? <div className="ca-state-card">
                    <ShieldCheck size={38} />
                    <h2>Sign in to apply</h2>
                    <p>You need a verified Mridang account before submitting a campus ambassador application.</p>
                    <Link className="ca-primary-link" to="/login">Go to login</Link>
                </div> : status === "NONE" && !application ? <form className="ca-form" onSubmit={submitApplication}>
                    {/* Read-only account details were five full form fields, which was
                        most of the card's height for data the user cannot edit. Shown
                        as a compact summary strip instead — same information, a
                        fraction of the space. */}
                    <div className="ca-identity">
                        <span className="ca-identity-label">Applying as</span>
                        <dl className="ca-identity-rows">
                            {[['Name', user.name], ['Email', user.email], ['Phone', user.phone], ['College', user.college], ['Roll no', user.rollNo]]
                                .map(([label, value]) => <div key={label}><dt>{label}</dt><dd>{value || "—"}</dd></div>)}
                        </dl>
                    </div>
                    <label className="ca-field"><span>Why do you want to represent Mridang? *</span><textarea minLength={20} maxLength={1500} required value={form.motivation} onChange={(e) => setForm({ ...form, motivation: e.target.value })} placeholder="Tell us what motivates you (at least 20 characters)" /></label>
                    <label className="ca-field"><span>Relevant experience</span><textarea maxLength={1000} value={form.experience} onChange={(e) => setForm({ ...form, experience: e.target.value })} placeholder="Clubs, events, outreach or leadership experience" /></label>
                    <div className="ca-grid ca-grid-2">
                        <label className="ca-field"><span>Social profile link *</span><input type="url" maxLength={500} required value={form.socialLink} onChange={(e) => setForm({ ...form, socialLink: e.target.value })} placeholder="https://…" /></label>
                        <label className="ca-field"><span>Weekly availability *</span><input maxLength={300} required value={form.availability} onChange={(e) => setForm({ ...form, availability: e.target.value })} placeholder="e.g. 5 hours per week" /></label>
                    </div>
                    <button className="ca-button ca-button-primary" disabled={busy}>{busy ? "Submitting…" : "Submit application"}</button>
                </form> : <ApplicationStatus application={application} user={user} status={status} passwords={passwords} setPasswords={setPasswords} onActivate={activateAccount} busy={busy} portalReady={portalReady} />}
            </section>
        </main>
    </div>;
}

function ApplicationStatus({ application, user, status, passwords, setPasswords, onActivate, busy, portalReady }) {
    const approved = status === "APPROVED";
    return <div className="ca-state-card ca-status-card">
        {approved ? <CheckCircle2 size={42} /> : <Clock3 size={42} />}
        <span className={`ca-badge ca-status-${status.toLowerCase()}`}>{status}</span>
        <h2>{status === "PENDING" ? "Application under review" : status === "REJECTED" ? "Application update" : "Welcome to the ambassador programme"}</h2>
        <p>{status === "PENDING" ? "The organising team is reviewing your application. Your profile will update when a decision is made." : status === "REJECTED" ? (application?.reviewNote || "Your application was not selected this time. Thank you for your interest.") : portalReady ? "Your portal account is active. Use your assigned username to sign in." : "Your portal identity is ready. Activate it by choosing a password."}</p>
        {application && <dl className="ca-summary">
            <div><dt>Applied</dt><dd>{new Date(application.createdAt).toLocaleDateString()}</dd></div>
            <div><dt>Availability</dt><dd>{application.availability}</dd></div>
            {application.reviewNote && status !== "REJECTED" && <div><dt>Review note</dt><dd>{application.reviewNote}</dd></div>}
        </dl>}
        {approved && <div className="ca-credentials"><div><span>Username</span><strong>{user?.ambassadorUsername || "Assigned after approval"}</strong></div></div>}
        {approved && !portalReady && <form className="ca-form ca-activation-form" onSubmit={onActivate}>
            <label className="ca-field"><span>Portal password</span><input type="password" minLength={8} maxLength={128} required autoComplete="new-password" value={passwords.password} onChange={(e) => setPasswords({ ...passwords, password: e.target.value })} /></label>
            <label className="ca-field"><span>Confirm password</span><input type="password" minLength={8} maxLength={128} required autoComplete="new-password" value={passwords.confirm} onChange={(e) => setPasswords({ ...passwords, confirm: e.target.value })} /></label>
            <button className="ca-button ca-button-primary" disabled={busy}>{busy ? "Activating…" : "Activate credentials"}</button>
        </form>}
        {/* A plain anchor with target="_blank" rather than a react-router <Link>:
            Link intercepts the click for client-side routing, so it would replace
            this tab. rel prevents the new tab getting a window.opener handle. */}
        {approved && portalReady && <a className="ca-primary-link" href="/campus-ambassador" target="_blank" rel="noopener noreferrer">Open ambassador portal <ExternalLink size={16} /></a>}
    </div>;
}
