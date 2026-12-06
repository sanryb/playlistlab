import { Link } from "react-router-dom";
import { Button, Dialog } from "./components";

export function HelpDialog({ close }: { close: () => void }) {
  return (
    <Dialog title="Jak korzystać z PlaylistLab" onClose={close} wide>
      <ol className="fl-help">
        <li>
          <strong>Utwórz plan</strong>
          <p>
            Wybierz <em>Playlistę</em> (muzyka dla siebie) albo{" "}
            <em>Audycję radiową</em> (muzyka, wejścia i jingle w ustalonym
            czasie).
          </p>
        </li>
        <li>
          <strong>Dodaj pozycje</strong>
          <p>
            Wystarczy tytuł i długość, np. 3:45. Możesz też wybrać utwory z
            biblioteki albo wczytać listę CSV.
          </p>
        </li>
        <li>
          <strong>Ustaw kolejność</strong>
          <p>
            Przeciągnij wiersz albo użyj strzałek ↑ ↓. Czas i godziny
            przeliczają się same. Pomyłkę cofniesz przyciskiem ↶ albo Ctrl+Z
            (ponownie: Ctrl+Y). Profil „Harmonicznie” układa utwory w
            zgodnych tonacjach (koło Camelota, np. 8A → 9A), a pozostałe profile
            klimatu przy podobnej energii też wybierają zgodne tonacje. Duży ▶ gra cały
            plan; w odtwarzaczu ustawisz płynne przejście między utworami.
          </p>
        </li>
        <li>
          <strong>Pobierz kopię</strong>
          <p>
            Przycisk „Pobierz” zapisze plan jako JSON (do ponownego otwarcia),
            CSV (do arkusza) albo wydrukuje go — w oknie drukowania wybierz
            „Zapisz jako PDF”. W menu ••• zduplikujesz plan albo zapiszesz go
            jako szablon na kolejne audycje.
          </p>
        </li>
      </ol>
      <div className="fl-help-note">
        <h3>Gdzie są moje dane?</h3>
        <p>
          Bez konta plany zapisują się w tej przeglądarce, a z kontem — na
          serwerze PlaylistLab. Pliki muzyczne zapisują się tylko w tej
          przeglądarce (nie na serwerze), więc nie trzeba ich wgrywać po
          każdym uruchomieniu. Na innym urządzeniu trzeba je wskazać ponownie.
          Możesz je usunąć w Ustawieniach → Aplikacja.
        </p>
        <p>
          Przy automatycznym wykrywaniu BPM, energii i tonacji nagranie trafia
          na chwilę do serwera PlaylistLab (analiza biblioteką librosa) i jest
          usuwane zaraz po analizie.
        </p>
        <p>
          Wyczyszczenie danych przeglądarki usuwa plany, dlatego warto co jakiś
          czas pobrać kopię.
        </p>
        <p>
          Posiadanie nagrania nie oznacza prawa do jego publicznego odtwarzania.
          Nazwy w przykładach są fikcyjne.
        </p>
        <p>
          Szczegóły:{" "}
          <Link to="/privacy" onClick={close}>
            polityka prywatności
          </Link>{" "}
          i{" "}
          <Link to="/terms" onClick={close}>
            regulamin
          </Link>
          .
        </p>
      </div>
      <Button onClick={close}>Wszystko jasne</Button>
    </Dialog>
  );
}
