"use client";

import Link from "next/link";
import { useCallback, useEffect, useRef, useState, type FormEvent } from "react";
import { Icon, translator } from "../assessment-ui";
import type { Language } from "../assessment-data";
import { pilotRequest, type PilotState, type PilotStatus, type SignInDelivery } from "../pilot-contract";
import { AssessmentWorkspace, pilotError } from "../workspace";

export function PilotWorkspace() {
  const [state, setState] = useState<PilotState>();
  const [ready, setReady] = useState(false);
  const [token, setToken] = useState("");
  const [delivery, setDelivery] = useState<SignInDelivery>();
  const [error, setError] = useState<unknown>();
  const [pending, setPending] = useState(false);
  const [language, setLanguage] = useState<Language>("en");
  const revision = useRef(0);
  const t = translator(language);

  const update = useCallback((next?: PilotState) => {
    revision.current += 1;
    setState(next);
  }, []);

  useEffect(() => {
    let mounted = true;
    const readLink = () => new URLSearchParams(window.location.hash.slice(1)).get("signIn");
    function linkChanged() {
      const signIn = readLink();
      setToken(signIn ?? "");
      if (signIn) {
        setError(undefined);
        update();
      }
    }
    async function load() {
      const version = revision.current;
      try {
        const result = await pilotRequest<PilotStatus>();
        if (mounted && revision.current === version && !readLink() && result.role !== "signed-out") setState(result);
      } catch (error) {
        if (mounted && revision.current === version) setError(error);
      } finally {
        if (!mounted) return;
        setToken(readLink() ?? "");
        setReady(true);
      }
    }
    window.addEventListener("hashchange", linkChanged);
    void load();
    return () => {
      mounted = false;
      window.removeEventListener("hashchange", linkChanged);
    };
  }, [update]);

  const role = state?.role;
  useEffect(() => {
    if (!role) return;
    let mounted = true;
    let refreshing = false;
    async function refresh() {
      if (refreshing || document.visibilityState === "hidden") return;
      refreshing = true;
      const version = revision.current;
      try {
        const next = await pilotRequest<PilotStatus>();
        if (!mounted || revision.current !== version) return;
        if (next.role === "signed-out") {
          setError(new Error("sign_in"));
          update();
        } else setState(next);
      } catch {
        // A transient refresh failure leaves the current workspace available.
      } finally {
        refreshing = false;
      }
    }
    const interval = window.setInterval(refresh, 20_000);
    window.addEventListener("focus", refresh);
    return () => {
      mounted = false;
      window.clearInterval(interval);
      window.removeEventListener("focus", refresh);
    };
  }, [role, update]);

  useEffect(() => {
    if (!role) document.documentElement.lang = language;
  }, [language, role]);

  async function signIn(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (pending) return;
    setError(undefined);
    setDelivery(undefined);
    setPending(true);
    try {
      if (token) {
        await pilotRequest("redeem-link", { token });
        window.history.replaceState(null, "", window.location.pathname);
        setToken("");
        const next = await pilotRequest<PilotStatus>();
        if (next.role === "signed-out") throw new Error("sign_in");
        update(next);
      } else {
        const fields = new FormData(event.currentTarget);
        const result = await pilotRequest<{ delivery: SignInDelivery }>("request-link", { email: fields.get("email") });
        setDelivery(result.delivery);
      }
    } catch (error) {
      setError(error);
      if (error instanceof Error && error.message === "invalid_link") {
        window.history.replaceState(null, "", window.location.pathname);
        setToken("");
      }
    } finally {
      setPending(false);
    }
  }

  if (state) return <AssessmentWorkspace key={state.role} pilot={state} onUpdate={update} onSignOut={async () => {
    await pilotRequest("sign-out");
    update();
  }} />;

  return <main className="pilot-sign-in">
    <div className="pilot-toolbar">
      <Link className="text-button" href="/"><Icon name="back" size={17} />{t("Back to demo", "Torna alla demo")}</Link>
      <label className="language"><Icon name="globe" size={18} /><span className="sr-only">{t("Language", "Lingua")}</span>
        <select value={language} onChange={(event) => setLanguage(event.target.value as Language)}><option value="en">EN</option><option value="it">IT</option></select>
      </label>
    </div>
    <form className="panel editor" onSubmit={signIn}>
      <span className="brand-mark"><Icon name="mark" size={23} /></span>
      <div className="page-heading"><div><h1>{t("Sign in to assessments", "Accedi alle valutazioni")}</h1>
        <p>{token ? t("Confirm to use your one-time sign-in link.", "Conferma per usare il link di accesso monouso.")
          : t("Enter your work email to request a one-time sign-in link.", "Inserisci l’email di lavoro per richiedere un link di accesso monouso.")}</p></div></div>
      {!token && <label>{t("Work email", "Email di lavoro")}<input name="email" type="email" autoComplete="email" required maxLength={254} /></label>}
      {error !== undefined && <p className="error" role="alert">{pilotError(error, t)}</p>}
      {!token && delivery && <p className="notice" role="status">{delivery === "local"
        ? t("Local mail is on. If your email is registered, open the sign-in link from the terminal running the dev server.", "L’invio locale è attivo. Se l’email è registrata, apri il link di accesso dal terminale del server di sviluppo.")
        : t("If your email is registered, check your inbox for the sign-in link.", "Se l’email è registrata, controlla la posta in arrivo per il link di accesso.")}</p>}
      <div className="form-actions"><button className="button primary" disabled={!ready || pending} type="submit">
        {pending ? t("Please wait…", "Attendi…") : token ? t("Continue to assessments", "Vai alle valutazioni") : t("Send sign-in link", "Invia link di accesso")}<Icon name="arrow" size={18} />
      </button></div>
    </form>
  </main>;
}
