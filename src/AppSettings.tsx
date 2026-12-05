import { useEffect, useRef, useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import { Button, ConfirmDialog } from "./components";
import { audioStore } from "./services/storage";
import { usePreferences } from "./preferences";
import { useAuth } from "./auth";
import { ApiError } from "./services/api";

function SecuritySettings() {
  const auth = useAuth();
  const [error, setError] = useState(""),
    [done, setDone] = useState(false),
    [busy, setBusy] = useState(false),
    [visible, setVisible] = useState(false);
  if (!auth.user)
    return (
      <section className="settings-card security-card">
        <div className="settings-section-heading">
          <span className="security-mark" aria-hidden="true">
            ◇
          </span>
          <div>
            <h2>Hasło i logowanie</h2>
            <p>Korzystasz bez konta — plany są tylko w tej przeglądarce.</p>
          </div>
        </div>
        <p className="settings-note">
          Załóż konto, aby mieć hasło, zapisywać plany na serwerze i otwierać je
          na innych urządzeniach.
        </p>
        <div className="ux-form-actions">
          <Link to="/register" className="button">
            Załóż konto
          </Link>
          <Link to="/login" className="fl-text">
            Mam już konto — zaloguj się
          </Link>
        </div>
      </section>
    );
  return (
    <section className="settings-card security-card">
      <div className="settings-section-heading">
        <span className="security-mark" aria-hidden="true">
          ◇
        </span>
        <div>
          <h2>Zmiana hasła</h2>
          <p>Po zmianie hasła pozostałe urządzenia zostaną wylogowane.</p>
        </div>
      </div>
      <form
        className="fl-form"
        onChange={() => {
          setError("");
          setDone(false);
        }}
        onSubmit={async (e) => {
          e.preventDefault();
          if (busy) return;
          const form = e.currentTarget,
            data = new FormData(form);
          const current = String(data.get("current") || ""),
            next = String(data.get("next") || ""),
            repeat = String(data.get("repeat") || "");
          if (next !== repeat)
            return setError("Nowe hasła muszą być takie same.");
          if (current === next)
            return setError("Nowe hasło musi różnić się od obecnego.");
          setBusy(true);
          try {
            await auth.changePassword(current, next);
            form.reset();
            setVisible(false);
            setDone(true);
          } catch (err) {
            if (err instanceof ApiError && err.status === 401)
              auth.sessionExpired();
            setError(
              err instanceof ApiError
                ? err.message
                : "Nie udało się zmienić hasła.",
            );
          } finally {
            setBusy(false);
          }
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
        {done && (
          <p className="settings-saved" role="status">
            Hasło zostało zmienione. Inne urządzenia zostały wylogowane.
          </p>
        )}
        <Button type="submit" disabled={busy}>
          {busy ? "Zmieniam…" : "Zmień hasło"}
        </Button>
      </form>
    </section>
  );
}

export function AppSettings({ logout }: { logout: () => void }) {
  const { preferences, save } = usePreferences();
  const auth = useAuth();
  const accountName = auth.user?.name || "Gość";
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
        <>
          {auth.user && <AccountDetailsCard />}
          <SecuritySettings />
          {auth.user && <AccountDataCard />}
        </>
      ) : (
        <>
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
                    (draft.displayName.trim() || accountName)
                      .slice(0, 1)
                      .toUpperCase()
                  )}
                </span>
                <div>
                  <h2>{draft.displayName.trim() || accountName}</h2>
                  <small>
                    {auth.user
                      ? auth.user.email
                      : "Bez konta · plany w tej przeglądarce"}
                  </small>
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
                Zdjęcie, wyświetlana nazwa i opis zapisują się na tym
                urządzeniu.
                {auth.user
                  ? " Plany zapisują się na Twoim koncie."
                  : " Załóż konto, aby plany były dostępne na każdym urządzeniu."}
              </p>
              {!auth.user && (
                <Link className="fl-text" to="/register">
                  Załóż konto →
                </Link>
              )}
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
        {tab === "app" && <AudioStorageCard />}
        </>
      )}
      {auth.user && (
        <section className="settings-logout">
          <div>
            <h2>Wyloguj się</h2>
            <p>
              Plany zostaną na Twoim koncie. Na tym urządzeniu zobaczysz z
              powrotem plany zapisane bez konta.
            </p>
          </div>
          <button onClick={logout}>Wyloguj się</button>
        </section>
      )}
    </main>
  );
}

function sizeLabel(bytes: number) {
  if (bytes < 1024 * 1024) return Math.max(1, Math.round(bytes / 1024)) + " KB";
  if (bytes < 1024 ** 3)
    return (bytes / 1024 ** 2).toFixed(1).replace(".", ",") + " MB";
  return (bytes / 1024 ** 3).toFixed(2).replace(".", ",") + " GB";
}

/** Nagrania zapisane w tej przeglądarce: ile zajmują i jak je usunąć. */
function AudioStorageCard() {
  const [stats, setStats] = useState<{ count: number; bytes: number } | null>(
    null,
  );
  const [asking, setAsking] = useState(false);
  const [done, setDone] = useState("");
  const refresh = () =>
    audioStore
      .stats()
      .then(setStats)
      .catch(() => setStats({ count: 0, bytes: 0 }));
  useEffect(() => {
    void refresh();
  }, []);
  return (
    <section className="settings-card settings-audio">
      <h2>Nagrania w tej przeglądarce</h2>
      <p className="settings-note">
        Pliki MP3/WAV, które dodajesz do odsłuchu, zostają w tej przeglądarce,
        więc nie trzeba ich wgrywać po każdym uruchomieniu. Nie są wysyłane na
        serwer — na innym urządzeniu trzeba je wskazać ponownie.
      </p>
      <p className="settings-audio-stats" role="status">
        {stats === null
          ? "Sprawdzanie…"
          : stats.count === 0
            ? "Brak zapisanych nagrań."
            : `Zapisane nagrania: ${stats.count} · ${sizeLabel(stats.bytes)}`}
      </p>
      {done && <p className="settings-saved">{done}</p>}
      <Button
        secondary
        type="button"
        disabled={!stats?.count}
        onClick={() => setAsking(true)}
      >
        Usuń zapisane nagrania
      </Button>
      {asking && stats && (
        <ConfirmDialog
          title="Usunąć zapisane nagrania?"
          confirmLabel="Usuń nagrania"
          onConfirm={() => {
            void audioStore.clear().then(() => {
              setDone("Usunięto nagrania z tej przeglądarki.");
              void refresh();
            });
          }}
          onClose={() => setAsking(false)}
        >
          <p>
            Z tej przeglądarki zniknie {stats.count}{" "}
            {stats.count === 1
              ? "nagranie"
              : stats.count % 10 >= 2 &&
                  stats.count % 10 <= 4 &&
                  (stats.count % 100 < 12 || stats.count % 100 > 14)
                ? "nagrania"
                : "nagrań"}{" "}
            (
            {sizeLabel(stats.bytes)}). Plany i utwory zostaną — do odsłuchu
            trzeba będzie znowu wskazać pliki.
          </p>
        </ConfirmDialog>
      )}
    </section>
  );
}

/** RODO: pobranie wszystkich danych konta i usunięcie konta. */
function AccountDataCard() {
  const auth = useAuth();
  const navigate = useNavigate();
  const [busy, setBusy] = useState(""),
    [error, setError] = useState(""),
    [password, setPassword] = useState(""),
    [asking, setAsking] = useState(false);
  async function download() {
    setError("");
    setBusy("export");
    try {
      const blob = await auth.exportData();
      const url = URL.createObjectURL(blob);
      const a = document.createElement("a");
      a.href = url;
      a.download = "playlistlab-moje-dane.json";
      a.click();
      setTimeout(() => URL.revokeObjectURL(url), 1000);
    } catch (e) {
      setError(e instanceof ApiError ? e.message : "Nie udało się pobrać danych.");
    } finally {
      setBusy("");
    }
  }
  async function remove() {
    setError("");
    setBusy("delete");
    try {
      await auth.deleteAccount(password);
      navigate("/", { replace: true });
    } catch (e) {
      if (e instanceof ApiError && e.status === 401) auth.sessionExpired();
      setError(e instanceof ApiError ? e.message : "Nie udało się usunąć konta.");
      setBusy("");
    }
  }
  return (
    <section className="settings-card settings-data">
      <h2>Twoje dane</h2>
      <p className="settings-note">
        Zgodnie z RODO możesz w każdej chwili pobrać wszystko, co serwer wie o
        Twoim koncie, albo usunąć konto. Szczegóły w{" "}
        <Link to="/privacy">polityce prywatności</Link>.
      </p>
      <div className="settings-data-row">
        <div>
          <strong>Pobierz moje dane</strong>
          <small>Konto, aktywne logowania i wszystkie plany w pliku JSON.</small>
        </div>
        <Button
          secondary
          type="button"
          disabled={!!busy}
          onClick={() => void download()}
        >
          {busy === "export" ? "Przygotowuję…" : "Pobierz dane"}
        </Button>
      </div>
      <form
        className="settings-data-row settings-delete"
        onSubmit={(e) => {
          e.preventDefault();
          if (password) setAsking(true);
        }}
      >
        <div>
          <strong>Usuń konto</strong>
          <small>
            Konto, plany i logowania znikną z serwera od razu. Tego nie da się
            cofnąć.
          </small>
          <label className="settings-delete-password">
            Hasło (dla potwierdzenia)
            <input
              type="password"
              autoComplete="current-password"
              maxLength={128}
              value={password}
              onChange={(e) => {
                setPassword(e.target.value);
                setError("");
              }}
              placeholder="Twoje hasło"
            />
          </label>
        </div>
        <button
          type="submit"
          className="button ux-danger-btn"
          disabled={!password || !!busy}
        >
          {busy === "delete" ? "Usuwam…" : "Usuń konto…"}
        </button>
      </form>
      {error && (
        <p className="fl-error" role="alert">
          {error}
        </p>
      )}
      {asking && (
        <ConfirmDialog
          title="Usunąć konto na zawsze?"
          confirmLabel="Tak, usuń konto"
          onConfirm={() => void remove()}
          onClose={() => setAsking(false)}
        >
          <p>
            Konto <strong>{auth.user?.email}</strong> zostanie usunięte razem
            ze wszystkimi planami zapisanymi na serwerze. Wylogujemy Cię na
            wszystkich urządzeniach.
          </p>
          <p>
            Jeśli chcesz zachować plany, najpierw pobierz dane albo
            poszczególne plany przyciskiem „Pobierz”. Nagrania zapisane w tej
            przeglądarce zostaną — usuniesz je w Ustawieniach → Aplikacja.
          </p>
          <p className="ux-confirm-warn">Tego nie da się cofnąć.</p>
        </ConfirmDialog>
      )}
    </section>
  );
}

/** Imię i e-mail konta (RODO: sprostowanie danych). */
function AccountDetailsCard() {
  const auth = useAuth();
  const user = auth.user!;
  const [name, setName] = useState(user.name),
    [email, setEmail] = useState(user.email),
    [password, setPassword] = useState(""),
    [busy, setBusy] = useState(false),
    [error, setError] = useState(""),
    [done, setDone] = useState("");
  const emailChanged = email.trim().toLowerCase() !== user.email.toLowerCase();
  const nameChanged = name.trim() !== user.name;
  const reset = () => {
    setError("");
    setDone("");
  };
  return (
    <section className="settings-card settings-account">
      <div className="settings-section-heading">
        <span className="security-mark" aria-hidden="true">
          ◎
        </span>
        <div>
          <h2>Dane konta</h2>
          <p>
            Konto założone{" "}
            {new Date(user.created_at).toLocaleDateString("pl-PL", {
              day: "numeric",
              month: "long",
              year: "numeric",
            })}
            .
          </p>
        </div>
      </div>
      <form
        className="fl-form"
        onSubmit={async (e) => {
          e.preventDefault();
          if (busy || (!nameChanged && !emailChanged)) return;
          if (!name.trim()) return setError("Wpisz swoje imię.");
          if (emailChanged && !password)
            return setError("Aby zmienić e-mail, podaj hasło.");
          setBusy(true);
          reset();
          try {
            await auth.updateAccount({
              ...(nameChanged ? { name: name.trim() } : {}),
              ...(emailChanged ? { email: email.trim(), password } : {}),
            });
            setPassword("");
            setDone(
              emailChanged
                ? "Zapisano. Od teraz logujesz się nowym adresem e-mail."
                : "Zapisano imię.",
            );
          } catch (err) {
            if (err instanceof ApiError && err.status === 401)
              auth.sessionExpired();
            setError(
              err instanceof ApiError
                ? err.message
                : "Nie udało się zapisać zmian.",
            );
          } finally {
            setBusy(false);
          }
        }}
      >
        <div className="fl-form-grid">
          <label>
            Imię
            <input
              value={name}
              maxLength={100}
              required
              autoComplete="given-name"
              onChange={(e) => {
                setName(e.target.value);
                reset();
              }}
            />
          </label>
          <label>
            E-mail (do logowania)
            <input
              type="email"
              value={email}
              maxLength={254}
              required
              autoComplete="email"
              onChange={(e) => {
                setEmail(e.target.value);
                reset();
              }}
            />
          </label>
        </div>
        {emailChanged && (
          <label>
            Hasło (potwierdź zmianę e-maila)
            <input
              type="password"
              value={password}
              maxLength={128}
              autoComplete="current-password"
              placeholder="Twoje obecne hasło"
              onChange={(e) => {
                setPassword(e.target.value);
                reset();
              }}
            />
          </label>
        )}
        <p className="settings-note">
          Imię widać w menu, jeśli w zakładce „Konto” nie ustawisz innej
          wyświetlanej nazwy.
        </p>
        {error && (
          <p className="fl-error" role="alert">
            {error}
          </p>
        )}
        {done && (
          <p className="settings-saved" role="status">
            {done}
          </p>
        )}
        <Button type="submit" disabled={busy || (!nameChanged && !emailChanged)}>
          {busy ? "Zapisuję…" : "Zapisz dane konta"}
        </Button>
      </form>
    </section>
  );
}
