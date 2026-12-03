"use client";

import { useEffect, useMemo, useRef, useState, useSyncExternalStore } from "react";
import Link from "next/link";
import { demoEmployee, initialData, isAcceptingSubmissions, localDay, participants, type Language, type Participant, type Question, type Result, type Session, type WorkspaceData } from "./assessment-data";
import { Icon, initials, translator, type IconName, type Translate } from "./assessment-ui";
import { Employees, QuestionBank, QuestionEditor, ResultReview, Results, SessionDetail, SessionEditor, SessionList } from "./admin";
import { Dashboard } from "./dashboard";
import { EmployeeHome, EmployeeTest } from "./employee";
import { pilotRequest, type PilotAdmin, type PilotAttempt, type PilotState, type PilotStatus } from "./pilot-contract";

const storageKey = "employee-assessments-v1";
const changeEvent = "assessments:change";
const initialSnapshot = JSON.stringify({ data: initialData, language: "en" });
let transientSnapshot: string | undefined;

function subscribe(callback: () => void) {
  window.addEventListener(changeEvent, callback);
  window.addEventListener("storage", callback);
  return () => {
    window.removeEventListener(changeEvent, callback);
    window.removeEventListener("storage", callback);
  };
}

function subscribeToDay(callback: () => void) {
  const timer = window.setInterval(callback, 30_000);
  window.addEventListener("focus", callback);
  return () => {
    window.clearInterval(timer);
    window.removeEventListener("focus", callback);
  };
}

function todaySnapshot() {
  return localDay(new Date());
}

function snapshot() {
  try {
    return transientSnapshot ?? window.localStorage.getItem(storageKey) ?? initialSnapshot;
  } catch {
    return transientSnapshot ?? initialSnapshot;
  }
}

function read(value: string): { data: WorkspaceData; language: Language } {
  try {
    const parsed = JSON.parse(value);
    if (Array.isArray(parsed.data?.questions) && Array.isArray(parsed.data?.sessions) && Array.isArray(parsed.data?.results)) {
      return { data: parsed.data, language: parsed.language === "it" ? "it" : "en" };
    }
  } catch {
    // A corrupt or unavailable local record starts with the demo data.
  }
  return { data: initialData, language: "en" };
}

function write(value: { data: WorkspaceData; language: Language }) {
  const serialized = JSON.stringify(value);
  try {
    window.localStorage.setItem(storageKey, serialized);
    transientSnapshot = undefined;
  } catch {
    transientSnapshot = serialized;
  }
  window.dispatchEvent(new Event(changeEvent));
}

function updateData(change: (data: WorkspaceData) => WorkspaceData) {
  const current = read(snapshot());
  const next = change(current.data);
  if (next === current.data) return false;
  write({ ...current, data: next });
  return true;
}

type Section = "dashboard" | "sessions" | "questions" | "results" | "employees";
type View =
  | { key: Section | "employee" }
  | { key: "question-form" | "session-form"; id?: string }
  | { key: "session-detail"; id: string }
  | { key: "test"; id: string; attempt?: PilotAttempt }
  | { key: "review"; result: Result; back: View };

const navigation: { key: Section; icon: IconName; en: string; it: string }[] = [
  { key: "dashboard", icon: "grid", en: "Overview", it: "Panoramica" },
  { key: "sessions", icon: "calendar", en: "Test sessions", it: "Sessioni di test" },
  { key: "questions", icon: "book", en: "Question bank", it: "Banca domande" },
  { key: "results", icon: "chart", en: "Results archive", it: "Archivio risultati" },
];

const emptyWorkspace: WorkspaceData = { sessions: [], results: [], questions: [] };

export function pilotError(error: unknown, t: Translate) {
  const code = error instanceof Error ? error.message : "";
  switch (code) {
    case "not_configured": return t("Pilot access hasn’t been configured yet.", "L’accesso al progetto pilota non è ancora configurato.");
    case "invalid_link": return t("This sign-in link is invalid or expired. Request a new one.", "Il link non è valido o è scaduto. Richiedine uno nuovo.");
    case "sign_in": return t("Your session expired. Sign in again to continue.", "La sessione è scaduta. Accedi di nuovo per continuare.");
    case "employee_exists": return t("This email is already registered.", "Questa email è già registrata.");
    case "outside_window": return t("The assessment isn’t accepting submissions right now.", "La valutazione non accetta consegne in questo momento.");
    case "already_submitted": return t("This assessment has already been submitted.", "Questa valutazione è già stata consegnata.");
    case "recent_link": return t("A link was just issued. Wait a minute before sending another.", "È appena stato generato un link. Attendi un minuto prima di inviarne un altro.");
    case "mail_failed": case "mail_not_configured":
      return t("We couldn’t send the email. Check the email configuration and try again.", "Impossibile inviare l’email. Verifica la configurazione e riprova.");
    case "invalid": return t("Check the information you entered and try again.", "Controlla i dati inseriti e riprova.");
    case "question_count": return t("New assessments need exactly 100 questions.", "Le nuove valutazioni richiedono esattamente 100 domande.");
    case "six_options": return t("Use questions with exactly six answer choices.", "Usa domande con esattamente sei opzioni di risposta.");
    case "duplicate_choices": return t("Enter six distinct answer choices in each language.", "Inserisci sei opzioni di risposta diverse in ciascuna lingua.");
    default: return t("We couldn’t complete the action. Refresh and try again.", "Impossibile completare l’operazione. Aggiorna e riprova.");
  }
}

export function AssessmentWorkspace({ pilot, onUpdate, onSignOut }: {
  pilot?: PilotState; onUpdate?: (state: PilotState) => void; onSignOut?: () => Promise<void>;
} = {}) {
  const serialized = useSyncExternalStore(subscribe, snapshot, () => initialSnapshot);
  const demoToday = useSyncExternalStore(subscribeToDay, todaySnapshot, () => "2026-12-03");
  const today = pilot?.today ?? demoToday;
  const { data: demoData, language } = useMemo(() => read(serialized), [serialized]);
  const data = pilot ? (pilot.role === "admin" ? pilot.data : emptyWorkspace) : demoData;
  const [role, setRole] = useState<"admin" | "employee">(pilot?.role ?? "admin");
  const [view, setView] = useState<View>({ key: pilot?.role === "employee" ? "employee" : "dashboard" });
  const [menu, setMenu] = useState(false);
  const [notice, setNotice] = useState("");
  const [error, setError] = useState("");
  const mutation = useRef(false);
  const main = useRef<HTMLElement>(null);
  const t = translator(language);

  useEffect(() => { document.documentElement.lang = language; }, [language]);

  function go(next: View) {
    setView(next);
    setMenu(false);
    setNotice("");
    setError("");
    main.current?.focus({ preventScroll: true });
    window.scrollTo(0, 0);
  }

  async function mutate(action: string, fields: object) {
    if (mutation.current) return false;
    mutation.current = true;
    setError("");
    setNotice("");
    try {
      onUpdate?.(await pilotRequest<PilotAdmin>(action, fields));
      return true;
    } catch (error) {
      setError(pilotError(error, t));
      return false;
    } finally {
      mutation.current = false;
    }
  }

  async function saveQuestion(question: Question) {
    if (pilot && !await mutate("save-question", question)) return;
    if (!pilot) updateData((current) => ({
      ...current,
      questions: current.questions.some(({ id }) => id === question.id)
        ? current.questions.map((item) => item.id === question.id ? question : item)
        : [...current.questions, question],
    }));
    go({ key: "questions" });
    setNotice(t("Question saved.", "Domanda salvata."));
  }

  async function saveSession(session: Session) {
    if (pilot && !await mutate("save-session", {
      id: session.id, name: session.name, type: session.type, date: session.date, opens: session.opens, closes: session.closes,
      questionIds: session.questions.map(({ id }) => id), participantIds: session.participants.map(({ id }) => id),
    })) return;
    if (!pilot) updateData((current) => ({
      ...current,
      sessions: current.sessions.some(({ id }) => id === session.id)
        ? current.sessions.map((item) => item.id === session.id ? session : item)
        : [session, ...current.sessions],
    }));
    go({ key: "session-detail", id: session.id });
    setNotice(t("Session draft saved.", "Bozza della sessione salvata."));
  }

  async function setSessionStatus(id: string, status: Session["status"]) {
    if (pilot && !await mutate("change-status", { id, status })) return;
    if (!pilot) updateData((current) => ({
      ...current,
      sessions: current.sessions.map((session) => session.id === id ? { ...session, status } : session),
    }));
    setNotice(status === "open" ? t("Session opened.", "Sessione aperta.") : t("Session closed. Employee results are available.", "Sessione chiusa. I risultati sono disponibili."));
  }

  function submitResult(result: Result) {
    return updateData((current) => {
      const session = current.sessions.find(({ id }) => id === result.sessionId);
      if (!session || !isAcceptingSubmissions(session, localDay(new Date())) || !session.participants.some(({ id }) => id === result.person.id) ||
        current.results.some(({ sessionId, person }) => sessionId === result.sessionId && person.id === result.person.id)) return current;
      return { ...current, results: [result, ...current.results] };
    });
  }

  const showResult = (result: Result, back: View) => go({ key: "review", result, back });
  const selectedId = "id" in view ? view.id : undefined;
  const session = data.sessions.find(({ id }) => id === selectedId);
  const question = data.questions.find(({ id }) => id === selectedId);
  const pilotEmployee = pilot?.role === "employee" ? pilot : undefined;
  const person = pilotEmployee?.person ?? demoEmployee;
  const employeeResults = pilotEmployee?.results ?? data.results.filter((result) => result.person.id === person.id);
  const assignments = pilotEmployee?.sessions ?? data.sessions
    .filter((item) => item.status !== "draft" && item.participants.some(({ id }) => id === person.id))
    .map(({ questions, id, name, type, opens, closes, date, status }) => ({
      id, name, type, opens, closes, date, status, questionCount: questions.length,
      submitted: employeeResults.some(({ sessionId }) => sessionId === id),
    }));
  const nav = pilot?.role === "admin"
    ? [...navigation, { key: "employees" as const, icon: "users" as const, en: "Employees", it: "Collaboratori" }]
    : navigation;
  const activeSection = view.key === "session-form" || view.key === "session-detail" ? "sessions"
    : view.key === "question-form" ? "questions"
    : view.key === "review" ? view.back.key === "session-detail" ? "sessions" : "results"
    : view.key;
  const currentLabel = role === "employee" ? t("My assessments", "Le mie valutazioni")
    : nav.find(({ key }) => key === activeSection)?.[language] ?? t("Overview", "Panoramica");

  async function startTest(id: string) {
    try {
      const attempt = pilotEmployee ? await pilotRequest<PilotAttempt>("start-attempt", { id }) : undefined;
      go({ key: "test", id, attempt });
    } catch (error) {
      setError(pilotError(error, t));
    }
  }

  async function toEmployeeHome() {
    go({ key: "employee" });
    if (!pilotEmployee) return;
    try {
      const next = await pilotRequest<PilotStatus>();
      if (next.role === "signed-out") throw new Error("sign_in");
      onUpdate?.(next);
    } catch (error) {
      setError(pilotError(error, t));
    }
  }

  function saveDemoAttempt(session: Session, selections: number[], person: Participant, started: string) {
    const answers = session.questions.map((question, index) => ({ question, selected: selections[index] }));
    return submitResult({
      sessionId: session.id, person, started, submitted: new Date().toISOString(), answers, total: answers.length,
      score: answers.filter(({ question, selected }) => question.correct === selected).length,
    });
  }

  function screen() {
    switch (view.key) {
      case "dashboard":
        return <Dashboard data={data} language={language} t={t} today={today} onCreate={() => go({ key: "session-form" })}
          onSessions={(item) => go(item ? { key: "session-detail", id: item.id } : { key: "sessions" })}
          onResults={() => go({ key: "results" })} onResult={(result) => showResult(result, { key: "results" })} />;
      case "questions":
        return <QuestionBank questions={data.questions} t={t} onCreate={() => go({ key: "question-form" })}
          onEdit={(item) => go({ key: "question-form", id: item.id })}
          onAddSamples={pilot?.role === "admin" && data.questions.filter(({ id }) => id.startsWith("sample-v1-")).length < 100 ? async () => {
            if (await mutate("add-sample-questions", {})) setNotice(t("Sample questions added to the bank.", "Domande di esempio aggiunte alla banca."));
          } : undefined} />;
      case "question-form":
        return <QuestionEditor key={selectedId} question={question} t={t} onBack={() => go({ key: "questions" })} onSave={saveQuestion}
          onDelete={async (id) => {
            if (pilot && !await mutate("delete-question", { id })) return;
            if (!pilot) updateData((current) => ({ ...current, questions: current.questions.filter((item) => item.id !== id) }));
            go({ key: "questions" });
            setNotice(t("Question removed from the bank.", "Domanda rimossa dalla banca."));
          }} />;
      case "sessions":
        return <SessionList sessions={data.sessions} results={data.results} language={language} t={t}
          onCreate={() => go({ key: "session-form" })} onOpen={(item) => go({ key: "session-detail", id: item.id })} />;
      case "session-form":
        return <SessionEditor key={selectedId} session={session?.status === "draft" ? session : undefined} questions={data.questions} t={t}
          participants={pilot?.role === "admin" ? pilot.employees : participants}
          today={today} onBack={() => go(session ? { key: "session-detail", id: session.id } : { key: "sessions" })} onSave={saveSession} />;
      case "session-detail":
        return session && <SessionDetail key={session.id} session={session} results={data.results.filter(({ sessionId }) => sessionId === session.id)}
          language={language} t={t} onBack={() => go({ key: "sessions" })} onEdit={() => go({ key: "session-form", id: session.id })}
          onStatus={(status) => setSessionStatus(session.id, status)} onResult={(result) => showResult(result, view)}
          onInvite={pilot ? async (employeeId) => {
            if (await mutate("invite", { id: session.id, employeeId })) setNotice(t("Invitation issued.", "Invito inviato."));
          } : undefined} />;
      case "employees":
        return pilot?.role === "admin" && <Employees employees={pilot.employees} t={t} onAdd={async (fields) => {
          const saved = await mutate("add-employee", fields);
          if (saved) setNotice(t("Employee added.", "Collaboratore aggiunto."));
          return saved;
        }} />;
      case "results":
        return <Results data={data} language={language} t={t} onResult={(result) => showResult(result, view)} />;
      case "review": {
        const reviewSessions = pilotEmployee ? assignments : data.sessions;
        const assessment = reviewSessions.find(({ id }) => id === view.result.sessionId);
        const history = (pilotEmployee ? employeeResults : data.results).filter(({ person, sessionId }) => person.id === view.result.person.id &&
          (role === "admin" || reviewSessions.some(({ id, status }) => id === sessionId && status === "closed")))
          .sort((a, b) => b.submitted.localeCompare(a.submitted));
        return <ResultReview key={view.result.sessionId} result={view.result} session={assessment} history={history} sessions={reviewSessions}
          language={language} t={t} onBack={() => go(view.back)} onResult={(result) => showResult(result, view.back)} />;
      }
      case "employee":
        return <EmployeeHome sessions={assignments} results={employeeResults} person={person} language={language} t={t} today={today} onStart={startTest}
          onResult={(result) => showResult(result, view)} />;
      case "test": {
        const assigned = assignments.find(({ id }) => id === view.id);
        if (pilotEmployee && assigned && view.attempt) {
          return <EmployeeTest key={assigned.id} name={assigned.name} questions={view.attempt.questions} pilotPerson={person} t={t}
            onBack={toEmployeeHome} onSubmit={async (selections) => {
              try {
                await pilotRequest("submit-attempt", { id: assigned.id, selections });
                return true;
              } catch (error) {
                if (error instanceof Error && error.message === "outside_window") return false;
                throw error;
              }
            }} />;
        }
        return session && <EmployeeTest key={session.id} name={session.name} questions={session.questions} t={t} onBack={toEmployeeHome}
          onSubmit={(selections, profile, started) => saveDemoAttempt(session, selections, profile, started)} />;
      }
    }
  }

  return (
    <div className="workspace">
      <a href="#main" className="skip-link">{t("Skip to content", "Vai al contenuto")}</a>
      <aside className={`sidebar${menu ? " is-open" : ""}`} id="workspace-nav">
        <button className="brand" onClick={() => go({ key: role === "admin" ? "dashboard" : "employee" })}>
          <span className="brand-mark"><Icon name="mark" size={23} /></span>
          <span><strong>{t("Assessments", "Valutazioni")}</strong><small>{t("Employee development", "Sviluppo professionale")}</small></span>
        </button>
        <nav aria-label={t("Workspace", "Area di lavoro")}>
          {role === "admin" ? nav.map((item) =>
            <button className="nav-item" key={item.key} aria-current={activeSection === item.key ? "page" : undefined} onClick={() => go({ key: item.key })}>
              <Icon name={item.icon} size={19} /><span>{item[language]}</span>
            </button>,
          ) : <button className="nav-item" aria-current="page" onClick={() => go({ key: "employee" })}><Icon name="clipboard" size={19} />{currentLabel}</button>}
        </nav>
        <div className="sidebar-bottom">
          {pilot ? <button className="role-switch" onClick={async () => {
            try { await onSignOut?.(); } catch (error) { setError(pilotError(error, t)); }
          }}><Icon name="lock" size={19} />{t("Sign out", "Esci")}</button> : <>
          <Link href="/pilot" className="role-switch"><Icon name="lock" size={19} /><span>{t("Pilot sign-in", "Accesso al pilota")}</span></Link>
          <button className="role-switch" onClick={() => {
            const next = role === "admin" ? "employee" : "admin";
            setRole(next);
            go({ key: next === "employee" ? "employee" : "dashboard" });
          }}>
            <Icon name={role === "admin" ? "users" : "grid"} size={19} />
            <span>{role === "admin" ? t("Employee preview", "Anteprima collaboratore") : t("Back to admin", "Torna all’amministrazione")}</span>
            <Icon name="arrow" size={16} />
          </button></>}
        </div>
      </aside>
      <div className="main-shell">
        <header className="topbar">
          <div className="breadcrumbs">
            <button className="icon-button mobile-menu" aria-label={menu ? t("Close navigation", "Chiudi navigazione") : t("Open navigation", "Apri navigazione")}
              aria-expanded={menu} aria-controls="workspace-nav" onClick={() => setMenu(!menu)}><Icon name={menu ? "close" : "menu"} size={21} /></button>
            <span>{role === "admin" ? t("Administration", "Amministrazione") : pilot ? t("Employee portal", "Area collaboratori") : t("Employee preview", "Anteprima collaboratore")}</span>
            <Icon name="chevron" size={14} /><strong>{currentLabel}</strong>
          </div>
          <div className="top-actions">
            {!pilot && <span className="demo-note"><span />{t("Demo data", "Dati demo")}</span>}
            <label className="language"><Icon name="globe" size={18} /><span className="sr-only">{t("Language", "Lingua")}</span>
              <select value={language} onChange={(event) => {
                const current = read(snapshot());
                write({ ...current, language: event.target.value as Language });
                setNotice("");
              }}><option value="en">EN</option><option value="it">IT</option></select>
            </label>
            <div className="top-avatar" aria-label={role === "admin" ? t("Administrator", "Amministratore") : person.name}>{role === "admin" ? "AD" : initials(person.name)}</div>
          </div>
        </header>
        <main id="main" className="main-content" ref={main} tabIndex={-1}>
          {notice && <p className="notice" role="status"><Icon name="check" size={17} />{notice}</p>}
          {error && <p className="error status-message" role="alert">{error}</p>}
          {screen()}
        </main>
      </div>
    </div>
  );
}
