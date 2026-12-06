import { useStore } from "../store";

/** Gdzie i czy zapisały się zmiany. */
export function SyncBadge() {
  const { syncState, retrySave } = useStore();
  if (syncState === "error")
    return (
      <span className="ux-saved is-error" role="status">
        ⚠ Nie zapisano na koncie{" "}
        <button className="fl-text" onClick={() => void retrySave()}>
          Spróbuj ponownie
        </button>
      </span>
    );
  const label = {
    local: [
      "✓ Zapisano w tej przeglądarce",
      "Bez konta plany są tylko na tym urządzeniu",
    ],
    loading: ["Wczytywanie planów z konta…", ""],
    saving: ["Zapisywanie…", "Zmiany wysyłane na Twoje konto"],
    saved: [
      "✓ Zapisano na koncie",
      "Plany są na Twoim koncie — dostępne na każdym urządzeniu",
    ],
  }[syncState];
  return (
    <span className={"ux-saved is-" + syncState} title={label[1]} role="status">
      {label[0]}
    </span>
  );
}

/** Widok jednego planu (playlisty lub audycji) oraz biblioteki utworów. */
