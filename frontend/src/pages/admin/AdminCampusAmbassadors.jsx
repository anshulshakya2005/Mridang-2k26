import { useCallback, useEffect, useState } from "react";
import {
    createCampusAmbassadorCoordinator, deleteCampusAmbassadorAccount,
    getCampusAmbassadorAccounts, getCampusAmbassadorApplications,
    getCampusAmbassadorCoordinators, reviewCampusAmbassadorApplication,
} from "../../lib/adminApi";
import { DetailRow } from "./adminShared";

const emptyCoordinator = { username: "", password: "", name: "" };

export default function AdminCampusAmbassadors({ onAuthError }) {
    const [tab, setTab] = useState("applications");
    const [status, setStatus] = useState("");
    const [applications, setApplications] = useState([]);
    const [coordinators, setCoordinators] = useState([]);
    const [ambassadors, setAmbassadors] = useState([]);
    const [pendingDelete, setPendingDelete] = useState(null);
    const [selected, setSelected] = useState(null);
    const [review, setReview] = useState({ reviewNote: "" });
    const [coordinator, setCoordinator] = useState(emptyCoordinator);
    const [error, setError] = useState("");
    const [message, setMessage] = useState("");
    const [saving, setSaving] = useState(false);

    const load = useCallback(async () => {
        setError("");
        try {
            const [apps, coords, accounts] = await Promise.all([
                getCampusAmbassadorApplications(status),
                getCampusAmbassadorCoordinators(),
                getCampusAmbassadorAccounts(),
            ]);
            setApplications(apps.data.applications);
            setCoordinators(coords.data.coordinators);
            setAmbassadors(accounts.data.ambassadors);
        } catch (err) {
            if (err.status === 401) return onAuthError();
            setError(err.message);
        }
    }, [status, onAuthError]);
    useEffect(() => { load(); }, [load]);

    /* Two-step delete. The first attempt may come back 409 because a coordinator
       still owns tasks; that message is shown in the confirm dialog and the retry
       passes cascade so the admin has explicitly accepted the wider deletion. */
    const confirmDelete = async (cascade) => {
        if (!pendingDelete) return;
        setSaving(true); setError(""); setMessage("");
        try {
            const result = await deleteCampusAmbassadorAccount(pendingDelete.account._id, { cascade });
            const removed = result?.data || {};
            const extra = removed.tasksDeleted
                ? ` ${removed.tasksDeleted} task(s) removed.`
                : removed.assignmentsDeleted
                  ? ` ${removed.assignmentsDeleted} assignment(s) removed.`
                  : "";
            setMessage(`${pendingDelete.account.name} deleted.${extra}`);
            setPendingDelete(null);
            await load();
        } catch (err) {
            if (err.status === 401) return onAuthError();
            /* 409 means the server is asking for cascade confirmation rather than
               refusing outright, so the dialog stays open and explains why. */
            if (err.status === 409) setPendingDelete({ ...pendingDelete, warning: err.message });
            else { setError(err.message); setPendingDelete(null); }
        } finally { setSaving(false); }
    };

    const reviewApplication = async (action) => {
        setSaving(true); setError(""); setMessage("");
        try {
            await reviewCampusAmbassadorApplication(selected._id, { action, ...review });
            setMessage(action === "APPROVE" ? "Application approved." : "Application rejected.");
            setSelected(null); setReview({ reviewNote: "" }); await load();
        } catch (err) { if (err.status === 401) return onAuthError(); setError(err.message); }
        finally { setSaving(false); }
    };

    const addCoordinator = async (event) => {
        event.preventDefault(); setSaving(true); setError(""); setMessage("");
        /* The username is echoed back because a coordinator has no site account and
           gets no email — the organiser has to pass these credentials on by hand,
           along with the portal URL shown in the form. */
        try { const created = coordinator.username; await createCampusAmbassadorCoordinator(coordinator); setCoordinator(emptyCoordinator); setMessage(`Coordinator @${created} created. Share the username, password and the portal link with them.`); await load(); }
        catch (err) { if (err.status === 401) return onAuthError(); setError(err.message); }
        finally { setSaving(false); }
    };

    return <div className="adm-view">
        <header className="adm-view-head"><div><h1>Campus Ambassadors</h1><p className="adm-muted">Review applications and manage portal accounts.</p></div><div className="adm-view-actions"><button className={`adm-btn ${tab === "applications" ? "adm-btn-primary" : ""}`} onClick={() => setTab("applications")}>APPLICATIONS</button><button className={`adm-btn ${tab === "ambassadors" ? "adm-btn-primary" : ""}`} onClick={() => setTab("ambassadors")}>AMBASSADORS</button><button className={`adm-btn ${tab === "coordinators" ? "adm-btn-primary" : ""}`} onClick={() => setTab("coordinators")}>COORDINATORS</button></div></header>
        {error && <p className="adm-error">{error}</p>}{message && <p className="adm-ca-success">{message}</p>}
        {tab === "applications" && <Applications applications={applications} status={status} setStatus={setStatus} selected={selected} setSelected={(item) => { setSelected(item); setReview({ reviewNote: item?.reviewNote || "" }); }} />}
        {tab === "ambassadors" && <AmbassadorAccounts ambassadors={ambassadors} onDelete={(account) => setPendingDelete({ account })} />}
        {tab === "coordinators" && <Coordinators form={coordinator} setForm={setCoordinator} submit={addCoordinator} saving={saving} coordinators={coordinators} onDelete={(account) => setPendingDelete({ account })} />}
        {selected && <ApplicationDetail application={selected} review={review} setReview={setReview} saving={saving} close={() => setSelected(null)} submit={reviewApplication} />}
        {pendingDelete && <DeleteDialog
            pending={pendingDelete}
            saving={saving}
            close={() => setPendingDelete(null)}
            confirm={() => confirmDelete(Boolean(pendingDelete.warning))}
        />}
    </div>;
}

/* Deliberately explicit about what is destroyed, because none of it can be undone
   and the counts are the only warning an admin gets. */
function DeleteDialog({ pending, saving, close, confirm }) {
    const { account, warning } = pending;
    const isCoordinator = account.role === "COORDINATOR";
    
    // Add Escape key handler
    useEffect(() => {
        const handleEscape = (e) => {
            if (e.key === 'Escape' && !saving) {
                close();
            }
        };
        document.addEventListener('keydown', handleEscape);
        return () => document.removeEventListener('keydown', handleEscape);
    }, [saving, close]);
    
    return <div className="adm-modal-backdrop" role="presentation" onMouseDown={(e) => e.target === e.currentTarget && !saving && close()}>
        <section className="adm-modal" role="dialog" aria-modal="true" aria-labelledby="adm-delete-title">
            <h2 id="adm-delete-title">Delete {isCoordinator ? "coordinator" : "ambassador"}?</h2>
            <p className="adm-muted">{account.name} (@{account.username})</p>

            {warning
                ? <p className="adm-error">{warning}</p>
                : <ul className="adm-delete-list">
                    {isCoordinator
                        ? <><li>Their portal login stops working immediately.</li><li>Tasks they created are removed only if you confirm.</li></>
                        : <><li>Their portal login stops working immediately.</li><li>Their task assignments and points are removed.</li><li>Their application is cleared, so they can apply again.</li></>}
                    <li>This cannot be undone.</li>
                </ul>}

            <div className="adm-detail-actions">
                <button className="adm-btn adm-btn-bad" disabled={saving} onClick={confirm}>
                    {saving ? "DELETING…" : warning ? "DELETE ANYWAY" : "DELETE"}
                </button>
                <button className="adm-btn" disabled={saving} onClick={close}>CANCEL</button>
            </div>
        </section>
    </div>;
}

function AmbassadorAccounts({ ambassadors, onDelete }) {
    return <div className="adm-table-wrap"><table className="adm-table"><thead><tr><th>Name</th><th>Username</th><th>College</th><th>Points</th><th>Tasks</th><th>Status</th><th /></tr></thead><tbody>
        {ambassadors.length ? ambassadors.map((account) => <tr key={account._id}>
            <td>{account.name}<br /><span className="adm-muted">{account.email || "—"}</span></td>
            <td>@{account.username}</td>
            <td>{account.college || "—"}</td>
            <td>{account.points}</td>
            <td>{account.assignmentCount}</td>
            <td><span className={`adm-badge ${account.active ? "is-ok" : "is-pending"}`}>{account.active ? "ACTIVE" : "SETUP"}</span></td>
            <td><button className="adm-btn adm-btn-bad" onClick={() => onDelete(account)}>DELETE</button></td>
        </tr>) : <tr><td colSpan="7" className="adm-empty">No ambassador accounts yet.</td></tr>}
    </tbody></table></div>;
}

function Applications({ applications, status, setStatus, selected, setSelected }) {
    return <><div className="adm-filters"><label className="adm-field"><span>Status</span><select value={status} onChange={(e) => setStatus(e.target.value)}><option value="">All applications</option><option value="PENDING">Pending</option><option value="APPROVED">Approved</option><option value="REJECTED">Rejected</option></select></label></div><div className="adm-table-wrap"><table className="adm-table"><thead><tr><th>Name</th><th>College</th><th>Roll No</th><th>Availability</th><th>Status</th><th>Applied</th></tr></thead><tbody>{applications.length ? applications.map((app) => <tr key={app._id} tabIndex={0} role="button" className={selected?._id === app._id ? "is-selected" : ""} onClick={() => setSelected(app)} onKeyDown={(e) => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); setSelected(app); } }} aria-label={`Open application for ${app.name}`}><td>{app.name}<br/><span className="adm-muted">{app.email}</span></td><td>{app.college}</td><td>{app.rollNo}</td><td>{app.availability}</td><td><StatusBadge value={app.status} /></td><td>{new Date(app.createdAt).toLocaleDateString()}</td></tr>) : <tr><td colSpan="6" className="adm-empty">No applications match this filter.</td></tr>}</tbody></table></div></>;
}

function StatusBadge({ value }) { return <span className={`adm-badge ${value === "APPROVED" ? "is-ok" : value === "REJECTED" ? "is-bad" : "is-pending"}`}>{value}</span>; }

function ApplicationDetail({ application, review, setReview, saving, close, submit }) {
    return <aside className="adm-detail"><header><h2>{application.name}</h2><button className="adm-detail-close" onClick={close} aria-label="Close details">×</button></header><div className="adm-detail-body"><DetailRow label="Status" value={<StatusBadge value={application.status} />} /><DetailRow label="Email" value={application.email} /><DetailRow label="Phone" value={application.phone} /><DetailRow label="College" value={application.college} /><DetailRow label="Roll No" value={application.rollNo} /><DetailRow label="Availability" value={application.availability} /><DetailRow label="Motivation" value={application.motivation} /><DetailRow label="Experience" value={application.experience || "—"} /><DetailRow label="Social" value={application.socialLink ? <a href={application.socialLink} target="_blank" rel="noreferrer">Open profile</a> : "—"} /><DetailRow label="Applied" value={new Date(application.createdAt).toLocaleString()} />{application.status === "PENDING" ? <><label className="adm-field"><span>Review note</span><textarea maxLength={1000} rows={4} value={review.reviewNote} onChange={(e) => setReview({ ...review, reviewNote: e.target.value })} /></label><div className="adm-detail-actions"><button className="adm-btn adm-btn-ok" disabled={saving} onClick={() => submit("APPROVE")}>APPROVE</button><button className="adm-btn adm-btn-bad" disabled={saving} onClick={() => submit("REJECT")}>REJECT</button></div></> : <><DetailRow label="Review note" value={application.reviewNote || "—"} /><DetailRow label="Reviewed by" value={application.reviewedBy || "—"} /></>}</div></aside>;
}

function Coordinators({ form, setForm, submit, saving, coordinators, onDelete }) {
    return <div className="adm-ca-grid"><form className="adm-ca-card" onSubmit={submit}><h2>Create coordinator</h2><p className="adm-muted adm-ca-note">Coordinators do not apply and have no site account. Send them these credentials and the portal link: <a href="/campus-ambassador" target="_blank" rel="noopener noreferrer">/campus-ambassador</a></p><label className="adm-field"><span>Name</span><input required maxLength={150} value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} /></label><label className="adm-field"><span>Username</span><input required minLength={3} maxLength={40} pattern="[a-z0-9._-]+" value={form.username} onChange={(e) => setForm({ ...form, username: e.target.value.toLowerCase() })} /></label><label className="adm-field"><span>Password</span><input type="password" required minLength={8} maxLength={128} autoComplete="new-password" value={form.password} onChange={(e) => setForm({ ...form, password: e.target.value })} /></label><button className="adm-btn adm-btn-primary" disabled={saving}>CREATE COORDINATOR</button></form><section className="adm-ca-card"><h2>Coordinators</h2><div className="adm-ca-list">{coordinators.length ? coordinators.map((item) => <article key={item._id || item.id}><strong>{item.name}</strong><span>@{item.username}</span><small>{item.active ? "Active" : "Inactive"}</small><button className="adm-btn adm-btn-bad adm-ca-delete" onClick={() => onDelete(item)}>DELETE</button></article>) : <p className="adm-muted">No coordinators yet.</p>}</div></section></div>;
}
