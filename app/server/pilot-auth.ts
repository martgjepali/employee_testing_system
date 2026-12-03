import { createHash, randomBytes } from "node:crypto";
import { database, transaction } from "./pilot-db";
import { employeeByEmail, PilotError, requireValue } from "./pilot-service";

export const loginCookie = "assessment_login";
export const loginSeconds = 8 * 60 * 60;
const minute = 60_000;

function digest(token: string) {
  return createHash("sha256").update(token).digest("hex");
}

export function origin() {
  const value = process.env.ASSESSMENT_ORIGIN;
  requireValue(value, "not_configured", 503);
  let url: URL;
  try {
    url = new URL(value);
  } catch {
    throw new PilotError("not_configured", 503);
  }
  requireValue(url.origin === value && (url.protocol === "https:" || isLoopback(url)), "not_configured", 503);
  return url;
}

function isLoopback(url: URL) {
  return url.protocol === "http:" && ["localhost", "127.0.0.1", "[::1]"].includes(url.hostname);
}

export function isAdministrator(email: string) {
  return (process.env.ASSESSMENT_ADMIN_EMAILS ?? "").split(",").some((item) => item.trim().toLowerCase() === email);
}

export function account(email: string) {
  if (isAdministrator(email)) return { role: "admin" as const };
  const employee = employeeByEmail(email);
  return employee && { role: "employee" as const, employee };
}

export function signInDelivery() {
  const app = origin();
  if (process.env.NODE_ENV === "development" && process.env.ASSESSMENT_LOCAL_MAIL === "1" && isLoopback(app)) return "local";
  requireValue(process.env.RESEND_API_KEY && process.env.ASSESSMENT_FROM, "mail_not_configured", 503);
  return "email";
}

export async function sendSignInLink(email: string, assessment?: string) {
  const mode = signInDelivery();
  const token = randomBytes(32).toString("base64url");
  const hash = digest(token);
  const now = Date.now();
  const created = transaction((db) => {
    db.prepare("DELETE FROM sign_in_links WHERE expires <= ?").run(now);
    const recent = db.prepare("SELECT 1 FROM sign_in_links WHERE email = ? AND created > ?").get(email, now - minute);
    if (recent) return false;
    const expires = now + minute * (assessment ? 24 * 60 : 20);
    db.prepare("INSERT INTO sign_in_links VALUES (?, ?, ?, ?)").run(hash, email, now, expires);
    return true;
  });
  if (!created) return false;

  const url = new URL("/pilot", origin());
  url.hash = new URLSearchParams({ signIn: token }).toString();
  const subject = assessment ? "Assessment invitation / Invito alla valutazione" : "Assessment sign-in / Accesso alle valutazioni";
  const message = assessment
    ? `You have been assigned: ${assessment}.\nTi è stata assegnata la valutazione: ${assessment}.\n\nThis link expires in 24 hours. / Il link scade tra 24 ore.`
    : "Use this one-time link within 20 minutes. / Usa questo link monouso entro 20 minuti.";
  try {
    if (mode === "local") {
      console.info(`[assessment local mail] ${email} ${url.href}`);
    } else {
      const response = await fetch("https://api.resend.com/emails", {
        method: "POST",
        headers: {
          Authorization: `Bearer ${process.env.RESEND_API_KEY}`,
          "Content-Type": "application/json",
        },
        body: JSON.stringify({ from: process.env.ASSESSMENT_FROM, to: [email], subject, text: `${message}\n\n${url.href}` }),
        signal: AbortSignal.timeout(10_000),
      });
      if (!response.ok) throw new Error("mail provider rejected delivery");
    }
    return true;
  } catch {
    database().prepare("DELETE FROM sign_in_links WHERE digest = ?").run(hash);
    throw new PilotError("mail_failed", 502);
  }
}

export function redeemLink(input: unknown, previous?: string) {
  requireValue(typeof input === "string" && /^[\w-]{43}$/.test(input), "invalid_link", 401);
  const credential = randomBytes(32).toString("base64url");
  const now = Date.now();
  transaction((db) => {
    const row = db.prepare("SELECT email FROM sign_in_links WHERE digest = ? AND expires > ?").get(digest(input), now);
    requireValue(typeof row?.email === "string" && account(row.email), "invalid_link", 401);
    db.prepare("DELETE FROM sign_in_links WHERE digest = ?").run(digest(input));
    db.prepare("DELETE FROM logins WHERE expires <= ?").run(now);
    if (previous) db.prepare("DELETE FROM logins WHERE digest = ?").run(digest(previous));
    db.prepare("INSERT INTO logins VALUES (?, ?, ?)").run(digest(credential), row.email, now + loginSeconds * 1000);
  });
  return credential;
}

export function signedIn(token?: string) {
  if (!token) return;
  const row = database().prepare("SELECT email FROM logins WHERE digest = ? AND expires > ?").get(digest(token), Date.now());
  return typeof row?.email === "string" ? account(row.email) : undefined;
}

export function signOut(token?: string) {
  if (token) database().prepare("DELETE FROM logins WHERE digest = ?").run(digest(token));
}
