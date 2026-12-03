import { useState, type FormEvent, type ReactNode } from "react";
import { ANSWER_CHOICE_COUNT, ASSESSMENT_QUESTION_COUNT, categories, distinctAnswerChoices, subjectPerformance, teams, type Category, type Language, type LocalText, type Participant, type Question, type Result, type Session, type WorkspaceData } from "./assessment-data";
import type { EmployeeRecord } from "./pilot-contract";
import { Back, dateLabel, dateTimeLabel, Empty, Heading, Icon, local, percentage, StatusLabel, type Translate } from "./assessment-ui";
import { ResultTable } from "./dashboard";

export function QuestionBank({ questions, t, onEdit, onCreate, onAddSamples }: {
  questions: Question[]; t: Translate; onEdit: (question: Question) => void; onCreate: () => void; onAddSamples?: () => Promise<void>;
}) {
  const [search, setSearch] = useState("");
  const [category, setCategory] = useState("");
  const [addingSamples, setAddingSamples] = useState(false);
  const filtered = questions.filter((question) =>
    (!category || category === question.category) &&
    question.text.some((text) => text.toLocaleLowerCase().includes(search.toLocaleLowerCase().trim())),
  );
  return <>
    <Heading title={t("Question bank", "Banca domande")} description={t("Maintain the questions you can use in future assessments.", "Gestisci le domande da usare nelle prossime valutazioni.")}
      action={<button className="button primary" onClick={onCreate}><Icon name="plus" size={18} />{t("Add question", "Aggiungi domanda")}</button>} />
    {onAddSamples && <section className="panel sample-bank">
      <div><h2>{t("Sample questions", "Domande di esempio")}</h2><p>{t(
        "Add 20 practice questions per subject to try a full assessment. Use HR-approved questions for employee evaluations.",
        "Aggiungi 20 domande di prova per materia per simulare una valutazione completa. Per i collaboratori usa domande approvate da HR.",
      )}</p></div>
      <button className="button secondary" disabled={addingSamples} onClick={async () => {
        setAddingSamples(true);
        try {
          await onAddSamples();
        } finally {
          setAddingSamples(false);
        }
      }}>{t("Add sample questions", "Aggiungi domande di esempio")}</button>
    </section>}
    <section className="panel list-panel">
      <div className="filter-bar">
        <label className="search-field"><Icon name="search" size={18} /><input aria-label={t("Search questions", "Cerca domande")} placeholder={t("Search questions…", "Cerca domande…")} value={search} onChange={(event) => setSearch(event.target.value)} /></label>
        <label className="filter-select"><span className="sr-only">{t("Subject", "Materia")}</span><select value={category} onChange={(event) => setCategory(event.target.value)}>
          <option value="">{t("All subjects", "Tutte le materie")}</option>
          {Object.entries(categories).map(([key, label]) => <option key={key} value={key}>{local(label, t)}</option>)}
        </select></label>
      </div>
      {filtered.length ? <ul className="record-list">{filtered.map((question) => <li key={question.id}>
        <span className="square-icon"><Icon name="book" size={18} /></span>
        <div className="record-main"><strong>{local(question.text, t)}</strong><span>{local(categories[question.category], t)} · {question.options.length} {t("choices", "opzioni")}
          {question.id.startsWith("sample-v1-") && ` · ${t("Sample", "Esempio")}`}
          {question.options.length !== ANSWER_CHOICE_COUNT && ` · ${t("Needs six choices", "Servono sei opzioni")}`}
        </span></div>
        <button className="button secondary compact" onClick={() => onEdit(question)}><Icon name="edit" size={16} />{t("Edit", "Modifica")}</button>
      </li>)}</ul> : <Empty>{t("No questions found. Change the filters or add a question.", "Nessuna domanda trovata. Cambia i filtri o aggiungi una domanda.")}</Empty>}
    </section>
  </>;
}

function LocalFields({ name, label, value, t }: { name: string; label: string; value?: LocalText; t: Translate }) {
  return <div className="fields-grid">
    <label>{label} · {t("English", "Inglese")}<input name={`${name}-en`} required maxLength={240} defaultValue={value?.[0]} /></label>
    <label>{label} · {t("Italian", "Italiano")}<input name={`${name}-it`} required maxLength={240} defaultValue={value?.[1]} /></label>
  </div>;
}

function readLocal(data: FormData, key: string): LocalText {
  return [String(data.get(`${key}-en`) ?? "").trim(), String(data.get(`${key}-it`) ?? "").trim()];
}

export function QuestionEditor({ question, t, onBack, onSave, onDelete }: {
  question?: Question; t: Translate; onBack: () => void; onSave: (question: Question) => void; onDelete: (id: string) => void;
}) {
  const [error, setError] = useState("");
  const [removing, setRemoving] = useState(false);
  function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const fields = new FormData(event.currentTarget);
    const text = readLocal(fields, "question");
    const options = Array.from({ length: ANSWER_CHOICE_COUNT }, (_, index) => readLocal(fields, `option-${index}`));
    if ([text, ...options].some((pair) => pair.some((value) => !value))) {
      setError(t("Enter each question and answer in both languages.", "Inserisci la domanda e le risposte in entrambe le lingue."));
      return;
    }
    if (!distinctAnswerChoices(options)) {
      setError(t("Enter six distinct answer choices in each language.", "Inserisci sei opzioni di risposta diverse in ciascuna lingua."));
      return;
    }
    onSave({ id: question?.id ?? crypto.randomUUID(), category: fields.get("category") as Category, text, options, correct: Number(fields.get("correct")) });
  }
  return <>
    <Back onClick={onBack}>{t("Question bank", "Banca domande")}</Back>
    <Heading title={question ? t("Edit question", "Modifica domanda") : t("Add question", "Aggiungi domanda")}
      description={t("Enter six answer choices in both languages and mark the one correct answer.", "Inserisci sei opzioni in entrambe le lingue e indica l’unica risposta corretta.")} />
    <form className="panel editor" onSubmit={submit}>
      <label>{t("Subject", "Materia")}<select name="category" defaultValue={question?.category}>
        {Object.entries(categories).map(([key, label]) => <option value={key} key={key}>{local(label, t)}</option>)}
      </select></label>
      <LocalFields name="question" label={t("Question", "Domanda")} value={question?.text} t={t} />
      <fieldset className="option-fields">
        <legend>{t("Answer options", "Opzioni di risposta")}</legend>
        {Array.from({ length: ANSWER_CHOICE_COUNT }, (_, index) => <LocalFields key={index} name={`option-${index}`} label={`${t("Option", "Opzione")} ${index + 1}`} value={question?.options[index]} t={t} />)}
      </fieldset>
      <label>{t("Correct answer", "Risposta corretta")}<select name="correct" defaultValue={question?.correct ?? 0}>
        {Array.from({ length: ANSWER_CHOICE_COUNT }, (_, index) => <option key={index} value={index}>{t("Option", "Opzione")} {index + 1}</option>)}
      </select></label>
      {error && <p className="error" role="alert">{error}</p>}
      {removing && <p className="error" role="alert">{t("Remove this question from the bank? Existing sessions keep their copies.", "Rimuovere questa domanda dalla banca? Le sessioni esistenti conservano la loro copia.")}</p>}
      <div className="form-actions">
        {question && <button className="button danger" type="button" onClick={() => removing ? onDelete(question.id) : setRemoving(true)}>{removing ? t("Confirm removal", "Conferma rimozione") : t("Remove question", "Rimuovi domanda")}</button>}
        <button className="button secondary" type="button" onClick={onBack}>{t("Cancel", "Annulla")}</button>
        <button className="button primary" type="submit">{t("Save question", "Salva domanda")}</button>
      </div>
    </form>
  </>;
}

export function SessionList({ sessions, results, language, t, onOpen, onCreate }: {
  sessions: Session[]; results: Result[]; language: Language; t: Translate; onOpen: (session: Session) => void; onCreate: () => void;
}) {
  const [filter, setFilter] = useState("");
  const filtered = sessions.filter(({ status }) => !filter || status === filter);
  return <>
    <Heading title={t("Test sessions", "Sessioni di test")} description={t("Plan assessments and review current and past sessions.", "Pianifica le valutazioni e consulta le sessioni attuali e passate.")}
      action={<button className="button primary" onClick={onCreate}><Icon name="plus" size={18} />{t("Create session", "Crea sessione")}</button>} />
    <section className="panel list-panel">
      <div className="filter-bar"><label className="filter-select"><span className="sr-only">{t("Filter by status", "Filtra per stato")}</span><select value={filter} onChange={(event) => setFilter(event.target.value)}>
        <option value="">{t("All statuses", "Tutti gli stati")}</option><option value="open">{t("Open", "Aperte")}</option><option value="closed">{t("Closed", "Chiuse")}</option><option value="draft">{t("Draft", "Bozze")}</option>
      </select></label></div>
      {filtered.length ? <ul className="record-list">{filtered.map((session) => <li key={session.id}>
        <span className="square-icon"><Icon name="calendar" size={18} /></span>
        <div className="record-main"><strong>{local(session.name, t)}</strong><span>{dateLabel(session.date, language)} · {results.filter(({ sessionId }) => sessionId === session.id).length}/{session.participants.length} {t("submitted", "consegnati")}</span></div>
        <StatusLabel status={session.status} t={t} />
        <button className="icon-button" onClick={() => onOpen(session)} aria-label={`${t("Open", "Apri")} ${local(session.name, t)}`}><Icon name="chevron" size={18} /></button>
      </li>)}</ul> : <Empty>{t("No sessions with this status.", "Nessuna sessione con questo stato.")}</Empty>}
    </section>
  </>;
}

export function SessionEditor({ session, questions, participants, t, today, onBack, onSave }: {
  session?: Session; questions: Question[]; participants: Participant[]; t: Translate; today: string; onBack: () => void; onSave: (session: Session) => void;
}) {
  const [error, setError] = useState("");
  const [category, setCategory] = useState("");
  const [selected, setSelected] = useState(session?.questions.map(({ id }) => id) ?? []);
  const [assigned, setAssigned] = useState(session?.participants.map(({ id }) => id) ?? []);
  const newFormat = !session || session.format === "100x6";
  const bank = [...questions, ...(session?.questions.filter((question) => !questions.some(({ id }) => id === question.id)) ?? [])];
  const available = newFormat ? bank.filter(({ options }) => options.length === ANSWER_CHOICE_COUNT) : bank;
  const selectedCount = available.filter(({ id }) => selected.includes(id)).length;
  const visible = available.filter((question) => !category || question.category === category);

  function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const fields = new FormData(event.currentTarget);
    const date = String(fields.get("date"));
    const opens = String(fields.get("opens"));
    const closes = String(fields.get("closes"));
    const name = readLocal(fields, "session");
    if (name.some((value) => !value) || opens > date || date > closes) {
      setError(t("Enter both names and put the test date within the testing window.", "Inserisci entrambi i nomi e scegli una data dentro il periodo di apertura."));
      return;
    }
    if (newFormat ? selectedCount !== ASSESSMENT_QUESTION_COUNT : selectedCount < 1) {
      setError(newFormat ? t("Select exactly 100 questions.", "Seleziona esattamente 100 domande.") : t("Select at least one question.", "Seleziona almeno una domanda."));
      return;
    }
    if (!assigned.length) {
      setError(t("Select at least one participant.", "Seleziona almeno un partecipante."));
      return;
    }
    onSave({
      id: session?.id ?? crypto.randomUUID(), name, date, opens, closes, status: "draft", format: newFormat ? "100x6" : undefined,
      type: fields.get("type") as Session["type"],
      questions: available.filter(({ id }) => selected.includes(id)),
      participants: participants.filter(({ id }) => assigned.includes(id)),
    });
  }
  return <>
    <Back onClick={onBack}>{t("Test sessions", "Sessioni di test")}</Back>
    <Heading title={session ? t("Edit session", "Modifica sessione") : t("Create session", "Crea sessione")}
      description={t("Set the testing window, choose questions, and assign employees.", "Imposta il periodo del test, scegli le domande e assegna i collaboratori.")} />
    <form className="panel editor" onSubmit={submit}>
      <LocalFields name="session" label={t("Session name", "Nome della sessione")} value={session?.name} t={t} />
      <label>{t("Assessment cycle", "Ciclo di valutazione")}<select name="type" defaultValue={session?.type}><option value="annual">{t("Annual", "Annuale")}</option><option value="midyear">{t("Midyear", "Semestrale")}</option></select></label>
      <div className="fields-grid three">
        <label>{t("Opens", "Apertura")}<input name="opens" type="date" required defaultValue={session?.opens ?? today} /></label>
        <label>{t("Test date", "Data del test")}<input name="date" type="date" required defaultValue={session?.date ?? today} /></label>
        <label>{t("Closes", "Chiusura")}<input name="closes" type="date" required defaultValue={session?.closes ?? today} /></label>
      </div>
      <fieldset className="selection-box">
        <legend>{t("Questions", "Domande")} <span>({selectedCount}{newFormat ? ` / ${ASSESSMENT_QUESTION_COUNT}` : ""})</span></legend>
        {newFormat && available.length < ASSESSMENT_QUESTION_COUNT && <p className="muted selection-hint">{t(
          `The question bank has ${available.length} questions with six choices. Add or update questions to reach 100.`,
          `La banca contiene ${available.length} domande con sei opzioni. Aggiungi o aggiorna le domande per arrivare a 100.`,
        )}</p>}
        {!newFormat && <p className="muted selection-hint">{t("This draft uses its original question format.", "Questa bozza usa il formato originale delle domande.")}</p>}
        <div className="selection-controls">
          <select aria-label={t("Filter by subject", "Filtra per materia")} value={category} onChange={(event) => setCategory(event.target.value)}>
            <option value="">{t("All subjects", "Tutte le materie")}</option>{Object.entries(categories).map(([key, label]) => <option value={key} key={key}>{local(label, t)}</option>)}
          </select>
          <button type="button" className="button secondary compact" disabled={!visible.some(({ id }) => !selected.includes(id)) || (newFormat && selectedCount === ASSESSMENT_QUESTION_COUNT)}
            onClick={() => {
              const valid = selected.filter((id) => available.some((item) => item.id === id));
              const additions = visible.filter(({ id }) => !valid.includes(id)).map(({ id }) => id);
              setSelected([...valid, ...(newFormat ? additions.slice(0, ASSESSMENT_QUESTION_COUNT - valid.length) : additions)]);
            }}>{t("Select visible", "Seleziona visibili")}</button>
          {selectedCount > 0 && <button type="button" className="button secondary compact" onClick={() => setSelected([])}>{t("Clear questions", "Deseleziona domande")}</button>}
        </div>
        <div className="checklist">{visible.map((question) => <CheckItem key={question.id} id={question.id} selected={selected} onChange={setSelected}
          disabled={newFormat && selectedCount >= ASSESSMENT_QUESTION_COUNT && !selected.includes(question.id)}>
          <span>{local(question.text, t)}{question.id.startsWith("sample-v1-") && <small className="sample-label"> · {t("Sample", "Esempio")}</small>}</span>
        </CheckItem>)}
          {!visible.length && <p>{t("No eligible questions for this filter.", "Nessuna domanda idonea per questo filtro.")}</p>}</div>
      </fieldset>
      <fieldset className="selection-box">
        <legend>{t("Participants", "Partecipanti")} <span>({assigned.length})</span></legend>
        {!!participants.length && <button type="button" className="button secondary compact" onClick={() => setAssigned(assigned.length === participants.length ? [] : participants.map(({ id }) => id))}>
          {assigned.length === participants.length ? t("Clear selection", "Deseleziona tutti") : t("Select all", "Seleziona tutti")}
        </button>}
        {!participants.length && <p>{t("Add an employee before assigning this test.", "Aggiungi un collaboratore prima di assegnare questo test.")}</p>}
        <div className="checklist people-checklist">{participants.map((person) => <CheckItem key={person.id} id={person.id} selected={assigned} onChange={setAssigned}>{person.name}</CheckItem>)}</div>
      </fieldset>
      {error && <p className="error" role="alert">{error}</p>}
      <div className="form-actions"><button className="button secondary" type="button" onClick={onBack}>{t("Cancel", "Annulla")}</button><button className="button primary" type="submit">{t("Save draft", "Salva bozza")}</button></div>
    </form>
  </>;
}

function CheckItem({ id, selected, onChange, children, disabled }: { id: string; selected: string[]; onChange: (value: string[]) => void; children: ReactNode; disabled?: boolean }) {
  return <label className="check-item"><input type="checkbox" checked={selected.includes(id)} disabled={disabled}
    onChange={(event) => onChange(event.target.checked ? [...selected, id] : selected.filter((value) => value !== id))} />{children}</label>;
}

export function SessionDetail({ session, results, language, t, onBack, onEdit, onStatus, onResult, onInvite }: {
  session: Session; results: Result[]; language: Language; t: Translate; onBack: () => void; onEdit: () => void;
  onStatus: (status: Session["status"]) => void; onResult: (result: Result) => void;
  onInvite?: (employeeId: string) => void;
}) {
  const [closing, setClosing] = useState(false);
  return <>
    <Back onClick={onBack}>{t("Test sessions", "Sessioni di test")}</Back>
    <Heading title={local(session.name, t)} description={`${dateLabel(session.opens, language)} – ${dateLabel(session.closes, language)}`}
      action={session.status !== "closed" && <div className="action-group">
        {session.status === "draft" && <button className="button secondary" onClick={onEdit}>{t("Edit draft", "Modifica bozza")}</button>}
        <button className="button primary" onClick={() => session.status === "draft" ? onStatus("open") : closing ? onStatus("closed") : setClosing(true)}>
          {session.status === "draft" ? t("Open session", "Apri sessione") : closing ? t("Confirm closure", "Conferma chiusura") : t("Close session", "Chiudi sessione")}
        </button>
      </div>} />
    {closing && session.status === "open" && <p className="error status-message" role="alert">{t("Closing this session stops submissions and releases employee results.", "Chiudendo la sessione interrompi le consegne e rendi disponibili i risultati.")}</p>}
    <dl className="panel summary-grid">
      <div><dt>{t("Status", "Stato")}</dt><dd><StatusLabel status={session.status} t={t} /></dd></div>
      <div><dt>{t("Test date", "Data del test")}</dt><dd>{dateLabel(session.date, language)}</dd></div>
      <div><dt>{t("Questions", "Domande")}</dt><dd>{session.questions.length}</dd></div>
      <div><dt>{t("Submissions", "Consegne")}</dt><dd>{results.length} / {session.participants.length}</dd></div>
    </dl>
    {onInvite && session.status === "open" && <section className="panel recent-panel">
      <div className="panel-heading"><div><h2>{t("Participant invitations", "Inviti ai partecipanti")}</h2><p>{t("Send a sign-in link to each assigned employee.", "Invia un link di accesso a ogni collaboratore assegnato.")}</p></div></div>
      <ul className="record-list">{session.participants.map((person) => <li key={person.id}>
        <div className="record-main"><strong>{person.name}</strong><span>{local(categories[person.team], t)}</span></div>
        {results.some((result) => result.person.id === person.id)
          ? <span className="score-pill">{t("Submitted", "Consegnato")}</span>
          : <button className="button secondary" onClick={() => onInvite(person.id)}>{t("Send invite", "Invia invito")}</button>}
      </li>)}</ul>
    </section>}
    <section className="panel recent-panel"><div className="panel-heading"><h2>{t("Session results", "Risultati della sessione")}</h2></div>
      <ResultTable results={results} sessions={[session]} language={language} t={t} onResult={onResult} />
    </section>
  </>;
}

export function Results({ data, language, t, onResult }: {
  data: WorkspaceData; language: Language; t: Translate; onResult: (result: Result) => void;
}) {
  const [search, setSearch] = useState("");
  const [session, setSession] = useState("");
  const [team, setTeam] = useState("");
  const [year, setYear] = useState("");
  const [subject, setSubject] = useState<Category | "">("");
  const years = [...new Set(data.sessions.map(({ date }) => date.slice(0, 4)))].sort().reverse();
  const filtered = data.results.filter((result) => {
    const assessment = data.sessions.find(({ id }) => id === result.sessionId);
    return (!session || result.sessionId === session) && (!team || result.person.team === team) &&
      (!year || assessment?.date.startsWith(year)) &&
      (!subject || result.answers.some(({ question }) => question.category === subject)) &&
      result.person.name.toLocaleLowerCase().includes(search.trim().toLocaleLowerCase());
  }).sort((a, b) => b.submitted.localeCompare(a.submitted));
  return <>
    <Heading title={t("Results archive", "Archivio risultati")} description={t("Find and review employee submissions across assessment sessions.", "Cerca e consulta le consegne dei collaboratori nelle diverse sessioni.")} />
    <section className="panel">
      <div className="filter-bar">
        <label className="search-field"><Icon name="search" size={18} /><input aria-label={t("Search employees", "Cerca collaboratori")} placeholder={t("Search employees…", "Cerca collaboratori…")} value={search} onChange={(event) => setSearch(event.target.value)} /></label>
        <select aria-label={t("Filter by year", "Filtra per anno")} value={year} onChange={(event) => { setYear(event.target.value); setSession(""); }}>
          <option value="">{t("All years", "Tutti gli anni")}</option>{years.map((value) => <option key={value}>{value}</option>)}
        </select>
        <select aria-label={t("Filter by session", "Filtra per sessione")} value={session} onChange={(event) => setSession(event.target.value)}>
          <option value="">{t("All sessions", "Tutte le sessioni")}</option>{data.sessions.filter(({ date }) => !year || date.startsWith(year)).map((item) => <option value={item.id} key={item.id}>{local(item.name, t)}</option>)}
        </select>
        <select aria-label={t("Filter by team", "Filtra per team")} value={team} onChange={(event) => setTeam(event.target.value)}>
          <option value="">{t("All teams", "Tutti i team")}</option>{teams.map((value) => <option value={value} key={value}>{local(categories[value], t)}</option>)}
        </select>
        <select aria-label={t("Filter by subject", "Filtra per materia")} value={subject} onChange={(event) => setSubject(event.target.value as Category | "")}>
          <option value="">{t("All subjects", "Tutte le materie")}</option>{Object.entries(categories).map(([key, label]) => <option value={key} key={key}>{local(label, t)}</option>)}
        </select>
      </div>
      <ResultTable results={filtered} sessions={data.sessions} language={language} t={t} onResult={onResult} subject={subject || undefined} />
    </section>
  </>;
}

export function ResultReview({ result, session, history, sessions, language, t, onBack, onResult }: {
  result: Result; session?: Pick<Session, "name">; history: Result[]; sessions: Pick<Session, "id" | "name">[]; language: Language; t: Translate;
  onBack: () => void; onResult: (result: Result) => void;
}) {
  const [mistakesOnly, setMistakesOnly] = useState(false);
  const [subject, setSubject] = useState<Category | "">("");
  const answers = result.answers.map((answer, index) => ({ ...answer, number: index + 1 })).filter(({ selected, question }) =>
    (!subject || subject === question.category) && (!mistakesOnly || selected !== question.correct),
  );
  const current = subjectPerformance([result]);
  const lifetime = subjectPerformance(history.some((item) => item.sessionId === result.sessionId) ? history : [...history, result]);
  const breakdown = (Object.keys(categories) as Category[]).map((key) => ({
    key, current: current.get(key), lifetime: lifetime.get(key),
  })).sort((a, b) => (b.current?.mistakes ?? 0) - (a.current?.mistakes ?? 0));
  const ratio = (stats?: { mistakes: number; answered: number }) => stats ? `${stats.mistakes} / ${stats.answered}` : "—";
  return <>
    <Back onClick={onBack}>{t("Back to results", "Torna ai risultati")}</Back>
    <Heading title={result.person.name} description={session ? local(session.name, t) : t("Assessment result", "Risultato della valutazione")} />
    <dl className="panel summary-grid">
      <div><dt>{t("Score", "Punteggio")}</dt><dd>{result.score} / {result.total} · {percentage(result)}%</dd></div>
      <div><dt>Team</dt><dd>{local(categories[result.person.team], t)}</dd></div>
      <div><dt>{t("Started", "Inizio")}</dt><dd>{dateTimeLabel(result.started, language)}</dd></div>
      <div><dt>{t("Submitted", "Consegna")}</dt><dd>{dateTimeLabel(result.submitted, language)}</dd></div>
    </dl>
    <section className="panel recent-panel" aria-labelledby="mistakes-heading">
      <div className="panel-heading"><div>
        <h2 id="mistakes-heading">{t("Mistakes by subject", "Errori per materia")}</h2>
        <p>{t("Incorrect answers out of questions answered. History includes this assessment.", "Risposte errate sul totale delle risposte. Lo storico include questa valutazione.")}</p>
      </div></div>
      <div className="subject-breakdown">
        <table>
          <thead><tr><th scope="col">{t("Subject", "Materia")}</th><th scope="col">{t("This assessment", "Questa valutazione")}</th>
            <th scope="col">{t("All available assessments", "Tutte le valutazioni disponibili")}</th></tr></thead>
          <tbody>{breakdown.map(({ key, current, lifetime }) => <tr key={key}>
            <th scope="row">{local(categories[key], t)}</th>
            <td>{current?.mistakes
              ? <a href="#answer-review" className="mistake-count" aria-label={t(
                `Review ${current.mistakes} mistakes in ${local(categories[key], t)}`,
                `Rivedi gli errori in ${local(categories[key], t)}: ${current.mistakes}`,
              )} onClick={() => { setSubject(key); setMistakesOnly(true); }}>{ratio(current)}<Icon name="chevron" size={14} /></a>
              : ratio(current)}</td>
            <td>{ratio(lifetime)}</td>
          </tr>)}</tbody>
        </table>
      </div>
    </section>
    {history.length > 1 && <section className="panel recent-panel">
      <div className="panel-heading"><h2>{t("Assessment history", "Storico valutazioni")}</h2></div>
      <div className="history-list">{history.map((item) => {
        const assessment = sessions.find(({ id }) => id === item.sessionId);
        return <button className="button secondary" disabled={item.sessionId === result.sessionId} key={item.sessionId} onClick={() => onResult(item)}>
          {assessment ? local(assessment.name, t) : "—"} <span className="score-pill">{percentage(item)}%</span>
        </button>;
      })}</div>
    </section>}
    <section className="panel recent-panel" id="answer-review" aria-labelledby="answer-review-title">
      <div className="panel-heading"><div><h2 id="answer-review-title">{t("Answer review", "Revisione risposte")}</h2></div>
        <div className="answer-filters">
          <select aria-label={t("Filter answers by subject", "Filtra risposte per materia")} value={subject} onChange={(event) => setSubject(event.target.value as Category | "")}>
            <option value="">{t("All subjects", "Tutte le materie")}</option>
            {[...current.keys()].map((key) => <option key={key} value={key}>{local(categories[key], t)}</option>)}
          </select>
          <label className="check-item"><input type="checkbox" checked={mistakesOnly} onChange={(event) => setMistakesOnly(event.target.checked)} />{t("Mistakes only", "Solo errori")}</label>
        </div></div>
      {answers.length ? <ol className="answer-list">{answers.map(({ question, selected, number }) => {
        const correct = question.correct === selected;
        return <li key={question.id}><span className={`answer-symbol ${correct ? "correct" : "incorrect"}`}><Icon name={correct ? "check" : "close"} size={18} /></span>
          <div><h3>{number}. {local(question.text, t)}</h3><p className="answer-subject">{local(categories[question.category], t)}</p>
            <p>{t("Selected", "Scelta")}: {local(question.options[selected], t)}</p>
            {!correct && <p>{t("Correct answer", "Risposta corretta")}: <strong>{local(question.options[question.correct], t)}</strong></p>}</div></li>;
      })}</ol> : <Empty>{t("No answers match these filters.", "Nessuna risposta corrisponde a questi filtri.")}</Empty>}
    </section>
  </>;
}

export function Employees({ employees, t, onAdd }: {
  employees: EmployeeRecord[];
  t: Translate;
  onAdd: (fields: { name: string; email: string; team: string }) => Promise<boolean>;
}) {
  const [pending, setPending] = useState(false);
  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (pending) return;
    const form = event.currentTarget;
    const fields = new FormData(form);
    const first = String(fields.get("first")).trim();
    const last = String(fields.get("last")).trim();
    if (!first || !last) return;
    setPending(true);
    try {
      if (await onAdd({ name: `${first} ${last}`, email: String(fields.get("email")), team: String(fields.get("team")) })) form.reset();
    } finally {
      setPending(false);
    }
  }
  return <>
    <Heading title={t("Employees", "Collaboratori")}
      description={t("Add employees here, then assign them to a test session.", "Aggiungi i collaboratori e assegnali a una sessione di test.")} />
    <form className="panel editor" onSubmit={submit}>
      <div className="fields-grid">
        <label>{t("First name", "Nome")}<input required name="first" maxLength={58} autoComplete="off" /></label>
        <label>{t("Last name", "Cognome")}<input required name="last" maxLength={58} autoComplete="off" /></label>
        <label>{t("Work email", "Email di lavoro")}<input required type="email" name="email" maxLength={254} autoComplete="off" /></label>
        <label>Team<select name="team">{teams.map((team) => <option key={team} value={team}>{local(categories[team], t)}</option>)}</select></label>
      </div>
      <div className="form-actions"><button className="button primary" disabled={pending}>{t("Add employee", "Aggiungi collaboratore")}</button></div>
    </form>
    <section className="panel recent-panel">
      <div className="panel-heading"><h2>{t("Employee directory", "Elenco collaboratori")}</h2></div>
      {employees.length ? <ul className="record-list">{employees.map((person) => <li key={person.id}>
        <div className="record-main"><strong>{person.name}</strong><span>{person.email}</span></div><span>{local(categories[person.team], t)}</span>
      </li>)}</ul> : <Empty>{t("Add your first employee to start assigning tests.", "Aggiungi il primo collaboratore per iniziare ad assegnare i test.")}</Empty>}
    </section>
  </>;
}
