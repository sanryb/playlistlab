import { useEffect, useRef, useState } from "react";
import {
  Link,
  NavLink,
  Route,
  Routes,
  useLocation,
  useNavigate,
} from "react-router-dom";
import { useStore } from "./store";
import {
  AccountPage,
  ForgotPasswordPage,
  ResetPasswordPage,
  WelcomePage,
} from "./EntryPages";
import { MusicArtwork } from "./MusicArtwork";
import { PlaylistHome } from "./PlaylistHome";
import { NewPlan } from "./NewPlan";
import { AppSettings } from "./AppSettings";
import { usePreferences } from "./preferences";
import { HelpDialog } from "./HelpDialog";
import { PrivacyPage, TermsPage } from "./LegalPages";
import { useAuth, useDisplayName } from "./auth";
import { Workspace } from "./PlanWorkspace";

function StartPlan() {
  return <PlaylistHome />;
}
function Avatar() {
  const { preferences } = usePreferences();
  const name = useDisplayName();
  return (
    <span className="account-avatar" aria-hidden="true">
      {preferences.avatar ? (
        <img src={preferences.avatar} alt="" />
      ) : (
        name.slice(0, 1).toUpperCase()
      )}
    </span>
  );
}
export default function App() {
  const { playlists, clearStaleNotice } = useStore();
  const { preferences } = usePreferences();
  const auth = useAuth();
  const name = useDisplayName();
  const navigate = useNavigate();
  const { pathname } = useLocation();
  const [help, setHelp] = useState(false);
  const logout = async () => {
    await auth.logout().catch(() => undefined);
    navigate("/", { replace: true, state: { loggedOut: true } });
  };
  const entry = [
    "/",
    "/login",
    "/register",
    "/forgot",
    "/reset",
    "/privacy",
    "/terms",
  ].includes(
    pathname,
  );
  const plansActive =
    pathname === "/playlists" || pathname.startsWith("/playlist/");
  // Menu „•••”: naraz otwarte tylko jedno; zamyka się kliknięciem obok i klawiszem Esc.
  useEffect(() => {
    const MENUS = "details.fl-row-options, details.min-more";
    const closeAll = (except?: Element | null) =>
      document.querySelectorAll<HTMLDetailsElement>(MENUS).forEach((d) => {
        if (d !== except && d.open) d.open = false;
      });
    const onToggle = (e: Event) => {
      const d = e.target as HTMLDetailsElement;
      if (d.matches?.(MENUS) && d.open) closeAll(d);
    };
    const onPointer = (e: PointerEvent) =>
      closeAll((e.target as Element | null)?.closest(MENUS));
    const onKey = (e: KeyboardEvent) => {
      if (e.key !== "Escape") return;
      const open = document.querySelector<HTMLDetailsElement>(
        "details.fl-row-options[open], details.min-more[open]",
      );
      if (!open) return;
      open.open = false;
      open.querySelector("summary")?.focus();
    };
    document.addEventListener("toggle", onToggle, true);
    document.addEventListener("pointerdown", onPointer);
    document.addEventListener("keydown", onKey);
    return () => {
      document.removeEventListener("toggle", onToggle, true);
      document.removeEventListener("pointerdown", onPointer);
      document.removeEventListener("keydown", onKey);
    };
  }, []);
  // Zmiana ekranu zamyka otwarte menu i stare komunikaty.
  useEffect(() => {
    clearStaleNotice();
    document
      .querySelectorAll<HTMLDetailsElement>("details.fl-row-options[open], details.min-more[open]")
      .forEach((d) => (d.open = false));
  }, [pathname, clearStaleNotice]);
  // After changing screens, move focus to the new content so keyboard and screen-reader users start at the top.
  const first = useRef(true);
  useEffect(() => {
    if (first.current) {
      first.current = false;
      return;
    }
    const main = document.getElementById("main");
    if (main && !main.contains(document.activeElement))
      main.focus({ preventScroll: true });
    window.scrollTo(0, 0);
  }, [pathname]);
  const recent = [...playlists]
    .sort((a, b) => (b.updated || "").localeCompare(a.updated || ""))
    .slice(0, 8);
  return (
    <div
      className={
        "friendly minimal" +
        (entry ? " entry-layout" : "") +
        (preferences.compact ? " compact-layout" : "") +
        (preferences.reduceMotion ? " reduced-motion" : "")
      }
    >
      <a
        className="fl-skip"
        href="#main"
        onClick={(e) => {
          e.preventDefault();
          document.getElementById("main")?.focus();
        }}
      >
        Przejdź do treści
      </a>
      {!entry && (
        <aside className="min-sidebar">
          <Link to="/playlists" className="fl-brand">
            <span aria-hidden="true">≋</span>PlaylistLab
          </Link>
          <Link to="/new" className="ux-new-plan">
            <span aria-hidden="true">+</span> Nowy plan
          </Link>
          <nav className="ux-mainnav" aria-label="Menu główne">
            <NavLink to="/playlists" className={plansActive ? "active" : ""}>
              <span aria-hidden="true" className="ux-nav-icon">
                ▦
              </span>
              <span>Moje plany</span>
            </NavLink>
            <NavLink to="/library">
              <span aria-hidden="true" className="ux-nav-icon">
                ♪
              </span>
              <span>Biblioteka utworów</span>
            </NavLink>
            <button type="button" onClick={() => setHelp(true)}>
              <span aria-hidden="true" className="ux-nav-icon">
                ?
              </span>
              <span>Jak to działa</span>
            </button>
          </nav>
          {recent.length > 0 && (
            <>
              <div className="music-library-label">Ostatnio edytowane</div>
              <nav aria-label="Ostatnio edytowane plany" className="ux-recent">
                {recent.map((p) => (
                  <NavLink to={"/playlist/" + p.id} key={p.id}>
                    <MusicArtwork seed={p.title} small />
                    <span>
                      {p.title}
                      <small className="sidebar-plan-mode">
                        {p.mode === "radio" ? "Audycja" : "Playlista"} ·{" "}
                        {p.trackIds.length} poz.
                      </small>
                    </span>
                  </NavLink>
                ))}
              </nav>
            </>
          )}
          <div className="sidebar-account">
            <Link
              to="/settings"
              className="sidebar-account-profile"
              title="Ustawienia konta"
            >
              <Avatar />
              <div>
                <strong>{name}</strong>
                <small title={auth.user?.email}>
                  {auth.user
                    ? auth.user.email
                    : "Bez konta · plany w przeglądarce"}
                </small>
              </div>
              <svg
                aria-hidden="true"
                className="ux-gear"
                viewBox="0 0 24 24"
                width="17"
                height="17"
              >
                <path
                  d="M12 15.2a3.2 3.2 0 1 0 0-6.4 3.2 3.2 0 0 0 0 6.4Z M19.4 13.5a7.6 7.6 0 0 0 0-3l2-1.6-2-3.4-2.4 1a7.4 7.4 0 0 0-2.6-1.5L14 2.5h-4l-.4 2.5A7.4 7.4 0 0 0 7 6.5l-2.4-1-2 3.4 2 1.6a7.6 7.6 0 0 0 0 3l-2 1.6 2 3.4 2.4-1a7.4 7.4 0 0 0 2.6 1.5l.4 2.5h4l.4-2.5a7.4 7.4 0 0 0 2.6-1.5l2.4 1 2-3.4-2-1.6Z"
                  fill="none"
                  stroke="currentColor"
                  strokeWidth="1.6"
                  strokeLinejoin="round"
                />
              </svg>
            </Link>
            {auth.user ? (
              <button onClick={() => void logout()}>Wyloguj się</button>
            ) : (
              <Link to="/login" className="ux-signin-link">
                Zaloguj się, aby zapisywać plany na koncie →
              </Link>
            )}
          </div>
        </aside>
      )}
      {!entry && (
        <header className="ux-topbar">
          <Link to="/playlists" className="fl-brand">
            <span aria-hidden="true">≋</span>PlaylistLab
          </Link>
          <button
            type="button"
            className="ux-topbar-help"
            onClick={() => setHelp(true)}
            aria-label="Jak to działa"
          >
            ?
          </button>
          <Link to="/settings" aria-label="Ustawienia konta">
            <Avatar />
          </Link>
        </header>
      )}
      {!entry && (
        <nav className="ux-tabbar" aria-label="Menu główne (telefon)">
          <NavLink to="/playlists" className={plansActive ? "active" : ""}>
            <span aria-hidden="true">▦</span>Plany
          </NavLink>
          <NavLink to="/new" className="ux-tab-new">
            <span aria-hidden="true">+</span>Nowy
          </NavLink>
          <NavLink to="/library">
            <span aria-hidden="true">♪</span>Biblioteka
          </NavLink>
          <NavLink to="/settings">
            <span aria-hidden="true">⚙</span>Konto
          </NavLink>
        </nav>
      )}
      {help && <HelpDialog close={() => setHelp(false)} />}
      <div className="min-workspace">
        <Routes>
          <Route path="/" element={<WelcomePage />} />
          <Route path="/login" element={<AccountPage key="login" />} />
          <Route
            path="/register"
            element={<AccountPage key="register" register />}
          />
          <Route path="/forgot" element={<ForgotPasswordPage />} />
          <Route path="/reset" element={<ResetPasswordPage />} />
          <Route path="/privacy" element={<PrivacyPage />} />
          <Route path="/terms" element={<TermsPage />} />
          <Route path="/playlists" element={<StartPlan />} />
          <Route path="/new" element={<NewPlan />} />
          <Route path="/settings" element={<AppSettings logout={logout} />} />
          <Route path="/library" element={<Workspace />} />
          <Route path="/playlist/:id" element={<Workspace />} />
          <Route path="*" element={<StartPlan />} />
        </Routes>
      </div>
    </div>
  );
}
