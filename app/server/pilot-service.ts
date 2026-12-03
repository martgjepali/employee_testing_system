import { randomUUID } from "node:crypto";
import type { DatabaseSync } from "node:sqlite";
import { ANSWER_CHOICE_COUNT, ASSESSMENT_QUESTION_COUNT, categories, distinctAnswerChoices, isAcceptingSubmissions, teams, type Category, type LocalText, type Question, type Result, type Session, type Team } from "../assessment-data";
import type { AssignedSession, EmployeeRecord, PilotAdmin, PilotAttempt, PilotEmployee } from "../pilot-contract";
import { database, transaction } from "./pilot-db";
import { sampleQuestions } from "./sample-questions";

export class PilotError extends Error {
  constructor(message: string, readonly status = 400) { super(message); }
}

export function requireValue(condition: unknown, code = "invalid", status = 400): asserts condition {
  if (!condition) throw new PilotError(code, status);
}

export function text(value: unknown, max = 240) {
  requireValue(typeof value === "string" && value.trim() && value.trim().length <= max);
  return value.trim();
}

export function emailAddress(value: unknown) {
  const email = text(value, 254).toLowerCase();
  requireValue(/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email));
  return email;
}

function localText(input: unknown): LocalText {
  requireValue(Array.isArray(input) && input.length === 2);
  return [text(input[0]), text(input[1])];
}

function day(value: unknown) {
  const date = text(value, 10);
  requireValue(/^\d{4}-\d{2}-\d{2}$/.test(date));
  const parsed = new Date(`${date}T00:00:00Z`);
  requireValue(Number.isFinite(parsed.getTime()) && parsed.toISOString().slice(0, 10) === date);
  return date;
}

export function firmDay() {
  const parts = new Intl.DateTimeFormat("en-GB", {
    timeZone: process.env.ASSESSMENT_TIME_ZONE || "Europe/Tirane",
    year: "numeric", month: "2-digit", day: "2-digit",
  }).formatToParts();
  return ["year", "month", "day"].map((name) => parts.find(({ type }) => type === name)!.value).join("-");
}

function identifiers(input: unknown) {
  requireValue(Array.isArray(input) && input.length > 0 && input.length <= 300);
  const ids = input.map((id) => text(id, 80));
  requireValue(new Set(ids).size === ids.length);
  return ids;
}

export function employeeByEmail(email: string) {
  return database().prepare("SELECT * FROM employees WHERE email = ?").get(email) as EmployeeRecord | undefined;
}

export function saveEmployee(input: Record<string, unknown>) {
  const email = emailAddress(input.email);
  const name = text(input.name, 120);
  const team = input.team as Team;
  requireValue(teams.includes(team));
  const changes = database().prepare("INSERT INTO employees VALUES (?, ?, ?, ?) ON CONFLICT(email) DO NOTHING")
    .run(randomUUID(), email, name, team).changes;
  requireValue(changes, "employee_exists", 409);
}

export function saveQuestion(input: Record<string, unknown>) {
  const category = input.category as Category;
  requireValue(Object.hasOwn(categories, category));
  requireValue(Array.isArray(input.options) && input.options.length === ANSWER_CHOICE_COUNT, "six_options");
  const correct = input.correct as number;
  requireValue(Number.isInteger(correct) && correct >= 0 && correct < ANSWER_CHOICE_COUNT);
  const options = input.options.map(localText);
  requireValue(distinctAnswerChoices(options), "duplicate_choices");
  const question: Question = {
    id: text(input.id, 80), category, correct, text: localText(input.text), options,
  };
  database().prepare("INSERT INTO questions VALUES (?, ?) ON CONFLICT(id) DO UPDATE SET body = excluded.body")
    .run(question.id, JSON.stringify(question));
}

export function deleteQuestion(id: unknown) {
  database().prepare("DELETE FROM questions WHERE id = ?").run(text(id, 80));
}

export function addSampleQuestions() {
  transaction((db) => {
    const insert = db.prepare("INSERT INTO questions VALUES (?, ?) ON CONFLICT(id) DO NOTHING");
    for (const question of sampleQuestions) insert.run(question.id, JSON.stringify(question));
  });
}

function storedSession(row: Record<string, unknown>, today: string): Session {
  const value = JSON.parse(String(row.body)) as Session;
  const status = row.status as Session["status"];
  return { ...value, status: status === "open" && today > value.closes ? "closed" : status };
}

export function saveSession(input: Record<string, unknown>) {
  const id = text(input.id, 80);
  const name = localText(input.name);
  const opens = day(input.opens);
  const date = day(input.date);
  const closes = day(input.closes);
  const type = input.type;
  requireValue(opens <= date && date <= closes && (type === "annual" || type === "midyear"));
  const questionIds = identifiers(input.questionIds);
  const personIds = identifiers(input.participantIds);
  transaction((db) => {
    const existing = db.prepare("SELECT * FROM assessments WHERE id = ?").get(id);
    requireValue(!existing || existing.status === "draft", "not_draft", 409);
    const original = existing && storedSession(existing, firmDay());
    const newFormat = !original || original.format === "100x6";
    if (newFormat) requireValue(questionIds.length === ASSESSMENT_QUESTION_COUNT, "question_count", 409);
    const findQuestion = db.prepare("SELECT body FROM questions WHERE id = ?");
    const questions = questionIds.map((questionId) => {
      const row = findQuestion.get(questionId);
      const previous = original?.questions.find((question) => question.id === questionId);
      requireValue(row || previous, "question_missing", 409);
      const question = row ? JSON.parse(String(row.body)) as Question : previous!;
      if (newFormat) requireValue(question.options.length === ANSWER_CHOICE_COUNT, "six_options", 409);
      return question;
    });
    const findEmployee = db.prepare("SELECT id, name, team FROM employees WHERE id = ?");
    const participants = personIds.map((personId) => {
      const person = findEmployee.get(personId);
      requireValue(person, "employee_missing", 409);
      return person as Session["participants"][number];
    });
    const session: Session = { id, name, opens, date, closes, type, status: "draft", format: newFormat ? "100x6" : undefined, questions, participants };
    db.prepare("INSERT INTO assessments VALUES (?, 'draft', ?) ON CONFLICT(id) DO UPDATE SET body = excluded.body")
      .run(id, JSON.stringify(session));
    db.prepare("DELETE FROM assignments WHERE assessment_id = ?").run(id);
    const assign = db.prepare("INSERT INTO assignments VALUES (?, ?)");
    for (const personId of personIds) assign.run(id, personId);
  });
}

export function changeStatus(id: unknown, status: unknown) {
  requireValue(status === "open" || status === "closed");
  const sessionId = text(id, 80);
  transaction((db) => {
    const row = db.prepare("SELECT * FROM assessments WHERE id = ?").get(sessionId);
    requireValue(row, "missing", 404);
    const current = storedSession(row, firmDay());
    if (current.status === status) return;
    requireValue(status === "open" ? current.status === "draft" && current.closes >= firmDay() : current.status === "open", "invalid_status", 409);
    db.prepare("UPDATE assessments SET status = ? WHERE id = ?").run(status, sessionId);
  });
}

export function adminState(): PilotAdmin {
  const db = database();
  const today = firmDay();
  return {
    role: "admin", today,
    employees: db.prepare("SELECT * FROM employees ORDER BY name").all() as EmployeeRecord[],
    data: {
      questions: db.prepare("SELECT body FROM questions ORDER BY rowid DESC").all().map((row) => JSON.parse(String(row.body))),
      sessions: db.prepare("SELECT * FROM assessments ORDER BY rowid DESC").all().map((row) => storedSession(row, today)),
      results: db.prepare("SELECT result FROM attempts WHERE result IS NOT NULL ORDER BY rowid DESC").all().map((row) => JSON.parse(String(row.result))),
    },
  };
}

const assignedSessions = `
  SELECT a.status, a.body, t.result
  FROM assignments x
  JOIN assessments a ON a.id = x.assessment_id
  LEFT JOIN attempts t ON t.assessment_id = a.id AND t.employee_id = x.employee_id
  WHERE x.employee_id = ? AND a.status != 'draft'
`;

export function employeeState(employee: EmployeeRecord): PilotEmployee {
  const today = firmDay();
  const results: Result[] = [];
  const sessions = database().prepare(assignedSessions + " ORDER BY a.rowid DESC").all(employee.id).map((row): AssignedSession => {
    const { id, name, date, opens, closes, type, status, questions } = storedSession(row, today);
    if (status === "closed" && row.result) results.push(JSON.parse(String(row.result)));
    return { id, name, date, opens, closes, type, status, questionCount: questions.length, submitted: Boolean(row.result) };
  });
  const { id, name, team } = employee;
  return { role: "employee", today, person: { id, name, team }, sessions, results };
}

function getAssignment(db: DatabaseSync, employee: EmployeeRecord, id: string) {
  const row = db.prepare(assignedSessions + " AND a.id = ?").get(employee.id, id);
  requireValue(row, "missing", 404);
  return storedSession(row, firmDay());
}

export function inviteRecipient(sessionId: unknown, employeeId: unknown) {
  const db = database();
  const id = text(sessionId, 80);
  const personId = text(employeeId, 80);
  const employee = db.prepare("SELECT * FROM employees WHERE id = ?").get(personId) as EmployeeRecord | undefined;
  requireValue(employee, "missing", 404);
  const session = getAssignment(db, employee, id);
  requireValue(session.status === "open", "invalid_status", 409);
  return { employee, session };
}

export function startAttempt(employee: EmployeeRecord, sessionId: unknown): PilotAttempt {
  const id = text(sessionId, 80);
  return transaction((db) => {
    const session = getAssignment(db, employee, id);
    requireValue(isAcceptingSubmissions(session, firmDay()), "outside_window", 409);
    const attempt = db.prepare("SELECT result FROM attempts WHERE assessment_id = ? AND employee_id = ?").get(id, employee.id);
    requireValue(!attempt?.result, "already_submitted", 409);
    db.prepare("INSERT INTO attempts (assessment_id, employee_id, started) VALUES (?, ?, ?) ON CONFLICT DO NOTHING")
      .run(id, employee.id, new Date().toISOString());
    return {
      sessionId: id,
      questions: session.questions.map(({ id, text, category, options }) => ({ id, text, category, options })),
    };
  });
}

export function submitAttempt(employee: EmployeeRecord, sessionId: unknown, selections: unknown) {
  const id = text(sessionId, 80);
  requireValue(Array.isArray(selections));
  transaction((db) => {
    const session = getAssignment(db, employee, id);
    const attempt = db.prepare("SELECT started, result FROM attempts WHERE assessment_id = ? AND employee_id = ?").get(id, employee.id);
    requireValue(attempt, "start_first", 409);
    // A retry after a lost response preserves the original submission.
    if (attempt.result) return;
    requireValue(isAcceptingSubmissions(session, firmDay()), "outside_window", 409);
    requireValue(selections.length === session.questions.length);
    const answers = session.questions.map((question, index) => {
      const selected = selections[index] as number;
      requireValue(Number.isInteger(selected) && selected >= 0 && selected < question.options.length);
      return { question, selected };
    });
    const person = session.participants.find(({ id }) => id === employee.id)!;
    const result: Result = {
      sessionId: id, person, started: String(attempt.started), submitted: new Date().toISOString(),
      score: answers.filter(({ question, selected }) => question.correct === selected).length,
      total: answers.length, answers,
    };
    db.prepare("UPDATE attempts SET result = ? WHERE assessment_id = ? AND employee_id = ?")
      .run(JSON.stringify(result), id, employee.id);
  });
}
