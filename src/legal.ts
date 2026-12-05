/**
 * Dane do polityki prywatności i regulaminu — zmieniasz je tylko tutaj.
 * TERMS_VERSION musi zgadzać się z backendem (backend/app/accounts.py).
 */
export const LEGAL = {
  /** Administrator danych — osoba prowadząca serwis. */
  admin: "Sandra Rybarczyk",
  /** Adres do spraw związanych z danymi i kontem. */
  contact: "sandra.rybarczyk04@gmail.com",
  /** Data obowiązującej wersji dokumentów (RRRR-MM-DD). */
  version: "2026-12-05",
  /** Ile dni trwa logowanie bez ponownego podawania hasła. */
  sessionDays: 30,
};

export const legalDate = new Date(LEGAL.version + "T12:00:00").toLocaleDateString(
  "pl-PL",
  { day: "numeric", month: "long", year: "numeric" },
);
