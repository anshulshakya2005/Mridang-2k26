import { useCallback, useEffect, useState } from "react";
import { Award, CheckCircle2, ChevronDown, ClipboardList, FileText, Hand, LogOut, Paperclip, PlusCircle, Send, Trophy, Users, X } from "lucide-react";
import {
    ALLOWED_SUBMISSION_TYPES, claimOpenTask, clearPortalToken, createTask,
    getAmbassadorTasks, hasPortalToken, leaderboard, listAmbassadorProgress,
    listAmbassadors, listCoordinatorOpenTasks, listCoordinatorTasks, listOpenTasks,
    listSubmissions, MAX_SUBMISSION_FILES, portalLogin, portalLogout, portalMe,
    reviewSubmission, submitTask, uploadSubmissionFile,
} from "../lib/campusAmbassadorApi";
import "./campusAmbassador.css";

const fmt = (date) => date ? new Date(date).toLocaleString() : "—";
const emptyTask = { title: "", description: "", points: "", deadline: "", assignmentType: "ALL", selectedAmbassadors: [] };

export default function CampusPortal() {
    const [account, setAccount] = useState(null);
    const [checked, setChecked] = useState(false);
    const [login, setLogin] = useState({ username: "", password: "" });
    const [error, setError] = useState("");
    const [busy, setBusy] = useState(false);

    const checkSession = useCallback(async () => {
        /* Skip the round trip when this tab holds no session of its own. Each tab
           keeps its own portal token, so a new tab starts signed out instead of
           inheriting another tab's account. */
        if (!hasPortalToken()) { setAccount(null); setChecked(true); return; }
        try { setAccount((await portalMe()).data.account); }
        catch (err) {
            /* A dropped connection is not a rejected session. Clearing the token
               here would sign the user out for being briefly offline and force a
               fresh login once the network returned. */
            if (!err.isNetworkError) clearPortalToken();
            setAccount(null);
            if (err.isNetworkError) setError(err.message);
        }
        finally { setChecked(true); }
    }, []);
    useEffect(() => { checkSession(); }, [checkSession]);

    const signIn = async (event) => {
        event.preventDefault(); setBusy(true); setError("");
        /* Cleared before the attempt so a failed login can never leave the
           previous account's dashboard on screen. */
        setAccount(null);
        try { setAccount((await portalLogin(login.username, login.password)).data.account); }
        catch (err) { clearPortalToken(); setAccount(null); setError(err.message); }
        finally { setBusy(false); }
    };
    const signOut = async () => {
        setAccount(null);
        setLogin({ username: "", password: "" });
        /* The catch is required, not decorative: campusAmbassadorApi's request
           throws on a failed response, and portalLogout re-throws after its own
           finally. From a click handler that surfaced as an unhandled rejection.
           Nothing to report - the token is discarded either way, so the tab holds
           no usable session regardless of what the server said. */
        try { await portalLogout(); } catch { /* ignored */ } finally { clearPortalToken(); setAccount(null); }
    };

    if (!checked) return <div className="ca-page ca-portal-page"><div className="ca-loading ca-centered">Checking portal session…</div></div>;
    if (!account) return <div className="ca-page ca-portal-page ca-login-wrap"><form className="ca-login-card ca-form" onSubmit={signIn}>
        {/* Titled for BOTH roles. This screen is the only way a student coordinator
            signs in — they have no site account — so "Ambassador Portal" read as if
            they were in the wrong place. */}
        <div className="ca-login-icon"><Award size={30} /></div><p className="ca-eyebrow">MRIDANG 2K26</p><h1>Campus Portal</h1><p className="ca-muted">Sign in with the portal credentials issued to you as an ambassador or student coordinator.</p>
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
    return <header className="ca-portal-header"><div><span className="ca-badge">{account.role}</span><h1>{account.name}</h1><p>@{account.username}{account.role === "AMBASSADOR" ? ` · ${account.points} points` : ""}</p></div><button className="ca-button ca-button-danger" onClick={onLogout}><LogOut size={17} /> Logout</button></header>;
}

function Tabs({ tabs, active, onChange }) {
    return <div className="ca-tabs" role="tablist">{tabs.map(({ id, label, icon: Icon }) => <button key={id} type="button" role="tab" aria-selected={active === id} aria-controls={`${id}-panel`} className={active === id ? "is-active" : ""} onClick={() => onChange(id)}><Icon size={17} />{label}</button>)}</div>;
}

/* ── Collapsible task card ───────────────────────────────────────
   Long descriptions, deadlines, feedback and submission forms made every list a
   wall of text, so a card now shows only its heading row until opened. Shared by
   the ambassador and coordinator lists so both behave identically.

   Built on <details>/<summary> rather than a useState toggle: the browser handles
   open/close state, keyboard activation (Enter and Space) and the expanded/
   collapsed announcement natively, so the control is accessible without any
   aria-expanded wiring of our own. `title` stays outside the collapsed region so
   the heading is always readable. */
function TaskAccordion({ badge, title, aside, subtitle, children, defaultOpen = false }) {
    return <details className="ca-panel ca-task-card ca-accordion" open={defaultOpen}>
        <summary className="ca-accordion-head">
            <span className="ca-accordion-main">
                {badge}
                <span className="ca-accordion-title">{title}</span>
                {subtitle && <small className="ca-accordion-sub">{subtitle}</small>}
            </span>
            <span className="ca-accordion-aside">
                {aside}
                <ChevronDown className="ca-accordion-chevron" size={18} aria-hidden="true" />
            </span>
        </summary>
        <div className="ca-accordion-body">{children}</div>
    </details>;
}

function AmbassadorDashboard({ refreshAccount }) {
    const [tab, setTab] = useState("tasks");
    const [tasks, setTasks] = useState([]);
    const [openTasks, setOpenTasks] = useState([]);
    const [leaders, setLeaders] = useState([]);
    const [error, setError] = useState("");
    const [message, setMessage] = useState("");
    const load = useCallback(async () => {
        setError("");
        try {
            const [taskRes, openRes, leaderRes] = await Promise.all([getAmbassadorTasks(), listOpenTasks(), leaderboard()]);
            setTasks(taskRes.data.assignments); setOpenTasks(openRes.data.tasks); setLeaders(leaderRes.data.leaderboard);
        } catch (err) { setError(err.message); }
    }, []);
    useEffect(() => { load(); }, [load]);
    const act = async (action) => { setError(""); setMessage(""); try { await action(); await Promise.all([load(), refreshAccount()]); } catch (err) { setError(err.message); } };
    /* Claiming moves the task out of the open pool and into "My tasks", so the
       user is sent there rather than left looking at a list it just left. */
    const claim = async (taskId) => {
        setError(""); setMessage("");
        try {
            await claimOpenTask(taskId);
            setMessage("Task claimed. Find it under My tasks.");
            await Promise.all([load(), refreshAccount()]);
            setTab("tasks");
        } catch (err) { setError(err.message); }
    };
    /* Finished work is kept out of the working list so "My Tasks" only holds
       things that still need action. APPROVED and REJECTED are both terminal —
       nothing can be submitted against either — so they move to Completed.
       Split here rather than server-side: the existing endpoint already returns
       every assignment with its status, so no extra request is needed. */
    const pendingTasks = tasks.filter((assignment) => !["APPROVED", "REJECTED"].includes(assignment.status));
    const finishedTasks = tasks.filter((assignment) => ["APPROVED", "REJECTED"].includes(assignment.status));
    const needsAction = pendingTasks.filter((assignment) => ["ASSIGNED", "ACCEPTED", "REVISION_REQUESTED"].includes(assignment.status)).length;

    return <main className="ca-dashboard"><Tabs active={tab} onChange={setTab} tabs={[{ id: "tasks", label: `My Tasks${needsAction ? ` (${needsAction})` : ""}`, icon: ClipboardList }, { id: "completed", label: `Completed${finishedTasks.length ? ` (${finishedTasks.length})` : ""}`, icon: CheckCircle2 }, { id: "open", label: `Open Tasks${openTasks.length ? ` (${openTasks.length})` : ""}`, icon: Hand }, { id: "leaderboard", label: "Leaderboard", icon: Trophy }]} />
        {error && <p className="ca-notice ca-error">{error}</p>}{message && <p className="ca-notice ca-success">{message}</p>}
        {tab === "tasks" && <div id="tasks-panel" role="tabpanel" aria-labelledby="tasks-tab" className="ca-card-list">{pendingTasks.length ? pendingTasks.map((assignment) => <TaskCard key={assignment._id} assignment={assignment} act={act} />) : <Empty text="Nothing pending. Check Open Tasks for work you can claim." />}</div>}
        {tab === "completed" && <div id="completed-panel" role="tabpanel" aria-labelledby="completed-tab"><CompletedTasks assignments={finishedTasks} /></div>}
        {tab === "open" && <div id="open-panel" role="tabpanel" aria-labelledby="open-tab" className="ca-card-list">{openTasks.length ? openTasks.map((task) => <OpenTaskCard key={task._id} task={task} claim={claim} />) : <Empty text="No open tasks available right now." />}</div>}
        {tab === "leaderboard" && <div id="leaderboard-panel" role="tabpanel" aria-labelledby="leaderboard-tab"><Leaderboard entries={leaders} /></div>}
    </main>;
}

/* Finished work, read-only. Approved tasks are listed before rejected ones and
   the total earned is summarised, since that is what the ambassador is usually
   looking for here. Rejected tasks are kept visible so feedback stays available
   rather than disappearing from the portal entirely. */
function CompletedTasks({ assignments }) {
    const approved = assignments.filter((assignment) => assignment.status === "APPROVED");
    const rejected = assignments.filter((assignment) => assignment.status === "REJECTED");
    const earned = approved.reduce((total, assignment) => total + (assignment.pointsAwarded || 0), 0);

    if (!assignments.length) return <Empty text="No completed tasks yet. Approved work will appear here." />;

    return <section>
        <div className="ca-progress-stats ca-completed-summary">
            <span><b>{approved.length}</b> approved</span>
            {rejected.length > 0 && <span className="is-overdue"><b>{rejected.length}</b> rejected</span>}
            <span><b>{earned}</b> points earned</span>
        </div>
        <div className="ca-card-list">
            {approved.map((assignment) => <CompletedTaskCard key={assignment._id} assignment={assignment} />)}
            {rejected.map((assignment) => <CompletedTaskCard key={assignment._id} assignment={assignment} />)}
        </div>
    </section>;
}

function CompletedTaskCard({ assignment }) {
    const approved = assignment.status === "APPROVED";
    return <TaskAccordion
        badge={<span className={`ca-badge ca-status-${assignment.status.toLowerCase()}`}>{assignment.status}</span>}
        title={assignment.task?.title}
        aside={<strong className="ca-points">{approved ? `+${assignment.pointsAwarded || assignment.task?.points || 0} pts` : "0 pts"}</strong>}
    >
        <p>{assignment.task?.description}</p>
        <div className="ca-meta">
            <span>Submitted: {fmt(assignment.submittedAt)}</span>
            <span>Reviewed: {fmt(assignment.reviewedAt)}</span>
            {assignment.reviewedBy?.name && <span>By {assignment.reviewedBy.name}</span>}
        </div>
        {assignment.reviewFeedback && <p className="ca-feedback"><strong>Feedback:</strong> {assignment.reviewFeedback}</p>}
        <SubmissionFiles files={assignment.submissionFiles} />
        {assignment.submissionUrl && <a className="ca-text-link" href={assignment.submissionUrl} target="_blank" rel="noreferrer">View submission</a>}
    </TaskAccordion>;
}

/* A task in the open pool: not assigned to anyone yet, claimable by any active
   ambassador. Claiming creates the assignment, so it then behaves exactly like a
   task that was pushed to them directly. */
function OpenTaskCard({ task, claim }) {
    const [busy, setBusy] = useState(false);
    const take = async () => { setBusy(true); try { await claim(task._id); } finally { setBusy(false); } };
    return <TaskAccordion
        badge={<span className="ca-badge ca-status-open">OPEN</span>}
        title={task.title}
        aside={<strong className="ca-points">+{task.points} pts</strong>}
    >
        <p>{task.description}</p>
        <div className="ca-meta"><span>Deadline: {fmt(task.deadline)}</span>{task.createdBy?.name && <span>By {task.createdBy.name}</span>}<span>{task.claimCount} already claimed</span></div>
        <button className="ca-button ca-button-primary" disabled={busy} onClick={take}>{busy ? "Claiming…" : <><Hand size={16} /> Claim task</>}</button>
    </TaskAccordion>;
}

function TaskCard({ assignment, act }) {
    const [submission, setSubmission] = useState({ submissionUrl: assignment.submissionUrl || "", submissionNote: assignment.submissionNote || "" });
    /* Files already attached to a previous attempt are kept, so an ambassador
       asked for improvements does not have to re-upload everything. */
    const [files, setFiles] = useState(assignment.submissionFiles || []);
    const [uploading, setUploading] = useState(false);
    const [fileError, setFileError] = useState("");
    /* ASSIGNED is included for tasks created before assignments started landing in
       ACCEPTED. There is no accept step any more, so those must stay submittable
       rather than becoming stuck. */
    const canSubmit = ["ASSIGNED", "ACCEPTED", "REVISION_REQUESTED"].includes(assignment.status);

    const pickFiles = async (event) => {
        const chosen = [...event.target.files];
        /* The input is cleared immediately so picking the same file again still
           fires a change event after a failed attempt. */
        event.target.value = "";
        if (!chosen.length) return;

        setFileError("");
        if (files.length + chosen.length > MAX_SUBMISSION_FILES) {
            setFileError(`You can attach up to ${MAX_SUBMISSION_FILES} files.`);
            return;
        }

        setUploading(true);
        try {
            /* Sequential rather than parallel: each upload needs its own signature,
               and one failure should not leave a half-finished batch. */
            for (const file of chosen) {
                const uploaded = await uploadSubmissionFile(file);
                setFiles((current) => [...current, uploaded]);
            }
        } catch (err) {
            setFileError(err.message);
        } finally {
            setUploading(false);
        }
    };

    const removeFile = (publicId) => setFiles((current) => current.filter((file) => file.publicId !== publicId));
    /* ASSIGNED and ACCEPTED are the same thing to the ambassador now that work is
       assigned outright, so both read as "TO DO" rather than exposing a
       distinction they cannot act on. */
    const statusLabel = ["ASSIGNED", "ACCEPTED"].includes(assignment.status)
        ? "TO DO"
        : assignment.status.replaceAll("_", " ");

    return <TaskAccordion
        badge={<span className={`ca-badge ca-status-${assignment.status.toLowerCase()}`}>{statusLabel}</span>}
        title={assignment.task?.title}
        subtitle={`Due ${fmt(assignment.task?.deadline)}`}
        aside={<strong className="ca-points">+{assignment.task?.points} pts</strong>}
    >
        <p>{assignment.task?.description}</p><div className="ca-meta"><span>Deadline: {fmt(assignment.task?.deadline)}</span>{assignment.task?.createdBy?.name && <span>By {assignment.task.createdBy.name}</span>}</div>
        {assignment.reviewFeedback && <p className="ca-feedback"><strong>Feedback:</strong> {assignment.reviewFeedback}</p>}
        {canSubmit && <form className="ca-form ca-inline-form" onSubmit={(e) => { e.preventDefault(); act(() => submitTask(assignment._id, { ...submission, submissionFiles: files })); }}>
            <label className="ca-field"><span>Submission URL <small className="ca-optional">optional</small></span><input type="url" value={submission.submissionUrl} onChange={(e) => setSubmission({ ...submission, submissionUrl: e.target.value })} placeholder="https://…" /></label>

            <div className="ca-field">
                <span>Attach files <small className="ca-optional">images or PDF, up to 10MB each</small></span>
                <label className="ca-upload">
                    <input type="file" multiple accept={ALLOWED_SUBMISSION_TYPES.join(",")} onChange={pickFiles} disabled={uploading || files.length >= MAX_SUBMISSION_FILES} />
                    <span className="ca-upload-face"><Paperclip size={16} /> {uploading ? "Uploading…" : files.length >= MAX_SUBMISSION_FILES ? "Maximum files attached" : "Choose files"}</span>
                </label>
                {fileError && <small className="ca-upload-error">{fileError}</small>}
                {files.length > 0 && <ul className="ca-file-list">{files.map((file) => <li key={file.publicId}>
                    <FileText size={15} aria-hidden="true" />
                    <span className="ca-file-name">{file.originalName || file.publicId.split("/").pop()}</span>
                    <small>{(file.bytes / 1024 / 1024).toFixed(2)} MB</small>
                    <button type="button" className="ca-file-remove" onClick={() => removeFile(file.publicId)} aria-label={`Remove ${file.originalName || "file"}`}><X size={14} /></button>
                </li>)}</ul>}
            </div>

            <label className="ca-field"><span>Note</span><textarea maxLength={2000} value={submission.submissionNote} onChange={(e) => setSubmission({ ...submission, submissionNote: e.target.value })} placeholder="Describe your work" /></label>
            <button className="ca-button ca-button-primary" disabled={uploading}><Send size={16} /> Submit work</button>
        </form>}
        {!canSubmit && <SubmissionFiles files={assignment.submissionFiles} />}
        {assignment.submissionUrl && !canSubmit && <a className="ca-text-link" href={assignment.submissionUrl} target="_blank" rel="noreferrer">View submission</a>}
    </TaskAccordion>;
}

/* Read-only view of the files attached to a submission. The `url` is a
   short-lived signed link minted per response, because the assets are stored as
   authenticated and cannot be fetched without one. A missing url means signing
   failed, so the entry is shown without a link rather than as a dead one. */
function SubmissionFiles({ files, label = "Attached files" }) {
    if (!files?.length) return null;
    return <div className="ca-attachments">
        <span className="ca-attachments-label">{label}</span>
        <ul className="ca-file-list">{files.map((file) => {
            const name = file.originalName || file.publicId.split("/").pop();
            return <li key={file.publicId}>
                <FileText size={15} aria-hidden="true" />
                {file.url
                    ? <a className="ca-file-name ca-text-link" href={file.url} target="_blank" rel="noreferrer">{name}</a>
                    : <span className="ca-file-name">{name}</span>}
                <small>{(file.bytes / 1024 / 1024).toFixed(2)} MB</small>
            </li>;
        })}</ul>
    </div>;
}

/* The board shows name, college and points only.

   It used to render `@{entry.username}` as well, which printed a literal
   "@undefined" on every row: /leaderboard deliberately does not select `username`
   (see campusAmbassador.controller.js). That omission is a security decision, not
   an oversight — the username is the portal LOGIN identifier and this endpoint is
   readable by every portal user, so returning it would hand out a complete list of
   valid usernames to try against /portal/login. So the fix is to drop the
   fragment here, NOT to start sending the field. */
function Leaderboard({ entries }) {
    return <div className="ca-panel ca-leaderboard"><h2><Trophy size={20} /> Leaderboard</h2>{entries.length ? <ol>{entries.map((entry, index) => <li key={entry._id || entry.id}><span className="ca-rank">#{index + 1}</span><div><strong>{entry.name}</strong>{entry.college ? <small>{entry.college}</small> : null}</div><b>{entry.points} pts</b></li>)}</ol> : <Empty text="No ambassadors on the leaderboard yet." />}</div>;
}

function Empty({ text }) { return <div className="ca-empty">{text}</div>; }

function CoordinatorDashboard() {
    const [tab, setTab] = useState("create");
    const [ambassadors, setAmbassadors] = useState([]);
    const [tasks, setTasks] = useState([]);
    const [openTasks, setOpenTasks] = useState([]);
    const [progress, setProgress] = useState([]);
    const [submissions, setSubmissions] = useState([]);
    const [leaders, setLeaders] = useState([]);
    const [status, setStatus] = useState("");
    const [error, setError] = useState("");
    const [message, setMessage] = useState("");
    const load = useCallback(async () => {
        try {
            const [a, t, o, p, s, l] = await Promise.all([listAmbassadors(), listCoordinatorTasks(), listCoordinatorOpenTasks(), listAmbassadorProgress(), listSubmissions(status), leaderboard()]);
            setAmbassadors(a.data.ambassadors); setTasks(t.data.tasks); setOpenTasks(o.data.tasks); setProgress(p.data.ambassadors); setSubmissions(s.data.assignments); setLeaders(l.data.leaderboard);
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
    const unclaimedCount = openTasks.filter((task) => !task.claimCount).length;
    return <main className="ca-dashboard"><Tabs active={tab} onChange={setTab} tabs={[{ id: "create", label: "Create Task", icon: PlusCircle }, { id: "open", label: `Open Tasks${unclaimedCount ? ` (${unclaimedCount})` : ""}`, icon: Hand }, { id: "ambassadors", label: "Ambassadors", icon: Users }, { id: "submissions", label: "Submissions", icon: ClipboardList }, { id: "leaderboard", label: "Leaderboard", icon: Trophy }]} />
        {error && <p className="ca-notice ca-error">{error}</p>}{message && <p className="ca-notice ca-success">{message}</p>}
        {tab === "create" && <div id="create-panel" role="tabpanel" aria-labelledby="create-tab"><CreateTask ambassadors={ambassadors} tasks={tasks} onCreate={(body) => run(() => createTask(body), "Task created.")} /></div>}
        {tab === "open" && <div id="open-panel" role="tabpanel" aria-labelledby="open-tab"><CoordinatorOpenTasks tasks={openTasks} /></div>}
        {tab === "ambassadors" && <div id="ambassadors-panel" role="tabpanel" aria-labelledby="ambassadors-tab"><AmbassadorProgress entries={progress} /></div>}
        {tab === "submissions" && <div id="submissions-panel" role="tabpanel" aria-labelledby="submissions-tab"><Submissions submissions={submissions} status={status} setStatus={setStatus} review={(id, body) => run(() => reviewSubmission(id, body), "Submission reviewed.")} /></div>}
        {tab === "leaderboard" && <div id="leaderboard-panel" role="tabpanel" aria-labelledby="leaderboard-tab"><Leaderboard entries={leaders} /></div>}
    </main>;
}

/* Who is working on what. One card per ambassador, their in-progress tasks split
   from the ones they have finished, covering only tasks this coordinator created.

   Search is client-side: the payload is one row per assignment for this
   coordinator's own tasks, which stays small enough that a round trip per
   keystroke would cost more than it saves. */
function AmbassadorProgress({ entries }) {
    const [query, setQuery] = useState("");
    const term = query.trim().toLowerCase();
    const visible = term
        ? entries.filter(({ ambassador }) => [ambassador.name, ambassador.username, ambassador.college]
            .some((field) => (field || "").toLowerCase().includes(term)))
        : entries;

    if (!entries.length) return <Empty text="No active ambassadors yet." />;

    return <section>
        <label className="ca-field ca-filter"><span>Find ambassador</span><input value={query} onChange={(e) => setQuery(e.target.value)} placeholder="Name, username or college" /></label>
        <div className="ca-card-list">
            {visible.length ? visible.map((entry) => <AmbassadorProgressCard key={entry.ambassador._id || entry.ambassador.id} entry={entry} />) : <Empty text="No ambassador matches that search." />}
        </div>
    </section>;
}

/* Collapsed to just the ambassador's name, matching the task cards. The counts
   below are only meaningful next to the task lists they summarise, so they live
   inside the expanded body rather than the heading row. */
function AmbassadorProgressCard({ entry }) {
    const { ambassador, active, completed, closed, pointsEarned } = entry;
    const overdueTasks = active.filter((task) => task.overdue);
    const overdue = overdueTasks.length;
    const awaitingReview = active.filter((task) => task.status === "SUBMITTED").length;

    return <TaskAccordion
        title={ambassador.name}
        aside={<strong className="ca-points">{ambassador.points} pts</strong>}
    >
        <p className="ca-muted">@{ambassador.username}{ambassador.college ? ` · ${ambassador.college}` : ""}{ambassador.email ? ` · ${ambassador.email}` : ""}</p>

        <div className="ca-progress-stats">
            <span><b>{active.length}</b> active</span>
            <span><b>{completed.length}</b> completed</span>
            {awaitingReview > 0 && <span className="is-review"><b>{awaitingReview}</b> awaiting review</span>}
            {overdue > 0 && <span className="is-overdue"><b>{overdue}</b> overdue</span>}
            <span><b>{pointsEarned}</b> pts from my tasks</span>
        </div>

        {/* Each group collapses too, so an ambassador with a long history opens to
            a short summary rather than every task at once. Overdue is derived from
            the active set rather than being a status of its own, so a task appears
            both there and under Active — that is deliberate, since overdue is the
            list a coordinator wants to act on. */}
        <ProgressGroup label="Active" tasks={active} empty="Nothing in progress." />
        <ProgressGroup label="Overdue" tasks={overdueTasks} empty="Nothing overdue." tone="overdue" />
        <ProgressGroup label="Completed" tasks={completed} empty="No task approved yet." tone="done" />
        {closed.length > 0 && <ProgressGroup label="Rejected" tasks={closed} empty="None rejected." tone="overdue" />}
    </TaskAccordion>;
}

/* One collapsible group of task rows inside an ambassador card. Shows the label
   and a count until opened. */
function ProgressGroup({ label, tasks, empty, tone = "" }) {
    return <details className={`ca-progress-group${tone ? ` is-${tone}` : ""}`}>
        <summary>
            <span className="ca-progress-group-label">{label}</span>
            <span className="ca-progress-group-count">{tasks.length}</span>
            <ChevronDown className="ca-accordion-chevron" size={16} aria-hidden="true" />
        </summary>
        <div className="ca-progress-group-body">
            {tasks.length
                ? <ul className="ca-progress-list">{tasks.map((task) => <ProgressRow key={task.assignmentId} task={task} />)}</ul>
                : <p className="ca-muted ca-hint">{empty}</p>}
        </div>
    </details>;
}

function ProgressRow({ task }) {
    return <li>
        <span className={`ca-badge ca-status-${task.status.toLowerCase()}`}>{task.status.replaceAll("_", " ")}</span>
        <span className="ca-progress-title">{task.title}</span>
        <small className={task.overdue ? "is-overdue" : ""}>
            {task.status === "APPROVED"
                ? `+${task.pointsAwarded} pts · approved ${fmt(task.reviewedAt)}`
                : `${task.points} pts · due ${fmt(task.deadline)}${task.overdue ? " · overdue" : ""}`}
        </small>
    </li>;
}

/* Open tasks this coordinator created, split by whether anyone has picked them
   up. Unclaimed comes first because that is the actionable half — a task nobody
   has taken may need promoting or reassigning before its deadline. */
function CoordinatorOpenTasks({ tasks }) {
    const unclaimed = tasks.filter((task) => !task.claimCount);
    const claimed = tasks.filter((task) => task.claimCount);
    if (!tasks.length) return <Empty text="No open tasks created yet. Choose “Open pool” when creating a task." />;
    return <section className="ca-card-list">
        <div className="ca-panel"><h2><Hand size={19} /> Waiting to be claimed ({unclaimed.length})</h2>
            <div className="ca-compact-list">{unclaimed.length ? unclaimed.map((task) => <article key={task._id}><strong>{task.title}</strong><span>{task.points} pts · unclaimed</span><small>Deadline {fmt(task.deadline)}</small></article>) : <Empty text="Every open task has been claimed." />}</div>
        </div>
        <div className="ca-panel"><h2>Claimed open tasks ({claimed.length})</h2>
            <div className="ca-compact-list">{claimed.length ? claimed.map((task) => <article key={task._id}><strong>{task.title}</strong><span>{task.claimCount} claimed · {task.points} pts</span><small>{task.claims.map((claim) => `${claim.ambassador?.name || "Unknown"} (${claim.status.replaceAll("_", " ")})`).join(", ")}</small></article>) : <Empty text="No open task has been claimed yet." />}</div>
        </div>
    </section>;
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
    return <div className="ca-coordinator-grid"><form className="ca-panel ca-form" onSubmit={submit}><h2>Create a task</h2><label className="ca-field"><span>Title</span><input required maxLength={200} value={form.title} onChange={(e) => setForm({ ...form, title: e.target.value })} /></label><label className="ca-field"><span>Description</span><textarea required maxLength={3000} value={form.description} onChange={(e) => setForm({ ...form, description: e.target.value })} /></label><div className="ca-grid ca-grid-2"><label className="ca-field"><span>Points</span><input type="number" min="1" max="10000" required value={form.points} onChange={(e) => setForm({ ...form, points: e.target.value })} /></label><label className="ca-field"><span>Deadline</span><input type="datetime-local" required value={form.deadline} onChange={(e) => setForm({ ...form, deadline: e.target.value })} /></label></div><label className="ca-field"><span>Assign to</span><select value={form.assignmentType} onChange={(e) => setForm({ ...form, assignmentType: e.target.value, selectedAmbassadors: [] })}><option value="ALL">All active ambassadors</option><option value="SELECTED">Selected ambassadors</option><option value="OPEN">Open pool — anyone can claim</option></select></label>
        {form.assignmentType === "OPEN" && <p className="ca-muted ca-hint">This task is not assigned to anyone. Every active ambassador sees it under Open Tasks and can claim it.</p>}

        {form.assignmentType === "SELECTED" && <fieldset className="ca-check-list"><legend>Choose active ambassadors</legend>{ambassadors.filter((a) => a.active).map((a) => <label key={a._id}><input type="checkbox" checked={form.selectedAmbassadors.includes(a._id)} onChange={() => toggle(a._id)} /><span>{a.name} <small>@{a.username}</small></span></label>)}</fieldset>}
        <button className="ca-button ca-button-primary" disabled={creating}>{creating ? "Creating…" : <><PlusCircle size={16} /> Create task</>}</button></form><section className="ca-panel"><h2>Created tasks</h2><div className="ca-compact-list">{tasks.length ? tasks.map((task) => <article key={task._id}><strong>{task.title}</strong><span>{task.assignmentCount} assigned · {task.points} pts</span><small>{fmt(task.deadline)}</small></article>) : <Empty text="No tasks created yet." />}</div></section></div>;
}

function Submissions({ submissions, status, setStatus, review }) {
    return <section><label className="ca-field ca-filter"><span>Status</span><select value={status} onChange={(e) => setStatus(e.target.value)}><option value="">All statuses</option>{["ASSIGNED", "ACCEPTED", "SUBMITTED", "REVISION_REQUESTED", "APPROVED", "REJECTED"].map((value) => <option key={value}>{value}</option>)}</select></label><div className="ca-card-list">{submissions.length ? submissions.map((item) => <ReviewCard key={item._id} item={item} review={review} />) : <Empty text="No submissions match this filter." />}</div></section>;
}

function ReviewCard({ item, review }) {
    const [feedback, setFeedback] = useState(item.reviewFeedback || "");
    /* Work waiting on the coordinator opens by default — that is the queue they
       came here to clear. Everything already reviewed stays collapsed. */
    return <TaskAccordion
        badge={<span className={`ca-badge ca-status-${item.status.toLowerCase()}`}>{item.status.replaceAll("_", " ")}</span>}
        title={item.task?.title}
        subtitle={item.ambassador?.name}
        aside={<strong className="ca-points">{item.task?.points} pts</strong>}
        defaultOpen={item.status === "SUBMITTED"}
    >
        <p className="ca-muted">@{item.ambassador?.username} · submitted {fmt(item.submittedAt)}</p>{item.submissionUrl && <a className="ca-text-link" href={item.submissionUrl} target="_blank" rel="noreferrer">Open submitted link</a>}<SubmissionFiles files={item.submissionFiles} label="Submitted files" />{item.submissionNote && <p className="ca-feedback">{item.submissionNote}</p>}
        {item.status === "SUBMITTED" && <div className="ca-review"><label className="ca-field"><span>Feedback</span><textarea maxLength={2000} value={feedback} onChange={(e) => setFeedback(e.target.value)} placeholder="Required for improvements or rejection" /></label><div className="ca-actions"><button className="ca-button ca-button-success" onClick={() => review(item._id, { action: "APPROVE", feedback })}>Approve</button><button className="ca-button" disabled={!feedback.trim()} onClick={() => review(item._id, { action: "REVISION", feedback })}>Request improvements</button><button className="ca-button ca-button-danger" disabled={!feedback.trim()} onClick={() => review(item._id, { action: "REJECT", feedback })}>Reject</button></div></div>}
        {item.reviewFeedback && item.status !== "SUBMITTED" && <p className="ca-feedback"><strong>Review:</strong> {item.reviewFeedback}</p>}
    </TaskAccordion>;
}
