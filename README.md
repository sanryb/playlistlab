> Aktualizacja 9.11.2026: aplikacja używa teraz uproszczonego planera playlist i audycji. Bieżąca instrukcja: [README-friendly.md](README-friendly.md). Opis poniżej dotyczy zachowanego, wcześniejszego interfejsu.

# PlaylistLab AI frontend

Pierwsza działająca wersja frontendu projektu akademickiego, na podstawie dokumentu PlaylistLab AI oraz 11 widoków i stanów zaprojektowanych w Figmie. React, TypeScript, Vite i zwykły CSS. Interfejs po polsku, motyw ciemny, font DM Sans zapisany lokalnie.

## Otwieranie dwukrotnym kliknięciem (Windows)

Rozpakuj cały ZIP. W folderze playlistlab-frontend kliknij dwa razy **Uruchom aplikacje.cmd**. Gotowa wersja z folderu dist otworzy się automatycznie w przeglądarce. Nie trzeba wpisywać poleceń ani instalować zależności. Wymagany jest zainstalowany Node.js; można też korzystać z Node dołączonego do Codex na tym komputerze. Pozostaw okno uruchomione podczas korzystania z aplikacji. Zamknięcie okna zatrzymuje aplikację. Jeśli port jest zajęty, uruchamianie wybierze kolejny dostępny port; dane przeglądarki są osobne dla każdego portu.

Ta opcja otwiera gotowy build. Po zmianach w kodzie należy ponownie wykonać build, aby je tu zobaczyć.

## Uruchomienie dla programistów

Wymagania: Node.js 22.12 lub nowszy i pnpm. Otwórz terminal w tym folderze:

```sh
pnpm install
pnpm dev
```

Otwórz adres pokazany w terminalu, zwykle `http://127.0.0.1:5173`. Na Windows można również uruchomić `Uruchom.ps1`. Wersja przygotowana w tej rozmowie ma już pobrane zależności.

```sh
pnpm test
pnpm build
pnpm preview
```

Routing korzysta z fragmentu `#/…`, więc zbudowaną aplikację można uruchomić na zwykłym serwerze statycznym. Pliku index.html nie należy otwierać bezpośrednio przez file://. Źródła i plik blokady zależności są w tym folderze; node_modules oraz dist można odtworzyć.

## Co działa

- Biblioteka: wyszukiwanie, filtrowanie stanu analizy, szczegóły utworu i usuwanie plików z powiązaniami w playlistach.
- Playlisty: tworzenie, zmiana nazwy, dodawanie i usuwanie utworów, zmiana kolejności przeciąganiem lub przyciskami, zapis, cofanie niezapisanej kolejności i eksport CSV/M3U8.
- Import MP3/WAV: walidacja rozszerzenia, sygnatury, rozmiaru i długości; odczyt metadanych; lokalny zapis plików w IndexedDB. Limity: 100 utworów, 200 MB i 15 minut na plik, 5 GB biblioteki.
- Odtwarzanie rzeczywiście przesłanych plików, przewijanie i regulacja głośności. Utwory demonstracyjne nie zawierają nagrań.
- Korekta BPM bez nadpisywania automatycznego wyniku.
- Profile energii: narastający, stały i fala; regulacja parametrów; wykres energii na osi czasu z podpowiedziami i tabelą. Wartości energii w danych startowych są przykładowe.
- Demonstracyjne porządkowanie według dostępnych BPM lub przykładowych ocen energii. Zmiana kolejności aktualizuje wykres i czasy rozpoczęcia.
- Zapis metadanych w localStorage, osobny zapis nagrań w IndexedDB. Dane pozostają w tej przeglądarce, dla danego adresu i portu.
- Formularze logowania/rejestracji z walidacją, okna modalne z obsługą klawiatury, układ na komputer i telefon.

## Granice tej wersji

To frontend demonstracyjny, nie gotowy system kont. Formularze nie zapisują haseł, nie tworzą kont i nie ustanawiają bezpiecznych sesji. Przycisk „Wejdź do demonstracji” otwiera lokalny podgląd. Nagrania przesłane do przeglądarki nie są wysyłane na serwer.

Usługa FastAPI, baza PostgreSQL, kolejka zadań, librosa i CLAP nie są jeszcze podłączone. Własne pliki mają status „Oczekuje na analizę”, a BPM, embeddingi i energia pozostają nieustalone. Nie ma sztucznego paska „analizy AI”. Dla przykładowych utworów dostępna jest demonstracja przepływu na jawnych danych startowych. CLAP opisuje podobieństwo brzmienia, nie ocenia energii. Profile energii to późniejsze rozszerzenie zakresu dokumentu, uzgodnione przy projektowaniu Figmy.

Zamknięcie lub wyczyszczenie danych przeglądarki może usunąć lokalną bibliotekę. Obecne limity są walidacją interfejsu; backend musi niezależnie egzekwować je po swojej stronie. Lokalny podgląd nie jest wieloużytkownikowym wdrożeniem.

## Przygotowanie pod backend

`src/services/api.ts` zawiera typowany adapter HTTP z `credentials: include`. Adres określa `.env` na podstawie `.env.example`. Domyślnie `http://127.0.0.1:8000`. Adapter jest oddzielony od demonstracyjnego magazynu; wymiana `src/store.tsx` na pobieranie danych z API jest kolejnym etapem, a nie ukrytą integracją.

Planowany kontrakt: `/auth/login`, `/auth/logout`, `/tracks`, `/jobs/{id}`, `/playlists`, `PUT /playlists/{id}`. Przed podłączeniem trzeba uzgodnić rzeczywiste schematy odpowiedzi, mechanizm CSRF, stronicowanie, przesyłanie plików, wersjonowanie playlist i obsługę błędów. Uprawnienia i hashowanie haseł muszą być realizowane przez backend.

## Struktura

- `src/App.tsx` — widoki i routing.
- `src/components.tsx` — przyciski, modal, nawigacja, odtwarzacz i wspólne elementy.
- `src/store.tsx` — lokalny stan demonstracji i zapis.
- `src/lib.ts` — czas, eksport, kolejność i profile energii.
- `src/types.ts`, `src/data.ts` — typy i jawne dane demonstracyjne.
- `src/services/` — adapter API oraz magazyn audio.
- `src/styles.css` — tokeny z Figmy i responsywny układ.
- `public/assets/` — oryginalne SVG pobrane z Figmy, używane lokalnie.
- `src/lib.test.ts` — testy m.in. eksportu, limitów i zachowania utworów przy zmianie kolejności.

Przyciski bazują na komponentach Simple Design System użytych w Figmie; w pustym projekcie nie było gotowej biblioteki kodu ani ścieżek importu Code Connect, dlatego wspólne komponenty zostały zaimplementowane lokalnie. Wykres energii jest dynamicznym SVG generowanym z bieżącej kolejności i parametrów, nie obrazem całego widoku.

## Weryfikacja

Sprawdzono kompilację TypeScript, budowanie produkcyjne i 6 testów logiki. W przeglądarce sprawdzono wyszukiwanie, utworzenie playlisty, dodanie utworów, ręczną zmianę kolejności, zapis po odświeżeniu, wybór profilu, wykres, eksport CSV, import poprawnego WAV, odrzucenie pliku z fałszywą zawartością i odsłuch WAV. Widoki porównano z Figmą oraz sprawdzono przy szerokości 390 px. Rzeczywista analiza AI nie jest częścią tych testów.

Projekt Figma: https://www.figma.com/design/Mq8S2OESeKQezFLT9aZKIm

## Usprawnienia UX

- Szkic kolejności jest zachowywany w sessionStorage dla bieżącej karty. Powrót do edytora odzyskuje niezapisane zmiany; starszy szkic nie zastępuje nowszej zapisanej wersji. Zamknięcie karty z niezapisanymi zmianami wyświetla standardowe ostrzeżenie przeglądarki. „Cofnij” przywraca ostatni zapis.
- Zmiany można zapisać bezpośrednio przy przejściu do wykresu lub ustawień profilu; pasek zapisu pozostaje widoczny podczas przewijania.
- Okno dodawania utworów ma wyszukiwarkę, licznik wyboru i wolnych miejsc oraz odznaczanie wszystkich. Zaznaczenie pozostaje aktywne po zmianie wyszukiwania.
- Biblioteka pokazuje liczbę wyników i reset filtrów. Na telefonie utwory mają układ kart bez poziomego przewijania tabeli; nawigacja ma różne ikony i podpisy, a profile energii większe karty.
- Regulacja podobieństwa brzmienia jest nieaktywna bez embeddingów CLAP. Zgodnie z dostępnymi danymi interfejs pokazuje wtedy wagę 100% dla tempa.
- Dodano skrót klawiaturowy „Przejdź do treści”, lepsze ustawienie fokusu w formularzach, wyraźne usuwanie utworu oraz zamykanie powiadomień.

Po zmianach: 9 testów logiki (w tym odzyskiwanie i odrzucanie błędnych szkiców), TypeScript i build produkcyjny. Kontrola w przeglądarce obejmuje reset filtrów, zachowanie szkicu po zmianie widoku, wybór utworów przy filtrowaniu oraz układ mobilny 390 px.
