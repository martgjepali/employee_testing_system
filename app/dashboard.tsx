import { useState } from "react";
import { categories, isAcceptingSubmissions, teams, type Language, type Question, type Result, type Session, type WorkspaceData } from "./assessment-data";
import { dateLabel, Empty, Heading, Icon, initials, local, percentage, StatusLabel, type Translate } from "./assessment-ui";

function average(results: Result[]) {
  return results.length ? Math.round(results.reduce((sum, result) => sum + result.score / result.total * 100, 0) / results.length) : null;
}

function subjectAverage(results: Result[], category: Question["category"]) {
  const answers = results.flatMap((result) => result.answers.filter(({ question }) => question.category === category));
  return answers.length ? Math.round(answers.filter(({ question, selected }) => question.correct === selected).length / answers.length * 100) : null;
}

type ChartRow = { label: string; current: number | null; previous: number | null };

function ComparisonChart({ rows, current, previous, t }: { rows: ChartRow[]; current: string; previous: string; t: Translate }) {
  return (
    <>
      <div className="legend"><span><i />{current}</span><span><i />{previous}</span></div>
      <ul className="comparison-chart" aria-label={t("Average scores by group", "Punteggi medi per gruppo")}>
        {rows.map((row) => (
          <li key={row.label} className="chart-row">
            <span className="chart-label">{row.label}</span>
            <span className="sr-only">
              {`${current}: ${row.current === null ? t("No results", "Nessun risultato") : `${row.current}%`}. ${previous}: ${row.previous === null ? t("No results", "Nessun risultato") : `${row.previous}%`}.`}
            </span>
            <div className="bar-pair" aria-hidden="true">
              <div className="bar-track">
                {row.current !== null && <div className="chart-bar" style={{ width: `${row.current}%` }} />}
              </div>
              <div className="bar-track">
                {row.previous !== null && <div className="chart-bar previous" style={{ width: `${row.previous}%` }} />}
              </div>
            </div>
            <span className="chart-value" aria-hidden="true">
              <span title={current}>{row.current === null ? "—" : `${row.current}%`}</span>
              <span title={previous}>{row.previous === null ? "—" : `${row.previous}%`}</span>
            </span>
          </li>
        ))}
      </ul>
      <div className="chart-axis" aria-hidden="true"><span>0%</span><span>25%</span><span>50%</span><span>75%</span><span>100%</span></div>
    </>
  );
}

export function Dashboard({ data, language, t, today, onCreate, onSessions, onResults, onResult }: {
  data: WorkspaceData;
  language: Language;
  t: Translate;
  today: string;
  onCreate: () => void;
  onSessions: (session?: Session) => void;
  onResults: () => void;
  onResult: (result: Result) => void;
}) {
  const [selectedCurrent, setCurrentId] = useState("");
  const [selectedPrevious, setPreviousId] = useState("");
  const [group, setGroup] = useState<"team" | "subject">("team");
  const [subjectTeam, setSubjectTeam] = useState("");
  const currentId = selectedCurrent || data.sessions.find(({ id }) => id === "annual-2026")?.id || data.sessions[0]?.id || "";
  const previousId = (selectedPrevious !== currentId && selectedPrevious)
    || data.sessions.find(({ id }) => id === "annual-2025" && id !== currentId)?.id
    || data.sessions.find(({ id }) => id !== currentId)?.id || "";
  const currentSession = data.sessions.find(({ id }) => id === currentId);
  const previousSession = data.sessions.find(({ id }) => id === previousId);
  const current = data.results.filter(({ sessionId }) => sessionId === currentId);
  const previous = data.results.filter(({ sessionId }) => sessionId === previousId);
  const currentAverage = average(current);
  const previousAverage = average(previous);
  const difference = currentAverage !== null && previousAverage !== null ? currentAverage - previousAverage : null;
  const label = (session?: Session) => session ? local(session.name, t) : "—";
  const optionLabel = (session: Session) => /^(annual|midyear)-\d{4}$/.test(session.id)
    ? `${session.date.slice(0, 4)} · ${session.type === "annual" ? t("Annual", "Annuale") : t("Midyear", "Semestrale")}`
    : label(session);
  const rows = group === "team"
    ? teams.map((team) => ({
      label: local(categories[team], t),
      current: average(current.filter(({ person }) => person.team === team)),
      previous: average(previous.filter(({ person }) => person.team === team)),
    }))
    : (Object.keys(categories) as Question["category"][]).map((category) => ({
      label: local(categories[category], t),
      current: subjectAverage(current.filter(({ person }) => !subjectTeam || person.team === subjectTeam), category),
      previous: subjectAverage(previous.filter(({ person }) => !subjectTeam || person.team === subjectTeam), category),
    }));
  const active = data.sessions.find((session) => isAcceptingSubmissions(session, today));
  const submitted = active ? data.results.filter(({ sessionId }) => sessionId === active.id).length : 0;
  const assigned = active?.participants.length ?? 0;
  const recent = [...data.results].sort((a, b) => b.submitted.localeCompare(a.submitted)).slice(0, 4);

  return (
    <>
      <div className="overview-heading"><Heading title={t("Assessment overview", "Panoramica valutazioni")}
        description={t("Compare performance across teams and assessment cycles.", "Confronta i risultati tra team e cicli di valutazione.")}
        action={<button className="button primary" onClick={onCreate}><Icon name="plus" size={18} />{t("Create session", "Crea sessione")}</button>} /></div>
      <section className="comparison-band" aria-labelledby="comparison-heading">
        <div className="band-copy">
          <div className="band-icon"><Icon name="trend" size={22} /></div>
          <div>
            <h2 id="comparison-heading">{t("Performance comparison", "Confronto delle prestazioni")}</h2>
            <p>{label(currentSession)} <span>{t("vs", "vs")}</span> {label(previousSession)}</p>
          </div>
        </div>
        <div className="band-values">
          <div><span>{t("Current average", "Media attuale")}</span><strong>{currentAverage === null ? "—" : `${currentAverage}%`}</strong></div>
          <div><span>{t("Previous average", "Media precedente")}</span><strong>{previousAverage === null ? "—" : `${previousAverage}%`}</strong></div>
          <div><span>{t("Change", "Variazione")}</span><strong className={difference !== null && difference > 0 ? "positive" : undefined}>
            {difference === null ? "—" : `${difference > 0 ? "+" : ""}${difference}`} {difference !== null && <small>{t("pts", "pt")}</small>}
          </strong></div>
        </div>
      </section>
      <div className="dashboard-grid">
        <section className="panel performance" aria-labelledby="score-heading">
          <div className="panel-heading">
            <div><h2 id="score-heading">{group === "team" ? t("Team performance", "Risultati per team") : t("Performance by subject", "Risultati per materia")}</h2>
              <p>{t("Average score by assessment session", "Punteggio medio per sessione")}</p></div>
            <div className="segments" aria-label={t("Group scores by", "Raggruppa i punteggi per")}>
              <button aria-pressed={group === "team"} onClick={() => setGroup("team")}>{t("Teams", "Team")}</button>
              <button aria-pressed={group === "subject"} onClick={() => setGroup("subject")}>{t("Subjects", "Materie")}</button>
            </div>
          </div>
          <div className="chart-filters">
            <label>{t("Session", "Sessione")}<select value={currentId} onChange={(event) => setCurrentId(event.target.value)}>
              {!currentId && <option value="">{t("No sessions yet", "Nessuna sessione")}</option>}
              {data.sessions.filter(({ id }) => id !== previousId).map((session) => <option key={session.id} value={session.id}>{optionLabel(session)}</option>)}
            </select></label>
            <label>{t("Compare with", "Confronta con")}<select value={previousId} onChange={(event) => setPreviousId(event.target.value)}>
              {!previousId && <option value="">{t("No comparison session", "Nessuna sessione di confronto")}</option>}
              {data.sessions.filter(({ id }) => id !== currentId).map((session) => <option key={session.id} value={session.id}>{optionLabel(session)}</option>)}
            </select></label>
            {group === "subject" && <label>Team<select value={subjectTeam} onChange={(event) => setSubjectTeam(event.target.value)}>
              <option value="">{t("All teams", "Tutti i team")}</option>
              {teams.map((team) => <option value={team} key={team}>{local(categories[team], t)}</option>)}
            </select></label>}
          </div>
          <ComparisonChart rows={rows} current={label(currentSession)} previous={label(previousSession)} t={t} />
        </section>
        <section className="panel session-panel" aria-labelledby="session-heading">
          <div className="panel-heading"><div><h2 id="session-heading">{t("Active session", "Sessione attiva")}</h2><p>{t("Participation and deadline", "Partecipazione e scadenza")}</p></div><span className="square-icon"><Icon name="calendar" size={19} /></span></div>
          {active ? <>
            <div className="active-session">
              <StatusLabel status="open" t={t} />
              <h3>{local(active.name, t)}</h3>
              <p><Icon name="clock" size={16} />{t("Closes", "Chiude il")} {dateLabel(active.closes, language)}</p>
            </div>
            <div className="participation">
              <div><strong>{submitted}<span> / {assigned}</span></strong><span>{t("submitted", "consegnati")}</span></div>
              <progress value={submitted} max={assigned || 1} aria-label={t("Assessments submitted", "Test consegnati")} />
              <p>{Math.max(assigned - submitted, 0)} {t("awaiting submission", "in attesa di consegna")}</p>
            </div>
            <button className="button secondary session-link" onClick={() => onSessions(active)}>{t("View session", "Vedi sessione")}<Icon name="arrow" size={17} /></button>
          </> : <Empty>{t("Open a draft session to start collecting submissions.", "Apri una sessione in bozza per raccogliere le risposte.")}</Empty>}
        </section>
      </div>
      <section className="panel recent-panel">
        <div className="panel-heading"><div><h2>{t("Recent submissions", "Ultime consegne")}</h2><p>{t("The latest completed assessments.", "Le valutazioni completate più di recente.")}</p></div>
          <button className="text-button" onClick={onResults}>{t("View all results", "Vedi tutti i risultati")}<Icon name="arrow" size={17} /></button></div>
        <ResultTable results={recent} sessions={data.sessions} language={language} t={t} onResult={onResult} />
      </section>
    </>
  );
}

export function ResultTable({ results, sessions, language, t, onResult, subject }: {
  results: Result[]; sessions: Session[]; language: Language; t: Translate; onResult: (result: Result) => void;
  subject?: Question["category"];
}) {
  if (!results.length) return <Empty>{t("No results match the selected filters.", "Nessun risultato corrisponde ai filtri selezionati.")}</Empty>;
  return (
    <div className="table-scroll" tabIndex={0} aria-label={t("Assessment results table", "Tabella dei risultati")}>
      <table>
        <thead><tr><th scope="col">{t("Employee", "Collaboratore")}</th><th scope="col">Team</th><th scope="col">{t("Session", "Sessione")}</th><th scope="col">{t("Score", "Punteggio")}</th><th scope="col">{t("Submitted", "Consegna")}</th><th scope="col"><span className="sr-only">{t("Details", "Dettagli")}</span></th></tr></thead>
        <tbody>{results.map((result) => {
          const session = sessions.find(({ id }) => id === result.sessionId);
          const subjectAnswers = subject ? result.answers.filter(({ question }) => question.category === subject) : [];
          const subjectCorrect = subjectAnswers.filter(({ selected, question }) => selected === question.correct).length;
          const score = subject ? `${subjectCorrect} / ${subjectAnswers.length}` : `${percentage(result)}%`;
          return <tr key={`${result.sessionId}-${result.person.id}`}>
            <td><span className="name-cell"><span className={`avatar tone-${result.person.team}`}>{initials(result.person.name)}</span><strong>{result.person.name}</strong></span></td>
            <td>{local(categories[result.person.team], t)}</td><td>{session ? local(session.name, t) : "—"}</td>
            <td><span className="score-pill">{score}</span></td><td>{dateLabel(result.submitted, language)}</td>
            <td><button className="icon-button" onClick={() => onResult(result)} aria-label={`${t("View result for", "Vedi risultato di")} ${result.person.name}`}><Icon name="chevron" size={17} /></button></td>
          </tr>;
        })}</tbody>
      </table>
    </div>
  );
}
