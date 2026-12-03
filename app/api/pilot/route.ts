import { after, NextRequest, NextResponse } from "next/server";
import { account, isAdministrator, loginCookie, loginSeconds, origin, redeemLink, sendSignInLink, signInDelivery, signedIn, signOut } from "../../server/pilot-auth";
import { addSampleQuestions, adminState, changeStatus, deleteQuestion, emailAddress, employeeState, inviteRecipient, PilotError, requireValue, saveEmployee, saveQuestion, saveSession, startAttempt, submitAttempt } from "../../server/pilot-service";

function json(body: object, status = 200) {
  return NextResponse.json(body, { status, headers: { "Cache-Control": "private, no-store" } });
}

function failure(error: unknown) {
  if (error instanceof PilotError) return json({ error: error.message }, error.status);
  console.error("Assessment API request failed:", error instanceof Error ? error.name : "Unknown");
  return json({ error: "unavailable" }, 500);
}

async function parseBody(request: NextRequest): Promise<Record<string, unknown>> {
  requireValue(request.headers.get("content-type")?.toLowerCase().startsWith("application/json"));
  requireValue(request.body);
  const reader = request.body.getReader();
  const decoder = new TextDecoder();
  let length = 0;
  let body = "";
  while (true) {
    const chunk = await reader.read();
    if (chunk.done) break;
    length += chunk.value.byteLength;
    if (length > 64_000) {
      await reader.cancel();
      throw new PilotError("invalid", 413);
    }
    body += decoder.decode(chunk.value, { stream: true });
  }
  try {
    const payload: unknown = JSON.parse(body + decoder.decode());
    requireValue(payload && typeof payload === "object" && !Array.isArray(payload));
    return payload as Record<string, unknown>;
  } catch {
    throw new PilotError("invalid");
  }
}

export function GET(request: NextRequest) {
  const cookie = request.cookies.get(loginCookie)?.value;
  try {
    origin();
    const actor = signedIn(cookie);
    if (!actor) return json({ role: "signed-out" });
    return json(actor.role === "admin" ? adminState() : employeeState(actor.employee));
  } catch (error) {
    return failure(error);
  }
}

export async function POST(request: NextRequest) {
  try {
    const app = origin();
    requireValue(request.headers.get("origin") === app.origin, "forbidden", 403);
    const cookie = request.cookies.get(loginCookie)?.value;
    const body = await parseBody(request);
    const action = body.action;
    const options = { httpOnly: true, secure: app.protocol === "https:", sameSite: "strict" as const, path: "/", maxAge: loginSeconds };
    if (action === "request-link") {
      const email = emailAddress(body.email);
      const delivery = signInDelivery();
      after(async () => {
        try {
          if (account(email)) await sendSignInLink(email);
        } catch {
          console.error("Assessment sign-in email unavailable");
        }
      });
      return json({ delivery });
    }
    if (action === "redeem-link") {
      const token = redeemLink(body.token, cookie);
      const response = json({ ok: true });
      response.cookies.set(loginCookie, token, options);
      return response;
    }
    if (action === "sign-out") {
      signOut(cookie);
      const response = json({ ok: true });
      response.cookies.set(loginCookie, "", { ...options, maxAge: 0 });
      return response;
    }
    const actor = signedIn(cookie);
    requireValue(actor, "sign_in", 401);
    if (actor.role === "employee") {
      if (action === "start-attempt") return json(startAttempt(actor.employee, body.id));
      if (action === "submit-attempt") {
        submitAttempt(actor.employee, body.id, body.selections);
        return json({ ok: true });
      }
      throw new PilotError("forbidden", 403);
    }
    switch (action) {
      case "add-employee":
        requireValue(!isAdministrator(emailAddress(body.email)), "employee_exists", 409);
        saveEmployee(body);
        break;
      case "save-question":
        saveQuestion(body);
        break;
      case "delete-question":
        deleteQuestion(body.id);
        break;
      case "add-sample-questions":
        addSampleQuestions();
        break;
      case "save-session":
        saveSession(body);
        break;
      case "change-status":
        changeStatus(body.id, body.status);
        break;
      case "invite": {
        const { employee, session } = inviteRecipient(body.id, body.employeeId);
        const sent = await sendSignInLink(employee.email, session.name.join(" / "));
        requireValue(sent, "recent_link", 429);
        break;
      }
      default:
        throw new PilotError("invalid");
    }
    return json(adminState());
  } catch (error) {
    return failure(error);
  }
}
