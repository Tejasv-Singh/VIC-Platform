import { useState, useEffect } from "react";
import { ArrowLeft, ShieldCheck } from "lucide-react";
import { Brand, Theme, Form, api } from "./common";
import { roles, fields, field } from "../src/forms";
export default function Auth({ mode, session }) {
  const [hash] = useState(() => location.hash.slice(1));
  const [challenge, setChallenge] = useState(
    hash.startsWith("challenge=") ? { challenge: hash.slice(10) } : null,
  );
  const [message, setMessage] = useState(""),
    [note, setNote] = useState(
      hash === "provider-error"
        ? "Sign-in failed. Link the provider from your account settings first."
        : hash === "expired"
          ? "Your session ended. Sign in again."
          : "",
    );
  const title = challenge
    ? "Authenticator check"
    : {
        login: "Welcome back",
        register: "Create your account",
        forgot: "Reset your password",
        verify: "Verify your email",
        resend: "Request verification",
        reset: "Choose a password",
        setup: "Secure your account",
      }[mode];
  useEffect(() => {
    history.replaceState({}, "", location.pathname + location.search);
    document.title = title + " · VIC";
  }, []);
  const signup = mode === "register",
    login = mode === "login",
    role = new URLSearchParams(location.search).get("role");
  const program = new URLSearchParams(location.search).get("program");
  const choice = /^[1-9][0-9]{0,9}$/.test(program || "") ? program : null;
  const inputs = challenge
    ? fields("code:code:Six-digit_code")
    : [
        ...(signup
          ? [
              field("name", "text", "Full name"),
              field("role", "select", "I am joining as", {
                items: Object.entries(roles).slice(0, 6),
              }),
            ]
          : []),
        ...(["login", "register", "forgot", "resend"].includes(mode)
          ? fields("email:email:Email_address")
          : []),
        ...(login
          ? fields("password:password remember:checkbox:Remember_me")
          : ["setup", "reset", "register"].includes(mode)
            ? fields("password:newpass:New_password")
            : []),
      ];
  async function submit(body) {
    if (challenge) body.challenge = challenge.challenge;
    else if (["setup", "reset", "verify"].includes(mode)) body.token = hash;
    if (signup && choice && body.role === "startup_founder")
      body.program = Number(choice);
    const out = await api("auth/" + (challenge ? "challenge" : mode), body);
    if (out.challenge) {
      setNote("");
      setChallenge(out);
      return;
    }
    if (login || challenge) {
      location.replace(
        choice ? "/dashboard/programs?program=" + choice : "/dashboard",
      );
      return;
    }
    const pending =
      out.approval === "pending"
        ? " A reviewer must approve your role before you can sign in."
        : "";
    setMessage(
      {
        register: "Check your inbox and confirm your email.",
        verify: "Your email has been verified.",
        forgot: "If the address is eligible, a reset link is on its way.",
        resend: "If verification is needed, a new link is on its way.",
        setup: "Password set. Sign in to enroll your authenticator.",
        reset: "Your password has changed. Sign in again.",
      }[mode] + pending,
    );
  }
  return (
    <div className="authpage">
      <header className="split">
        <Brand />
        <Theme />
      </header>
      <main className="authbox card stack">
        <div className="kicker">
          <span />
          Member access
        </div>
        <h1>{message ? "Next steps" : title}</h1>
        {message ? (
          <div role="status" className="stack">
            <p>{message}</p>
            <a
              className="button primary"
              href={choice ? "/login?program=" + choice : "/login"}
            >
              Go to sign in
            </a>
          </div>
        ) : signup && !session.registration ? (
          <p>Registration is closed.</p>
        ) : (
          <>
            {note && (
              <p className="error" role="alert">
                {note}
              </p>
            )}
            {challenge?.secret && (
              <p>
                In an authenticator app, add a time-based entry using this
                private key. Enter the current code.
                <code>{challenge.secret}</code>
              </p>
            )}
            {signup && (
              <p>
                Verify your email to start. All roles except founders also need
                approval. Read the{" "}
                <a href="/privacy" target="_blank" rel="noopener">
                  privacy notice
                </a>{" "}
                and{" "}
                <a href="/terms" target="_blank" rel="noopener">
                  terms
                </a>{" "}
                before joining.
              </p>
            )}
            {mode === "forgot" && (
              <p>
                Enter your account email to request a private, single-use link.
              </p>
            )}
            {mode === "verify" && (
              <p>Confirm that you requested this account.</p>
            )}
            <Form
              key={challenge ? "otp" : mode}
              spec={inputs}
              initial={{ role: role || "startup_founder" }}
              submit={submit}
              button={
                challenge
                  ? "Verify code"
                  : {
                      login: "Sign in",
                      register: "Create account",
                      verify: "Confirm email",
                      resend: "Send verification",
                      forgot: "Send reset link",
                      reset: "Set password",
                      setup: "Set password",
                    }[mode]
              }
            />
            {login &&
              !challenge &&
              session.providers.map((p) => (
                <button
                  key={p}
                  onClick={() =>
                    api("auth/oauth/start", { provider: p })
                      .then((x) => location.assign(x.url))
                      .catch((x) => setNote(x.message))
                  }
                >
                  Sign in with {p === "google" ? "Google" : "Microsoft"}
                </button>
              ))}
            {!challenge && login ? (
              <div className="split authlinks">
                {session.registration && <a href="/register">Create account</a>}
                <a href="/forgot">Forgot password?</a>
                <a href="/resend">Resend verification</a>
              </div>
            ) : (
              <a
                className="authlinks"
                href={choice ? "/login?program=" + choice : "/login"}
              >
                <ArrowLeft /> Back to sign in
              </a>
            )}
          </>
        )}
      </main>
      <footer>
        <ShieldCheck /> Virtual Incubation Center
        <div className="actions">
          <a href="/privacy">Privacy</a>
          <a href="/terms">Terms of use</a>
          <a href="/contact">Help</a>
        </div>
      </footer>
    </div>
  );
}
