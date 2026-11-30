# PlaylistLab v2 — poprawki użyteczności

Kopia projektu `playlistlab-frontend` z poprawionym interfejsem. Oryginał pozostał bez zmian.

## Jak uruchomić
Kliknij dwukrotnie **„Uruchom aplikacje.cmd”**. Przy pierwszym uruchomieniu skrypt podłączy biblioteki
z folderu `playlistlab-frontend` (łącze katalogów — nic nie kopiuje i nie zmienia oryginału),
a potem otworzy http://127.0.0.1:5175/. Oryginał i kopia mogą działać jednocześnie.

Ręcznie: `pnpm install`, a następnie `pnpm dev` w tym folderze.

## Co się zmieniło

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

## Etap 2 — jeden styl w całej aplikacji

- **Strona powitalna:** nowy układ z podglądem przykładowej audycji i trzema kafelkami funkcji; w nagłówku wyróżniony przycisk „Załóż konto”.
- **Logowanie i rejestracja:** karta w stylu aplikacji z logo, zaokrąglone pola i przyciski, czytelniejsze etykiety przycisków.
- **Ustawienia, Nowy plan, Biblioteka:** ten sam panel z gradientem i nagłówek (mały napis + duży tytuł) co „Moje plany”.
- **Biblioteka utworów:** naprawione wiersze (wcześniej nie było widać tytułów), przycisk „+ Dodaj utwór”, wyszukiwarka i „Wczytaj listę CSV”.
- **Zakładki i filtry** (Ustawienia, Moje plany) mają jeden styl przełącznika; wybrany profil układania wyróżniony tak samo.
- **Okna, karty, menu i pola** mają wspólne tło, obramowania i zaokrąglenia; przyciski główne zawsze fioletowe.
- **Odsłuch:** pływający odtwarzacz zamiast paska przez całą szerokość ekranu.
- Telefon: wszystkie te ekrany sprawdzone w szerokości 390 px.

Pliki etapu 2: `src/EntryPages.tsx`, `src/AppSettings.tsx`, `src/NewPlan.tsx`, `src/FriendlyApp.tsx`, `src/ux.css`.

## Pliki
- Nowe: `src/ux.css` (wszystkie nowe style, ładowane na końcu), `src/HelpDialog.tsx`.
- Zmienione: `src/FriendlyApp.tsx`, `src/PlaylistHome.tsx`, `src/NewPlan.tsx`, `src/main.tsx`, `src/lib.ts` (+ test w `src/lib.test.ts`), `vite.config.ts` (port 5175), `Uruchom aplikacje.cmd`.
- Logika układania, harmonogram, import/eksport i zapis danych — bez zmian. Testy: 25/25.
