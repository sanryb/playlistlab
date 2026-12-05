import { useEffect, useState } from "react";
import { api } from "./services/api";
import { useAuth } from "./auth";

/** Czy backend ma librosę (sprawdzane raz na otwarcie aplikacji). */
let availability: Promise<boolean> | null = null;

export function checkAnalysis(): Promise<boolean> {
  availability ??= api
    .analysisStatus()
    .then((s) => s.available)
    .catch(() => {
      availability = null; // spróbuj ponownie przy następnym pytaniu (np. backend właśnie wystartował)
      return false;
    });
  return availability;
}

/**
 * Czy wykrywanie BPM jest dostępne dla tej osoby. Serwer analizuje nagrania
 * tylko zalogowanym (ochrona przed nadużyciami), więc gość widzi podpowiedź.
 */
export function useAnalysis(): {
  available: boolean | null;
  guest: boolean;
  needsLogin: boolean;
} {
  const server = useServerAnalysis();
  const guest = useAuth().status !== "user";
  return {
    available: server === null ? null : server && !guest,
    guest,
    needsLogin: server === true && guest,
  };
}

export function useAnalysisAvailable(): boolean | null {
  return useAnalysis().available;
}

function useServerAnalysis(): boolean | null {
  const [available, setAvailable] = useState<boolean | null>(null);
  useEffect(() => {
    let active = true;
    void checkAnalysis().then((value) => active && setAvailable(value));
    return () => {
      active = false;
    };
  }, []);
  return available;
}
