import { useState, type FormEvent } from "react";
import { Link, useLocation } from "react-router-dom";
import { Button } from "./components";

function EntryHeader() {
  return <header className="entry-header"><Link to="/" className="fl-brand"><span aria-hidden="true">≋</span>PlaylistLab</Link><nav aria-label="Konto"><Link to="/login">Zaloguj się</Link><Link to="/register">Załóż konto</Link></nav></header>;
}

export function WelcomePage() {
  const location = useLocation();
  return <div className="entry-page"><EntryHeader /><main id="main" className="entry-welcome"><span className="entry-mark" aria-hidden="true">≋</span><h1>Ułóż muzykę<br />po swojemu.</h1><p>Prosta playlista albo plan audycji.<br />Wszystko zaczyna się od pierwszego utworu.</p><Link to="/playlists" className="button">Otwórz planer bez konta <span aria-hidden="true">→</span></Link><small>Twoje plany zapisują się na tym urządzeniu.</small>{location.state?.loggedOut && <div className="logout-message" role="status">Zakończono tryb demonstracyjny. Twoje plany pozostały na tym urządzeniu.</div>}</main><footer className="entry-footer">Playlisty i audycje. Bez przesyłania muzyki do chmury.</footer></div>;
}

export function AccountPage({ register = false }: { register?: boolean }) {
  const [error, setError] = useState(""), [submitted, setSubmitted] = useState(false);
  function submit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault(); setError("");
    const form = e.currentTarget, data = new FormData(form);
    if (register && !String(data.get("name") || "").trim()) { setError("Wpisz swoje imię."); return; }
    if (register && data.get("password") !== data.get("repeat")) { setError("Hasła muszą być takie same."); return; }
    // UI preview only: never transmit, log or persist account details or passwords.
    form.reset(); setSubmitted(true);
  }
  return <div className="entry-page"><EntryHeader /><main id="main" className="entry-auth"><Link to="/" className="entry-back">← Strona główna</Link><section className="entry-card"><h1>{register ? "Załóż konto" : "Dobrze Cię widzieć"}</h1><p className="entry-subtitle">{register ? "Twoje miejsce na playlisty i audycje." : "Zaloguj się do PlaylistLab."}</p><div className="entry-preview-note">Podgląd formularza. Obsługa kont nie jest jeszcze podłączona.</div>{submitted ? <div className="entry-account-result" role="status"><h2>{register ? "Formularz rejestracji gotowy" : "Formularz logowania gotowy"}</h2><p>{register ? "Konto nie zostało utworzone." : "Nie nastąpiło logowanie."} Dane nie zostały wysłane ani zapisane. Możesz teraz korzystać z planera bez konta.</p><Link to="/playlists" className="button">Przejdź do planera</Link><button className="fl-text" onClick={() => setSubmitted(false)}>Wróć do formularza</button></div> : <form className="fl-form entry-form" onSubmit={submit}>{register && <label>Imię<input name="name" autoComplete="given-name" required maxLength={100} placeholder="Twoje imię" /></label>}<label>E-mail<input name="email" type="email" autoComplete="email" required maxLength={254} placeholder="ty@przyklad.pl" /></label><label>Hasło<input name="password" type="password" autoComplete={register ? "new-password" : "current-password"} required minLength={register ? 8 : undefined} maxLength={128} placeholder={register ? "Minimum 8 znaków" : "Twoje hasło"} /></label>{register && <label>Powtórz hasło<input name="repeat" type="password" autoComplete="new-password" required minLength={8} maxLength={128} placeholder="Wpisz hasło jeszcze raz" /></label>}{error && <p role="alert" className="fl-error">{error}</p>}<Button type="submit">{register ? "Sprawdź rejestrację" : "Sprawdź logowanie"}</Button></form>}<div className="entry-switch">{register ? <>Masz już konto? <Link to="/login">Zaloguj się</Link></> : <>Pierwszy raz tutaj? <Link to="/register">Załóż konto</Link></>}</div></section><Link to="/playlists" className="entry-guest">Korzystaj bez konta →</Link></main></div>;
}
