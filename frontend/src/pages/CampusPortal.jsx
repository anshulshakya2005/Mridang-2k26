import { useCallback, useEffect, useState } from "react";
import { Award, ClipboardList, LogOut, PlusCircle, Send, Trophy } from "lucide-react";
import {
    acceptTask, createTask, getAmbassadorTasks, leaderboard, listAmbassadors,
    listCoordinatorTasks, listSubmissions, portalLogin, portalLogout, portalMe,
    reviewSubmission, submitTask,
} from "../lib/campusAmbassadorApi";
import "./campusAmbassador.css";

const fmt = (date) => date ? new Date(date).toLocaleString() : "—";
const emptyTask = { title: "", description: "", points: "", deadline: "", assignmentType: "ALL", group: "", selectedAmbassadors: [] };

export default function CampusPortal() {
    const [account, setAccount] = useState(null);
    const [checked, setChecked] = useState(false);
    const [login, setLogin] = useState({ username: "", password: "" });
    const [error, setError] = useState("");
    const [busy, setBusy] = useState(false);

    const checkSession = useCallback(async () => {
        try { setAccount((await portalMe()).data.account); }
        catch { setAccount(null); }
        finally { setChecked(true); }
    }, []);
    useEffect(() => { checkSession(); }, [checkSession]);

    const signIn = async (event) => {
        event.preventDefault(); setBusy(true); setError("");
        try { setAccount((await portalLogin(login.username, login.password)).data.account); }
        catch (err) { setError(err.message); }
        finally { setBusy(false); }
    };
    const signOut = async () => { try { await portalLogout(); } finally { setAccount(null); } };

    if (!checked) return <div className="ca-page ca-portal-page"><div className="ca-loading ca-centered">Checking portal session…</div></div>;
    if (!account) return <div className="ca-page ca-portal-page ca-login-wrap"><form className="ca-login-card ca-form" onSubmit={signIn}>
        <div className="ca-login-icon"><Award size={30} /></div><p className="ca-eyebrow">MRIDANG 2K26</p><h1>Ambassador Portal</h1><p className="ca-muted">Sign in with your portal credentials.</p>
        {error && <p className="ca-notice ca-error" role="alert">{error}</p>}
        <label className="ca-field"><span>Username</span><input autoComplete="username" maxLength={40} required value={login.username} onChange={(e) => setLogin({ ...login, username: e.target.value })} /></label>
        <label className="ca-field"><span>Password</span><input type="password" autoComplete="current-password" maxLength={128} required value={login.password} onChange={(e) => setLogin({ ...login, password: e.target.value })} /></label>
        <button className="ca-button ca-button-primary" disabled={busy}>{busy ? "Signing in…" : "Sign in"}</button>
    </form></div>;

    return <div className="ca-page ca-portal-page"><PortalHeader account={account} onLogout={signOut} />
        {account.role === "AMBASSADOR" ? <AmbassadorDashboard account={account} refreshAccount={checkSession} /> : <CoordinatorDashboard />}
    </div>;
}

function PortalHeader({ account, onLogout }) {
    return <header className="ca-portal-header"><div><span className="ca-badge">{account.role}</span><h1>{account.name}</h1><p>@{account.username} · {account.group || "No group"}{account.role === "AMBASSADOR" ? ` · ${account.points} points` : ""}</p></div><button className="ca-button ca-button-danger" onClick={onLogout}><LogOut size={17} /> Logout</button></header>;
}

function Tabs({ tabs, active, onChange }) {
    return <div className="ca-tabs" role="tablist">{tabs.map(({ id, label, icon: Icon }) => <button key={id} role="tab" aria-selected={active === id} className={active === id ? "is-active" : ""} onClick={() => onChange(id)}><Icon size={17} />{label}</button>)}</div>;
}

function AmbassadorDashboard({ refreshAccount }) {
    const [tab, setTab] = useState("tasks");
    const [tasks, setTasks] = useState([]);
    const [leaders, setLeaders] = useState([]);
    const [error, setError] = useState("");
    const load = useCallback(async () => {
        setError("");
        try {
            const [taskRes, leaderRes] = await Promise.all([getAmbassadorTasks(), leaderboard()]);
            setTasks(taskRes.data.assignments); setLeaders(leaderRes.data.leaderboard);
        } catch (err) { setError(err.message); }
    }, []);
    useEffect(() => { load(); }, [load]);
    const act = async (action) => { setError(""); try { await action(); await Promise.all([load(), refreshAccount()]); } catch (err) { setError(err.message); } };
    return <main className="ca-dashboard"><Tabs active={tab} onChange={setTab} tabs={[{ id: "tasks", label: "Tasks", icon: ClipboardList }, { id: "leaderboard", label: "Leaderboard", icon: Trophy }]} />
        {error && <p className="ca-notice ca-error">{error}</p>}
        {tab === "tasks" ? <div className="ca-card-list">{tasks.length ? tasks.map((assignment) => <TaskCard key={assignment._id} assignment={assignment} act={act} />) : <Empty text="No tasks assigned yet." />}</div> : <Leaderboard entries={leaders} />}
    </main>;
}

function TaskCard({ assignment, act }) {
    const [submission, setSubmission] = useState({ submissionUrl: assignment.submissionUrl || "", submissionNote: assignment.submissionNote || "" });
    const canSubmit = ["ACCEPTED", "REVISION_REQUESTED"].includes(assignment.status);
    return <article className="ca-panel ca-task-card"><div className="ca-card-head"><div><span className={`ca-badge ca-status-${assignment.status.toLowerCase()}`}>{assignment.status.replaceAll("_", " ")}</span><h2>{assignment.task?.title}</h2></div><strong className="ca-points">+{assignment.task?.points} pts</strong></div>
        <p>{assignment.task?.description}</p><div className="ca-meta"><span>Deadline: {fmt(assignment.task?.deadline)}</span>{assignment.task?.createdBy?.name && <span>By {assignment.task.createdBy.name}</span>}</div>
        {assignment.reviewFeedback && <p className="ca-feedback"><strong>Feedback:</strong> {assignment.reviewFeedback}</p>}
        {assignment.status === "ASSIGNED" && <button className="ca-button ca-button-primary" onClick={() => act(() => acceptTask(assignment._id))}>Accept task</button>}
        {canSubmit && <form className="ca-form ca-inline-form" onSubmit={(e) => { e.preventDefault(); act(() => submitTask(assignment._id, submission)); }}><label className="ca-field"><span>Submission URL</span><input type="url" value={submission.submissionUrl} onChange={(e) => setSubmission({ ...submission, submissionUrl: e.target.value })} placeholder="https://…" /></label><label className="ca-field"><span>Note</span><textarea maxLength={2000} value={submission.submissionNote} onChange={(e) => setSubmission({ ...submission, submissionNote: e.target.value })} placeholder="Describe your work" /></label><button className="ca-button ca-button-primary"><Send size={16} /> Submit work</button></form>}
        {assignment.submissionUrl && !canSubmit && <a className="ca-text-link" href={assignment.submissionUrl} target="_blank" rel="noreferrer">View submission</a>}
    </article>;
}

function Leaderboard({ entries }) {
    return <div className="ca-panel ca-leaderboard"><h2><Trophy size={20} /> Leaderboard</h2>{entries.length ? <ol>{entries.map((entry, index) => <li key={entry._id || entry.id}><span className="ca-rank">#{index + 1}</span><div><strong>{entry.name}</strong><small>@{entry.username} · {entry.group || entry.college}</small></div><b>{entry.points} pts</b></li>)}</ol> : <Empty text="No ambassadors on the leaderboard yet." />}</div>;
}

function Empty({ text }) { return <div className="ca-empty">{text}</div>; }

function CoordinatorDashboard() {
    const [tab, setTab] = useState("create");
    const [ambassadors, setAmbassadors] = useState([]);
    const [tasks, setTasks] = useState([]);
    const [submissions, setSubmissions] = useState([]);
    const [leaders, setLeaders] = useState([]);
    const [status, setStatus] = useState("");
    const [error, setError] = useState("");
    const [message, setMessage] = useState("");
    const load = useCallback(async () => {
        try {
            const [a, t, s, l] = await Promise.all([listAmbassadors(), listCoordinatorTasks(), listSubmissions(status), leaderboard()]);
            setAmbassadors(a.data.ambassadors); setTasks(t.data.tasks); setSubmissions(s.data.assignments); setLeaders(l.data.leaderboard);
        } catch (err) { setError(err.message); }
    }, [status]);
    useEffect(() => { load(); }, [load]);
    const run = async (action, success) => {
        setError(""); setMessage("");
        try {
            await action();
            setMessage(success);
            await load();
            return true;
        } catch (err) {
            setError(err.message);
            return false;
        }
    };
    return <main className="ca-dashboard"><Tabs active={tab} onChange={setTab} tabs={[{ id: "create", label: "Create Task", icon: PlusCircle }, { id: "submissions", label: "Submissions", icon: ClipboardList }, { id: "leaderboard", label: "Leaderboard", icon: Trophy }]} />
        {error && <p className="ca-notice ca-error">{error}</p>}{message && <p className="ca-notice ca-success">{message}</p>}
        {tab === "create" && <CreateTask ambassadors={ambassadors} tasks={tasks} onCreate={(body) => run(() => createTask(body), "Task created and assigned.")} />}
        {tab === "submissions" && <Submissions submissions={submissions} status={status} setStatus={setStatus} review={(id, body) => run(() => reviewSubmission(id, body), "Submission reviewed.")} />}
        {tab === "leaderboard" && <Leaderboard entries={leaders} />}
    </main>;
}

function CreateTask({ ambassadors, tasks, onCreate }) {
    const [form, setForm] = useState(emptyTask);
    const [creating, setCreating] = useState(false);
    const submit = async (e) => {
        e.preventDefault();
        setCreating(true);
        try {
            const created = await onCreate({ ...form, points: Number(form.points), deadline: new Date(form.deadline).toISOString() });
            if (created) setForm(emptyTask);
        } finally {
            setCreating(false);
        }
    };
    const toggle = (id) => setForm({ ...form, selectedAmbassadors: form.selectedAmbassadors.includes(id) ? form.selectedAmbassadors.filter((item) => item !== id) : [...form.selectedAmbassadors, id] });
    return <div className="ca-coordinator-grid"><form className="ca-panel ca-form" onSubmit={submit}><h2>Create a task</h2><label className="ca-field"><span>Title</span><input required maxLength={200} value={form.title} onChange={(e) => setForm({ ...form, title: e.target.value })} /></label><label className="ca-field"><span>Description</span><textarea required maxLength={3000} value={form.description} onChange={(e) => setForm({ ...form, description: e.target.value })} /></label><div className="ca-grid ca-grid-2"><label className="ca-field"><span>Points</span><input type="number" min="1" max="10000" required value={form.points} onChange={(e) => setForm({ ...form, points: e.target.value })} /></label><label className="ca-field"><span>Deadline</span><input type="datetime-local" required value={form.deadline} onChange={(e) => setForm({ ...form, deadline: e.target.value })} /></label></div><label className="ca-field"><span>Assign to</span><select value={form.assignmentType} onChange={(e) => setForm({ ...form, assignmentType: e.target.value, selectedAmbassadors: [] })}><option value="ALL">All active ambassadors</option><option value="GROUP">A group</option><option value="SELECTED">Selected ambassadors</option></select></label>
        {form.assignmentType === "GROUP" && <label className="ca-field"><span>Group</span><input required maxLength={100} value={form.group} onChange={(e) => setForm({ ...form, group: e.target.value })} /></label>}
        {form.assignmentType === "SELECTED" && <fieldset className="ca-check-list"><legend>Choose active ambassadors</legend>{ambassadors.filter((a) => a.active).map((a) => <label key={a._id}><input type="checkbox" checked={form.selectedAmbassadors.includes(a._id)} onChange={() => toggle(a._id)} /><span>{a.name} <small>({a.group})</small></span></label>)}</fieldset>}
        <button className="ca-button ca-button-primary" disabled={creating}>{creating ? "Creating…" : <><PlusCircle size={16} /> Create task</>}</button></form><section className="ca-panel"><h2>Created tasks</h2><div className="ca-compact-list">{tasks.length ? tasks.map((task) => <article key={task._id}><strong>{task.title}</strong><span>{task.assignmentCount} assigned · {task.points} pts</span><small>{fmt(task.deadline)}</small></article>) : <Empty text="No tasks created yet." />}</div></section></div>;
}

function Submissions({ submissions, status, setStatus, review }) {
    return <section><label className="ca-field ca-filter"><span>Status</span><select value={status} onChange={(e) => setStatus(e.target.value)}><option value="">All statuses</option>{["ASSIGNED", "ACCEPTED", "SUBMITTED", "REVISION_REQUESTED", "APPROVED", "REJECTED"].map((value) => <option key={value}>{value}</option>)}</select></label><div className="ca-card-list">{submissions.length ? submissions.map((item) => <ReviewCard key={item._id} item={item} review={review} />) : <Empty text="No submissions match this filter." />}</div></section>;
}

function ReviewCard({ item, review }) {
    const [feedback, setFeedback] = useState(item.reviewFeedback || "");
    return <article className="ca-panel ca-task-card"><div className="ca-card-head"><div><span className={`ca-badge ca-status-${item.status.toLowerCase()}`}>{item.status.replaceAll("_", " ")}</span><h2>{item.task?.title}</h2></div><strong>{item.ambassador?.name}</strong></div><p className="ca-muted">@{item.ambassador?.username} · {item.ambassador?.group} · submitted {fmt(item.submittedAt)}</p>{item.submissionUrl && <a className="ca-text-link" href={item.submissionUrl} target="_blank" rel="noreferrer">Open submitted link</a>}{item.submissionNote && <p className="ca-feedback">{item.submissionNote}</p>}
        {item.status === "SUBMITTED" && <div className="ca-review"><label className="ca-field"><span>Feedback</span><textarea maxLength={2000} value={feedback} onChange={(e) => setFeedback(e.target.value)} placeholder="Required for improvements or rejection" /></label><div className="ca-actions"><button className="ca-button ca-button-success" onClick={() => review(item._id, { action: "APPROVE", feedback })}>Approve</button><button className="ca-button" disabled={!feedback.trim()} onClick={() => review(item._id, { action: "REVISION", feedback })}>Request improvements</button><button className="ca-button ca-button-danger" disabled={!feedback.trim()} onClick={() => review(item._id, { action: "REJECT", feedback })}>Reject</button></div></div>}
        {item.reviewFeedback && item.status !== "SUBMITTED" && <p className="ca-feedback"><strong>Review:</strong> {item.reviewFeedback}</p>}
    </article>;
}
