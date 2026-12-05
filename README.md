# PlaylistLab

Aplikacja webowa do układania **playlist** i **audycji radiowych**. Dodajesz pozycje (tytuł i czas), ustawiasz kolejność, a aplikacja liczy czas, godziny emisji i przebieg energii. Muzyka nie jest nigdzie wysyłana: plany zapisują się w przeglądarce, a pliki MP3/WAV do odsłuchu zostają w tej przeglądarce (IndexedDB), więc nie trzeba ich wgrywać po każdym uruchomieniu.

Projekt studencki. Frontend: **React 19 + TypeScript + Vite**, zwykły CSS. Backend: **Python + FastAPI + SQLite** — konta użytkowników i zapis planów na serwerze, a biblioteka **librosa** wykrywa BPM, energię i tonację nagrań.

## Uruchomienie

**Windows, bez terminala:** dwukrotnie kliknij `Uruchom aplikacje.cmd`. Aplikacja otworzy się pod adresem http://127.0.0.1:5175/, a w osobnym oknie wystartuje backend (http://127.0.0.1:8000).

- Przy pierwszym uruchomieniu backend tworzy środowisko Pythona (`backend/.venv`) i instaluje biblioteki — potrzebny jest **Python 3.10+** i internet. Kolejne uruchomienia są szybkie.
- Następnie próbuje zainstalować **librosa** (analiza nagrań, kilka minut). Jeśli się nie uda, backend działa dalej, tylko bez automatycznego wykrywania BPM.
- Bez Pythona aplikacja działa dalej w trybie **bez konta** (plany w przeglądarce).
- Jeśli w folderze nie ma `node_modules`, skrypt podłączy biblioteki z sąsiedniego folderu `playlistlab-frontend` (łącze katalogów, bez kopiowania).

**Terminal** (Node.js 22.12+ i pnpm):

```sh
pnpm install
pnpm dev          # serwer deweloperski, http://127.0.0.1:5175
pnpm test         # testy logiki (Vitest)
pnpm typecheck    # sprawdzenie typów TypeScript
pnpm build        # wersja produkcyjna w folderze dist/
pnpm format       # formatowanie kodu (Prettier)
```

Backend osobno (w folderze `backend`):

```sh
python -m venv .venv
.venv\Scripts\activate           # Windows (Linux/macOS: source .venv/bin/activate)
pip install -r requirements-dev.txt
pip install -r requirements-audio.txt   # opcjonalnie: librosa (analiza nagrań)
uvicorn app.main:create_app --factory --port 8000
pytest -v                         # testy logiki i API
```

Dokumentacja API (interaktywna, z możliwością wysyłania zapytań): http://127.0.0.1:8000/api/docs. Na Windows testy uruchomisz też plikiem `backend/Uruchom testy.cmd`.

## Wersja w internecie

Instrukcja: [`DEPLOY.md`](DEPLOY.md). W skrócie: `Sprawdz wersje produkcyjna.cmd` pokazuje lokalnie, jak aplikacja zadziała na serwerze, a `Dockerfile` pakuje frontend i backend w jeden serwis.

## Co potrafi

- **Playlisty:** dodawanie utworów ręcznie, z biblioteki lub z pliku CSV/JSON; zmiana kolejności przeciąganiem lub strzałkami; BPM i energia (0–100) każdego utworu; automatyczne układanie: BPM rosnąco/malejąco, punkt kulminacyjny, pod sen, bieganie, nocny klimat, poranek — z podglądem i cofaniem.
- **Audycje radiowe:** utwory, wejścia prowadzącego, jingle, reklamy i przerwy; godzina rozpoczęcia każdej pozycji, koniec pasma, czas do wypełnienia lub przekroczenie; szablony (Poranek, Nocne pasmo, Lista przebojów); „Dobierz muzykę do czasu” — zestaw utworów z biblioteki wypełniający wolny czas.
- **Miksowanie harmoniczne:** kod Camelota przy każdym utworze (z tonacji wykrytej przez analizę albo wybranej ręcznie), ostrzeżenie przy przejściu, które może zgrzytać, i profil „Harmonicznie”, który układa utwory w zgodnych tonacjach i podobnym tempie.
- **Cofnij / ponów** zmian w planie: przyciski ↶ ↷, Ctrl+Z, Ctrl+Y (Ctrl+Shift+Z) — kolejność, dodawanie, usuwanie, opis pozycji i ustawienia planu.
- **Duplikowanie i szablony:** kopia planu jednym kliknięciem; „Zapisz jako szablon” — własne szablony do wyboru przy tworzeniu nowego planu (pozycje radiowe dostają własne kopie).
- **Biblioteka utworów** wspólna dla wszystkich planów, z tagami i filtrami (tagi, zakres BPM, tonacja i tonacje zgodne).
- **Eksport** planu do JSON (do ponownego otwarcia) i CSV (do arkusza) oraz **wydruk / PDF** — ramówka audycji z godzinami i kolumną na notatki albo lista playlisty z BPM i tonacją.
- **Ustawienia:** nazwa, zdjęcie i opis profilu, domyślny czas audycji, zwarte listy, ograniczenie animacji.
- Widoki dopasowane do telefonu (dolne menu).

- **Konta:** rejestracja, logowanie, wylogowanie, zmiana hasła (wylogowuje pozostałe urządzenia). Przy rejestracji można przenieść na konto plany z przeglądarki.
- **Zapis na koncie:** po zalogowaniu plany zapisują się na serwerze automatycznie, chwilę po ostatniej zmianie. Znacznik w widoku planu pokazuje stan („Zapisano na koncie”, „Zapisywanie…”, błąd z przyciskiem „Spróbuj ponownie”). Jeśli plany zmieniono w międzyczasie na innym urządzeniu, aplikacja wczytuje najnowszą wersję i informuje o tym.
- **Wykrywanie BPM, energii i tonacji (librosa):** po dodaniu plików MP3/WAV analiza uruchamia się sama w tle. W oknie „BPM i energia utworów” przycisk „Wykryj” przy utworze (albo „Wykryj dla utworów z nagraniem”) wpisuje wyniki do formularza — można je poprawić przed zapisem. Tempo jest sprowadzane do zakresu 70–180 BPM (typowe pomyłki o połowę/dwukrotność), energia 0–100 łączy głośność, jasność brzmienia, gęstość uderzeń i tempo, a tonacja jest szacowana metodą Krumhansla (np. „a-moll”). Analizowane są maks. 3 minuty ze środka utworu.
- **Bez konta** wszystko działa jak dotąd — plany są w tej przeglądarce i nie mieszają się z planami z konta.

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
  auth.tsx              stan logowania (konto / gość)
  services/             api.ts (komunikacja z backendem), storage.ts (odczyt plików audio)
  *.test.ts             testy logiki

  styles/index.css      jedyne miejsce importu stylów — kolejność plików ma znaczenie

backend/
  app/main.py           aplikacja FastAPI (create_app), obsługa błędów, CORS
  app/routes/           trasy: auth.py (/api/auth/...), library.py (/api/library)
  app/deps.py           zależności: połączenie z bazą, zalogowany użytkownik, ochrona CSRF
  app/accounts.py       konta, sesje, limit nieudanych logowań
  app/library.py        zapis i odczyt planów z kontrolą wersji
  app/analysis.py       analiza nagrań (librosa): BPM, energia, tonacja
  app/routes/analysis.py  /api/analyze — przyjęcie pliku, analiza, usunięcie pliku
  app/schemas.py        walidacja danych (Pydantic)
  app/security.py       hashowanie haseł (scrypt), tokeny sesji
  app/db.py             baza SQLite (plik backend/data/playlistlab.db)
  tests/                test_core.py (logika), test_api.py (całe API przez HTTP),
                        test_analysis.py (BPM/energia/tonacja; z librosa także na nagraniach testowych)
```

## API

| Metoda | Adres | Opis |
|---|---|---|
| POST | `/api/auth/register` | załóż konto (opcjonalnie z planami z przeglądarki) i zaloguj |
| POST | `/api/auth/login` | zaloguj |
| POST | `/api/auth/logout` | wyloguj |
| GET | `/api/auth/me` | dane zalogowanego użytkownika |
| POST | `/api/auth/password` | zmień hasło |
| GET | `/api/library` | utwory i plany użytkownika z numerem wersji |
| PUT | `/api/library` | zapisz utwory i plany (409, gdy wersja jest nieaktualna) |
| GET | `/api/analyze/status` | czy analiza (librosa) jest dostępna |
| POST | `/api/analyze` | wyślij nagranie (MP3/WAV/FLAC/OGG, do 200 MB) → BPM, energia, tonacja |
| GET | `/api/health` | czy serwer działa |

## Bezpieczeństwo

- Hasła: **scrypt** z losową solą (biblioteka standardowa Pythona); w bazie nie ma haseł w postaci jawnej.
- Sesja: losowy token w ciasteczku `httpOnly` + `SameSite=Lax` (JavaScript nie ma do niego dostępu); w bazie tylko skrót SHA-256 tokenu. Sesja wygasa po 30 dniach.
- Ochrona przed CSRF: zapytania zmieniające dane wymagają nagłówka `X-PlaylistLab`, którego obca strona nie może dodać.
- Limit 5 nieudanych logowań na adres w ciągu 15 minut; ten sam komunikat dla złego hasła i nieistniejącego konta.
- Zmiana hasła wylogowuje pozostałe urządzenia. Każdy widzi wyłącznie własne plany.
- Wszystkie dane wejściowe walidowane (Pydantic), limit 5 MB na bibliotekę.
- Analiza nagrań: plik jest zapisywany tymczasowo tylko na czas analizy i od razu usuwany; najwyżej dwie analizy naraz; limit 200 MB.

Na serwerze w internecie: ustaw `PLAYLISTLAB_SECURE_COOKIES=1` (ciasteczka tylko przez HTTPS) i `PLAYLISTLAB_ORIGINS` na adres frontendu.

## Dane i prywatność

Bez konta plany i ustawienia są w `localStorage` tej przeglądarki — wyczyszczenie danych przeglądarki je usuwa, warto pobierać kopię JSON. Z kontem plany są w bazie SQLite na serwerze (`backend/data/`). Zdjęcie profilowe i ustawienia wyglądu zostają zawsze na urządzeniu. Nagrania nie są nigdzie przechowywane; przy automatycznym wykrywaniu BPM plik trafia na chwilę do backendu i jest usuwany zaraz po analizie. Nowe pliki audio są tylko w pamięci bieżącej sesji. Posiadanie nagrania nie oznacza prawa do jego publicznego odtwarzania; nazwy utworów w danych przykładowych są fikcyjne.

Historia zmian: [CHANGELOG.md](CHANGELOG.md).

## Polityka prywatności i regulamin

Treść jest w `src/LegalPages.tsx`, a dane administratora, adres kontaktowy i data wersji w `src/legal.ts`. Po zmianie treści podnieś datę wersji także w `backend/app/accounts.py` (`TERMS_VERSION`).
