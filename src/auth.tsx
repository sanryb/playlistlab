import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useState,
  type ReactNode,
} from "react";
import { api, ApiError, type User } from "./services/api";
import type { AppData } from "./types";
import { usePreferences } from "./preferences";

/**
 * checking — sprawdzamy, czy jest aktywna sesja,
 * guest    — brak logowania (plany w przeglądarce),
 * user     — zalogowano (plany na serwerze).
 */
export type AuthStatus = "checking" | "guest" | "user";

function useAuthState() {
  const [status, setStatus] = useState<AuthStatus>("checking");
  const [user, setUser] = useState<User | null>(null);
  const [serverAvailable, setServerAvailable] = useState(true);

  const signedIn = useCallback((next: User) => {
    setUser(next);
    setStatus("user");
    setServerAvailable(true);
  }, []);

  useEffect(() => {
    let active = true;
    api
      .me()
      .then((me) => active && signedIn(me))
      .catch((e: unknown) => {
        if (!active) return;
        setServerAvailable(!(e instanceof ApiError && e.offline));
        setUser(null);
        setStatus("guest");
      });
    return () => {
      active = false;
    };
  }, [signedIn]);

  const login = async (email: string, password: string) =>
    signedIn(await api.login(email, password));

  const register = async (
    name: string,
    email: string,
    password: string,
    library?: AppData,
  ) => signedIn(await api.register(name, email, password, library));

  const logout = async () => {
    try {
      await api.logout();
    } finally {
      // Nawet bez połączenia z serwerem kończymy sesję w tej karcie.
      setUser(null);
      setStatus("guest");
    }
  };

  /** Zmiana imienia lub e-maila — po sukcesie od razu odświeżamy dane w menu. */
  const updateAccount = async (changes: {
    name?: string;
    email?: string;
    password?: string;
  }) => signedIn(await api.updateAccount(changes));

  /** Usuwa konto na serwerze; w tej karcie wracamy do trybu bez konta. */
  const deleteAccount = async (password: string) => {
    await api.deleteAccount(password);
    setUser(null);
    setStatus("guest");
  };

  /** Sesja wygasła (np. hasło zmieniono na innym urządzeniu). */
  const sessionExpired = useCallback(() => {
    setUser(null);
    setStatus("guest");
  }, []);

  return {
    status,
    user,
    serverAvailable,
    login,
    register,
    logout,
    sessionExpired,
    changePassword: api.changePassword,
    exportData: api.exportData,
    deleteAccount,
    updateAccount,
  };
}

type Auth = ReturnType<typeof useAuthState>;
const Context = createContext<Auth | null>(null);

export function AuthProvider({ children }: { children: ReactNode }) {
  const value = useAuthState();
  return <Context.Provider value={value}>{children}</Context.Provider>;
}

export function useAuth() {
  const context = useContext(Context);
  if (!context) throw new Error("AuthProvider is required");
  return context;
}

/** Imię do wyświetlenia: własna nazwa z ustawień, potem imię z konta. */
export function useDisplayName() {
  const { preferences } = usePreferences();
  const { user } = useAuth();
  return preferences.displayName.trim() || user?.name || "Gość";
}
