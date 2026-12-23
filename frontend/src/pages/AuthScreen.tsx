// La entrada: iniciar sesión, crear cuenta y "Olvidé mi contraseña". También decide, al abrir la app, si ya tenés sesión.
import { type FormEvent, type ReactNode, useEffect, useState } from "react";
import type { OwnUser } from "../../../shared/types.ts";
import { Logo } from "../components/Logo.tsx";
import { PasswordField } from "../components/PasswordField.tsx";
import { NoticeDialog } from "../dialogs/AccountDialogs.tsx";
import { getLang, setLang, tr } from "../i18n/index.tsx";
import { api, errorText } from "../lib/api.ts";
import { reduceMotion } from "../lib/motion.ts";
import { useApp } from "../state/app.ts";

type Step = { name: "login" | "register" | "forgot" } | { name: "reset"; token: string };
interface Note {
  title: string;
  text: string;
}

// Los enlaces de los correos sirven una sola vez: el código se saca de la barra para que no quede en el historial.
function takeParam(name: string) {
  const value = new URLSearchParams(location.search).get(name);
  if (value) history.replaceState(null, "", location.pathname + location.hash);
  return value;
}

export function AuthScreen() {
  const { me, enter, openModal, toast } = useApp();
  const [ready, setReady] = useState(false);
  const [step, setStep] = useState<Step>({ name: "login" });
  const [note, setNote] = useState<Note | null>(null);
  // Sin el envío de correos configurado no se ofrece "¿Olvidaste tu contraseña?": el enlace no llegaría nunca.
  const [canSendEmail, setCanSendEmail] = useState(false);
  const [login, setLogin] = useState("");

  const start = async () => {
    const token = takeParam("clave"); // viene del correo de "Olvidé mi contraseña"
    if (token) {
      setCanSendEmail(true);
      setStep({ name: "reset", token });
      setReady(true);
      return;
    }
    const verified = await verifyFromLink();
    let user: OwnUser | null = null;
    try {
      const d = await api<{ user: OwnUser | null; canSendEmail: boolean }>("/api/me");
      setCanSendEmail(d.canSendEmail);
      user = d.user;
    } catch {}
    if (user) await enter(user);
    setReady(true);
    if (!verified) return;
    if (user) openModal(<NoticeDialog title={verified.title} text={verified.text} />);
    else setNote({ ...verified, text: verified.text + (verified.ok ? " " + tr("Iniciá sesión para seguir.") : "") });
  };
  useEffect(() => void start(), []);

  const goToStep = (next: Step) => {
    setNote(null);
    setStep(next);
  };
  const signIn = async (user: OwnUser) => {
    setNote(null);
    setLogin("");
    await enter(user);
  };
  const isStart = step.name === "login" || step.name === "register";
  const tab = (name: "login" | "register", label: string) => (
    <button className={"auth-tab" + (step.name === name ? " active" : "")} onClick={() => setStep({ name })}>
      {label}
    </button>
  );
  const lang = (code: "es" | "en", label: string) => (
    <button type="button" lang={code} aria-pressed={getLang() === code} onClick={() => setLang(code)}>
      {label}
    </button>
  );
  const visible = ready && !me;

  return (
    <div className={"auth-screen" + (visible ? " visible" : "")}>
      <AuthArt playing={visible} />
      <div className="auth-panel">
        <div className="auth-lang">
          {lang("es", "Español")}
          {lang("en", "English")}
        </div>
        <div className="auth-logo">
          <Logo /> bookish
        </div>
        <div className="auth-copy">
          <div className="eyebrow">{tr("TU VIDA, EN LIBROS")}</div>
          <h1>
            {tr("Hay lugar para")}
            <br />
            {tr("otra historia.")}
          </h1>
          <p>
            {tr(
              "Guardá tus lecturas, encontrá gente con tus mismos libros y compartí lo que te hizo sentir cada página.",
            )}
          </p>
        </div>
        {note && (
          <div className="auth-note" role="status">
            <strong>{note.title}</strong>
            <span>{note.text}</span>
          </div>
        )}
        {isStart && (
          <div className="auth-tabs">
            {tab("login", tr("Iniciar sesión"))}
            {tab("register", tr("Crear cuenta"))}
          </div>
        )}
        {isStart ? (
          <EnterForm
            isNew={step.name === "register"}
            login={login}
            setLogin={setLogin}
            onForgot={canSendEmail ? () => goToStep({ name: "forgot" }) : undefined}
            onEnter={async (user, emailSent) => {
              await signIn(user);
              if (emailSent) toast(tr("Te mandamos un correo para confirmar tu cuenta"));
            }}
          />
        ) : step.name === "reset" ? (
          <ResetForm
            token={step.token}
            onBack={() => goToStep({ name: "login" })}
            onDone={async (user) => {
              goToStep({ name: "login" });
              await signIn(user);
              toast(tr("Contraseña cambiada"));
            }}
          />
        ) : (
          <ForgotForm
            login={login}
            onBack={() => goToStep({ name: "login" })}
            onSent={() => {
              setStep({ name: "login" });
              setNote({
                title: tr("Revisá tu correo"),
                text: tr(
                  "Si hay una cuenta con ese dato, te mandamos un enlace que dura 1 hora. Si no lo ves en unos minutos, fijate en spam o pedí otro.",
                ),
              });
            }}
          />
        )}
        <div className="auth-foot">
          {tr("Un espacio amable para tu amor por los libros")} <span>♡</span>
        </div>
      </div>
    </div>
  );
}

async function verifyFromLink() {
  const token = takeParam("verificar");
  if (!token) return null;
  try {
    const { email } = await api<{ email: string }>("/api/email/verify", { method: "POST", body: { token } });
    return { ok: true, title: tr("Correo confirmado"), text: tr("{email} ya es el correo de tu cuenta.", { email }) };
  } catch (e) {
    return { ok: false, title: tr("No pudimos confirmar tu correo"), text: errorText(e) };
  }
}

// Manda un formulario y guarda el error para mostrarlo abajo del botón.
function useAuthForm(send: (data: FormData) => Promise<void>) {
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  const onSubmit = async (e: FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    if (busy) return;
    setError("");
    setBusy(true);
    try {
      await send(new FormData(e.currentTarget));
    } catch (err) {
      setError(errorText(err));
    }
    setBusy(false);
  };
  return { error, setError, busy, onSubmit };
}
function SubmitButton({ busy, children }: { busy: boolean; children: ReactNode }) {
  return (
    <button className="button primary auth-submit" disabled={busy}>
      {children} <span>→</span>
    </button>
  );
}

interface EnterProps {
  isNew: boolean; // true: crear cuenta
  login: string;
  setLogin: (login: string) => void;
  onForgot?: () => void;
  onEnter: (user: OwnUser, emailSent?: boolean) => Promise<void>;
}
function EnterForm({ isNew, login, setLogin, onForgot, onEnter }: EnterProps) {
  const [password, setPassword] = useState("");
  const form = useAuthForm(async (data) => {
    const body = isNew
      ? { username: login.replace(/^@/, ""), email: data.get("email"), password, displayName: data.get("displayName") }
      : { login, password };
    const d = await api<{ user: OwnUser; emailSent?: boolean }>(isNew ? "/api/register" : "/api/login", {
      method: "POST",
      body,
    });
    setPassword("");
    await onEnter(d.user, d.emailSent);
  });
  useEffect(() => form.setError(""), [isNew]);
  return (
    <form onSubmit={form.onSubmit}>
      {isNew && (
        <div className="field">
          <label htmlFor="auth-name">{tr("¿Cómo te llamamos?")}</label>
          <input id="auth-name" name="displayName" placeholder={tr("Tu nombre")} />
        </div>
      )}
      <div className="field">
        <label htmlFor="auth-login">{tr("Usuario o email")}</label>
        <input
          id="auth-login"
          placeholder={isNew ? tr("@tuusuario") : tr("@tuusuario o tu email")}
          autoComplete="username"
          required
          value={login}
          onChange={(e) => setLogin(e.target.value)}
        />
      </div>
      {isNew && (
        <div className="field">
          <label htmlFor="auth-email">{tr("Email")}</label>
          <input
            id="auth-email"
            name="email"
            type="email"
            placeholder={tr("hola@ejemplo.com")}
            autoComplete="email"
            required
          />
        </div>
      )}
      <div className="field">
        <label htmlFor="auth-password">{tr("Contraseña")}</label>
        <input
          id="auth-password"
          type="password"
          placeholder={tr("Al menos 8 caracteres")}
          autoComplete={isNew ? "new-password" : "current-password"}
          required
          value={password}
          onChange={(e) => setPassword(e.target.value)}
        />
      </div>
      <SubmitButton busy={form.busy}>{isNew ? tr("Crear mi cuenta") : tr("Entrar a Bookish")}</SubmitButton>
      <div className="auth-error" role="alert">
        {form.error}
      </div>
      {onForgot && !isNew && (
        <button type="button" className="text-btn forgot-link" onClick={onForgot}>
          {tr("¿Olvidaste tu contraseña?")}
        </button>
      )}
    </form>
  );
}

function BackButton({ onClick }: { onClick: () => void }) {
  return (
    <button type="button" className="text-btn" onClick={onClick}>
      {tr("← Volver a iniciar sesión")}
    </button>
  );
}

function ForgotForm({ login, onSent, onBack }: { login: string; onSent: () => void; onBack: () => void }) {
  const form = useAuthForm(async (data) => {
    await api("/api/password/forgot", { method: "POST", body: { login: data.get("login") } });
    onSent();
  });
  return (
    <form className="auth-step" onSubmit={form.onSubmit}>
      <h2>{tr("¿Olvidaste tu contraseña?")}</h2>
      <p>{tr("Te mandamos un enlace por correo para que elijas otra.")}</p>
      <div className="field">
        <label htmlFor="step-login">{tr("Usuario o email")}</label>
        <input
          id="step-login"
          name="login"
          placeholder={tr("@tuusuario o tu email")}
          autoComplete="username"
          required
          autoFocus
          defaultValue={login}
        />
      </div>
      <SubmitButton busy={form.busy}>{tr("Mandarme el enlace")}</SubmitButton>
      <div className="auth-error" role="alert">
        {form.error}
      </div>
      <BackButton onClick={onBack} />
    </form>
  );
}

interface ResetProps {
  token: string;
  onDone: (user: OwnUser) => Promise<void>;
  onBack: () => void;
}
function ResetForm({ token, onDone, onBack }: ResetProps) {
  const form = useAuthForm(async (data) => {
    const next = data.get("next");
    if (next !== data.get("repeat")) throw Error(tr("Las contraseñas no coinciden."));
    await onDone((await api<{ user: OwnUser }>("/api/password/reset", { method: "POST", body: { token, next } })).user);
  });
  return (
    <form className="auth-step" onSubmit={form.onSubmit}>
      <h2>{tr("Elegí una contraseña nueva")}</h2>
      <p>{tr("Al guardarla entrás a tu cuenta y se cierra la sesión en tus otros dispositivos.")}</p>
      <PasswordField name="next" label={tr("Contraseña nueva")} isNew showHint />
      <PasswordField name="repeat" label={tr("Repetí la contraseña nueva")} isNew />
      <SubmitButton busy={form.busy}>{tr("Guardar y entrar")}</SubmitButton>
      <div className="auth-error" role="alert">
        {form.error}
      </div>
      <BackButton onClick={onBack} />
    </form>
  );
}

// El dibujo de la izquierda: una estantería y frases que van pasando.
const SPINES = [
  { width: 46, height: 250, background: "#566d59", text: "novela" },
  { width: 34, height: 200, background: "#a9bba9" },
  { width: 54, height: 290, background: "#3f5645", text: "ensayos" },
  { width: 40, height: 220, background: "#738b76" },
  { width: 36, height: 260, background: "#f8f9f5", border: "1px solid #c9d3c6" },
  { width: 50, height: 240, background: "#4a6350", text: "poesía" },
  { width: 38, height: 190, background: "#8aa38c" },
  { width: 44, height: 275, background: "#2f4034", text: "memorias" },
];
function AuthArt({ playing }: { playing: boolean }) {
  const [current, setCurrent] = useState(0);
  const phrases = [
    tr("Tus lecturas, en un diario"),
    tr("Frases que no se pierden"),
    tr("Tu estantería, en papel o digital"),
    tr("Gente que lee lo mismo que vos"),
  ];
  useEffect(() => {
    if (!playing || reduceMotion()) return;
    const timer = setInterval(() => setCurrent((n) => (n + 1) % phrases.length), 3200);
    return () => clearInterval(timer);
  }, [playing]);
  return (
    <div className="auth-art">
      <div className="auth-art-inner">
        <div className="auth-shelf" aria-hidden="true">
          {SPINES.map(({ text, ...style }, i) => (
            <div className="spine" key={i} style={{ "--n": i, ...style }}>
              {text && tr(text)}
            </div>
          ))}
        </div>
        <p className="auth-caption">{tr("Tu estantería, tu diario y tu gente lectora.")}</p>
        <div className="auth-ticker" aria-hidden="true">
          {phrases.map((text, i) => (
            <div className={"t-item" + (i === current ? " on" : "")} key={i}>
              <b>0{i + 1}</b> {text}
            </div>
          ))}
          <div className="t-dots">
            {phrases.map((_, i) => (
              <i className={i === current ? "on" : undefined} key={i} />
            ))}
          </div>
        </div>
      </div>
    </div>
  );
}
