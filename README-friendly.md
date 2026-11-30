# PlaylistLab — prostsze playlisty i audycje

Nowy interfejs React uruchamia się z `src/FriendlyApp.tsx`. Wcześniejszy interfejs zachowano w `src/App.tsx`, ale nie jest obecnie montowany.

## Korzystanie

1. Wybierz playlistę z panelu po lewej albo kliknij **Nowa playlista**.
2. Nadaj nazwę. Tryb audycji i godziny znajdziesz pod **Więcej → Ustawienia i tryb audycji**.
3. Kliknij **Dodaj**: na początek widoczne są tylko tytuł i czas. Pozostałe pola są pod **Więcej szczegółów**.
4. Zmień kolejność strzałkami lub przeciąganiem. Pozostałe akcje są pod menu **•••**.
5. Plan zapisuje się automatycznie. **Więcej → Pobierz kopię** udostępnia JSON i CSV. Import i inne narzędzia także znajdują się pod **Więcej**.

W audycji dostępne są utwory, wejścia prowadzącego, jingle, reklamy i przerwy. Początki pozycji, koniec oraz brakujący lub przekroczony czas przeliczają się automatycznie. To plan, nie system emisji i nie gotowy miks.

## Muzyka bez chmury

Podstawowe działanie wymaga tylko opisów i czasów. **Nowe pliki MP3/WAV pozostają wyłącznie w pamięci sesji** — nie są wysyłane ani trwale kopiowane do IndexedDB. Po odświeżeniu odsłuch wymaga ponownego wskazania pliku. Metadane pozostają w localStorage.

Wcześniej zapisane lokalne nagrania nadal są odczytywane. Niczego automatycznie nie usuwamy. Aktualne widoki nie wywołują backendu ani usług analizy/AI.

## CSV

Minimalny przykład:

```csv
Tytuł;Wykonawca;Czas
Powitanie;Anna;1:00
Mój utwór;Zespół;3:45
```

Opcjonalny format eksportu zachowuje również typ pozycji i notatkę. Typy maszynowe: song, talk, jingle, ad, break. CSV obsługuje przecinki lub średniki, cytowane pola i polskie nagłówki; maksymalnie 1000 pozycji. JSON otwiera nowy plan, bez nadpisywania poprzedniego.

## Uruchomienie i weryfikacja

```sh
npm install
npm run dev
npm test
npm run build
```

W tym podglądzie uruchomiono port 5174. Do ręcznego uruchomienia na tym samym porcie:

```sh
npm run dev -- --port 5174
```

Stare plany i opisy pozostają w tej samej przeglądarce pod dotychczasowym kluczem localStorage. Port stanowi część adresu zapisu.

## Strona główna i konto

- `#/` — strona główna z wejściem bez konta.
- `#/login` — podgląd logowania.
- `#/register` — podgląd rejestracji z walidacją zgodności haseł.

Formularze konta są demonstracją frontendu. Nie wysyłają ani nie zapisują danych, nie tworzą kont i nie ustanawiają sesji. Powrót do strony głównej jest dostępny przez logo PlaylistLab.

## Energia i układanie playlisty
W edytorze panel „Energia playlisty” pokazuje średnią (0–100) i przebieg energii według kolejności utworów. Brakujące oceny nie są zgadywane. Na kafelkach playlist również widać średnią energię.

„Ułóż playlistę” otwiera siedem profili: BPM rosnąco, BPM malejąco, Punkt kulminacyjny, Pod sen, Bieganie, Nocna audycja i Poranek. Zmiany dotyczą wyłącznie istniejących utworów. Najpierw wyświetlany jest podgląd; „Zastosuj kolejność” zapisuje układ lokalnie. „Cofnij układanie” przywraca poprzednią kolejność, dopóki skład playlisty nie zostanie zmieniony.

„BPM i energia utworów” pozwala ręcznie podać tempo 30–300 BPM oraz ocenę energii 0–100. Puste pola oznaczają brak danych. Wspólny utwór ma te same parametry we wszystkich playlistach. Nowe pliki nie są automatycznie oceniane. Układanie działa lokalnie bez AI i bez wysyłania audio. Profile nie oceniają przydatności nagrań do snu lub ćwiczeń; porządkują muzykę na podstawie wpisanych parametrów.

Brakujące parametry oraz pozycje radiowe inne niż utwory zachowują swoje miejsca. JSON zachowuje BPM, ręczną korektę i energię; CSV eksportuje efektywne BPM i energię, a import obsługuje ich opcjonalne kolumny.

## Dwa tryby: Playlista i Audycja radiowa
Ekran „Moje plany” ma dwa przyciski: „Nowa audycja” i „Nowa playlista”, oraz filtry zapisanych planów. „Nowy plan” w nawigacji pozwala wybrać tryb. Istniejące plany i ich metadane pozostają zapisane.

Playlista: przy tworzeniu wystarcza nazwa. Edytor pokazuje utwory, odsłuch oraz energię i profile kolejności (profil nocny nazywa się teraz „Nocny klimat”).

Audycja: przy tworzeniu podajesz nazwę, godzinę i długość pasma. Edytor pokazuje harmonogram rozpoczęcia kolejnych pozycji, koniec pasma, ułożony czas i pozostały czas albo przekroczenie. Kolorowy pasek przedstawia muzykę, wejścia, jingle, reklamy i przerwy. Typ pozycji wybierasz bezpośrednio w formularzu dodawania. „Zmień czas” otwiera ustawienia. Harmonogram jest planem, nie steruje emisją na żywo.

Tryb można zmienić w ustawieniach planu. Zapisane pozycje są dostępne w obu trybach przez menu „Dodaj z zapisanych”. Radio nie wyświetla profili dla snu czy biegania; te pozostają w trybie playlisty.
Aktualizacja nawigacji: na ekranie „Moje plany” jest jeden przycisk „Utwórz nowy plan”. Wybór playlisty lub audycji następuje na kolejnym ekranie. Usunięto powielony przycisk tworzenia z lewego menu.

## Ustawienia konta i aplikacji
Link „Ustawienia” oraz przycisk „Wyloguj się” znajdują się na dole menu. Karta „Konto” pozwala zapisać lokalny pseudonim; karta „Aplikacja” pozwala włączyć zwarte listy i ograniczenie animacji oraz ustawić domyślną godzinę i długość nowych audycji. Preferencje są zapisane pod osobnym kluczem playlistlab-preferences-v1, bez haseł. Nie zmieniają istniejących planów.
Wylogowanie w tej wersji kończy demonstracyjne korzystanie z edytora i wraca do strony powitalnej. Nie jest zakończeniem sesji serwera: backend kont nie jest jeszcze podłączony. Metadane planów oraz preferencje pozostają na urządzeniu.
Sprawdzono w przeglądarce zapis i odtworzenie preferencji po odświeżeniu, użycie długości domyślnej w formularzu nowej audycji oraz powrót po wylogowaniu bez utraty istniejących planów.

## Rozbudowany profil i bezpieczeństwo
Konto: lokalna nazwa, opis do 280 znaków i zdjęcie profilowe JPG/PNG/WebP do 512 KB oraz 4096 × 4096 pikseli. Zdjęcie jest podglądane przed zapisem; można je zmienić lub usunąć. Po zapisaniu jest widoczne również w menu. Zapis i ponowne otwarcie oraz usunięcie zdjęcia sprawdzono w przeglądarce na obrazie testowym.
Bezpieczeństwo: podgląd formularza obecnego i nowego hasła, powtórzenie nowego hasła oraz pokazywanie/ukrywanie pól. Formularz sprawdza zgodność nowych haseł i różnicę względem obecnego. Nie weryfikuje tożsamości, nie zmienia hasła i niczego nie wysyła ani nie zapisuje. Obsługa kont, zmiana hasła, e-maila oraz zarządzanie sesjami wymagają backendu i nie są jeszcze dostępne.

## Szablony audycji i dobieranie muzyki
Przy tworzeniu audycji wybierz: Pusta audycja, Poranek, Nocne pasmo albo Lista przebojów. Podgląd pokazuje pozycje z czasami. Szablon tworzy nowe, edytowalne opisy wejść i jingle, bez nagrań. Muzykę dodaj i ustaw pomiędzy wejściami. Zbyt krótka długość pasma blokuje utworzenie szablonu.
W edytorze audycji „Dobierz muzykę do czasu” szuka zestawu utworów z biblioteki, który najlepiej wypełnia pozostałe pasmo. Pomija pozycje radiowe, utwory już w planie i nieprawidłowe czasy; nie dodaje powtórek identyfikatorów. Czasy ułamkowe są zaokrąglane w górę przy doborze, aby nie przekroczyć budżetu. Podgląd pokazuje długość propozycji i niewypełniony czas. Dopiero zatwierdzenie dodaje utwory na koniec planu.
Sprawdzono utworzenie „Nocne pasmo — przykład”, dodanie propozycji 6:02 do wolnych 6:45, przeliczenie harmonogramu przez północ i zapis po odświeżeniu. Przykładowa audycja pozostała w bibliotece. Testy: 24 pozytywne wyniki, w tym dobór kombinacji, brak powtórek i poprawność szablonów.
