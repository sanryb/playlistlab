import { Link } from "react-router-dom";
import { EntryHeader } from "./EntryPages";
import { LEGAL, legalDate } from "./legal";

function LegalLayout({
  eyebrow,
  title,
  children,
}: {
  eyebrow: string;
  title: string;
  children: React.ReactNode;
}) {
  return (
    <div className="entry-page">
      <EntryHeader />
      <main id="main" className="legal-page">
        <p className="legal-eyebrow">{eyebrow}</p>
        <h1>{title}</h1>
        <p className="legal-meta">Obowiązuje od {legalDate}</p>
        {children}
        <nav className="legal-nav" aria-label="Dokumenty">
          <Link to="/privacy">Polityka prywatności</Link>
          <Link to="/terms">Regulamin</Link>
          <Link to="/playlists">Wróć do aplikacji →</Link>
        </nav>
      </main>
      <LegalFooter />
    </div>
  );
}

export function LegalFooter() {
  return (
    <footer className="entry-footer">
      PlaylistLab · Playlisty i audycje radiowe ·{" "}
      <Link to="/privacy">Polityka prywatności</Link> ·{" "}
      <Link to="/terms">Regulamin</Link>
    </footer>
  );
}

const mail = <a href={"mailto:" + LEGAL.contact}>{LEGAL.contact}</a>;

export function PrivacyPage() {
  return (
    <LegalLayout eyebrow="Twoje dane" title="Polityka prywatności">
      <section className="legal-summary">
        <h2>W skrócie</h2>
        <ul>
          <li>
            Zbieramy tylko to, co potrzebne do działania konta i zapisu planów.
          </li>
          <li>
            Pliki muzyczne zostają w Twojej przeglądarce. Na serwer trafiają
            tylko na chwilę, gdy zlecisz wykrywanie BPM, i są od razu usuwane.
          </li>
          <li>Bez reklam, statystyk odwiedzin i przekazywania danych dalej.</li>
          <li>
            W każdej chwili pobierzesz swoje dane albo usuniesz konto
            (Ustawienia → Bezpieczeństwo).
          </li>
        </ul>
      </section>

      <h2>1. Kto jest administratorem danych</h2>
      <p>
        Administratorem danych osobowych w serwisie PlaylistLab jest{" "}
        {LEGAL.admin}. W sprawach dotyczących danych i konta napisz na adres{" "}
        {mail}.
      </p>

      <h2>2. Jakie dane przetwarzamy</h2>
      <p>
        <strong>Bez konta</strong> serwer nie dostaje żadnych Twoich danych —
        plany zapisują się wyłącznie w Twojej przeglądarce.
      </p>
      <p>
        <strong>Z kontem</strong> na serwerze przechowujemy:
      </p>
      <ul>
        <li>imię, adres e-mail, datę założenia konta i wersję zaakceptowanego regulaminu,</li>
        <li>
          hasło wyłącznie w postaci skrótu (scrypt) — samego hasła nie znamy i
          nie da się go odczytać,
        </li>
        <li>
          aktywne logowania: skrót identyfikatora sesji oraz datę rozpoczęcia i
          wygaśnięcia,
        </li>
        <li>
          gdy poprosisz o zmianę hasła: skrót jednorazowego linku i czas jego
          ważności (30 minut); link wysyłamy na adres e-mail konta,
        </li>
        <li>
          Twoje plany i bibliotekę: tytuły, wykonawców, czasy, notatki, BPM,
          energię, tonację i nazwy plików (bez samych nagrań).
        </li>
      </ul>
      <p>
        <strong>Wykrywanie BPM, energii i tonacji:</strong> gdy je uruchomisz,
        nagranie jest wysyłane do serwera PlaylistLab, analizowane biblioteką
        librosa i usuwane zaraz po analizie. Zapisujemy tylko wynik (liczby i
        tonację) przy utworze.
      </p>
      <p>
        Przez 15 minut pamiętamy też liczbę nieudanych prób logowania na dany
        adres e-mail (ochrona przed zgadywaniem haseł). Ta informacja nie jest
        zapisywana w bazie.
      </p>

      <h2>3. Po co i na jakiej podstawie</h2>
      <ul>
        <li>
          Prowadzenie konta i zapis planów — art. 6 ust. 1 lit. b RODO
          (wykonanie usługi, o którą prosisz, zakładając konto).
        </li>
        <li>
          Ochrona przed włamaniami i nadużyciami (limit logowań, skróty haseł)
          — art. 6 ust. 1 lit. f RODO (prawnie uzasadniony interes:
          bezpieczeństwo serwisu i kont).
        </li>
      </ul>
      <p>
        Nie profilujemy użytkowników, nie podejmujemy zautomatyzowanych decyzji
        i nie wysyłamy wiadomości marketingowych.
      </p>

      <h2>4. Co zapisuje się w Twojej przeglądarce</h2>
      <ul>
        <li>
          <strong>Ciasteczko logowania</strong> (httpOnly, ważne do{" "}
          {LEGAL.sessionDays} dni lub do wylogowania) — bez niego nie da się
          pozostać zalogowanym.
        </li>
        <li>
          <strong>Pamięć przeglądarki</strong> (localStorage): plany bez konta,
          ustawienia wyglądu i odtwarzacza (głośność, długość przejścia),
          wyświetlana nazwa, opis i zdjęcie profilu.
        </li>
        <li>
          <strong>Baza przeglądarki</strong> (IndexedDB): pliki MP3/WAV
          dodane do odsłuchu.
        </li>
      </ul>
      <p>
        Wszystkie te informacje są niezbędne do działania funkcji, z których
        korzystasz, dlatego zgodnie z art. 399 Prawa komunikacji elektronicznej
        nie wymagają osobnej zgody. Nie używamy ciasteczek analitycznych ani
        reklamowych. Nagrania usuniesz w Ustawieniach → Aplikacja, a całą
        resztę — czyszcząc dane witryny w przeglądarce.
      </p>

      <h2>5. Komu przekazujemy dane</h2>
      <p>
        Nikomu. Dane nie są sprzedawane, udostępniane innym firmom ani
        przekazywane poza Europejski Obszar Gospodarczy. Dostęp do serwera ma
        tylko administrator.
      </p>

      <h2>6. Jak długo</h2>
      <ul>
        <li>Dane konta i plany — do czasu usunięcia konta.</li>
        <li>Sesje logowania — do wylogowania, najdłużej {LEGAL.sessionDays} dni.</li>
        <li>Linki do zmiany hasła — 30 minut albo do wykorzystania.</li>
        <li>Nagrania przy analizie — kilka sekund, do końca analizy.</li>
      </ul>

      <h2>7. Twoje prawa</h2>
      <p>Masz prawo do:</p>
      <ul>
        <li>
          <strong>dostępu do danych i ich przeniesienia</strong> — przycisk
          „Pobierz moje dane” w Ustawieniach → Bezpieczeństwo (plik JSON),
        </li>
        <li>
          <strong>usunięcia danych</strong> — przycisk „Usuń konto” w tym samym
          miejscu; konto, plany i sesje znikają od razu,
        </li>
        <li>
          <strong>sprostowania</strong> — imię i adres e-mail zmienisz w
          Ustawieniach → Bezpieczeństwo → Dane konta,
        </li>
        <li>
          <strong>ograniczenia przetwarzania</strong> i <strong>sprzeciwu</strong>{" "}
          — napisz na {mail},
        </li>
        <li>
          <strong>skargi</strong> do Prezesa Urzędu Ochrony Danych Osobowych
          (ul. Stawki 2, 00-193 Warszawa, uodo.gov.pl).
        </li>
      </ul>
      <p>
        Podanie danych jest dobrowolne, ale bez adresu e-mail i hasła nie da się
        założyć konta. Z aplikacji możesz korzystać bez konta.
      </p>

      <h2>8. Zmiany polityki</h2>
      <p>
        O zmianach poinformujemy w aplikacji. Aktualna wersja jest zawsze pod
        tym adresem, z datą obowiązywania na górze strony.
      </p>
    </LegalLayout>
  );
}

export function TermsPage() {
  return (
    <LegalLayout eyebrow="Zasady korzystania" title="Regulamin">
      <h2>1. Czym jest PlaylistLab</h2>
      <p>
        PlaylistLab to bezpłatna aplikacja do układania playlist i planów
        audycji radiowych, prowadzona przez {LEGAL.admin} jako projekt
        studencki. Kontakt: {mail}.
      </p>
      <p>
        Aplikacja działa w przeglądarce internetowej. Konto jest opcjonalne —
        bez niego plany zapisują się tylko na Twoim urządzeniu.
      </p>

      <h2>2. Konto</h2>
      <ul>
        <li>
          Do założenia konta potrzebne są imię, adres e-mail i hasło (co
          najmniej 8 znaków). Zakładając konto, akceptujesz ten regulamin.
        </li>
        <li>
          Dbaj o poufność hasła. Jeśli podejrzewasz, że ktoś je zna, zmień je w
          Ustawieniach — wylogujemy wtedy pozostałe urządzenia.
        </li>
        <li>Konto możesz usunąć w każdej chwili w Ustawieniach → Bezpieczeństwo.</li>
      </ul>

      <h2>3. Pliki muzyczne i prawa autorskie</h2>
      <ul>
        <li>
          Dodawaj tylko nagrania, do których masz prawo — na przykład kupione,
          własne albo na wolnej licencji.
        </li>
        <li>
          Pliki zostają w Twojej przeglądarce i nie są nikomu udostępniane.
          Przy wykrywaniu BPM serwer analizuje nagranie i od razu je usuwa.
        </li>
        <li>
          PlaylistLab pomaga zaplanować audycję, ale nie udziela licencji na
          utwory. Publiczne odtwarzanie i nadawanie muzyki (np. w radiu)
          wymaga zezwoleń, za które odpowiada nadawca — zwykle przez organizacje
          zbiorowego zarządzania, takie jak ZAiKS czy STOART.
        </li>
      </ul>

      <h2>4. Zasady korzystania</h2>
      <p>
        Nie wolno wykorzystywać aplikacji niezgodnie z prawem, próbować
        uzyskać dostępu do cudzych kont ani celowo przeciążać serwera. Konto
        naruszające te zasady może zostać usunięte po wcześniejszej informacji
        wysłanej na adres e-mail konta.
      </p>

      <h2>5. Dostępność i kopie zapasowe</h2>
      <p>
        Dokładamy starań, żeby aplikacja działała bez przerw, ale jako projekt
        studencki nie gwarantuje stałej dostępności. Ważne plany warto
        okresowo pobierać przyciskiem „Pobierz” (JSON lub CSV). Wyniki
        automatycznego wykrywania BPM, energii i tonacji są szacunkowe — możesz
        je poprawić ręcznie.
      </p>

      <h2>6. Odpowiedzialność</h2>
      <p>
        Usługa jest bezpłatna. W zakresie dopuszczalnym przez prawo nie
        odpowiadamy za skutki przerw w działaniu ani za sposób, w jaki
        korzystasz z utworów muzycznych. Nie ogranicza to Twoich praw jako
        konsumenta wynikających z bezwzględnie obowiązujących przepisów.
      </p>

      <h2>7. Reklamacje i kontakt</h2>
      <p>
        Uwagi i reklamacje wyślij na {mail}. Odpowiemy w ciągu 14 dni.
      </p>

      <h2>8. Zmiany regulaminu</h2>
      <p>
        O zmianach poinformujemy w aplikacji co najmniej 7 dni przed ich
        wejściem w życie. Jeśli się nie zgadzasz, możesz usunąć konto. W
        sprawach nieuregulowanych stosuje się prawo polskie.
      </p>
      <p>
        Zasady przetwarzania danych opisuje{" "}
        <Link to="/privacy">Polityka prywatności</Link>.
      </p>
    </LegalLayout>
  );
}
