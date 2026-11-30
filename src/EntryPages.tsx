import { useState, type FormEvent } from "react";
import { Link, useLocation } from "react-router-dom";
import { Button } from "./components";

function EntryHeader() {
  return (
    <header className="entry-header">
      <Link to="/" className="fl-brand">
        <span aria-hidden="true">≋</span>PlaylistLab
      </Link>
      <nav aria-label="Konto">
        <Link to="/login">Zaloguj się</Link>
        <Link to="/register" className="ux-entry-cta">
          Załóż konto
        </Link>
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
                Otwórz planer bez konta <span aria-hidden="true">→</span>
              </Link>
              <Link to="/register" className="ux-ghost-btn">
                Załóż konto
              </Link>
            </div>
            <small>
              Twoje plany zapisują się na tym urządzeniu. Bez wysyłania muzyki
              do chmury.
            </small>
            {location.state?.loggedOut && (
              <div className="logout-message" role="status">
                Wylogowano. Twoje plany pozostały na tym urządzeniu.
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
              Zapis w przeglądarce oraz eksport do JSON i CSV — bez przesyłania
              nagrań.
            </p>
          </article>
        </section>
      </main>
      <footer className="entry-footer">
        PlaylistLab · Playlisty i audycje bez przesyłania muzyki do chmury.
      </footer>
    </div>
  );
}

export function AccountPage({ register = false }: { register?: boolean }) {
  const [error, setError] = useState(""),
    [submitted, setSubmitted] = useState(false);
  function submit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    setError("");
    const form = e.currentTarget,
      data = new FormData(form);
    if (register && !String(data.get("name") || "").trim()) {
      setError("Wpisz swoje imię.");
      return;
    }
    if (register && data.get("password") !== data.get("repeat")) {
      setError("Hasła muszą być takie same.");
      return;
    }
    // UI preview only: never transmit, log or persist account details or passwords.
    form.reset();
    setSubmitted(true);
  }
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
              ? "Twoje miejsce na playlisty i audycje."
              : "Zaloguj się do PlaylistLab."}
          </p>
          <div className="entry-preview-note">
            Podgląd formularza. Obsługa kont nie jest jeszcze podłączona.
          </div>
          {submitted ? (
            <div className="entry-account-result" role="status">
              <h2>
                {register
                  ? "Formularz rejestracji gotowy"
                  : "Formularz logowania gotowy"}
              </h2>
              <p>
                {register
                  ? "Konto nie zostało utworzone."
                  : "Nie nastąpiło logowanie."}{" "}
                Dane nie zostały wysłane ani zapisane. Możesz teraz korzystać z
                planera bez konta.
              </p>
              <Link to="/playlists" className="button">
                Przejdź do planera
              </Link>
              <button className="fl-text" onClick={() => setSubmitted(false)}>
                Wróć do formularza
              </button>
            </div>
          ) : (
            <form className="fl-form entry-form" onSubmit={submit}>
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
              {error && (
                <p role="alert" className="fl-error">
                  {error}
                </p>
              )}
              <Button type="submit">
                {register ? "Załóż konto" : "Zaloguj się"}
              </Button>
            </form>
          )}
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
