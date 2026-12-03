import type { Participant, Question, Result, Session, WorkspaceData } from "./assessment-data";

export type EmployeeRecord = Participant & { email: string };
export type TestQuestion = Omit<Question, "correct">;
export type AssignedSession = Omit<Session, "questions" | "participants"> & {
  questionCount: number;
  submitted: boolean;
};
export type PilotAdmin = { role: "admin"; data: WorkspaceData; employees: EmployeeRecord[]; today: string };
export type PilotEmployee = {
  role: "employee";
  person: Participant;
  sessions: AssignedSession[];
  results: Result[];
  today: string;
};
export type PilotState = PilotAdmin | PilotEmployee;
export type PilotStatus = PilotState | { role: "signed-out" };
export type SignInDelivery = "local" | "email";
export type PilotAttempt = { sessionId: string; questions: TestQuestion[] };

export async function pilotRequest<T>(action?: string, fields?: object): Promise<T> {
  const response = await fetch("/api/pilot", action ? {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ ...fields, action }),
  } : { cache: "no-store" });
  if (!response.ok) {
    const payload = await response.json().catch(() => ({}));
    throw new Error(typeof payload.error === "string" ? payload.error : "unavailable");
  }
  return response.json() as Promise<T>;
}
