import { useRef, useState } from "react";
import { Link } from "react-router-dom";
import { Button } from "./components";
import { usePreferences } from "./preferences";

function SecuritySettings() {
  const [error, setError] = useState(""),
    [checked, setChecked] = useState(false),
    [visible, setVisible] = useState(false);
  return (
    <section className="settings-card security-card">
      <div className="settings-section-heading">
        <span className="security-mark" aria-hidden="true">
          ◇
        </span>
        <div>
          <h2>Zmiana hasła</h2>
          <p>Zadbaj o dostęp do swojego konta.</p>
        </div>
      </div>
      <p className="settings-preview-note">
        Podgląd formularza. Zmiana hasła będzie dostępna po podłączeniu obsługi
        kont.
      </p>
      <form
        className="fl-form"
        onChange={() => {
          setError("");
          setChecked(false);
        }}
        onSubmit={(e) => {
          e.preventDefault();
          const form = e.currentTarget,
            data = new FormData(form);
          const current = String(data.get("current") || ""),
            next = String(data.get("next") || ""),
            repeat = String(data.get("repeat") || "");
          if (next !== repeat) {
            setError("Nowe hasła muszą być takie same.");
            return;
          }
          if (current === next) {
            setError("Nowe hasło powinno różnić się od obecnego.");
            return;
          }
          // Preview only: passwords never leave this form, enter state, logs or storage.
          form.reset();
          setVisible(false);
          setChecked(true);
          setError("");
        }}
      >
        <label>
          Obecne hasło
          <input
            name="current"
            type={visible ? "text" : "password"}
            required
            maxLength={128}
            autoComplete="current-password"
            placeholder="Wpisz obecne hasło"
          />
        </label>
        <label>
          Nowe hasło
          <input
            name="next"
            type={visible ? "text" : "password"}
            required
            minLength={8}
            maxLength={128}
            autoComplete="new-password"
            placeholder="Minimum 8 znaków"
          />
        </label>
        <label>
          Powtórz nowe hasło
          <input
            name="repeat"
            type={visible ? "text" : "password"}
            required
            minLength={8}
            maxLength={128}
            autoComplete="new-password"
            placeholder="Wpisz nowe hasło jeszcze raz"
          />
        </label>
        <button
          type="button"
          className="fl-text password-visibility"
          aria-pressed={visible}
          onClick={() => setVisible(!visible)}
        >
          {visible ? "Ukryj hasła" : "Pokaż hasła"}
        </button>
        {error && (
          <p className="fl-error" role="alert">
            {error}
          </p>
        )}
        {checked && (
          <p className="settings-saved" role="status">
            Formularz jest poprawny. Hasło nie zostało zmienione ani wysłane.
            Pola zostały wyczyszczone.
          </p>
        )}
        <Button type="submit">Sprawdź formularz zmiany hasła</Button>
      </form>
      <div className="settings-security-info">
        <h3>Sesje i adres e-mail</h3>
        <p>
          Korzystasz bez konta. Zarządzanie adresem e-mail, urządzeniami i
          weryfikacją logowania wymaga obsługi kont na serwerze.
        </p>
        <Link to="/login" className="fl-text">
          Przejdź do formularza logowania →
        </Link>
      </div>
    </section>
  );
}

export function AppSettings({ logout }: { logout: () => void }) {
  const { preferences, save } = usePreferences();
  const [draft, setDraft] = useState(preferences),
    [tab, setTab] = useState<"account" | "app" | "security">("account");
  const [message, setMessage] = useState(""),
    [error, setError] = useState("");
  const [readingPhoto, setReadingPhoto] = useState(false);
  const photoInput = useRef<HTMLInputElement>(null),
    photoRequest = useRef(0);
  async function readPhoto(file?: File) {
    if (!file) return;
    const request = ++photoRequest.current;
    setError("");
    setMessage("");
    setReadingPhoto(false);
    if (
      !["image/jpeg", "image/png", "image/webp"].includes(file.type) ||
      file.size > 512 * 1024
    ) {
      setError("Wybierz JPG, PNG lub WebP do 512 KB.");
      if (photoInput.current) photoInput.current.value = "";
      return;
    }
    setReadingPhoto(true);
    const url = URL.createObjectURL(file);
    try {
      const image = new Image();
      image.src = url;
      await image.decode();
      if (image.naturalWidth > 4096 || image.naturalHeight > 4096)
        throw new Error("Zdjęcie może mieć maksymalnie 4096 × 4096 pikseli.");
      const value = await new Promise<string>((resolve, reject) => {
        const reader = new FileReader();
        reader.onload = () => resolve(String(reader.result));
        reader.onerror = () =>
          reject(new Error("Nie udało się odczytać zdjęcia."));
        reader.readAsDataURL(file);
      });
      if (request === photoRequest.current)
        setDraft((previous) => ({ ...previous, avatar: value }));
    } catch (e) {
      if (request === photoRequest.current)
        setError(
          e instanceof Error && e.message.startsWith("Zdjęcie może")
            ? e.message
            : "Nie udało się otworzyć zdjęcia. Wybierz poprawny JPG, PNG lub WebP.",
        );
    } finally {
      URL.revokeObjectURL(url);
      if (request === photoRequest.current) setReadingPhoto(false);
      if (photoInput.current) photoInput.current.value = "";
    }
  }
  return (
    <main id="main" tabIndex={-1} className="app-settings-page">
      <header>
        <span className="ux-eyebrow">TWOJE KONTO</span>
        <h1>Ustawienia</h1>
        <p>Twoje miejsce i sposób pracy.</p>
      </header>
      <div className="settings-tabs" role="group" aria-label="Rodzaj ustawień">
        {(
          [
            ["account", "Konto"],
            ["security", "Bezpieczeństwo"],
            ["app", "Aplikacja"],
          ] as const
        ).map(([value, label]) => (
          <button
            key={value}
            aria-pressed={tab === value}
            onClick={() => {
              setTab(value);
              setMessage("");
              setError("");
            }}
          >
            {label}
          </button>
        ))}
      </div>
      {tab === "security" ? (
        <SecuritySettings />
      ) : (
        <form
          className="settings-card fl-form"
          onSubmit={(e) => {
            e.preventDefault();
            setMessage("");
            setError("");
            if (
              !Number.isInteger(draft.radioMinutes) ||
              draft.radioMinutes < 1 ||
              draft.radioMinutes > 1440 ||
              !/^([01]\d|2[0-3]):[0-5]\d$/.test(draft.radioStart)
            ) {
              setError("Podaj poprawną godzinę i długość od 1 do 1440 minut.");
              return;
            }
            if (
              save({
                ...draft,
                displayName: draft.displayName.trim(),
                bio: draft.bio.trim(),
              })
            )
              setMessage("Zapisano ustawienia na tym urządzeniu.");
            else
              setError(
                "Nie udało się zapisać ustawień. Sprawdź dostępność pamięci przeglądarki.",
              );
          }}
        >
          {tab === "account" ? (
            <>
              <div className="settings-profile">
                <span className="account-avatar" aria-hidden="true">
                  {draft.avatar ? (
                    <img src={draft.avatar} alt="" />
                  ) : (
                    (draft.displayName.trim() || "G").slice(0, 1).toUpperCase()
                  )}
                </span>
                <div>
                  <h2>{draft.displayName.trim() || "Gość"}</h2>
                  <small>Tryb demonstracyjny · bez konta</small>
                </div>
              </div>
              <div className="profile-photo-actions">
                <input
                  ref={photoInput}
                  type="file"
                  accept="image/jpeg,image/png,image/webp"
                  hidden
                  aria-label="Wybierz zdjęcie profilowe"
                  onChange={(e) => void readPhoto(e.target.files?.[0])}
                />
                <Button
                  secondary
                  type="button"
                  disabled={readingPhoto}
                  onClick={() => photoInput.current?.click()}
                >
                  {readingPhoto
                    ? "Wczytywanie…"
                    : draft.avatar
                      ? "Zmień zdjęcie"
                      : "Dodaj zdjęcie"}
                </Button>
                {draft.avatar && (
                  <button
                    type="button"
                    className="fl-text"
                    onClick={() => {
                      photoRequest.current++;
                      setReadingPhoto(false);
                      setDraft({ ...draft, avatar: "" });
                      setMessage("");
                    }}
                  >
                    Usuń zdjęcie
                  </button>
                )}
                <small>JPG, PNG lub WebP · do 512 KB</small>
              </div>
              <label>
                Jak mamy Cię nazywać?
                <input
                  maxLength={60}
                  value={draft.displayName}
                  onChange={(e) => {
                    setDraft({ ...draft, displayName: e.target.value });
                    setMessage("");
                  }}
                  placeholder="Twoje imię lub pseudonim"
                  autoComplete="nickname"
                />
              </label>
              <label>
                Opis profilu <span>(opcjonalnie)</span>
                <textarea
                  rows={3}
                  maxLength={280}
                  value={draft.bio}
                  onChange={(e) => {
                    setDraft({ ...draft, bio: e.target.value });
                    setMessage("");
                  }}
                  placeholder="Np. Prowadzę wieczorne audycje i odkrywam nową muzykę."
                />
                <small className="profile-bio-count">
                  {draft.bio.length}/280
                </small>
              </label>
              <p className="settings-note">
                Zdjęcie, nazwa i opis zapisują się tylko na tym urządzeniu.
                Obsługa kont nie jest jeszcze podłączona.
              </p>
              <Link className="fl-text" to="/login">
                Zobacz formularz logowania →
              </Link>
            </>
          ) : (
            <>
              <h2>Wygląd</h2>
              <label className="settings-switch">
                <span>
                  <strong>Zwarte listy</strong>
                  <small>
                    Mniej odstępów między utworami i pozycjami audycji.
                  </small>
                </span>
                <input
                  type="checkbox"
                  checked={draft.compact}
                  onChange={(e) => {
                    setDraft({ ...draft, compact: e.target.checked });
                    setMessage("");
                  }}
                />
              </label>
              <label className="settings-switch">
                <span>
                  <strong>Ogranicz animacje</strong>
                  <small>Spokojniejsze przejścia i elementy interfejsu.</small>
                </span>
                <input
                  type="checkbox"
                  checked={draft.reduceMotion}
                  onChange={(e) => {
                    setDraft({ ...draft, reduceMotion: e.target.checked });
                    setMessage("");
                  }}
                />
              </label>
              <h2>Nowe audycje</h2>
              <div className="fl-form-grid">
                <label>
                  Domyślna godzina rozpoczęcia
                  <input
                    type="time"
                    required
                    value={draft.radioStart}
                    onChange={(e) => {
                      setDraft({ ...draft, radioStart: e.target.value });
                      setMessage("");
                    }}
                  />
                </label>
                <label>
                  Domyślna długość (min)
                  <input
                    type="number"
                    required
                    min="1"
                    max="1440"
                    value={draft.radioMinutes || ""}
                    onChange={(e) => {
                      setDraft({
                        ...draft,
                        radioMinutes: Number(e.target.value),
                      });
                      setMessage("");
                    }}
                  />
                </label>
              </div>
              <p className="settings-note">
                Te wartości dotyczą nowych audycji. Zapisane plany zachowają
                swoje godziny.
              </p>
            </>
          )}
          {message && (
            <p className="settings-saved" role="status">
              {message}
            </p>
          )}
          {error && (
            <p className="fl-error" role="alert">
              {error}
            </p>
          )}
          <Button type="submit" disabled={readingPhoto}>
            Zapisz ustawienia
          </Button>
        </form>
      )}
      <section className="settings-logout">
        <div>
          <h2>Zakończ pracę</h2>
          <p>
            Wylogowanie w wersji demonstracyjnej wraca do strony głównej. Twoje
            plany pozostają na tym urządzeniu.
          </p>
        </div>
        <button onClick={logout}>Wyloguj się ↗</button>
      </section>
    </main>
  );
}
