import { useEffect, useState, type FormEvent } from "react";
import {
  Link,
  useLocation,
  useNavigate,
  useSearchParams,
} from "react-router-dom";
import { useAuth } from "./auth";
import { useStore } from "./store";
import { api, ApiError } from "./services/api";
import { Button } from "./components";
import { LegalFooter } from "./LegalPages";
import { LEGAL } from "./legal";

export function EntryHeader() {
  const { user } = useAuth();
  return (
    <header className="entry-header">
      <Link to="/" className="fl-brand">
        <span aria-hidden="true">≋</span>PlaylistLab
      </Link>
      <nav aria-label="Konto">
        {user ? (
          <Link to="/playlists" className="ux-entry-cta">
            Moje plany
          </Link>
        ) : (
          <>
            <Link to="/login">Zaloguj się</Link>
            <Link to="/register" className="ux-entry-cta">
              Załóż konto
            </Link>
          </>
        )}
      </nav>
    </header>
  );
}

/** Decorative preview of the planner, built from real UI pieces (no screenshots). */
function PlannerPreview() {
  const rows: [string, string, string, string][] = [
    ["≋", "Jingle otwarcia", "Jingle", "0:15"],
    ["◎", "Dobry wieczór", "Wejście prowadzącego", "1:00"],
    ["♪", "Midnight Current", "Nova District", "4:32"],
    ["♪", "Velvet Orbit", "Luma & Co.", "5:18"],
  ];
  return (
    <div className="ux-preview" aria-hidden="true">
      <div className="ux-preview-head">
        <span className="ux-preview-cover">≋</span>
        <div>
          <span>AUDYCJA RADIOWA</span>
          <strong>Nocne pasmo</strong>
          <small>Start 22:00 · 4 pozycje · 11:05</small>
        </div>
      </div>
      <div className="ux-preview-bar">
        <i style={{ width: "6%" }} className="k-jingle" />
        <i style={{ width: "14%" }} className="k-talk" />
        <i style={{ width: "38%" }} className="k-song" />
        <i style={{ width: "42%" }} className="k-song2" />
      </div>
      <ol>
        {rows.map(([icon, title, sub, time], i) => (
          <li key={title}>
            <b>{i + 1}</b>
            <span
              className={
                "ux-preview-icon" +
                (icon === "♪" ? " is-song" : icon === "≋" ? " is-jingle" : "")
              }
            >
              {icon}
            </span>
            <span className="ux-preview-title">
              {title}
              <small>{sub}</small>
            </span>
            <em>{time}</em>
          </li>
        ))}
      </ol>
    </div>
  );
}

export function WelcomePage() {
  const location = useLocation();
  const { user } = useAuth();
  return (
    <div className="entry-page">
      <EntryHeader />
      <main id="main" className="ux-welcome">
        <section className="ux-welcome-hero">
          <div className="ux-welcome-text">
            <span className="ux-eyebrow">PLAYLISTY I AUDYCJE RADIOWE</span>
            <h1>
              Ułóż muzykę
              <br />
              po swojemu.
            </h1>
            <p>
              Dodaj utwory, ustaw kolejność i pilnuj czasu. Prosta playlista na
              co dzień albo pełny plan audycji z wejściami i jinglami.
            </p>
            <div className="ux-welcome-actions">
              <Link to="/playlists" className="button">
                {user ? "Przejdź do moich planów" : "Otwórz planer bez konta"}{" "}
                <span aria-hidden="true">→</span>
              </Link>
              {!user && (
                <Link to="/register" className="ux-ghost-btn">
                  Załóż konto
                </Link>
              )}
            </div>
            <small>
              {user
                ? `Zalogowano jako ${user.email}. Plany zapisują się na Twoim koncie.`
                : "Bez konta plany zapisują się na tym urządzeniu. Z kontem — na koncie, dostępne na każdym urządzeniu."}
            </small>
            {location.state?.loggedOut && (
              <div className="logout-message" role="status">
                Wylogowano. Plany z konta czekają na Twoim koncie — zaloguj się, aby
                do nich wrócić.
              </div>
            )}
          </div>
          <PlannerPreview />
        </section>
        <section className="ux-features" aria-label="Co potrafi PlaylistLab">
          <article>
            <span aria-hidden="true">♫</span>
            <h2>Playlisty</h2>
            <p>
              Układaj według energii i tempa: na trening, do pracy albo na sen.
            </p>
          </article>
          <article>
            <span aria-hidden="true" className="is-radio">
              ◉
            </span>
            <h2>Audycje radiowe</h2>
            <p>
              Muzyka, wejścia i jingle z godzinami emisji i kontrolą czasu
              pasma.
            </p>
          </article>
          <article>
            <span aria-hidden="true">⤓</span>
            <h2>Twoje dane u Ciebie</h2>
            <p>
              Pobierzesz plan do arkusza albo wydrukujesz. Nagrania zostają na
              Twoim komputerze — do wykrycia BPM trafiają do nas tylko na chwilę.
            </p>
          </article>
        </section>
      </main>
      <LegalFooter />
    </div>
  );
}

export function AccountPage({ register = false }: { register?: boolean }) {
  const auth = useAuth();
  const store = useStore();
  const navigate = useNavigate();
  const [error, setError] = useState(""),
    [busy, setBusy] = useState(false);
  const localPlans = store.localData().playlists.length;

  async function submit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    if (busy) return;
    setError("");
    const data = new FormData(e.currentTarget);
    const email = String(data.get("email") || "").trim(),
      password = String(data.get("password") || "");
    if (register) {
      const name = String(data.get("name") || "").trim();
      if (!name) return setError("Wpisz swoje imię.");
      if (password !== data.get("repeat"))
        return setError("Hasła muszą być takie same.");
      if (data.get("terms") !== "on")
        return setError("Zaakceptuj regulamin, aby założyć konto.");
    }
    setBusy(true);
    try {
      if (register) {
        const bring = data.get("bring") === "on";
        await auth.register(
          String(data.get("name")).trim(),
          email,
          password,
          bring ? store.localData() : undefined,
        );
      } else {
        await auth.login(email, password);
      }
      navigate("/playlists", { replace: true });
    } catch (err) {
      setError(
        err instanceof ApiError
          ? err.message
          : "Coś poszło nie tak. Spróbuj ponownie.",
      );
      setBusy(false);
    }
  }

  if (auth.status === "user" && auth.user)
    return (
      <div className="entry-page">
        <EntryHeader />
        <main id="main" className="entry-auth">
          <section className="entry-card">
            <span className="ux-auth-mark" aria-hidden="true">
              ≋
            </span>
            <h1>Jesteś zalogowana</h1>
            <p className="entry-subtitle">Konto: {auth.user.email}</p>
            <div className="entry-account-result">
              <Link to="/playlists" className="button">
                Przejdź do moich planów
              </Link>
            </div>
          </section>
        </main>
      </div>
    );

  return (
    <div className="entry-page">
      <EntryHeader />
      <main id="main" className="entry-auth">
        <section className="entry-card">
          <span className="ux-auth-mark" aria-hidden="true">
            ≋
          </span>
          <h1>{register ? "Załóż konto" : "Dobrze Cię widzieć"}</h1>
          <p className="entry-subtitle">
            {register
              ? "Plany zapiszą się na koncie — otworzysz je na każdym urządzeniu."
              : "Zaloguj się do PlaylistLab."}
          </p>
          {!auth.serverAvailable && (
            <div className="entry-preview-note" role="status">
              Nie możemy się teraz połączyć. Spróbuj ponownie za chwilę albo
              korzystaj bez konta.
            </div>
          )}
          <form
            className="fl-form entry-form"
            onSubmit={(e) => void submit(e)}
            aria-busy={busy}
          >
            {register && (
              <label>
                Imię
                <input
                  name="name"
                  autoComplete="given-name"
                  required
                  maxLength={100}
                  placeholder="Twoje imię"
                />
              </label>
            )}
            <label>
              E-mail
              <input
                name="email"
                type="email"
                autoComplete="email"
                required
                maxLength={254}
                placeholder="ty@przyklad.pl"
              />
            </label>
            <label>
              Hasło
              <input
                name="password"
                type="password"
                autoComplete={register ? "new-password" : "current-password"}
                required
                minLength={register ? 8 : undefined}
                maxLength={128}
                placeholder={register ? "Minimum 8 znaków" : "Twoje hasło"}
              />
            </label>
            {!register && (
              <Link to="/forgot" className="entry-forgot">
                Nie pamiętasz hasła?
              </Link>
            )}
            {register && (
              <label>
                Powtórz hasło
                <input
                  name="repeat"
                  type="password"
                  autoComplete="new-password"
                  required
                  minLength={8}
                  maxLength={128}
                  placeholder="Wpisz hasło jeszcze raz"
                />
              </label>
            )}
            {register && localPlans > 0 && (
              <label className="ux-check">
                <input type="checkbox" name="bring" defaultChecked />
                <span>
                  Przenieś moje plany z tej przeglądarki na konto ({localPlans})
                </span>
              </label>
            )}
            {register && (
              <label className="ux-check">
                <input type="checkbox" name="terms" required />
                <span>
                  Akceptuję{" "}
                  <Link to="/terms" target="_blank" rel="noopener">
                    regulamin
                  </Link>{" "}
                  i zapoznałam/em się z{" "}
                  <Link to="/privacy" target="_blank" rel="noopener">
                    polityką prywatności
                  </Link>
                </span>
              </label>
            )}
            {error && (
              <p role="alert" className="fl-error">
                {error}
              </p>
            )}
            <Button type="submit" disabled={busy}>
              {busy ? "Chwileczkę…" : register ? "Załóż konto" : "Zaloguj się"}
            </Button>
          </form>
          <div className="entry-switch">
            {register ? (
              <>
                Masz już konto? <Link to="/login">Zaloguj się</Link>
              </>
            ) : (
              <>
                Pierwszy raz tutaj? <Link to="/register">Załóż konto</Link>
              </>
            )}
          </div>
        </section>
        <Link to="/playlists" className="entry-guest">
          Korzystaj bez konta →
        </Link>
      </main>
    </div>
  );
}

/** „Nie pamiętam hasła” — prośba o link do ustawienia nowego hasła. */
export function ForgotPasswordPage() {
  const [sentTo, setSentTo] = useState(""),
    [busy, setBusy] = useState(false),
    [error, setError] = useState(""),
    [info, setInfo] = useState<{ email_enabled: boolean; local?: boolean } | null>(null);
  useEffect(() => {
    api
      .resetInfo()
      .then(setInfo)
      .catch(() => setInfo(null));
  }, []);
  return (
    <div className="entry-page">
      <EntryHeader />
      <main id="main" className="entry-auth">
        <section className="entry-card">
          <span className="ux-auth-mark" aria-hidden="true">
            ≋
          </span>
          <h1>Nie pamiętasz hasła?</h1>
          {sentTo ? (
            <div className="entry-reset-done" role="status">
              <p className="entry-subtitle">
                Jeśli konto <strong>{sentTo}</strong> istnieje, link do
                ustawienia nowego hasła jest już w drodze. Działa 30 minut i
                tylko raz.
              </p>
              {info?.email_enabled === false && info.local === false && (
                <div className="entry-preview-note">
                  Wysyłka wiadomości jest chwilowo niedostępna. Napisz na{" "}
                  <a href={`mailto:${LEGAL.contact}`}>{LEGAL.contact}</a> —
                  pomożemy odzyskać dostęp do konta.
                </div>
              )}
              {info?.email_enabled === false && info.local !== false && (
                <div className="entry-preview-note">
                  W wersji uruchomionej na tym komputerze poczta nie jest
                  skonfigurowana, więc link pojawił się w oknie backendu
                  (czarne okno „PlaylistLab - backend”). Skopiuj go do
                  przeglądarki.
                </div>
              )}
              <Link to="/login" className="button">
                Wróć do logowania
              </Link>
              <button
                type="button"
                className="fl-text"
                onClick={() => setSentTo("")}
              >
                Nie dotarło? Wyślij jeszcze raz
              </button>
            </div>
          ) : (
            <>
              <p className="entry-subtitle">
                Podaj adres e-mail konta — wyślemy link do ustawienia nowego
                hasła.
              </p>
              <form
                className="fl-form entry-form"
                aria-busy={busy}
                onSubmit={async (e) => {
                  e.preventDefault();
                  if (busy) return;
                  const email = String(
                    new FormData(e.currentTarget).get("email") || "",
                  ).trim();
                  setBusy(true);
                  setError("");
                  try {
                    await api.requestReset(email);
                    setSentTo(email);
                  } catch (err) {
                    setError(
                      err instanceof ApiError
                        ? err.message
                        : "Coś poszło nie tak. Spróbuj ponownie.",
                    );
                  } finally {
                    setBusy(false);
                  }
                }}
              >
                <label>
                  E-mail
                  <input
                    name="email"
                    type="email"
                    autoComplete="email"
                    required
                    maxLength={254}
                    placeholder="ty@przyklad.pl"
                  />
                </label>
                {error && (
                  <p role="alert" className="fl-error">
                    {error}
                  </p>
                )}
                <Button type="submit" disabled={busy}>
                  {busy ? "Wysyłam…" : "Wyślij link"}
                </Button>
              </form>
              <div className="entry-switch">
                Pamiętasz już? <Link to="/login">Zaloguj się</Link>
              </div>
            </>
          )}
        </section>
      </main>
    </div>
  );
}

/** Strona z linku: ustawienie nowego hasła. */
export function ResetPasswordPage() {
  const [params] = useSearchParams();
  const token = params.get("token") || "";
  const [done, setDone] = useState(false),
    [busy, setBusy] = useState(false),
    [error, setError] = useState("");
  return (
    <div className="entry-page">
      <EntryHeader />
      <main id="main" className="entry-auth">
        <section className="entry-card">
          <span className="ux-auth-mark" aria-hidden="true">
            ≋
          </span>
          <h1>{done ? "Hasło zmienione" : "Ustaw nowe hasło"}</h1>
          {done ? (
            <div className="entry-reset-done" role="status">
              <p className="entry-subtitle">
                Możesz zalogować się nowym hasłem. Wszystkie urządzenia
                zostały wylogowane.
              </p>
              <Link to="/login" className="button">
                Zaloguj się
              </Link>
            </div>
          ) : !token ? (
            <div className="entry-reset-done">
              <p className="entry-subtitle">
                Ten link jest niepełny. Otwórz go jeszcze raz z wiadomości albo
                poproś o nowy.
              </p>
              <Link to="/forgot" className="button">
                Poproś o nowy link
              </Link>
            </div>
          ) : (
            <form
              className="fl-form entry-form"
              aria-busy={busy}
              onSubmit={async (e) => {
                e.preventDefault();
                if (busy) return;
                const data = new FormData(e.currentTarget);
                const password = String(data.get("password") || "");
                if (password !== data.get("repeat"))
                  return setError("Hasła muszą być takie same.");
                setBusy(true);
                setError("");
                try {
                  await api.confirmReset(token, password);
                  setDone(true);
                } catch (err) {
                  setError(
                    err instanceof ApiError
                      ? err.message
                      : "Coś poszło nie tak. Spróbuj ponownie.",
                  );
                } finally {
                  setBusy(false);
                }
              }}
            >
              <label>
                Nowe hasło
                <input
                  name="password"
                  type="password"
                  autoComplete="new-password"
                  required
                  minLength={8}
                  maxLength={128}
                  placeholder="Minimum 8 znaków"
                />
              </label>
              <label>
                Powtórz nowe hasło
                <input
                  name="repeat"
                  type="password"
                  autoComplete="new-password"
                  required
                  minLength={8}
                  maxLength={128}
                  placeholder="Wpisz hasło jeszcze raz"
                />
              </label>
              {error && (
                <p role="alert" className="fl-error">
                  {error}{" "}
                  {error.includes("wygasł") && (
                    <Link to="/forgot">Poproś o nowy link</Link>
                  )}
                </p>
              )}
              <Button type="submit" disabled={busy}>
                {busy ? "Zapisuję…" : "Ustaw nowe hasło"}
              </Button>
            </form>
          )}
        </section>
      </main>
    </div>
  );
}
