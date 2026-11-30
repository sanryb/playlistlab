# PlaylistLab

Aplikacja webowa do układania **playlist** i **audycji radiowych**. Dodajesz pozycje (tytuł i czas), ustawiasz kolejność, a aplikacja liczy czas, godziny emisji i przebieg energii. Muzyka nie jest nigdzie wysyłana: plany zapisują się w przeglądarce, a pliki MP3/WAV służą tylko do odsłuchu w bieżącej sesji.

Projekt studencki. Frontend: **React 19 + TypeScript + Vite**, zwykły CSS.

## Uruchomienie

**Windows, bez terminala:** dwukrotnie kliknij `Uruchom aplikacje.cmd`. Aplikacja otworzy się pod adresem http://127.0.0.1:5175/.
Jeśli w folderze nie ma `node_modules`, skrypt podłączy biblioteki z sąsiedniego folderu `playlistlab-frontend` (łącze katalogów, bez kopiowania).

**Terminal** (Node.js 22.12+ i pnpm):

```sh
pnpm install
pnpm dev          # serwer deweloperski, http://127.0.0.1:5175
pnpm test         # testy logiki (Vitest)
pnpm typecheck    # sprawdzenie typów TypeScript
pnpm build        # wersja produkcyjna w folderze dist/
pnpm format       # formatowanie kodu (Prettier)
```

## Co potrafi

- **Playlisty:** dodawanie utworów ręcznie, z biblioteki lub z pliku CSV/JSON; zmiana kolejności przeciąganiem lub strzałkami; BPM i energia (0–100) każdego utworu; automatyczne układanie: BPM rosnąco/malejąco, punkt kulminacyjny, pod sen, bieganie, nocny klimat, poranek — z podglądem i cofaniem.
- **Audycje radiowe:** utwory, wejścia prowadzącego, jingle, reklamy i przerwy; godzina rozpoczęcia każdej pozycji, koniec pasma, czas do wypełnienia lub przekroczenie; szablony (Poranek, Nocne pasmo, Lista przebojów); „Dobierz muzykę do czasu” — zestaw utworów z biblioteki wypełniający wolny czas.
- **Biblioteka utworów** wspólna dla wszystkich planów.
- **Eksport** planu do JSON (do ponownego otwarcia) i CSV (do arkusza/wydruku).
- **Ustawienia:** nazwa, zdjęcie i opis profilu, domyślny czas audycji, zwarte listy, ograniczenie animacji.
- Widoki dopasowane do telefonu (dolne menu).

**Jeszcze bez backendu:** logowanie, rejestracja i zmiana hasła to na razie podgląd formularzy — dane nie są nigdzie wysyłane. Adapter API do przyszłego backendu (FastAPI) jest w `src/services/api.ts`, adres w `.env.example`.

## Struktura

```
src/
  main.tsx              punkt wejścia: router, dostawcy stanu, style
  App.tsx               szkielet aplikacji: menu boczne, menu na telefonie, trasy
  PlanWorkspace.tsx     widok planu (playlista/audycja) i biblioteki, okna dodawania i edycji
  PlaylistHome.tsx      strona „Moje plany”
  NewPlan.tsx           tworzenie planu (playlista / audycja, szablony)
  PlaylistEnergy.tsx    panel energii i automatyczne układanie playlisty
  RadioOverview.tsx     podsumowanie czasu audycji     RadioFit.tsx  dobieranie muzyki do czasu
  AppSettings.tsx       ustawienia konta i aplikacji
  EntryPages.tsx        strona powitalna, logowanie, rejestracja
  HelpDialog.tsx        okno pomocy           components.tsx  Button, Dialog
  MusicArtwork.tsx      generowane okładki

  store.tsx             stan aplikacji (plany, utwory) + zapis w localStorage
  preferences.tsx       ustawienia użytkownika
  planning.ts           harmonogram audycji, import/eksport CSV i JSON
  playlistOrdering.ts   profile układania playlist
  radioTools.ts         szablony audycji, dobieranie muzyki do czasu
  lib.ts                formatowanie czasu, przesuwanie pozycji, walidacja plików
  data.ts, types.ts     dane przykładowe i typy
  services/             storage.ts (odczyt plików audio), api.ts (przyszły backend)
  *.test.ts             testy logiki

  styles/index.css      jedyne miejsce importu stylów — kolejność plików ma znaczenie
```

## Dane i prywatność

Plany i ustawienia są w `localStorage` tej przeglądarki. Wyczyszczenie danych przeglądarki je usuwa — warto pobierać kopię JSON. Nowe pliki audio są tylko w pamięci bieżącej sesji. Posiadanie nagrania nie oznacza prawa do jego publicznego odtwarzania; nazwy utworów w danych przykładowych są fikcyjne.

Historia zmian: [CHANGELOG.md](CHANGELOG.md).
