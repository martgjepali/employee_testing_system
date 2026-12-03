import { useRef, useState, type FormEvent } from "react";
import { categories, demoEmployee, isAcceptingSubmissions, teams, type Language, type LocalText, type Participant, type Result, type Team } from "./assessment-data";
import { Back, dateLabel, Empty, Heading, Icon, local, percentage, StatusLabel, type Translate } from "./assessment-ui";
import type { AssignedSession, TestQuestion } from "./pilot-contract";

export function EmployeeHome({ sessions, results, person, language, t, today, onStart, onResult }: {
  sessions: AssignedSession[]; results: Result[]; person: Participant; language: Language; t: Translate; today: string;
  onStart: (id: string) => void; onResult: (result: Result) => void;
}) {
  const available = sessions.filter((session) => session.status === "open" || session.submitted);
  return <>
    <Heading title={t("My assessments", "Le mie valutazioni")} description={t("Take an assigned test or review the results from a completed session.", "Svolgi un test assegnato o consulta i risultati di una sessione conclusa.")} />
    <section className="panel list-panel">
      <div className="panel-heading"><div><h2>{t("Assigned assessments", "Valutazioni assegnate")}</h2><p>{person.name} · {local(categories[person.team], t)}</p></div></div>
      {available.length ? <ul className="record-list">{available.map((session) => {
        const result = results.find(({ sessionId }) => sessionId === session.id);
        const action = result && session.status === "closed"
          ? <button className="button secondary compact" onClick={() => onResult(result)}>{t("Review answers", "Rivedi risposte")}<Icon name="arrow" size={17} /></button>
          : session.submitted
            ? <span className="locked-result"><Icon name="lock" size={16} />{t("Results available after closure", "Risultati disponibili alla chiusura")}</span>
            : isAcceptingSubmissions(session, today)
              ? <button className="button primary compact" onClick={() => onStart(session.id)}>{t("Start test", "Inizia test")}<Icon name="arrow" size={17} /></button>
              : <span className="locked-result"><Icon name="lock" size={16} />
                {today < session.opens ? `${t("Opens", "Apre il")} ${dateLabel(session.opens, language)}` : t("Testing window ended", "Periodo di test terminato")}
              </span>;
        return <li key={session.id}><span className="square-icon"><Icon name={session.submitted ? "check" : "clipboard"} size={19} /></span>
          <div className="record-main"><strong>{local(session.name, t)}</strong><span>{dateLabel(session.closes, language)} · {result && session.status === "closed" ? `${percentage(result)}%` : `${session.questionCount} ${t("questions", "domande")}`}</span></div>
          <StatusLabel status={session.status} t={t} />{action}</li>;
      })}</ul> : <Empty>{t("No assessments have been assigned to you yet.", "Non ti è ancora stata assegnata alcuna valutazione.")}</Empty>}
    </section>
  </>;
}

export function EmployeeTest({ name, questions, pilotPerson, t, onBack, onSubmit }: {
  name: LocalText; questions: TestQuestion[]; pilotPerson?: Participant; t: Translate; onBack: () => void;
  onSubmit: (selections: number[], person: Participant, started: string) => boolean | Promise<boolean>;
}) {
  const [person, setPerson] = useState<Participant | null>(pilotPerson ?? null);
  const [started, setStarted] = useState("");
  const [index, setIndex] = useState(0);
  const [answers, setAnswers] = useState<Record<string, number>>({});
  const [error, setError] = useState("");
  const [complete, setComplete] = useState(false);
  const [pending, setPending] = useState(false);
  const questionHeading = useRef<HTMLHeadingElement>(null);
  const question = questions[index];
  const last = index === questions.length - 1;

  function start(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const fields = new FormData(event.currentTarget);
    const name = [fields.get("first"), fields.get("last")].map((part) => String(part).trim());
    if (name.some((part) => !part)) {
      setError(t("Enter your first and last name.", "Inserisci il tuo nome e cognome."));
      return;
    }
    setPerson({ id: demoEmployee.id, name: name.join(" "), team: fields.get("team") as Team });
    setStarted(new Date().toISOString());
    setError("");
  }

  function move(to: number) {
    setIndex(to);
    questionHeading.current?.focus();
  }

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (pending || !person || answers[question.id] === undefined) return;
    if (!last) {
      move(index + 1);
      return;
    }
    setPending(true);
    try {
      const saved = await onSubmit(questions.map((item) => answers[item.id]), person, started);
      if (saved) setComplete(true);
      else setError(t("This session is no longer accepting submissions.", "Questa sessione non accetta più consegne."));
    } catch {
      setError(t("We could not submit your answers. Try again.", "Impossibile consegnare le risposte. Riprova."));
    } finally {
      setPending(false);
    }
  }

  if (complete) return <div className="test-surface panel completion">
    <span className="answer-symbol correct"><Icon name="check" size={24} /></span>
    <h1>{t("Assessment submitted", "Valutazione consegnata")}</h1>
    <p>{t("You can review your score and answers after the session closes.", "Potrai consultare il punteggio e le risposte dopo la chiusura della sessione.")}</p>
    <button className="button primary" onClick={onBack}>{t("Back to my assessments", "Torna alle mie valutazioni")}</button>
  </div>;

  if (!person) return <>
    <Back onClick={onBack}>{t("My assessments", "Le mie valutazioni")}</Back>
    <Heading title={local(name, t)} description={t("Confirm your details before starting the assessment.", "Conferma i tuoi dati prima di iniziare la valutazione.")} />
    <form className="panel editor" onSubmit={start}>
      <div className="fields-grid">
        <label>{t("First name", "Nome")}<input name="first" required maxLength={60} defaultValue="Sofia" /></label>
        <label>{t("Last name", "Cognome")}<input name="last" required maxLength={60} defaultValue="Romano" /></label>
      </div>
      <label>Team<select name="team" defaultValue={demoEmployee.team}>{teams.map((team) => <option key={team} value={team}>{local(categories[team], t)}</option>)}</select></label>
      {error && <p className="error" role="alert">{error}</p>}
      <div className="form-actions"><button className="button primary" type="submit">{t("Begin assessment", "Inizia valutazione")}<Icon name="arrow" size={17} /></button></div>
    </form>
  </>;

  return <>
    <Heading title={local(name, t)} description={`${t("Question", "Domanda")} ${index + 1} / ${questions.length}`} />
    <form className="panel test-surface test-form" onSubmit={submit}>
      <progress max={questions.length} value={Object.keys(answers).length} aria-label={t("Questions answered", "Domande con risposta")} />
      <fieldset><legend className="sr-only">{local(question.text, t)}</legend>
        <p className="subject-tag">{local(categories[question.category], t)}</p>
        <h2 tabIndex={-1} ref={questionHeading}>{local(question.text, t)}</h2>
        <div className="test-options">{question.options.map((option, optionIndex) => <label key={optionIndex} className="test-option">
          <input type="radio" name={question.id} checked={answers[question.id] === optionIndex} onChange={() => setAnswers({ ...answers, [question.id]: optionIndex })} />
          {local(option, t)}
        </label>)}</div>
      </fieldset>
      {error && <p role="alert" className="error">{error}</p>}
      <div className="form-actions">
        <button type="button" className="button secondary" disabled={!index || pending} onClick={() => move(index - 1)}><Icon name="back" size={17} />{t("Previous question", "Domanda precedente")}</button>
        <button className="button primary" type="submit" disabled={pending || answers[question.id] === undefined}>{pending ? t("Submitting…", "Invio in corso…") : last ? t("Submit assessment", "Consegna valutazione") : t("Next question", "Prossima domanda")}<Icon name={last ? "check" : "arrow"} size={17} /></button>
      </div>
    </form>
  </>;
}
