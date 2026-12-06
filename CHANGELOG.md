# Historia zmian

## 0.14.1 — prostszy język

- Teksty w aplikacji bez nazw technicznych: zamiast „librosa”, „backend”, „serwer”, „JSON/CSV” — „aplikacja odsłucha nagranie”, „na Twoim koncie”, „kopia planu”, „do arkusza (Excel, Arkusze Google)”. Komunikaty o braku połączenia i wylogowaniu bez żargonu. Polityka prywatności zostaje dokładna (tak wymaga prawo).

## 0.14.0 — klimat z kołem Camelota

- Profile klimatu (Kulminacja, Pod sen, Bieganie, Nocny klimat, Poranek) biorą pod uwagę tonacje: po ułożeniu kształtu energii sąsiednie utwory o podobnej energii (do 10 pkt) zamieniają się miejscami, jeśli zmniejsza to zgrzyty na kole Camelota (`harmonicRefine`). „BPM rosnąco/malejąco” zostają ścisłym sortowaniem.
- W podglądzie kolejności kod tonacji przy energii, notka „Uwzględnia koło Camelota” i „Zgrzyty tonacji: przed → po”.
- Menu „•••” przy dolnej krawędzi okna otwiera się do góry.

## 0.13.2 — porządki w kodzie

- `PlanWorkspace.tsx` podzielony z ~1640 na ~830 linii; nowe pliki w `src/plan/`: `ItemForm` (formularz pozycji), `TrackRows` (lista z godzinami, tonacją i akcjami), `AddDialog` (dodawanie), `PlanDialogs` (edycja planu, eksport, szablon, potwierdzenia usuwania), `SyncBadge`, `usePlayback` (kolejka odtwarzania). Działanie bez zmian — wszystkie testy przechodzą.

## 0.13.1 — poprawki po przeglądzie

Bezpieczeństwo (przed wystawieniem w internecie):
- Wykrywanie BPM tylko dla zalogowanych (bez ciasteczka sesji zapytanie odrzucane, zanim serwer odbierze plik), najwyżej 120 analiz na godzinę na konto. Goście widzą podpowiedź, że analiza działa po zalogowaniu.
- Limit wielkości zapytań: 6 MB (dane), 210 MB (nagranie) — za duże odrzucane od razu (`BodySizeLimit`), także w `deploy/Caddyfile`.
- Rejestracja: najwyżej 5 kont na godzinę z jednego adresu IP.
- Automatyczna kopia bazy raz na dobę (`PLAYLISTLAB_BACKUP_DIR`, `app/backup.py`).
- Polityka prywatności: ustawienia odtwarzacza w pamięci przeglądarki.

Poprawki:
- Utwory przykładowe nie udają błędów; „analiza nagrania…” zawieszona po zamknięciu aplikacji kończy się po ponownym otwarciu (`src/tidy.ts`).
- Pauza w trakcie przejścia kończy przejście — po wznowieniu gra nowy utwór normalnie.
- Komunikaty znikają po zmianie strony (świeże, np. „Utworzono kopię”, zostają).
- Telefon: krótkie „⚠ zgrzyt tonacji”, filtry biblioteki schowane pod przyciskiem „Filtry”.
- Bardzo duże pliki (ponad 60 MB) nie są mierzone do przejść — oszczędność pamięci.
- Nieaktualna podpowiedź „po odświeżeniu wskaż pliki ponownie” — pliki zapamiętuje przeglądarka.

## 0.13.0 — lepiej brzmiące przejścia

- Odtwarzacz na Web Audio API: głośność zmieniana płynnie (bez „schodków”) i działająca w karcie w tle.
- Pomiar nagrania (`src/audioMix.ts`): przejście zaczyna się tam, gdzie kończy się muzyka, a nie cisza na końcu pliku; nowy utwór startuje od pierwszego dźwięku. Bez przejścia — następny utwór wchodzi od razu po końcu muzyki.
- Wymiana basu jak u DJ-a: w pierwszej połowie przejścia cichną basy kończącego się utworu, basy nowego wchodzą w połowie — bez mętnego nakładania się dwóch stóp i linii basu.
- Wyrównywanie głośności utworów (w granicach −6…+3 dB).

## 0.12.1 — głośność w odtwarzaczu

- Suwak głośności i wyciszanie w odtwarzaczu (zapamiętywane; na telefonie głośność z przycisków urządzenia).
- Poprawka: pasek przewijania utworu nie reagował na kliknięcia (dziedziczył ogólne style pól formularza) i był za wąski — teraz kliknięcie i przeciąganie przewijają utwór, a odtwarzacz jest szerszy.
- Poprawka: przejście między utworami w karcie w tle mogło zostawić następny utwór wyciszony — wyciszanie liczy teraz zegar zamiast animacji ekranu.

## 0.12.0 — płynne przejścia między utworami

- Nowy odtwarzacz (`src/Player.tsx`) z własnymi przyciskami: odtwarzanie/pauza, pasek pozycji, czas, ⏮ ⏭.
- „Przejście”: brak / 3 / 6 / 10 s — kończący się utwór cichnie, a następny w tym czasie się pojawia (krzywa equal-power, bez spadku głośności w połowie). Przejście nie trwa dłużej niż połowa krótszego utworu; następny plik wczytuje się z wyprzedzeniem. Wybór zapamiętuje przeglądarka.
- `src/crossfade.ts` z testami.

## 0.11.1 — odtwarzanie całej playlisty

- Duży przycisk ▶ odtwarza cały plan po kolei: start od razu, po końcu utworu następny, ⏮ ⏭, licznik „2 z 6”, wyróżniony grany wiersz. Pozycje bez pliku są pomijane; gdy żadna nie ma pliku — czytelny komunikat.
- ▶ przy wierszu planu gra od tego miejsca dalej (w bibliotece — pojedynczy utwór).
- Komunikat nie zasłania już odtwarzacza (desktop i telefon).
- Menu „•••”: naraz otwarte tylko jedno, zamykanie kliknięciem obok i Esc.

## 0.11.0 — miksowanie harmoniczne, wydruk, cofanie, szablony, tagi

- Miksowanie harmoniczne (`src/harmonic.ts`): polskie nazwy tonacji → kody Camelota, ocena przejść (tonacja + tempo, także połowa/podwójne tempo), ostrzeżenia w wierszach, podsumowanie w panelu energii i nowy profil „Harmonicznie”. Tonację można też wybrać ręcznie w opisie utworu.
- Wydruk / PDF (`src/PrintSheet.tsx`): ramówka audycji z godzinami, końcem audycji i kolumną na notatki; playlista z BPM i tonacją. Menu ••• i okno „Pobierz”.
- Cofnij / ponów w planie: przyciski ↶ ↷, Ctrl+Z, Ctrl+Y, Ctrl+Shift+Z (do 50 kroków na plan; w polach tekstowych działa zwykłe cofanie przeglądarki).
- Duplikowanie planu i własne szablony (`Playlist.template`) — wybór w „Nowy plan”, usuwanie szablonu; pozycje radiowe kopiowane osobno.
- Tagi utworów (`Track.tags`) i filtry biblioteki: tagi, zakres BPM, tonacja (opcjonalnie z tonacjami zgodnymi). Wyszukiwarka szuka też po tagach.
- Serwer zapisuje nowe pola (`tags`, `template`); przykładowe dane mają tonacje i tagi.

## 0.10.0 — przygotowanie do wystawienia w internecie

- Tryb produkcyjny: `PLAYLISTLAB_STATIC_DIR` sprawia, że backend podaje zbudowany frontend — aplikacja i API pod jednym adresem. Bez zbudowanego `dist/` serwer od razu zgłasza czytelny błąd.
- Nagłówki bezpieczeństwa (`nosniff`, `X-Frame-Options`, `Referrer-Policy`, `Permissions-Policy`, HSTS przy HTTPS).
- `Dockerfile` (frontend + backend w jednym obrazie, opcjonalnie bez librosa), `deploy/` z wzorem zmiennych, `docker-compose.yml` i `Caddyfile` dla własnego serwera, instrukcja `DEPLOY.md`.
- `backend/scripts/backup.py` — spójna kopia bazy SQLite w trakcie pracy serwera, 14 ostatnich kopii.
- `Sprawdz wersje produkcyjna.cmd` — lokalny podgląd wersji produkcyjnej na porcie 8080.
- Reset hasła w internecie bez skonfigurowanej poczty: zamiast podpowiedzi o „oknie backendu” prośba o kontakt mailowy.

## 0.9.0 — reset hasła

- „Nie pamiętasz hasła?” na stronie logowania: jednorazowy link ważny 30 minut (`POST /api/auth/reset/request`, `POST /api/auth/reset/confirm`). W bazie tylko skrót tokenu; nowy link unieważnia poprzedni, po zmianie hasła wszystkie urządzenia są wylogowane.
- Odpowiedź nie zdradza, czy konto istnieje; najwyżej 3 prośby na adres w ciągu 15 minut.
- Wysyłka e-mailem po ustawieniu zmiennych `PLAYLISTLAB_SMTP_*`; bez nich (wersja lokalna) link pojawia się w oknie backendu. Adres w linku: `PLAYLISTLAB_APP_URL`.

## 0.8.0 — dane konta, dokładniejsze BPM, poprawki

- Ustawienia → Bezpieczeństwo → „Dane konta”: zmiana imienia i adresu e-mail (`PATCH /api/auth/account`, zmiana e-maila wymaga hasła).
- Dokładniejsze tempo: BPM liczone ze średniego odstępu między wykrytymi uderzeniami (`refine_tempo`), zamiast samej siatki `librosa.feature.tempo` (np. 117,5 zamiast 120).
- Audycja: koniec pasma w formacie „19:00” jak godzina rozpoczęcia; przy pozycjach sekundy są mniejsze i przygaszone.
- Szablony audycji: „4 pozycje” zamiast „4 pozycji”; poprawna odmiana „nagrania/nagrań”.
- Naprawa: po nieudanym zapisie na koncie aplikacja ponawiała go co 0,8 s zamiast co 5 s, przez co przycisk „Spróbuj ponownie” migał.

## 0.7.0 — polityka prywatności, regulamin, dane konta

- Strony „Polityka prywatności” (`#/privacy`) i „Regulamin” (`#/terms`), linki w stopce, pomocy i ustawieniach. Dane administratora i data wersji w jednym miejscu: `src/legal.ts`.
- Rejestracja wymaga zaznaczenia akceptacji regulaminu (sprawdzane też na serwerze); w bazie zapisuje się wersja zaakceptowanego regulaminu (`users.terms_version`, automatyczna migracja starszych baz).
- Ustawienia → Bezpieczeństwo → „Twoje dane”: pobranie wszystkich danych konta jako JSON (`GET /api/auth/export`) i usunięcie konta po podaniu hasła (`POST /api/auth/delete-account`) — konto, plany i sesje znikają od razu.

## 0.6.0 — nagrania zostają, potwierdzanie usuwania

- Pliki MP3/WAV zapisują się w przeglądarce (IndexedDB) i są dostępne po ponownym uruchomieniu aplikacji. Wcześniej trzymane były tylko w pamięci karty. Przeglądarka jest proszona o trwałe przechowywanie (`navigator.storage.persist`); przy braku miejsca plik działa do końca sesji i aplikacja o tym mówi.
- Ustawienia → Aplikacja: liczba i rozmiar zapisanych nagrań, przycisk „Usuń zapisane nagrania”.
- Okno potwierdzenia przed usunięciem utworu z planu, planu (menu ••• i kosz na okładce w „Moje plany”) oraz utworu z biblioteki.

## 0.5.0 — analiza nagrań biblioteką librosa

- Backend: `POST /api/analyze` wykrywa tempo (BPM), energię (0–100) i tonację nagrania (librosa 1.x); `GET /api/analyze/status`. Plik jest usuwany zaraz po analizie, najwyżej dwie analizy naraz.
- librosa jest opcjonalna (`requirements-audio.txt`): skrypt startowy próbuje ją zainstalować, a bez niej backend działa dalej.
- Frontend: automatyczna analiza w tle po dodaniu plików MP3/WAV (wskaźnik „analiza nagrania…” przy utworze), przyciski „Wykryj” w oknie „BPM i energia utworów”, zapis tonacji przy utworze.
- Uczciwe komunikaty o prywatności: przy analizie nagranie trafia na chwilę do serwera PlaylistLab.
- `backend/Uruchom testy.cmd` zapisuje wynik także do `test-results.txt`.

## 0.4.0 — backend: konta i zapis planów na serwerze

- Backend w **FastAPI + SQLite** (`backend/`): rejestracja, logowanie, wylogowanie, zmiana hasła, zapis i odczyt planów z kontrolą wersji.
- Bezpieczeństwo: hasła scrypt, sesje w ciasteczku httpOnly (w bazie tylko skrót tokenu), ochrona CSRF nagłówkiem, limit nieudanych logowań, walidacja Pydantic.
- Frontend: prawdziwe logowanie i rejestracja (z opcją przeniesienia planów z przeglądarki), zmiana hasła w ustawieniach, automatyczny zapis na koncie ze znacznikiem stanu, obsługa konfliktu między urządzeniami, braku połączenia i wygasłej sesji. Tryb bez konta działa jak wcześniej.
- `Uruchom aplikacje.cmd` uruchamia też backend; `backend/Uruchom testy.cmd` uruchamia testy.
- Testy: 18 testów logiki backendu, 12 testów API, scenariusz end-to-end w przeglądarce (30 kroków).

## 0.3.0 — porządki w projekcie

- Usunięty martwy kod: stary interfejs „DJ Set Planner” (`App.tsx`, ok. 1900 linii), moduł szkiców kolejności, nieużywane komponenty (odtwarzacz, stary sidebar, ikony) i funkcje (stare układanie po osadzeniach audio, eksport M3U) wraz z ich testami, 37 nieużywanych ikon SVG.
- Style przeniesione do `src/styles/` z jednym plikiem wejściowym `index.css`; usunięte 534 reguły CSS dla klas, których nie ma w kodzie. Wygląd sprawdzony porównaniem zrzutów 18 ekranów w trzech szerokościach — bez zmian.
- `FriendlyApp.tsx` podzielony na `App.tsx` (szkielet i trasy) oraz `PlanWorkspace.tsx` (widok planu).
- Cały kod sformatowany Prettierem (zamiast komponentów zapisanych w jednej linii).
- Poprawka: przykładowe plany miały przy pierwszym uruchomieniu losową kolejność (identyczne znaczniki czasu).
- Jedno README zamiast dwóch nieaktualnych, jeden skrypt startowy, nowy skrypt `pnpm typecheck`.

## 0.2.0 — nowy interfejs

### Etap 1 — przyjazny interfejs

**Nawigacja**
- W menu bocznym wyraźny przycisk „Nowy plan” oraz linki „Moje plany”, „Biblioteka utworów” (wcześniej nie było do niej wejścia) i „Jak to działa”.
- Lista „Ostatnio edytowane” zamiast wszystkich planów; przy każdym typ i liczba pozycji.
- Profil w menu prowadzi do ustawień konta.
- Na telefonie: górny pasek z logo i dolne menu (Plany, Nowy, Biblioteka, Konto) zamiast rozbudowanego nagłówka.
- Po zmianie ekranu fokus przechodzi na treść (wygodniej z klawiatury i czytnikiem ekranu).

**Strona „Moje plany”**
- Powitanie z imieniem z ustawień, liczniki w filtrach, plany ułożone od ostatnio edytowanych, informacja „edytowano dziś/wczoraj”.
- Krótka instrukcja „1-2-3” na start (można ją ukryć).

**Nowy plan**
- Dwa ponumerowane kroki, dłuższe opisy trybów, automatyczne przejście do pola „Nazwa”.
- Szablony audycji jako kafelki z liczbą pozycji i czasem zamiast listy rozwijanej.
- Czytelne komunikaty błędów i przycisk „Anuluj”.

**Widok playlisty / audycji**
- Główny przycisk „+ Dodaj utwór” wyróżniony kolorem; „Edytuj plan” i „Pobierz” widoczne od razu (wcześniej ukryte pod „•••”).
- Okno „Dodaj” ma zakładki: **Wpisz / Z biblioteki / Z pliku**.
- Pusty plan pokazuje trzy duże opcje startu zamiast jednego zdania; wykres energii i wyszukiwarka pojawiają się dopiero, gdy są utwory.
- Podpowiedź nad listą: jak zmieniać kolejność i edytować.
- Nowa opcja **„Usuń ten plan…”** w oknie edycji (z potwierdzeniem).
- „✓ Zapisano automatycznie” w miejscu napisu „Twój lokalny planer”; poprawna odmiana „1 pozycja / 2 pozycje / 5 pozycji”.
- Na telefonie tytuł nie łamie się w środku słowa.

### Etap 2 — jeden styl w całej aplikacji

- **Strona powitalna:** nowy układ z podglądem przykładowej audycji i trzema kafelkami funkcji; w nagłówku wyróżniony przycisk „Załóż konto”.
- **Logowanie i rejestracja:** karta w stylu aplikacji z logo, zaokrąglone pola i przyciski, czytelniejsze etykiety przycisków.
- **Ustawienia, Nowy plan, Biblioteka:** ten sam panel z gradientem i nagłówek (mały napis + duży tytuł) co „Moje plany”.
- **Biblioteka utworów:** naprawione wiersze (wcześniej nie było widać tytułów), przycisk „+ Dodaj utwór”, wyszukiwarka i „Wczytaj listę CSV”.
- **Zakładki i filtry** (Ustawienia, Moje plany) mają jeden styl przełącznika; wybrany profil układania wyróżniony tak samo.
- **Okna, karty, menu i pola** mają wspólne tło, obramowania i zaokrąglenia; przyciski główne zawsze fioletowe.
- **Odsłuch:** pływający odtwarzacz zamiast paska przez całą szerokość ekranu.
- Telefon: wszystkie te ekrany sprawdzone w szerokości 390 px.

## 0.1.0 — wersja z Codexa

Planer playlist i audycji radiowych w React + TypeScript: dwa tryby, profile energii, szablony audycji, dobieranie muzyki do czasu, ustawienia konta, podgląd logowania i rejestracji.
