import { useCallback, useEffect, useState } from "react";
import {
    createCampusAmbassadorCoordinator, getCampusAmbassadorApplications,
    getCampusAmbassadorCoordinators, reviewCampusAmbassadorApplication,
} from "../../lib/adminApi";
import { DetailRow } from "./adminShared";

const emptyCoordinator = { username: "", password: "", name: "", group: "" };

export default function AdminCampusAmbassadors({ onAuthError }) {
    const [tab, setTab] = useState("applications");
    const [status, setStatus] = useState("");
    const [applications, setApplications] = useState([]);
    const [coordinators, setCoordinators] = useState([]);
    const [selected, setSelected] = useState(null);
    const [review, setReview] = useState({ group: "", reviewNote: "" });
    const [coordinator, setCoordinator] = useState(emptyCoordinator);
    const [error, setError] = useState("");
    const [message, setMessage] = useState("");
    const [saving, setSaving] = useState(false);

    const load = useCallback(async () => {
        setError("");
        try {
            const [apps, coords] = await Promise.all([
                getCampusAmbassadorApplications(status),
                getCampusAmbassadorCoordinators(),
            ]);
            setApplications(apps.data.applications);
            setCoordinators(coords.data.coordinators);
        } catch (err) {
            if (err.status === 401) return onAuthError();
            setError(err.message);
        }
    }, [status, onAuthError]);
    useEffect(() => { load(); }, [load]);

    const reviewApplication = async (action) => {
        setSaving(true); setError(""); setMessage("");
        try {
            await reviewCampusAmbassadorApplication(selected._id, { action, ...review });
            setMessage(action === "APPROVE" ? "Application approved." : "Application rejected.");
            setSelected(null); setReview({ group: "", reviewNote: "" }); await load();
        } catch (err) { if (err.status === 401) return onAuthError(); setError(err.message); }
        finally { setSaving(false); }
    };

    const addCoordinator = async (event) => {
        event.preventDefault(); setSaving(true); setError(""); setMessage("");
        try { await createCampusAmbassadorCoordinator(coordinator); setCoordinator(emptyCoordinator); setMessage("Coordinator created."); await load(); }
        catch (err) { if (err.status === 401) return onAuthError(); setError(err.message); }
        finally { setSaving(false); }
    };

    return <div className="adm-view">
        <header className="adm-view-head"><div><h1>Campus Ambassadors</h1><p className="adm-muted">Review applications and manage portal coordinators.</p></div><div className="adm-view-actions"><button className={`adm-btn ${tab === "applications" ? "adm-btn-primary" : ""}`} onClick={() => setTab("applications")}>APPLICATIONS</button><button className={`adm-btn ${tab === "coordinators" ? "adm-btn-primary" : ""}`} onClick={() => setTab("coordinators")}>COORDINATORS</button></div></header>
        {error && <p className="adm-error">{error}</p>}{message && <p className="adm-ca-success">{message}</p>}
        {tab === "applications" ? <Applications applications={applications} status={status} setStatus={setStatus} selected={selected} setSelected={(item) => { setSelected(item); setReview({ group: item?.user?.ambassadorGroup || "", reviewNote: item?.reviewNote || "" }); }} /> : <Coordinators form={coordinator} setForm={setCoordinator} submit={addCoordinator} saving={saving} coordinators={coordinators} />}
        {selected && <ApplicationDetail application={selected} review={review} setReview={setReview} saving={saving} close={() => setSelected(null)} submit={reviewApplication} />}
    </div>;
}

function Applications({ applications, status, setStatus, selected, setSelected }) {
    return <><div className="adm-filters"><label className="adm-field"><span>Status</span><select value={status} onChange={(e) => setStatus(e.target.value)}><option value="">All applications</option><option value="PENDING">Pending</option><option value="APPROVED">Approved</option><option value="REJECTED">Rejected</option></select></label></div><div className="adm-table-wrap"><table className="adm-table"><thead><tr><th>Name</th><th>College</th><th>Roll No</th><th>Availability</th><th>Status</th><th>Applied</th></tr></thead><tbody>{applications.length ? applications.map((app) => <tr key={app._id} className={selected?._id === app._id ? "is-selected" : ""} onClick={() => setSelected(app)}><td>{app.name}<br/><span className="adm-muted">{app.email}</span></td><td>{app.college}</td><td>{app.rollNo}</td><td>{app.availability}</td><td><StatusBadge value={app.status} /></td><td>{new Date(app.createdAt).toLocaleDateString()}</td></tr>) : <tr><td colSpan="6" className="adm-empty">No applications match this filter.</td></tr>}</tbody></table></div></>;
}

function StatusBadge({ value }) { return <span className={`adm-badge ${value === "APPROVED" ? "is-ok" : value === "REJECTED" ? "is-bad" : "is-pending"}`}>{value}</span>; }

function ApplicationDetail({ application, review, setReview, saving, close, submit }) {
    return <aside className="adm-detail"><header><h2>{application.name}</h2><button className="adm-detail-close" onClick={close} aria-label="Close details">×</button></header><div className="adm-detail-body"><DetailRow label="Status" value={<StatusBadge value={application.status} />} /><DetailRow label="Email" value={application.email} /><DetailRow label="Phone" value={application.phone} /><DetailRow label="College" value={application.college} /><DetailRow label="Roll No" value={application.rollNo} /><DetailRow label="Availability" value={application.availability} /><DetailRow label="Motivation" value={application.motivation} /><DetailRow label="Experience" value={application.experience || "—"} /><DetailRow label="Social" value={application.socialLink ? <a href={application.socialLink} target="_blank" rel="noreferrer">Open profile</a> : "—"} /><DetailRow label="Applied" value={new Date(application.createdAt).toLocaleString()} />{application.status === "PENDING" ? <><label className="adm-field"><span>Group (required to approve)</span><input value={review.group} onChange={(e) => setReview({ ...review, group: e.target.value })} /></label><label className="adm-field"><span>Review note</span><textarea maxLength={1000} rows={4} value={review.reviewNote} onChange={(e) => setReview({ ...review, reviewNote: e.target.value })} /></label><div className="adm-detail-actions"><button className="adm-btn adm-btn-ok" disabled={saving || !review.group.trim()} onClick={() => submit("APPROVE")}>APPROVE</button><button className="adm-btn adm-btn-bad" disabled={saving} onClick={() => submit("REJECT")}>REJECT</button></div></> : <><DetailRow label="Review note" value={application.reviewNote || "—"} /><DetailRow label="Reviewed by" value={application.reviewedBy || "—"} /></>}</div></aside>;
}

function Coordinators({ form, setForm, submit, saving, coordinators }) {
    return <div className="adm-ca-grid"><form className="adm-ca-card" onSubmit={submit}><h2>Create coordinator</h2><label className="adm-field"><span>Name</span><input required maxLength={150} value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} /></label><label className="adm-field"><span>Username</span><input required minLength={3} maxLength={40} pattern="[a-z0-9._-]+" value={form.username} onChange={(e) => setForm({ ...form, username: e.target.value.toLowerCase() })} /></label><label className="adm-field"><span>Password</span><input type="password" required minLength={8} maxLength={128} autoComplete="new-password" value={form.password} onChange={(e) => setForm({ ...form, password: e.target.value })} /></label><label className="adm-field"><span>Group</span><input required maxLength={100} value={form.group} onChange={(e) => setForm({ ...form, group: e.target.value })} /></label><button className="adm-btn adm-btn-primary" disabled={saving}>CREATE COORDINATOR</button></form><section className="adm-ca-card"><h2>Coordinators</h2><div className="adm-ca-list">{coordinators.length ? coordinators.map((item) => <article key={item._id || item.id}><strong>{item.name}</strong><span>@{item.username}</span><small>{item.group} · {item.active ? "Active" : "Inactive"}</small></article>) : <p className="adm-muted">No coordinators yet.</p>}</div></section></div>;
}
