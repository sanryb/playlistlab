import { useEffect, useState } from "react";
import { api } from "./services/api";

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

export function useAnalysisAvailable(): boolean | null {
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
